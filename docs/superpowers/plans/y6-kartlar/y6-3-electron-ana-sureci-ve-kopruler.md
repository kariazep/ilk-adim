# Y6-3 — Electron ana süreci ve köprüler (paket kartı)

> **KOŞU BİTTİ 2026-12-08** — dört paket ilk gönderimde kabul edildi, geri gönderim yok; kapılar ve sapmalar sondaki
> "Koşu kaydı" bölümünde.
>
> **DURUM: ONAYLI 2026-12-08 — kullanıcı "Onay, başlat":** kart geneli · dört paket ve üç evre (G1 — aşama planı
> taslağından sapma) · K1 ve K2 önerildiği gibi (K1 (a); K2 üç maddelik kural) · lider kararları G1 … G15 itirazsız.
> Bu kararlar bağlayıcıdır.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md` (Y6-3 satırı, Global Constraints,
> K-Y6-6, "Modül yerleşimi", Review Focus 4 ve 5). Bağımlılık koşusu DEĞİLDİR: yeni npm paketi ve ağdan indirme YOK.

**Hedef:** Uygulamanın penceresi ürün kalitesinde yazılır. Electron ana süreci ("ana süreç": pencereyi açan, dosyaya
ve işletim sistemine erişebilen arka plan programı) tek örnek olarak çalışır, arayüzün derlenmiş hâlini
`app://ilkadim/` adresinden sunar, dışarıya giden her isteği ve her yeni pencereyi kurala bağlar. Tarayıcının
kendiliğinden yaptığı dört işin masaüstü karşılığı ("köprü") kurulur: kaydedilmemiş değişiklikte Türkçe kapatma
onayı, dosya indirirken kayıt penceresi, sayfayı A4 PDF olarak kaydetme, sırların Windows'un koruma deposuyla
şifrelenmesi. Bu koşunun sonunda veri bağlantısı YOKTUR: pencere açılır, giriş ekranı çizilir, ama veritabanına
bağlanan ağ geçidi Y6-4'te gelir.

**Yaklaşım:** Denemedeki (`spike/yerel-windows/electron`) ölçülmüş davranış ürün kalitesinde YENİDEN yazılır (tasarım
K-YW-44). Karar veren her kural (hangi dosya sunulur, hangi istek geçer, hangi bağlantı nereye açılır) Electron'dan
bağımsız saf işlev olarak yazılır ve düz vitest ile sınanır; Electron'a dokunan kod yalnız bu işlevleri olaylara
bağlar ve Playwright `_electron` ("Playwright": uygulamayı gerçekten açıp tıklayan test aracı) ile sınanır. Üç evre:
**Evre A** P1 (kurallar ve temel modüller) ile P2 (sözleşme, preload, paketleme ayarı, test altyapısı, bekçiler)
paralel → **Evre B** P3 (kabuk) → **Evre C** P4 (köprüler). Her evreden sonra lider denetler; sonraki evre ancak önceki
kabul edilince açılır.

**Taban:** HEAD `1f9edec4` (`dev`, origin'in 4 commit önünde). Çalışma ağacında yalnız aşama planı değişik
("Güvenlik girdileri" bölümü; bu koşunun commit'ine girer). `apps/desktop` vitest 16 dosya / 186 test · `apps/web`
vitest 398 dosya / 7 205 test · satır atıf aracı kod 218 / belgeler 8 906, işaretsiz 0 · pgTAP ve web e2e bu koşuda
KOŞULMAZ (`supabase/` ve `apps/web/src` değişmez). Migration YOK. Node 24.18.0, Electron 45.6.1.

## Kanıt (lider ölçtü, 2026-12-08; ölçüm betikleri atılabilir, depoya girmedi)

| Olgu | Ölçüm |
|---|---|
| Playwright `_electron` | `apps/desktop` kurulu `@playwright/test` 1.64.1 ile `electron.launch` çalışıyor; tarayıcı indirmesi gerekmiyor |
| Gerçek web derlemesi `app://` altında | `apps/web/dist` `app://ilkadim/login` adresinde çiziliyor ("Giriş Yap" düğmesi görünür); yenilemede `/login`de kalıyor; bilinmeyen derin yol `index.html`e düşüyor; olmayan `/assets/yok.js` 404; `localStorage` çalışıyor; konsol hatası 0; giriş ekranı 0 http / https isteği yapıyor |
| Derleme dosya türleri | `apps/web/dist`: `html` 1, `js` 262, `css` 2, `woff2` 17, `png` 2, `svg` 1, `ico` 1 + `_headers`, `_redirects` |
| Varsayılan pencere | menü çubuğu GÖRÜNÜR, en küçük boyut 0 × 0, 1280 × 800 pencerede içerik 1264 × 735. Yeni açılan çocuk pencere 800 × 600 ve menülü doğuyor; `sandbox`, `contextIsolation`, `nodeIntegration: false` ana pencereden miras kalıyor |
| Pano | izin işleyicisi hepsini reddederken `navigator.clipboard.writeText` `NotAllowedError`; yalnız `clipboard-sanitized-write` izni verilince çalışıyor |
| Yazdırma | `window.print()` yazdırma penceresi açıkken sayfayı ENGELLİYOR (sayfa yanıt vermiyor); test koşusu pencere kapanmadığı için askıda kaldı ve süreç elle sonlandırıldı |
| İndirme | `lib/indir.ts` kalıbı (blob adresi + `download` özniteliği + hemen `revokeObjectURL`) `will-download` olayını tetikliyor; `showSaveDialogSync` + eşzamanlı `setSavePath` ile dosya `completed`, içerik birebir, Türkçe dosya adı (`Öğrenci Listesi.txt`) korunuyor |
| Bağlantılar | `mailto:` tıklaması `will-navigate` olayına düşüyor (giriş ekranının altbilgisinde gerçek bir `mailto:` bağlantısı var) · `target="_blank"` ve `window.open` `setWindowOpenHandler`a düşüyor (https, `http://127.0.0.1…`) · `window.open('file:///…')` işleyiciye hiç ulaşmıyor, pencere açılmıyor · dış adrese gezinti `will-navigate`e düşüyor, engellenince adres `app://`de kalıyor |
| Giriş ekranındaki hukuki bağlantılar | `target="_blank"` taşıyorlar ama tıklama sayfa içi pencere açıyor (yeni pencere olayı YOK); uygulama içi yeni pencere bu ekranda gerçek bağlantıyla sınanamaz |
| Kapatma onayı | `beforeunload` dinleyicisi + kullanıcı etkileşimi sonrası yeniden yükleme `will-prevent-unload` olayını tetikliyor; olayda `preventDefault()` çağırmak sayfanın BIRAKILMASINA izin veriyor |
| Testte iletişim kutusu taklidi | `uygulama.evaluate(({ dialog, shell }) => …)` içinde `dialog.showSaveDialogSync`, `dialog.showMessageBoxSync` ve `shell.openExternal` özellikleri değiştirilince ürün kodundaki çağrılar taklide gidiyor |
| `evaluate` içinde dinamik `import()` | ÇALIŞMIYOR ("A dynamic import callback was not specified"); testler ana süreç modüllerini bu yolla yükleyemez |
| Playwright tıklaması + engellenen gezinti | gezintisi engellenen bir tıklama `locator.click` çağrısını "waiting for navigation to finish" ile askıda bırakıyor; AYNI sayfadaki sonraki tıklamalar da takılıyor. Tıklama sayfa betiğinden (`element.click()`) yapılınca sorun yok |
| `safeStorage` async API | `electron.d.ts`: `isAsyncEncryptionAvailable(): Promise<boolean>`, `encryptStringAsync(plainText: string): Promise<Buffer>`, `decryptStringAsync(encrypted: Buffer): Promise<{ shouldReEncrypt: boolean; result: string }>` |
| Sigortalar ("fuse": paketlenmiş programda tehlikeli geliştirici kapılarını kalıcı kapatan ayar) | `electron-builder --dir` + `electronFuses` bloğu ağa çıkmadan 0 koduyla bitiyor (`electronDist: node_modules/electron/dist`, `signAndEditExecutable: false`); `electron-fuses read` çıktısı: `RunAsNode` Disabled, `EnableCookieEncryption` Enabled, `EnableNodeOptionsEnvironmentVariable` Disabled, `EnableNodeCliInspectArguments` Disabled, `EnableEmbeddedAsarIntegrityValidation` Enabled, `OnlyLoadAppFromAsar` Enabled, `GrantFileProtocolExtraPrivileges` Disabled. `node_modules` içindeki geliştirme ikilisi DEĞİŞMİYOR (kopyası düzenleniyor). Çıktı klasörü 389 MB; `resources` altında `default_app.asar` kalıyor |
| Paylaşılan tip dosyası | `apps/desktop` derlemesi (`rootDir: src`) dışarıdaki bir `.ts` dosyasını yalnız tip için ithal edince TS6059 veriyor; aynı içerik `.d.ts` olunca hata YOK |
| CommonJS preload | `src` altında `.cts` dosyası `require('electron')` ve `.d.ts`ten `import type` ile mevcut derleyici ayarlarında `.cjs` olarak derleniyor |
| Yayındaki içerik güvenlik kuralı | `apps/web/public/_headers`: `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; upgrade-insecure-requests; img-src 'self' data: blob: <Supabase>; media-src 'self' <Supabase>; connect-src 'self' <Supabase> <hata bildirimi>; script-src 'self' <robot denetimi>; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-src <robot denetimi>` |
| Arayüzde `<iframe>` / `new Worker` | 0 |
| `Yollar` nesnesini elle kuran kod | yok; hepsi `yollariCoz` çıktısını yayıyor (yeni alan eklemek başka dosyayı kırmaz) |
| `process.env` okumaları (`apps/desktop/src`) | 3 satır: `ana/giris.ts` 1, `cekirdek/surec/ortak.ts` 2 |
| Engellenen istek | istek süzgeci iptal edince ana süreçte `loadURL('http://127.0.0.1:1/')` `ERR_BLOCKED_BY_CLIENT (-20)` ile reddediliyor |
| Reddedilen izinler | izin işleyicisi reddederken `Notification.requestPermission()` `denied`, `navigator.permissions.query({ name: 'geolocation' })` `denied` |
| En küçük içerik boyutu | çerçeve payı ölçülüp (`getSize` − `getContentSize`) `setMinimumSize(1024 + pay, 640 + pay)` verilince `setSize(400, 300)` sonrası içerik 1024 × 640 |
| Görünürlük | Playwright altında küçültülmüş pencerede `document.visibilityState` `visible` kalıyor; deneme bu bayrağı Playwright'sız, `hide()` / `show()` ile ve pencere örtüşme hesabı kapalıyken ölçmüştü |
| Satır sonu | değişecek altı `apps/desktop` dosyasının hepsi dizinde ve çalışma ağacında LF |

**Arayüzdeki tarayıcı ilkelleri envanteri (`apps/web/src`, test dosyaları hariç):**

| İlkel | Sayım | Masaüstünde karşılığı | Arayüz değişikliği |
|---|---|---|---|
| `window.print()` | 1 çağrı (`lib/print.ts` `belgeAdiylaYazdir`), 17 dosyadan 18 kullanım | Windows yazdırma penceresi; çağrı engelleyici olduğu için "çiz → yazdır → kaldır" kalıbı aynen çalışır | YOK |
| Dosya indirme (blob + `download`) | `lib/indir.ts` `blobIndir` + `use-personel-paketi.ts` | kayıt penceresi (P4) | YOK |
| `beforeunload` | 2 dinleyici (`kaydedilmemis-uyari.tsx` — 13 dosya kullanır; `use-okul-paketi.ts`) | Türkçe kapatma onayı (P4) | YOK |
| `window.open(url, '_blank', …)` | 16 satır / 15 dosya; hepsi imzalı dosya adresi (`http://127.0.0.1…/storage/…`) | bugün ENGEL; dosya saklama Y7'de gelir, kural o kartta genişler | YOK |
| `target="_blank"` | 8 satır / 5 dosya: 5'i uygulama içi yol, 3'ü kura rastgelelik kaynağı (https) | uygulama içi → ikinci uygulama penceresi; https → varsayılan tarayıcı (K2) | YOK |
| `mailto:` | 1 (`hukuk-altbilgi.tsx`) | varsayılan e-posta programı (K2) | YOK |
| `navigator.clipboard.writeText` | `lib/clipboard.ts` | yalnız yazma izni (P3) | YOK |
| `window.location.reload()` | 2 (`lib/tembel-yukle.ts`, `routes/kok-hata.tsx`) | `app://` altında çalışır | YOK |
| `visibilitychange` | 1 (`kura-public/components/sahne.tsx`) | Sahne Modu penceresiyle birlikte Y7 (G15) | YOK |
| `localStorage` / `sessionStorage` | 24 satır / 19 dosya · 8 / 6 | veri kökü altındaki Electron klasöründe saklanır | YOK |
| `confirm` / `alert` / `prompt`, `Notification`, `serviceWorker`, `requestFullscreen`, `window.close` | 0 | — | — |

Sonuç: Y6-3'te `apps/web/src` altında HİÇBİR dosya değişmez (G2).

## Karar noktası (kullanıcı)

- **K1 — "Her köprü gerçek bir ekranda sınanmış" ölçütü ikiye bölünür.** Bu koşuda veri bağlantısı yok; giriş
  ekranından öteye geçilemez. Öneri **(a):** Y6-3'te her köprü, gerçek web derlemesinin giriş ekranında ve testin o
  sayfaya eklediği tetikleyicilerle sınanır (indirme bağlantısı, `beforeunload` dinleyicisi, yeni pencere bağlantısı);
  veriyle açılan ekranlardaki tur (ör. Öğrenciler'de dışa aktarma, makbuz yazdırma) Y6-4 kartının kabul ölçütüne
  yazılır. Aynı nedenle "paketlenmiş kipte geliştirici araçları ve uzak içerik kapalı" ölçütü bu makinede paketli
  program ÇALIŞTIRILMADAN ölçülür (paketli kip veri kökünü `C:\ProgramData\IlkAdim` altına kurar; geliştirme
  makinesinde bu klasör oluşmamalı): pencere seçenekleri `paketli: true` girdisiyle saf işlevden, sigortalar gerçek
  paket çıktısından okunur; çalışan paketli program Y6-8 sanal makine turunda görülür. Seçenek (b): atılabilir bir
  "Docker veritabanına bağlan" test kipi yazıp gerçek ekranları şimdi dolaşmak — önerilmez (Y6-4'te silinecek kod,
  ürün koduna test kapısı).
- **K2 — Bağlantı ve yeni pencere kuralı (ürün davranışı).** Öneri: (1) uygulama içi adrese giden "yeni sekme"
  bağlantısı aynı kurallara tabi İKİNCİ bir uygulama penceresi açar; (2) `https:` ve `mailto:` adresleri
  bilgisayarın varsayılan tarayıcısında / e-posta programında açılır, uygulama penceresi yerinde kalır; (3) geri
  kalan her şey (`http:`, `file:`, bilinmeyen şemalar, bozuk adres) açılmaz ve günlüğe yazılır. İmzalı dosya adresleri
  (`http://127.0.0.1…`) bu yüzden bugün açılmaz; dosya saklama Y7'de geldiğinde kural o kartta genişletilir.

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **G1 — Paketlerin dizilişi plandaki taslaktan farklı.** Taslak: P1 kabuk · P2 köprüler · P3 mesaj + günlük +
  sigortalar + test altyapısı · P4 arayüz uyarlaması. Kart: P1 kurallar ve temel modüller · P2 sözleşme, preload,
  paketleme ayarı, test altyapısı, bekçiler · P3 kabuk · P4 köprüler; üç evre. Gerekçe: kabuk ve köprüler günlük,
  mesaj dosyası ve test altyapısı olmadan kendi döngüsünü kapatamaz; arayüz uyarlaması paketi boş kaldı (G2).
- **G2 — `apps/web` DEĞİŞMEZ.** Envanter 0 değişiklik gösterdi. `apps/web/src/lib/masaustu.ts` Y6-3'te YAZILMAZ: bu
  koşuda tüketicisi yok; ilk tüketicisi Y6-4'ün `lib/supabase.ts` dikişidir ve dosya o kartla gelir.
- **G3 — Yazdırma `window.print()` olarak kalır;** Windows yazdırma penceresi açılır (PDF isteyen "Microsoft Print
  to PDF" yazıcısını seçebilir). `pdfKaydet` köprüsü (A4, `printToPDF`) bu koşuda yazılır ve sınanır ama hiçbir
  ekrandan ÇAĞRILMAZ; ekranlara bağlanması tasarımın Y7 satırındaki "yazdır / kaydet köprüleri" işidir.
- **G4 — Sözleşme dosyası `.d.ts`:** `packages/shared/src/masaustu-kopru.d.ts` (aşama planındaki ad `.ts` idi).
  Gerekçe Kanıt satırı: `.ts` olursa masaüstü derlemesi TS6059 verir. Dosya yalnız tip taşır.
- **G5 — Preload tek dosyalık CommonJS:** `src/onyukleme/onyukleme.cts` → `dist/onyukleme/onyukleme.cjs`. Kum
  havuzundaki ("sandbox": sayfanın bilgisayara erişimini kesen kip) preload başka dosya `require` edemez; kanal adları
  preload'da düz metin yazılır ve bekçi `src/ana/kopru-kanallari.ts` ile eşitliğini ölçer.
- **G6 — Test kapısı YOK.** Ürün kodu ortamdan yalnız `ILKADIM_VERI` (paketsiz kip) okur. Testler iletişim
  kutularını ve dış bağlantı açmayı Playwright'ın `evaluate` çağrısıyla taklit eder (Kanıt); ürün koduna "test
  kipi" dalı, `ILKADIM_` önekli yeni ortam değişkeni ya da `globalThis` üstünde test nesnesi YAZILMAZ. Bekçi ölçer.
- **G7 — Paketli program bu makinede ÇALIŞTIRILMAZ** (K1). Paket çıktısı `apps/desktop/.bin/paket/` altına üretilir
  (git dışı), yalnız `electron-fuses read` ile okunur. Paketlemeyi yalnız lider koşar.
- **G8 — İçerik güvenlik kuralı** yayındaki kuraldan türetilir: dış adresler çıkar, `upgrade-insecure-requests`
  çıkar (ağ geçidi `http://127.0.0.1` olacak), `frame-src 'none'` olur. Y6-3'te API kökeni listesi BOŞTUR; Y6-4 ağ
  geçidinin kökenini bu listeye verir. Kural HTML yanıtlarının başlığında gider.
- **G9 — Ağ kuralı iki katmanlıdır:** içerik güvenlik kuralı + oturumun istek süzgeci (`http`, `https`, `ws`, `wss`
  isteklerinde yalnız API kökenleri geçer). Y6-3'te hiçbir ağ isteği geçmez. "fetch" köprü bayrağının olumlu yarısı
  (API'ye istek + CORS) bu yüzden Y6-4'te kapanır; Y6-3 olumsuz yarısını ölçer.
- **G10 — İzinler:** yalnız `clipboard-sanitized-write` verilir; başka her izin (konum, bildirim, kamera, mikrofon,
  pano okuma …) reddedilir.
- **G11 — Pencere:** içerik alanı 1280 × 800 açılır; içerik genişliği 1 024 pikselin, yüksekliği 640 pikselin altına
  küçültülemez; uygulama menüsü kaldırılır (`Menu.setApplicationMenu(null)` — yenile / geliştirici araçları kısayolları
  da gider); geliştirici araçları paketli kipte kapalıdır (`devTools: false`). Pencere konumu ve boyutu saklanmaz.
- **G12 — Beklenmeyen hata:** yakalanmamış hata ya da çöken sayfa süreci günlüğe yazılır, Türkçe hata kutusu
  gösterilir, uygulama 1 koduyla kapanır. Açılış ve kapanış SIRASI (veritabanı, ağ geçidi) Y6-4'ün işidir.
- **G13 — Sigortalar** Kanıt satırındaki yedi değerle `electron-builder.yml`a yazılır. `runAsNode: false` Y6-4 için
  bağlayıcı sonuç doğurur: sunucu programlarının kabuğu `ELECTRON_RUN_AS_NODE` ile çocuk süreç olarak
  BAŞLATILAMAZ (aşama planı "Y6-3'te ölçülenler" satırına yazılır). Bu dosya Y6-3'te yalnız sigorta ölçümüne yetecek
  kadar yazılır; kurucu, simge, ek kaynaklar ve `default_app.asar` temizliği Y6-8 P1'dir.
- **G14 — Günlük kişisel veri ve sır taşımaz:** çağıran taraf dosya adı, adres sorgusu, e-posta gibi değerleri
  günlüğe VERMEZ (indirmede yalnız uzantı ve bayt; engellenen istekte yalnız köken; engellenen bağlantıda yalnız
  şema). Günlük modülü ayrıca anahtar adına göre gizler (A2). Tanılama paketi Y7'dir.

- **G15 — `visibility` köprü bayrağı Y7'ye devredilir.** Tek tüketicisi Sahne Modu penceresidir (Y7); Kanıt satırı
  küçültülmüş pencerede denemedeki sonucun Playwright altında tekrarlanmadığını gösteriyor. Ölçüm koşulu (pencere
  gizleme, örtüşme hesabı) o kartta, pencerenin kendisiyle birlikte kurulur. Y6-3 on iki bayrağın on birini ölçer.

## Arayüzler (paketler arası sözleşme; imzalar bağlayıcı)

**A1 — `src/cekirdek/yollar.ts` (P1 değiştirir):** `Yollar` arayüzüne `webDizini: string` eklenir. Paketsiz:
`path.join(kaynakKoku, '..', 'web', 'dist')` · paketli: `path.join(kaynakKoku, 'web')`. Başka alan değişmez.

**A2 — `src/cekirdek/gunluk.ts` (P1):**

```ts
export interface Gunluk {
  bilgi(olay: string, ayrinti?: Record<string, unknown>): void;
  uyari(olay: string, ayrinti?: Record<string, unknown>): void;
  hata(olay: string, hata?: unknown, ayrinti?: Record<string, unknown>): void;
}
export function gunlukAc(girdi: {
  dizin: string;
  azamiBayt?: number; // varsayılan 1 048 576
  azamiDosya?: number; // varsayılan 5 (güncel dosya dahil)
  simdi?: () => Date;
}): Gunluk;
```

Dosya `<dizin>\ilkadim.log`; klasör yoksa yaratılır. Her kayıt tek satır JSON + LF:
`{"z":"<ISO 8601 UTC>","d":"bilgi"|"uyari"|"hata","o":"<olay>","a":{…}}` (`a` boşsa yazılmaz; `hata` çağrısında
`a.hata = { ad, mesaj, yigin }`). Yazma eşzamanlıdır (`appendFileSync`). Yeni satır dosyayı `azamiBayt`ın üstüne
çıkaracaksa önce döndürülür: `ilkadim.log.4` silinir, `.3 → .4` … `ilkadim.log → .1`. Gizleme: herhangi bir
derinlikte, adı (büyük / küçük harf ayırmadan) `parola`, `sifre`, `şifre`, `gizli`, `jeton`, `anahtar`, `secret`,
`token`, `password`, `apikey`, `authorization`, `cookie` içeren anahtarın değeri `"[gizli]"` yazılır. 2 000
karakterden uzun dize kesilir; döngüsel başvuru hata vermez. Günlük ASLA hata fırlatmaz (yazılamazsa sessizce geçer).

**A3 — `src/mesajlar/ana.ts` (P1):** ana süreçten kullanıcıya giden bütün metinler. İçerik birebir:

```ts
export const ANA_MESAJLAR = {
  uygulamaAdi: 'İLK ADIM',
  tamam: 'Tamam',
  kapatmaOnayi: {
    mesaj: 'Kaydedilmemiş değişiklikler var',
    ayrinti: 'Bu sayfadan çıkarsanız yaptığınız değişiklikler kaybolur.',
    kal: 'Sayfada kal',
    cik: 'Kaydetmeden çık',
  },
  kaydet: {
    baslik: 'Dosyayı kaydet',
    pdfBaslik: 'PDF olarak kaydet',
    pdfSuzgeci: 'PDF belgesi',
    varsayilanPdfAdi: 'belge',
    basarisiz: 'Dosya kaydedilemedi',
    basarisizAyrinti: 'Seçtiğiniz klasöre yazılamadı. Başka bir klasör seçip yeniden deneyin.',
  },
  hata: {
    baslik: 'İLK ADIM açılamadı',
    arayuzYok: 'Uygulama dosyaları bulunamadı. Uygulamayı yeniden kurmanız gerekebilir.',
    beklenmeyen: 'Beklenmeyen bir hata oluştu. Uygulamayı kapatıp yeniden açın.',
  },
} as const;
```

**A4 — `src/ana/kurallar/` (P1; saf işlevler — `electron` çalışma zamanında ithal EDİLMEZ, `import type` serbest):**

```ts
// sema.ts
export const UYGULAMA_KOKENI = 'app://ilkadim';
export type SemaYaniti = { tur: 'dosya'; yol: string; icerikTuru: string; html: boolean } | { tur: 'yok' };
export function semaYolunuCoz(girdi: { webDizini: string; url: string; dosyaVarMi: (yol: string) => boolean }): SemaYaniti;
export function baslangicDenetimi(girdi: { webDizini: string; dosyaVarMi: (yol: string) => boolean }): 'tamam' | 'arayuz-yok';

// icerik-guvenligi.ts
export function icerikGuvenligiBasligi(girdi: { apiKokenleri: readonly string[] }): string;

// erisim.ts
export function agIstegiKarari(girdi: { url: string; apiKokenleri: readonly string[] }): 'izin' | 'engel';
export function izinKarari(izin: string): boolean;
export type BaglantiKarari = { tur: 'uygulama' } | { tur: 'dis'; url: string } | { tur: 'engel'; sema: string };
export function baglantiKarari(url: string): BaglantiKarari;
export function indirmeKaynagiUygunMu(url: string): boolean; // yalnız blob:app://ilkadim/… ve app://ilkadim/…
export function gonderenUygunMu(girdi: { url: string; anaCerceve: boolean }): boolean; // IPC göndereni
export function pdfAdiniTemizle(onerilen: unknown, varsayilan: string): string; // uzantısız, güvenli dosya adı

// pencere.ts
export const EN_AZ_ICERIK = { genislik: 1024, yukseklik: 640 } as const;
export function pencereSecenekleri(girdi: { paketli: boolean; onyuklemeYolu: string; surum: string; baslik: string }): PencereSecenekleri;
```

- `semaYolunuCoz`: şema `app:` ve sunucu adı `ilkadim` değilse `yok`. Yol çözülür (`decodeURIComponent`; bozuk kaçış
  `yok`). `/` → `index.html`. Çözülen dosya `webDizini`nin ALTINDA kalmalıdır; `..`, ters bölü, sürücü harfi, NUL,
  `:` (alternatif veri akışı) içeren ya da kökün dışına çıkan her yol `yok`. Dosya varsa `dosya`. Dosya yoksa ve yolun
  son parçasında uzantı yoksa `index.html` (`html: true`); uzantı varsa `yok`. İçerik türü tablosu: `html`, `js`,
  `css`, `json`, `svg`, `png`, `ico`, `woff2`, `jpg` / `jpeg`, `webp`, `txt`; tabloda olmayan `application/octet-stream`.
  `_headers` ve `_redirects` SUNULMAZ (`yok`).
- `icerikGuvenligiBasligi({ apiKokenleri: [] })` birebir şunu verir:
  `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; img-src 'self' data: blob:; media-src 'self'; connect-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-src 'none'`.
  Köken verilince her biri `img-src`, `media-src` ve `connect-src` sonuna eklenir. Geçerli bir `http(s)://sunucu[:port]`
  kökeni olmayan girdi (yol, sorgu, boşluk, `;`, tırnak içeren) hata fırlatır.
- `agIstegiKarari`: `http:`, `https:`, `ws:`, `wss:` isteği yalnız kökeni `apiKokenleri` içinde birebir varsa `izin`;
  bozuk adres `engel`. (Süzgeç yalnız bu dört şemaya bağlanır.)
- `izinKarari`: yalnız `'clipboard-sanitized-write'` için `true`.
- `baglantiKarari`: `app://ilkadim/…` → `uygulama` · `https:` ve `mailto:` → `dis` · geri kalan her şey → `engel`
  (`http:`, `file:`, `javascript:`, `data:`, `blob:`, başka sunucu adlı `app:`, UNC yolu, bozuk adres). Kullanıcı adı /
  parola taşıyan ya da 2 048 karakterden uzun adres `engel`.
- `pdfAdiniTemizle`: dize değilse ya da temizlenince boş kalıyorsa `varsayilan`. `< > : " / \ | ? *` ve denetim
  karakterleri `-` olur; baştaki / sondaki boşluk ve nokta atılır; en çok 100 karakter; Windows'un ayrılmış adları
  (`CON`, `PRN`, `AUX`, `NUL`, `COM1`…`COM9`, `LPT1`…`LPT9`) `_` önekini alır. Türkçe harfler korunur.
- `pencereSecenekleri`: `width` 1280, `height` 800, `useContentSize: true`, `show: false`, `title`; `webPreferences`:
  `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webviewTag: false`, `devTools: !paketli`,
  `preload: onyuklemeYolu`, `additionalArguments: ['--ilkadim-surum=<surum>']`. `PencereSecenekleri` tipi
  `electron`dan `import type` ile türetilir.

**A5 — `src/ana/guvenli-depo.ts` (P1; saf, bağımlılık dışarıdan verilir):**

```ts
export interface GuvenliDepoAltyapisi {
  isAsyncEncryptionAvailable(): Promise<boolean>;
  encryptStringAsync(metin: string): Promise<Buffer>;
  decryptStringAsync(veri: Buffer): Promise<{ result: string; shouldReEncrypt: boolean }>;
}
export class GuvenliDepoHatasi extends Error {}
export interface GuvenliDepo {
  kullanilabilirMi(): Promise<boolean>;
  sifrele(metin: string): Promise<Buffer>; // kullanılamıyorsa GuvenliDepoHatasi
  coz(veri: Buffer): Promise<{ metin: string; yenidenSifrele: boolean }>;
}
export function guvenliDepoOlustur(altyapi: GuvenliDepoAltyapisi): GuvenliDepo;
```

Hata mesajına ve günlüğe açık metin ya da şifreli veri YAZILMAZ. Tüketicisi Y6-5 (`cekirdek/sirlar`); sarmalayıcının
gerçek Windows deposuyla birlikte ölçümü o karttadır. Y6-3 gerçek API sözleşmesini ayrıca ölçer (P4).

**A6 — Köprü sözleşmesi (P2):**

```ts
// packages/shared/src/masaustu-kopru.d.ts
export interface PdfKaydetIstegi { onerilenAd: string }
export type KaydetSonucu = { durum: 'kaydedildi' } | { durum: 'vazgecildi' } | { durum: 'hata' };
export interface IlkadimKoprusu {
  readonly surum: string;
  pdfKaydet(istek: PdfKaydetIstegi): Promise<KaydetSonucu>;
}
declare global {
  interface Window { ilkadim?: IlkadimKoprusu }
}

// apps/desktop/src/ana/kopru-kanallari.ts
export const KANALLAR = { pdfKaydet: 'ilkadim:pdf-kaydet' } as const;
```

Preload (`src/onyukleme/onyukleme.cts`): `contextBridge.exposeInMainWorld('ilkadim', …)` ile yalnız bu iki üyeyi
açar. `surum` süreç argümanlarındaki `--ilkadim-surum=` değeridir. `pdfKaydet` `ipcRenderer.invoke(kanal, {
onerilenAd: String(…) })` çağırır; `ipcRenderer` nesnesi sayfaya AÇILMAZ. Dosyada tek `require` vardır:
`require('electron')`. Sonraki kartlar (Y6-4 … Y6-7) bu sözleşmeye alan ekler.

**A7 — Test altyapısı (P2):** `apps/desktop/tests/e2e/yardimci/uygulama.ts`

```ts
export interface AcikUygulama {
  uygulama: ElectronApplication;
  sayfa: Page; // ilk pencere
  veriKoku: string;
  kapat(): Promise<void>; // 4 sn içinde kapanmazsa süreci öldürür; kendi açtığı veri kökünü siler
}
export function uygulamayiAc(secenek?: { veriKoku?: string; argumanlar?: string[] }): Promise<AcikUygulama>;
export function ikinciOrnegiBaslat(veriKoku: string): Promise<{ cikisKodu: number | null }>; // en çok 15 sn bekler
export function taklitKur(uygulama: ElectronApplication, ayar: { kaydetYolu: string | null; mesajKutusuSecimi: number }): Promise<void>;
export function taklitKaydi(uygulama: ElectronApplication): Promise<{
  disAcilan: string[];
  mesajKutulari: Array<{ message: string; detail: string; buttons: string[] }>;
  kaydetPencereleri: Array<{ title: string; defaultPath: string }>;
}>;
```

- `uygulamayiAc`: `node_modules/electron/dist/electron.exe` + `apps/desktop` kökü; ortamdan `ELECTRON_RUN_AS_NODE`
  silinir; `ILKADIM_VERI` verilmemişse `os.tmpdir()` altında `ilkadim-e2e-` önekli yeni klasördür (ASCII değilse açık
  mesajla düşer). `apps/web/dist/index.html` ya da `dist/ana/giris.js` yoksa açık mesajla düşer (test ATLANMAZ).
- `taklitKur`: `dialog.showSaveDialogSync`, `dialog.showMessageBoxSync`, `dialog.showMessageBox`,
  `dialog.showErrorBox` ve `shell.openExternal` özelliklerini değiştirir; çağrıları ana süreçte tutulan bir kayda
  yazar. Kayıt ürün kodunda DEĞİL, testin `evaluate` çağrısıyla kurulur.
- Spec kuralları (P3 ve P4 uyar): her spec dosyası kendi uygulamasını ve veri kökünü açar · gerçek
  `window.print()` ASLA çağrılmaz · gezintiyi ya da yeni pencereyi tetikleyen tıklama sayfa betiğinden yapılır
  (`sayfa.evaluate(() => el.click())`) · `afterEach` içinde `kapat()` · sabit bekleme en çok 2 sn, gerisi koşul
  beklemesi · e-posta adresi gibi kişisel değer test çıktısına yazılmaz (yalnız önek / şema karşılaştırılır).
- `playwright.config.ts`: `testDir` `tests/e2e`, `workers: 1`, `timeout` 60 000, `reporter` `list`, `outputDir`
  `.bin/e2e-cikti`. `package.json` betiği: `"e2e": "npm run derle && playwright test"`.
- Tip denetimi: `tests/e2e/tsconfig.json` (kök ayarı genişletir, `lib`e `DOM` ekler); kök `tsconfig.json`
  `tests/e2e`yi dışlar ve `playwright.config.ts`i içerir; `typecheck` betiği iki denetimi art arda koşar
  (`tsc --noEmit && tsc --noEmit -p tests/e2e/tsconfig.json`).

**A8 — Köprülerin kabuğa bağlanması (P3 bırakır, P4 doldurur):** `src/ana/kopruler/bagla.ts`

```ts
export function kopruleriBagla(baglam: { gunluk: Gunluk }): void;
```

P3 `giris.ts`te, `app.whenReady()` sonrasında ve İLK pencere yaratılmadan önce şu tek satırlık yorumu bırakır:
`// Köprüler burada bağlanır (Y6-3 P4).` P4 yalnız bu satırı `kopruleriBagla({ gunluk });` çağrısıyla değiştirir ve
ithal satırını ekler; `giris.ts`te başka satır değişmez. `kopruleriBagla` pencereleri `web-contents-created`
olayıyla, indirmeyi `session.defaultSession` üstünden kendisi yakalar.

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir; scratchpad serbest. Commit, dal değişimi, push, `npm
  install`, `npm run build` (web), `supabase db reset`, `electron-builder` ve `graphify update` KOŞMA. Alt ajan ya da
  yeni oturum başlatma.
- `apps/desktop` kuralları (Y6-1 kartı G1): TypeScript, göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`,
  kurucu parametre özelliği yok; yeni npm paketi yok (12 paket kilitli). Electron yalnız `node arac/electron-kos.ts`
  ya da test yardımcısıyla açılır; paketlenmiş `IlkAdim.exe` ASLA çalıştırılmaz.
- Önce test: her davranış için test önce KIRMIZI görülür, sonra geçirilir; raporda kırmızı çıktının özeti yer alır.
- Arayüzde ya da iletişim kutusunda görünen her metin `ANA_MESAJLAR`dan gelir. Yoruma satır numarası yazılmaz (simge
  adı yazılır). Şifre, anahtar, jeton, e-posta adresi gibi değerler hiçbir çıktıya yazılmaz.
- Açtığın her Electron sürecini kapat; koşu sonunda `tasklist` ile `electron.exe` kalmadığını göster.
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve hedefli `npx vitest run <dosya>` koş. `tsc`
  başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Rapor: değişen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti · kırmızı görülen
  testler · karttan sapma (varsa, gerekçesiyle) · kapsam dışı bulgular.

## P1 — Kurallar ve temel modüller (Opus 5.5, efor `high`; Evre A)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/cekirdek/yollar.ts` · `apps/desktop/tests/yollar.test.ts` | değişir | A1 |
| `apps/desktop/src/cekirdek/gunluk.ts` · `apps/desktop/tests/gunluk.test.ts` | yeni | A2 |
| `apps/desktop/src/mesajlar/ana.ts` · `apps/desktop/tests/mesajlar.test.ts` | yeni | A3 |
| `apps/desktop/src/ana/kurallar/sema.ts` · `icerik-guvenligi.ts` · `erisim.ts` · `pencere.ts` | yeni | A4 |
| `apps/desktop/tests/kural-sema.test.ts` · `kural-icerik-guvenligi.test.ts` · `kural-erisim.test.ts` · `kural-pencere.test.ts` | yeni | A4 |
| `apps/desktop/src/ana/guvenli-depo.ts` · `apps/desktop/tests/guvenli-depo.test.ts` | yeni | A5 |

**Kabul ölçütleri** (komutlar `apps/desktop` içinde):

| # | Komut | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/yollar.test.ts` | geçer; paketsiz `webDizini` `<depo>\apps\web\dist` ile, paketli `<kaynakKoku>\web` ile biter; eski testlerin hiçbiri silinmedi |
| 2 | `npx vitest run tests/gunluk.test.ts` | geçer; şunlar ayrı testtir: satır biçimi · döndürme (küçük `azamiBayt` ile 5 dosyadan fazlası kalmaz, en eski silinir) · gizleme (iç içe nesnede ve dizide; on iki anahtar adının her biri) · `Error` serileştirme · döngüsel başvuru · 2 000 karakter kesmesi · yazılamayan klasörde hata fırlatmama |
| 3 | `npx vitest run tests/mesajlar.test.ts` | geçer; A3'teki her metin birebir; hiçbir değer boş değil |
| 4 | `npx vitest run tests/kural-sema.test.ts` | geçer; kaçış tablosu en az şu girdileri içerir ve hepsi `yok` verir: `app://ilkadim/../package.json`, `/..%2f..%2fpackage.json`, `/%2e%2e/%2e%2e/x`, `/..%5c..%5cx`, `/C:/Windows/win.ini`, `/index.html::$DATA`, `/a%00b`, `/%E0%A4%A` (bozuk kaçış), `app://baska/index.html`, `https://ilkadim/index.html`, `/_headers`, `/_redirects`; olumlu satırlar: `/` → `index.html` · var olan `/assets/x.js` → `text/javascript; charset=utf-8` · `/children/123` → `index.html` (`html: true`) · olmayan `/assets/yok.js` → `yok` |
| 5 | `npx vitest run tests/kural-icerik-guvenligi.test.ts` | geçer; boş listede A4'teki metin BİREBİR; bir kökenle üç yönergeye eklenir; geçersiz köken (yol, sorgu, `;`, boşluk, tırnak) hata fırlatır; çıktıda `unsafe-eval` ve `upgrade-insecure-requests` yok |
| 6 | `npx vitest run tests/kural-erisim.test.ts` | geçer; `baglantiKarari` tablosu en az: `app://ilkadim/x` uygulama · `https://ornek.test/a` dis · `mailto:a@ornek.test` dis · `http://127.0.0.1:54321/x`, `file:///C:/x`, `javascript:alert(1)`, `data:text/html,x`, `blob:app://ilkadim/1`, `app://baska/x`, `\\\\sunucu\\pay`, `ms-msdt:x`, kullanıcı adı taşıyan https, 2 049 karakterlik https, boş dize → engel. `izinKarari` yalnız bir izin için `true` (en az 8 başka izin adı `false`). `agIstegiKarari`, `indirmeKaynagiUygunMu`, `gonderenUygunMu` ve `pdfAdiniTemizle` (ayrılmış adlar, Türkçe harf, 100 karakter sınırı, dize olmayan girdi) ayrı testlerde |
| 7 | `npx vitest run tests/kural-pencere.test.ts` | geçer; `paketli: true` → `devTools: false`, `paketli: false` → `true`; her iki kipte `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, `webviewTag: false` |
| 8 | `npx vitest run tests/guvenli-depo.test.ts` | geçer; sahte altyapıyla gidiş-dönüş · kullanılamıyorsa `GuvenliDepoHatasi` · altyapı hatasında fırlatılan mesaj açık metni içermez · `yenidenSifrele` aktarılır |
| 9 | `grep -rnE "from 'electron'" src/cekirdek src/mesajlar src/ana/kurallar src/ana/guvenli-depo.ts \| grep -v "import type"` | çıktı yok |
| 10 | `npm run typecheck` · `npm run lint` | 0 hata (P2'nin yarım dosyasından gelen hata ayrı raporlanır) |

## P2 — Sözleşme, preload, paketleme ayarı, test altyapısı, bekçiler (Opus 5.5, efor `medium`; Evre A)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `packages/shared/src/masaustu-kopru.d.ts` | yeni | A6 |
| `apps/desktop/src/ana/kopru-kanallari.ts` · `apps/desktop/src/onyukleme/onyukleme.cts` | yeni | A6 |
| `apps/desktop/electron-builder.yml` | yeni | G13: `appId` `tr.ilkadim.masaustu`, `productName` `IlkAdim`, `directories.output` `.bin/paket`, `electronDist` `node_modules/electron/dist`, `files` (`dist/**`, `package.json`), `asar: true`, `npmRebuild: false`, `win.target` `dir`, `win.signAndEditExecutable: false`, `electronFuses` yedi değer |
| `apps/desktop/playwright.config.ts` · `apps/desktop/tests/e2e/tsconfig.json` · `apps/desktop/tests/e2e/yardimci/uygulama.ts` · `apps/desktop/tests/e2e/altyapi.spec.ts` | yeni | A7 |
| `apps/desktop/package.json` | değişir | yalnız `e2e` betiği eklenir ve `typecheck` betiği A7'deki gibi olur; bağımlılıklar DEĞİŞMEZ |
| `apps/desktop/tsconfig.json` | değişir | `tests/e2e` dışlanır, `playwright.config.ts` içerilir |
| `apps/desktop/eslint.config.js` | değişir | yalnız `src/onyukleme/**/*.cts` için `@typescript-eslint/no-require-imports` kapatılır |
| `apps/desktop/tests/sigorta-bekcisi.test.ts` · `apps/desktop/tests/ana-bekcisi.test.ts` | yeni | aşağıda |

**Bekçiler:** `sigorta-bekcisi` `electron-builder.yml`ı satır satır okur (YAML paketi yok) ve yedi sigortanın değerini
tek tek ölçer; biri eksik ya da farklıysa düşer. `ana-bekcisi` `src/` ağacını tarar; kuralların her biri metin alan
saf işlevdir ve örnek metinle KIRMIZI görülür:

| Kural | Ölçtüğü |
|---|---|
| B1 | `src/cekirdek`, `src/mesajlar`, `src/ana/kurallar` ve `src/ana/guvenli-depo.ts` `electron`ı çalışma zamanında ithal etmez (`import type` serbest) |
| B2 | `src/ana` ve `src/onyukleme` altında `process.env` yalnız `giris.ts`te geçer; `src` ağacında `ILKADIM_VERI` dışında `ILKADIM_` önekli ad geçmez (G6) |
| B3 | `src/ana` altında `message:`, `detail:`, `title:`, `buttons:` ve `showErrorBox(` geçen satırda tırnaklı düz metin yok (metin `ANA_MESAJLAR`dan) |
| B4 | preload kaynağındaki `'ilkadim:…'` dizeleri `KANALLAR` değerleriyle birebir aynı küme; preload'da tek `require(` var ve `require('electron')` |
| B5 | `src` ağacında `nodeIntegration: true`, `sandbox: false`, `contextIsolation: false`, `webSecurity: false`, `allowRunningInsecureContent`, `openDevTools(` geçmez |
| Kör tarama | `src/ana` ağacı özyinelemeli taranır (sonradan gelen `src/ana/kopruler` kendiliğinden girer); `src/ana`, `src/cekirdek` ya da `src/onyukleme` altında taranan dosya sayısı 0 ise düşer |

**Kabul ölçütleri** (komutlar `apps/desktop` içinde, aksi yazılmadıkça):

| # | Komut | Beklenen |
|---|---|---|
| 1 | `npm run derle` | 0 hata; `dist/onyukleme/onyukleme.cjs` ve `dist/ana/kopru-kanallari.js` var |
| 2 | `grep -c "require(" dist/onyukleme/onyukleme.cjs` · `grep -c "exposeInMainWorld('ilkadim'" dist/onyukleme/onyukleme.cjs` | `1` · `1` |
| 3 | preload'un scratchpad'deki küçük bir Electron betiğiyle sınanması (depoya girmez) | kum havuzlu pencerede `window.ilkadim.surum` verilen değeri döndürür, `typeof window.ilkadim.pdfKaydet === 'function'`, sayfada `require` ve `process` tanımsız; betik ve çıktısı raporda |
| 4 | `npx vitest run tests/sigorta-bekcisi.test.ts tests/ana-bekcisi.test.ts` | geçer; her kuralın kırmızı örneği testte |
| 5 | `npm run e2e -- tests/e2e/altyapi.spec.ts` | geçer: uygulama açılır, 1 pencere vardır, `kapat()` sonrası süreç bitmiştir ve geçici veri kökü silinmiştir; `ikinciOrnegiBaslat` bir çıkış kodu döndürür; `taklitKur` sonrası testin `evaluate` içinden yaptığı `shell.openExternal('https://ornek.invalid/')` çağrısı `disAcilan`a düşer ve tarayıcı AÇILMAZ (bugünkü geçici `giris.ts` ile) |
| 6 | `npm run typecheck` · `npm run lint` | 0 hata (P1'in yarım dosyasından gelen hata ayrı raporlanır) |
| 7 | `apps/web` içinde `npx tsc --noEmit` | 0 hata (`.d.ts` web tip denetimine girer) |
| 8 | `git status --short apps/desktop/package-lock.json apps/web` | çıktı yok |
| 9 | `tasklist //FI "IMAGENAME eq electron.exe"` | çalışan süreç yok |

## P3 — Kabuk (Opus 5.5, efor `high`; Evre B)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/ana/giris.ts` | yeniden yazılır | açılış sırası (aşağıda) |
| `apps/desktop/src/ana/uygulama-semasi.ts` | yeni | `app` şemasının kaydı (`standard`, `secure`, `supportFetchAPI`, `corsEnabled`, `stream`) ve `protocol.handle`: `semaYolunuCoz` + HTML yanıtına içerik güvenlik başlığı; yalnız `GET` / `HEAD` |
| `apps/desktop/src/ana/oturum-kurallari.ts` | yeni | izin işleyicileri (`izinKarari`), istek süzgeci (`agIstegiKarari`), `will-attach-webview` engeli |
| `apps/desktop/src/ana/pencere.ts` | yeni | ana pencere, en küçük boyut, `web-contents-created` ile her pencereye gezinti ve yeni pencere kuralı (`baglantiKarari`), dış bağlantı (`shell.openExternal`) |
| `apps/desktop/tests/e2e/kabuk.spec.ts` | yeni | kabul satırları |

P1 ve P2'nin dosyaları yalnız OKUNUR; değişiklik gerekiyorsa dur ve lidere sor.

**`giris.ts` açılış sırası (bağlayıcı):**

1. `yollariCoz({ paketli: app.isPackaged, kaynakKoku, ortam: process.env })` — `kaynakKoku` paketli kipte
   `process.resourcesPath`, paketsiz kipte `apps/desktop` klasörü. `VeriKokuHatasi` → stderr `ILKADIM_VERI_YOK`, çıkış 3.
2. `app.setPath('userData', <veriKoku>\electron)` ve şema kaydı — ikisi de `ready` olayından ÖNCE.
3. `app.requestSingleInstanceLock()`; kilit alınamazsa hiçbir şey yazmadan `app.exit(0)`. Kilidi alan örnek
   `second-instance` olayında ana penceresini (yoksa açık herhangi bir pencereyi) küçültülmüşse geri getirir ve öne alır.
4. Günlük açılır (`yollar.gunlukDizini`); `acilis` olayı sürüm ve `paketli` değeriyle yazılır. Yakalanmamış hata ve
   reddedilen söz için G12.
5. `Menu.setApplicationMenu(null)`.
6. `ready` sonrası: `baslangicDenetimi` `arayuz-yok` ise günlük + (`--duman` ise stderr `ILKADIM_WEB_YOK`, değilse
   `hata.arayuzYok` kutusu) + çıkış 4. Sonra oturum kuralları, şema işleyicisi, A8 yorum satırı, ana pencere,
   `app://ilkadim/` yüklenir; pencere `ready-to-show` olayında gösterilir.
7. `window-all-closed` → `app.quit()`.
8. `--duman` sözleşmesi korunur: ana pencere `did-finish-load` → stdout
   `DUMAN_OK electron=<…> chrome=<…> node=<…>`, çıkış 0 · `did-fail-load` → `DUMAN_YUKLEME_HATASI <kod>`, çıkış 1 ·
   60 sn → `DUMAN_ZAMAN_ASIMI`, çıkış 2.

Günlük olayları (G14): `acilis`, `ikinci-ornek`, `ag-engellendi` (yalnız köken; aynı köken bir çalışmada bir kez),
`baglanti-engellendi` (yalnız şema), `dis-baglanti` (yalnız şema), `izin-reddedildi` (izin adı), `beklenmeyen-hata`.
En küçük boyut: pencere çerçevesinin payı ölçülüp `setMinimumSize` ile İÇERİK 1 024 × 640'ın altına inmeyecek biçimde
ayarlanır; çocuk pencereler `pencereSecenekleri` ile ve aynı en küçük boyutla açılır, onlar da `ready-to-show`
olayında gösterilir.

**Kabul ölçütleri** — `npm run e2e -- tests/e2e/kabuk.spec.ts` geçer; her satır ayrı testtir:

| # | Test | Beklenen |
|---|---|---|
| 1 | açılış | adres `app://ilkadim/login`; "Giriş Yap" düğmesi görünür; konsol hatası 0, sayfa hatası 0 |
| 2 | yenileme ve derin yol | `/login`de yenileme sonrası adres aynı; `app://ilkadim/olmayan/derin/yol` `index.html` ile açılır; `fetch('/assets/yok.js')` 404; `fetch('/..%2f..%2fpackage.json')` 404; `fetch('/_headers')` 404 |
| 3 | içerik güvenliği | `fetch(location.href)` yanıt başlığı `icerikGuvenligiBasligi({ apiKokenleri: [] })` ile BİREBİR; sayfada `eval('1')` hata fırlatır |
| 4 | köprü ve yalıtım | `window.ilkadim.surum` `package.json` sürümüne eşit; sayfada `typeof require` ve `typeof process` `'undefined'` |
| 5 | pencere | `Menu.getApplicationMenu()` `null`; `setSize(400, 300)` sonrası `getContentSize()` genişlik ≥ 1 024 ve yükseklik ≥ 640; `getLastWebPreferences()` → `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false` |
| 6 | başlık | sayfada `document.title = 'Deneme Başlığı'` sonrası `getTitle()` aynı |
| 7 | izinler | `navigator.clipboard.writeText('x')` başarılı; `Notification.requestPermission()` `'denied'`; `navigator.permissions.query({ name: 'geolocation' })` `'denied'` |
| 8 | ağ | ana süreçte yeni gizli pencereyle `loadURL('http://127.0.0.1:1/')` `ERR_BLOCKED_BY_CLIENT` ile reddedilir; günlük dosyasında `ag-engellendi` satırı var |
| 9 | uygulama içi yeni pencere | sayfaya eklenen `target="_blank"` + `/hukuki/aydinlatma` bağlantısı ikinci pencere açar; adresi `app://ilkadim/hukuki/aydinlatma`; `sandbox: true`; içeriği küçültülünce ≥ 1 024 × 640 |
| 10 | dış bağlantılar | `taklitKur` ile: https `target="_blank"` → `disAcilan`da 1 kayıt, pencere sayısı 1 · `window.open('https://…')` → 1 kayıt daha · `window.open('http://127.0.0.1:54321/x')` ve `window.open('file:///C:/Windows/win.ini')` → kayıt YOK, pencere YOK, günlükte `baglanti-engellendi` · giriş ekranındaki GERÇEK `mailto:` bağlantısı → `mailto:` ile başlayan 1 kayıt, adres `app://ilkadim/login`de kalır |
| 11 | dış gezinti | `location.href = 'https://ornek.invalid/x'` sonrası adres değişmez; `disAcilan`da kayıt var (ayrı testte, kendi uygulamasıyla) |
| 12 | tek örnek | pencere küçültülür; `ikinciOrnegiBaslat(veriKoku)` çıkış kodu 0; ilk uygulamada pencere sayısı 1 ve `isMinimized()` `false`; günlükte `ikinci-ornek` |
| 13 | kalıcı depo | `localStorage` değeri uygulama kapatılıp AYNI veri köküyle yeniden açılınca duruyor |
| 14 | günlük | `<veriKoku>\gunluk\ilkadim.log` var; her satır geçerli JSON; `acilis` satırı var; dosyada `@` karakteri yok |

Ek komutlar: `ILKADIM_VERI=<boş ASCII klasör> npm run duman` → `DUMAN_OK …`, çıkış 0 · `ILKADIM_VERI` verilmeden
`node arac/electron-kos.ts . --duman` → stderr `ILKADIM_VERI_YOK`, çıkış 3 · `npx vitest run tests/ana-bekcisi.test.ts`
geçer · `npm run e2e -- tests/e2e/altyapi.spec.ts` hâlâ geçer · `npm run typecheck`, `npm run lint` 0 hata ·
`git diff --stat` yalnız bu paketin dosyalarını gösterir · `tasklist` `electron.exe` göstermez.

## P4 — Köprüler (Opus 5.5, efor `high`; Evre C)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/ana/kopruler/bagla.ts` | yeni | A8 |
| `apps/desktop/src/ana/kopruler/kapatma-onayi.ts` | yeni | `will-prevent-unload` → `dialog.showMessageBoxSync` (uyarı; düğmeler `kal`, `cik`; varsayılan ve iptal `kal`); yalnız `cik` seçilince `preventDefault()` |
| `apps/desktop/src/ana/kopruler/indirme.ts` | yeni | `will-download`: kaynak `indirmeKaynagiUygunMu` değilse iptal + günlük; `dialog.showSaveDialogSync` (başlık `kaydet.baslik`, varsayılan yol İndirilenler klasörü + dosya adı); vazgeçilirse `item.cancel()`; seçilirse AYNI olay işleyicisinde `item.setSavePath`; `interrupted` → günlük + `kaydet.basarisiz` kutusu |
| `apps/desktop/src/ana/kopruler/pdf.ts` | yeni | `ipcMain.handle(KANALLAR.pdfKaydet, …)`: `gonderenUygunMu` değilse reddeder; `pdfAdiniTemizle`; kayıt penceresi (`kaydet.pdfBaslik`, süzgeç `kaydet.pdfSuzgeci`); `printToPDF({ pageSize: 'A4', printBackground: true })`; dosyaya yazar; `KaydetSonucu` döndürür, hata fırlatmaz |
| `apps/desktop/src/ana/giris.ts` | değişir | YALNIZ A8'deki yorum satırı çağrıyla değişir + ithal satırı |
| `apps/desktop/tests/e2e/kopruler.spec.ts` | yeni | kabul satırları |

Günlük olayları (G14): `indirme` (uzantı, bayt, durum), `indirme-engellendi` (şema), `pdf-kaydet` (durum, bayt),
`kapatma-onayi` (seçim). Dosya adı, klasör yolu ve sayfa adresi günlüğe YAZILMAZ.

**Kabul ölçütleri** — `npm run e2e -- tests/e2e/kopruler.spec.ts` geçer; her satır ayrı testtir:

| # | Test | Beklenen |
|---|---|---|
| 1 | kapatma onayı — kal | sayfaya `beforeunload` dinleyicisi + bir işaret değişkeni eklenir, sayfaya bir kez tıklanır; seçim 0 iken ana süreçten `webContents.reload()` → işaret değişkeni DURUR; `mesajKutulari`nda 1 kayıt: `message`, `detail`, `buttons` `ANA_MESAJLAR.kapatmaOnayi` ile birebir |
| 2 | kapatma onayı — çık | seçim 1 iken yeniden yükleme sonrası işaret değişkeni YOK |
| 3 | pencereyi kapatma | dinleyici varken `pencere.close()`: seçim 0 → pencere açık kalır; seçim 1 → pencere kapanır |
| 4 | dinleyici yokken | yeniden yükleme ve kapatma `mesajKutulari`na kayıt düşürmez |
| 5 | indirme | `lib/indir.ts` kalıbıyla (blob + `download="Öğrenci Listesi.txt"` + hemen `revokeObjectURL`) indirme: seçilen yolda dosya oluşur, baytları kaynağa eşit; `kaydetPencereleri[0].title` `kaydet.baslik`; `defaultPath` `Öğrenci Listesi.txt` ile biter |
| 6 | indirmeden vazgeçme | `kaydetYolu: null` → dosya oluşmaz, `mesajKutulari` boş, sayfa yanıt verir (`sayfa.evaluate(() => 1 + 1)` 2) |
| 7 | indirme başarısız | kayıt yolu olarak VAR OLAN bir klasör verilir → `mesajKutulari`nda `kaydet.basarisiz`; günlükte `indirme` satırında `durum` `interrupted`; sayfa yanıt verir |
| 8 | PDF | `window.ilkadim.pdfKaydet({ onerilenAd: 'Sınıf Listesi 3/A' })` → `{ durum: 'kaydedildi' }`; dosya `%PDF-` ile başlar; `pdf-lib` ile okunan ilk sayfa 595 × 842 punto (± 1); `defaultPath` `Sınıf Listesi 3-A.pdf` ile biter |
| 9 | PDF'ten vazgeçme | `kaydetYolu: null` → `{ durum: 'vazgecildi' }`, dosya yok |
| 10 | PDF yazılamıyor | kayıt yolu VAR OLAN bir klasör → `{ durum: 'hata' }`, günlükte `pdf-kaydet` hata satırı, uygulama açık |
| 11 | güvenli depo sözleşmesi | ana süreçte `safeStorage.isAsyncEncryptionAvailable()` `true`; `encryptStringAsync` → `decryptStringAsync` gidiş-dönüşü `{ result, shouldReEncrypt }` biçiminde ve `result` özgün metne eşit; şifreli veri özgün metni içermez (metin sır DEĞİL, sabit bir deneme dizesidir) |
| 12 | günlük temizliği | koşu sonunda günlük dosyasında `Öğrenci`, `Sınıf Listesi`, `ilkadim-e2e-` ve `@` geçmez |

Ek komutlar: `npx vitest run tests/ana-bekcisi.test.ts` geçer (B3 `src/ana/kopruler`i de tarar) · `npm run e2e`
(üç spec dosyası birlikte) geçer · `ILKADIM_VERI=<boş ASCII klasör> npm run duman` → `DUMAN_OK …` ·
`npm run typecheck`, `npm run lint` 0 hata · `git diff apps/desktop/src/ana/giris.ts` Evre B sonundaki hâle göre
yalnız iki satır gösterir (ithal + çağrı) · `tasklist` `electron.exe` göstermez.

## Köprü bayrakları (denemedeki 12 bayrağın ürün kodundaki karşılığı)

| Bayrak | Ürün testi |
|---|---|
| `appScheme` | P3 1, 2 |
| `localStorage` | P3 13 |
| `fetch` | olumsuz yarı P3 3 ve 8; olumlu yarı (API + CORS) Y6-4 (G9) |
| `title` | P3 6 |
| `pdfA4` · `pdfLetterDefault` | P4 8 (ürün işlevi her zaman A4 üretir) |
| `willDownload` | P4 5, 6, 7 |
| `externalLink` | P3 10 |
| `externalNavigate` | P3 11 |
| `safeStorage` | P1 8 (sarmalayıcı) + P4 11 (gerçek API) |
| `visibility` | Y7 (G15) |
| `willPreventUnload` | P4 1 … 4 |

## Review Focus (bu koşunun en olası beş kırılma noktası; her birinin testi sahibi pakette)

1. **İkinci örnek** (aşama planı Review Focus 4): aynı veri köküyle ikinci başlatma ikinci pencere açmaz, veri
   kökündeki Electron klasörüne yazmaz, ilk pencereyi öne getirir. Test: P3 12.
2. **Yol kaçışı:** `app://` işleyicisi hiçbir girdide `webDizini` dışından dosya vermez. Test: P1 4 (tablo), P3 2.
3. **Kapatma onayının bütün yolları:** yenileme, pencereyi kapatma, dinleyici yokken sessizlik; "Sayfada kal"
   sayfadaki durumu korur. Test: P4 1 … 4.
4. **İndirme ve PDF kenar durumları:** vazgeçme, yazılamayan hedef, Türkçe ve geçersiz karakterli dosya adı; hiçbirinde
   uygulama kilitlenmez ya da sessizce veri kaybetmez. Test: P1 6, P4 5 … 10.
5. **Sahte yeşil / çift kip** (aşama planı Review Focus 5): testler paketsiz kipte koşar. Paketli kipe özgü dallar saf
   işlevde `paketli: true` ile (P1 7), sigortalar gerçek paket çıktısında (lider adımı), test kapısının yokluğu
   bekçide (P2 B2, B5) ölçülür; test yardımcısı eksik derlemede ATLAMAZ, düşer (P2 5).

## Lider adımları

1. **Evre A:** P1 ve P2 oturumları açılır (model ve efor `get_session` ile doğrulanır). Bitince lider: `git diff
   --name-only` ile sahiplik · iki paketin kabul tablolarını tek tek koşar · `npm run typecheck`, `npm run lint`,
   `npx vitest run` (dosya sayısı 25) · `apps/web` `npx tsc --noEmit`.
2. **Evre B:** önce lider `apps/web` içinde `npm run build` koşar (taze `dist`). P3 oturumu açılır. Bitince lider P3
   kabul tablosunu koşar; `giris.ts`in Evre B sonu kopyasını scratchpad'e alır.
3. **Evre C:** P4 oturumu açılır. Bitince lider P4 kabul tablosunu ve `giris.ts` farkını ölçer.
4. **Kapanış kapıları (lider koşar):** `apps/desktop`: `npm run typecheck` · `npm run lint` · `npx vitest run` (25
   dosya; test sayısı 186'dan büyük, kesin sayı kayda) · `npm run e2e` · `npm run duman`. Sigorta ölçümü:
   `npx --no-install electron-builder --dir -c electron-builder.yml` → `npx --no-install electron-fuses read --app
   .bin/paket/win-unpacked/IlkAdim.exe` çıktısı Kanıt satırındaki yedi değerle aynı; program ÇALIŞTIRILMAZ, çıktı
   klasörü ölçümden sonra silinir. `apps/web`: `npx tsc --noEmit` · `npx vitest run` (398 dosya; üç bekçi masaüstü
   kaynağını tarar) · `npm run build` · `npm run lint`. Depo: `node .claude/araclar/satir-atif-tara.js --ozet` ve
   `--belgeler --ozet` işaretsiz 0 · `git status` yalnız bu kartın dosyaları · `tasklist` `electron.exe` göstermez ·
   `C:\ProgramData\IlkAdim` YOK · `graphify update .`.
5. **Kayıt:** kartın "Koşu kaydı" · aşama planı Y6-3 satırı ✅ + "Y6-3'te ölçülenler" (G9 fetch devri, G13
   `runAsNode`, G15 `visibility` bayrağı Y7'ye, K1 gerçek ekran turu Y6-4'e, K2 dosya adresleri Y7'ye, `default_app.asar` Y6-8'e) · hafıza. Sonra 5
   satırlık özet; commit yalnız kullanıcının açık onayıyla.

Aynı paket iki geri gönderimde kabul ölçütünü karşılamazsa lider durur ve durumu kanıtıyla kullanıcıya taşır.

## YAPILMAYANLAR

- `apps/web/src`, `supabase/`, `spike/` ve `.claude/` değişmez (deneme dosyaları yalnız okunur).
- Ağ geçidi, veritabanının açılışa bağlanması, açılış / kapanış sırası, `lib/masaustu.ts` ve `lib/supabase.ts` dikişi
  (Y6-4) · ilk açılış sihirbazı ve sırların saklanması (Y6-5) · kilit (Y6-6) · disk şifrelemesi (Y6-7).
- Ekranların `pdfKaydet` köprüsüne bağlanması, dosya saklama adreslerinin açılması, Sahne Modu penceresi, `visibility`
  bayrağı ve `CalculateNativeWinOcclusion` kararı, giriş ekranının sökümü, tanılama paketi (Y7).
- Kurucu, simge, ek kaynaklar (`web`, `taklit`, `goc`, ikililer), imzalama, güncelleme (Y6-8 / Y8); pencere başlığındaki
  "PORTAL" adının değişmesi (Y10).
- Yeni npm paketi, `package-lock.json` değişikliği, CI değişikliği, belge (`teknik-mimari.md`, `README.md`).
- Aşama planının "Güvenlik girdileri" bölümündeki üç madde bu koşunun işi DEĞİLDİR (Y6-4 P1 ve Y6-5 P1).

## Koşu kaydı

**Koşu 2026-12-08'de bitti; geri gönderim YOK.** Dört paket de kabul tablosunu ilk gönderimde karşıladı; lider her
evrenin sonunda değişiklikleri okudu ve kabul komutlarını kendisi koştu.

**Oturumlar** (hepsi `claude-opus-5-5`, `get_session` ile doğrulandı): P1 `y6-3-p1-kurallar` (`high`) ∥ P2
`y6-3-p2-altyapi` (`medium`) → P3 `y6-3-p3-kabuk` (`high`) → P4 `y6-3-p4-kopruler` (`high`). Uzaktan kumanda
kısıtı: P3 ve P4 oturumları ancak kullanıcının yeni mesajıyla başlayan turda açılabildi (iki kez "Başlat" istendi).
P4'ün ilk açılış denemesini otomatik izin denetçisi "gözetimi zayıflatma" gerekçesiyle reddetti; brief, içeriği
değişmeden (G14 kuralının yalnız ürünün günlük dosyası için olduğu, işçi raporunun eksiksiz olacağı açıkça yazılarak)
yeniden gönderildi ve kabul edildi; durum kullanıcıya aynı turda bildirildi.

**Dosyalar (39):** değişen 6 — `apps/desktop/{eslint.config.js,package.json,tsconfig.json}`, `src/cekirdek/yollar.ts`,
`tests/yollar.test.ts`, `src/ana/giris.ts` (yeniden yazıldı) · yeni 33 — `packages/shared/src/masaustu-kopru.d.ts`;
`apps/desktop/{electron-builder.yml,playwright.config.ts}`; `src/cekirdek/gunluk.ts`, `src/mesajlar/ana.ts`,
`src/onyukleme/onyukleme.cts`, `src/ana/{guvenli-depo,kopru-kanallari,oturum-kurallari,pencere,uygulama-semasi}.ts`,
`src/ana/kurallar/{sema,erisim,icerik-guvenligi,pencere}.ts`, `src/ana/kopruler/{bagla,kapatma-onayi,indirme,pdf}.ts`;
`tests/{gunluk,mesajlar,kural-sema,kural-icerik-guvenligi,kural-erisim,kural-pencere,guvenli-depo,ana-bekcisi,sigorta-bekcisi}.test.ts`;
`tests/e2e/{tsconfig.json,altyapi.spec.ts,kabuk.spec.ts,kopruler.spec.ts}`, `tests/e2e/yardimci/uygulama.ts`.
`apps/web` ve `package-lock.json` değişmedi. `giris.ts`in Evre B sonu kopyasıyla Evre C sonu arasındaki fark tam iki
satır (ithal + `kopruleriBagla({ gunluk });`).

**Kapanış kapıları (lider koştu):**

| Kapı | Sonuç |
|---|---|
| `apps/desktop` `npm run typecheck` · `npm run lint` | 0 hata · 0 hata |
| `apps/desktop` `npx vitest run` | 25 dosya / 399 test (taban 16 / 186); ilk kapanış koşusunda 1 test düştü, ikinci koşuda 399 / 399 — aşağıda "Kapsam dışı bulgular" 1 |
| `apps/desktop` `npm run e2e` | 31 / 31 (altyapı 5 + kabuk 14 + köprüler 12), 20,5 sn |
| `apps/desktop` `npm run duman` · veri kökü verilmeden | `DUMAN_OK electron=45.6.1 chrome=156.0.8078.129 node=24.23.0`, çıkış 0 · stderr `ILKADIM_VERI_YOK`, çıkış 3 |
| Sigortalar (`electron-builder --dir` → `electron-fuses read`; program ÇALIŞTIRILMADI, `.bin/paket` silindi) | `RunAsNode` kapalı · `EnableCookieEncryption` açık · `EnableNodeOptionsEnvironmentVariable` kapalı · `EnableNodeCliInspectArguments` kapalı · `EnableEmbeddedAsarIntegrityValidation` açık · `OnlyLoadAppFromAsar` açık · `GrantFileProtocolExtraPrivileges` kapalı (yedisi Kanıt'la aynı). Ayarlanmayan `LoadBrowserProcessSpecificV8Snapshot` kapalı; aracın adını bilmediği bir sigorta daha "açık" okundu (Electron 45 varsayılanı; `@electron/fuses` 1.8.0 adını tanımıyor) |
| `apps/web` `npx tsc --noEmit` · `npx vitest run` · `npm run build` · `npm run lint` | 0 hata · 398 dosya / 7 205 test · başarılı · 0 hata |
| Satır atıf aracı `--ozet` · `--belgeler --ozet` | kod 218, işaretsiz 0 · belge 8 906, işaretsiz 0 |
| `tasklist` · `C:\ProgramData\IlkAdim` · `graphify update .` | `electron.exe` yok · klasör yok · grafik güncellendi |

**Kabul edilen sapmalar ve işçi kararları:**

- P1 karttan daha sıkı: `semaYolunuCoz` sonda nokta / boşluk taşıyan adı, 8.3 kısa adı (`~` + rakam), aygıt adlarını ve
  `_headers` / `_redirects` adlarını harf duyarsız reddeder (testte Windows ad normalleştirmesiyle gerçek bir kaçış
  yolu görüldü) · `agIstegiKarari` kullanıcı adı taşıyan adresi reddeder · `baglantiKarari` uzunluk sınırını
  normalleştirilmiş adrese de uygular, `dis` sonucunda normalleştirilmiş adresi, ayrıştırılamayan girdide `sema: ''`
  döndürür · `pdfAdiniTemizle` `.pdf` uzantısını düşürür (uzantıyı köprü ekler) · `GuvenliDepoHatasi` `cause` taşımaz.
- P1 süreç ihlali (kayda geçti, sonuç dosyalarını etkilemedi): beş taslak modül önce Bash heredoc ile yazılıp Write ile
  ezildi; bir test dosyasında `sed -i` kullanıldı. P3 ve P4 brief'lerine açık yasak olarak eklendi.
- P2: `ana-bekcisi` B2 kuralı `ILKADIM_VERI` yanında kabuk sözleşmesinin iki hata işaretine (`ILKADIM_VERI_YOK`,
  `ILKADIM_WEB_YOK`) izin verir (ortam değişkeni değil, stderr işareti) · `altyapi.spec.ts` karttaki üç ölçüme ek iki
  test taşır · taklit edilen kayıt penceresi vazgeçmede gerçek Electron gibi boş dize döndürür · preload eksik
  argümanı `"undefined"` metnine çevirir (tipli sözleşmede oluşmaz; `pdfAdiniTemizle` yine geçerli ad üretir).
- P3: beklenmeyen hata kutusunun başlığı `uygulamaAdi`; `hata.baslik` yalnız arayüz dosyaları bulunamadığında ·
  `--duman` koşusunda hata kutusu gösterilmez (açık kutu koşuyu askıda bırakırdı) · günlük olayı adı `arayuz-yok`
  (kart ad vermemişti) · dış program açılamazsa `dis-baglanti` uyarısı `durum: 'acilamadi'` ile · açılış testi konsol
  hatasını sayfayı bir kez yeniden yükleyerek ölçer · izin testi makinenin panosuna yazar ve önceki metni geri koyar.
- P4: uygun olmayan gönderenden gelen PDF çağrısı `{ durum: 'hata' }` döner ve günlüğe `reddedildi` düşer (e2e ile
  ölçülmedi; kural P1 testinde) · PDF yazma hatasında kullanıcıya kutu gösterilmez (ekrana bağlanması Y7) · indirme
  hata kutusu asenkron (sayfayı kilitlemez), kapatma onayı eşzamanlı · yazma hatasında günlüğe yalnız hata kodu gider.

**Ölçülmeyenler (açık kalemler):**

1. Review Focus 1'in "ikinci örnek veri kökündeki Electron klasörüne yazmaz" yarısı ölçülmedi: ikinci örnek günlüğü
   açmadan 0 ile çıkar, ama tarayıcı motorunun kilit denemesi sırasında klasöre dokunup dokunmadığına bakılmadı.
   Y6-4'ün yaşam döngüsü paketine girdi.
2. Sayfadan `target="_blank"` ile açılan ikinci uygulama penceresi, onu açan pencere kapanınca kendi kapanma olayı
   gelmeden kapanır (Electron'da `outlivesOpener` varsayılanı kapalı); ikinci pencerede kaydedilmemiş değişiklik
   varken onay sorulup sorulmadığı ölçülmedi. Bugün yeni pencerede açılan sayfalar yalnız hukuki metinlerdir (form
   yok). Karar (çocuk pencere açanla birlikte kapansın mı, `outlivesOpener: true` mu) Y6-4'ün gerçek ekran turuna
   (K1) bırakıldı.

**Kapsam dışı bulgular:**

1. `tests/surec-postgres.test.ts` "bayat postmaster.pid (ölü süreç numarası)" testi (Y6-2) tam koşuda bir kez düştü
   (`expected 'calisiyor' to be 'durmus'`), tek başına ve ikinci tam koşuda geçti. Olası neden: testin "ölü" saydığı
   süreç numarası, küme kopyalanırken paralel koşan başka bir test dosyasının PostgreSQL sürecine yeniden verildi;
   `pg_ctl status` o numarada yanıt veren bir PostgreSQL görünce "çalışıyor" der. Y6-3 bu dosyalara dokunmadı. Testin
   sağlamlaştırılması Y6-4 kartına girdi olarak yazıldı.
2. `webContents.getLastWebPreferences()` çalışma zamanında var, `electron.d.ts`te tanımlı değil; testlerde tip
   dönüştürmesiyle çağrılıyor.
