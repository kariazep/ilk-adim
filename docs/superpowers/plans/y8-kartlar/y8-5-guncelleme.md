# Y8-5 — Güncelleme

> **DURUM:** ONAYLI 2026-12-18 (kullanıcı: "Onaylıyorum" — K-Y8-23 = (a), K-Y8-24 = (a), K-Y8-25 = (a), plandan dört sapma dahil).
> **KAPANDI 2026-12-18** (kullanıcı: "Evet, commit at" — tek yerel commit, push Y8-7'ye dek yok). Ayrıntı "Koşu kaydı"nda.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.

**Goal:** Program yeni sürümü kendisi bulur ve arka planda indirir; kullanıcı "Güncelle ve yeniden başlat"a bastığında önce yedek
alınır, veritabanı düzgün kapatılır, sonra kurucu başlar. Yedek alınamazsa, indirilen dosya bozuksa ya da kura töreni açıksa kurulum
başlamaz. İnternet yokken hiçbir bildirim çıkmaz.

**Architecture:** İndirme ve özet doğrulamasını `electron-updater` yapar; ona yalnız `src/ana/guncelleyici.ts` dokunur. Ne zaman
denetleneceğini, durumu ve sürüm notlarının temizlenmesini çekirdekteki güncelleme yöneticisi bilir
(`src/cekirdek/guncelleme/`, Electron ithal etmez). Kurulum sırasını ana süreçteki tek akış kurar (`src/ana/guncelleme-akisi.ts`):
yedek → kapı sayfası → arka ucun durması → kurucu. Kütüphanenin ağ istekleri ayrı bir oturumdan çıkar; o oturuma yalnız dağıtım
deposunun adreslerine izin veren süzgeç bağlanır.

**Spec:** tasarım `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §6 madde 12, K-YW-6, K-YW-52 · aşama planı
`docs/superpowers/plans/2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md` (K-Y8-10, K-Y8-11, K-Y8-12, K-Y8-13, güvenlik girdisi 3,
Review Focus 3 ve 5, paket onayı `electron-updater` 6.8.12) · önceki kartlar `y8-3-yedegin-gunluk-kullanimi.md`,
`y8-4-geri-yukleme-sihirbazi.md`.

---

## Kanıt (lider okuması ve ölçümü, 2026-12-18, HEAD `4e76598a`)

1. **Paket yok, yayım adresi yok.** `apps/desktop/package.json`: sürüm `0.0.1`, `electron-updater` bağımlılıklarda değil.
   `apps/desktop/electron-builder.yml`de `publish` bloğu yok ve `tests/paket-yerlesim-bekcisi.test.ts` bu bloğun VARLIĞINI ihlal
   sayıyor; `paket` betiği `electron-builder --win`. `src` ağacında güncelleme sözcüğü yalnız yedek nedeninin adında geçiyor.
2. **Kütüphanenin davranışı (lider sondası; depo dışı, Electron 45.7.0 paketsiz, `electron-updater` 6.8.12 deneme klasöründeki
   kopyadan, besleme `127.0.0.1`de; kurucu yerine rastgele bayt, hiçbir dosya çalıştırılmadı):**
   - Varsayılanlar: `autoDownload: true`, `autoInstallOnAppQuit: true`, `allowDowngrade: false`. İlk ikisi K-Y8-11'e aykırı;
     açıkça kapatılmalı.
   - Paketsiz çalıştırmada denetim hiçbir istek atmadan `null` döner. `forceDevUpdateConfig` ile ve ayar dosyasının yolu
     verilince (`updateConfigPath`) denetim ve indirme çalışır.
   - Yeni sürüm bulunur (`0.9.0` kuruluyken `0.9.1`). İndirilen dosya `%LOCALAPPDATA%\<updaterCacheDirName>\pending\` altına
     iner (kurucu + `update-info.json`): veri kökünün DIŞI.
   - Özet tutmayınca indirme `ERR_CHECKSUM_MISMATCH` ile düşer, `pending` klasöründe dosya kalmaz.
   - Kuruludan eski sürüm (`0.8.0`) "güncelleme yok" sayılır.
   - Sürüm notları ham HTML olarak gelir; içindeki `<script>` etiketi de aynen gelir.
   - İstekler `electron-updater` adlı AYRI oturum bölümünden çıkar; varsayılan oturuma 0 istek düştü. Bugünkü ağ süzgeci
     (`src/ana/oturum-kurallari.ts`) yalnız varsayılan oturuma bağlı: bu istekleri ne görür ne engeller. O bölüme bağlanan süzgeç
     isteği iptal edebildi (`net::ERR_BLOCKED_BY_CLIENT`).
   - Kütüphane kurucudan önce `.blockmap` dosyasını da ister (ayrımsal indirme).
3. **GitHub adresleri (herkese açık bir depoda ölçüldü):** `…/releases/download/<etiket>/<dosya>` → 302 →
   `release-assets.githubusercontent.com`; `…/releases.atom` 200; `…/releases/latest` 302, `github.com` içinde kalır.
4. **Bekçiler.** `apps/web/tests/bulut-bekcisi.test.ts`: ürün kodunda izinli sunucu adları kapalı listedir (iki drand adresi,
   `127.0.0.1`, `www.w3.org`); `github.com` yok. `apps/desktop/tests/ana-bekcisi.test.ts`: `process.env` yalnız `giris.ts`te;
   `ILKADIM_` önekli adlar kapalı listedir (emsal istisna: `ILKADIM_DISK_SIFRELEME`, yalnız paketsiz çalıştırmada okunur, K-Y6-9).
   `apps/web/tests/yerel-anlatim-bekcisi.test.ts`: ekran metninde "internet" sözcüğü yasak.
5. **Kapanış ve emsal akış.** `giris.ts`: `before-quit` ilk çağrıda durdurulur, arka uç `arkaUcuDurdur(KAPANIS_SINIRI_MS)` ile
   kapanır (PostgREST → PostgreSQL → oturum sonu yardımcısı), sonra `app.quit()` yeniden çağrılır. Geri yükleme akışı
   (`src/ana/geri-yukleme-akisi.ts`) aynı parçaları kullanır: kapıya geç → kilitle (ikincil pencereler kapanır) → durdur → …
6. **Tören penceresi.** `src/ana/kurallar/pencere.ts` `sahneAdresiMi(adres)`: adresi `/lottery/sahne/` ile başlayan pencere.
7. **Yedek hazır.** `YedekYoneticisi.al('guncelleme')` var (Y8-3); hata fırlatmaz, `{ tamam: true, … }` ya da
   `{ tamam: false, hata }` döner.
8. **Küme sürümü.** `src` içinde `PG_VERSION` hiç okunmuyor; pakete giren PostgreSQL `arac/surumler.json`da `17.12.0`.
9. **Köprü.** 38 kanal; sayıyı üç test ölçer: `ana-bekcisi`, `kopru-yedek`, `kopru-imha`.
10. **Ayarlar.** 9 sayfa, dizinde 39 kayıt (`apps/web/tests/features/ayar-rotalari-bekci.test.ts`); pencere taramalarının rota
    listeleri `apps/desktop/tests/e2e/tarama/{dugme,ekran}.tarama.ts`.
11. **K-Y8-12 karşılanmış.** Açılış hata ekranı `veritabani` nedeninde "Bu hata güncellemeden sonra başladıysa önceki sürümü yeniden
    kurun…" yolunu zaten anlatıyor (`apps/web/src/features/masaustu/messages.ts`); bu kartta o metne dokunulmaz.
12. **Pencere testleri.** Başlatıcı `tests/e2e/yardimci/uygulama.ts`: Electron `args: [<apps/desktop>]` ile, ortam `ortam()`
    işlevinden (`ILKADIM_VERI`, `ILKADIM_DISK_SIFRELEME`).

## Kullanıcı kararları (2026-12-18: üçünde de (a))

- **K-Y8-23 — Dağıtım deposunun adı.** Güncelleme adresi programın içine bu kartta yazılır. Depo henüz yok; açılması Y8-8 öncesinde
  senin adımın (🔒), şimdi açman gerekmez. (a) **`kariazep/ilk-adim-kurulum`** (tasarımın önerdiği ad, herkese açık, içinde yalnız
  kurucu dosyaları). (b) Başka ad ya da başka hesap — söylersin.
- **K-Y8-24 — Test kipi istisnası (K-Y6-9 emsali).** Güncelleme paketlenmemiş çalıştırmada KAPALIDIR (geliştirme ve test koşuları
  GitHub'a hiç gitmez). Testin gerçek kütüphaneyi sınayabilmesi için tek kapı: `ILKADIM_GUNCELLEME_ADRESI` ortam değişkeni; yalnız
  paketsiz çalıştırmada okunur, yalnız `http://127.0.0.1:<kapı>/…` biçimini kabul eder, paketli programda yok sayılır; paketsiz
  çalıştırmada kurucu HİÇBİR koşulda başlatılmaz. (a) **Onay** — "yeni sürüm bulunur, özet tutmayınca reddedilir, yedek başarısızsa
  kurucu başlamaz" gerçek kütüphaneyle, bu bilgisayarda ölçülür. (b) İstisna yok — bu üçü yalnız sahte nesneyle birim testinde ölçülür,
  gerçeği Y8-10 sanal makine turuna kalır.
- **K-Y8-25 — "Yedekten kur" uyarısı (Y8-4 devri).** Boş bilgisayarda "Elimde yedek var" yolunda özet ekranı "Bu yedek başka bir
  kurulumda alınmış. O kopya kullanılırken bu bilgisayarda yaptığınız değişiklikler yedekte yoktur." diyor; ikinci cümle orada yersiz
  (bu bilgisayarda henüz kayıt yok). (a) **O yolda yalnız ilk cümle gösterilir**; Y8-4'ün ilgili ekran testinin iddiası buna göre
  güncellenir. (b) Dokunulmaz.

**Plandan sapmalar (2026-12-18 onaylandı):**

1. **Üç değil dört paket; P1 `medium` değil `high`.** P1 bağımlılığı kurduktan sonra (Evre A, yalnız koşar) aynı oturumda çekirdeği
   yazar; pencere testleri ve belge ayrı pakettir (P4).
2. **Açılış durumuna bir aşama (`guncelleniyor`), açılış hata nedenine bir değer (`kume-surumu`) eklenir.**
3. **İndirilen dosya veri kökünün dışında durur** (`%LOCALAPPDATA%` altında, kütüphanenin kendi klasörü). Yerini değiştirmek
   kütüphanenin iç parçasını değiştirmeyi gerektirir; kalıntının temizliği zaten Y8-6'nın işi.
4. **Bu kartta sanal makine adımı yok.** Gerçek kurucunun çalışması (eski → yeni, elektrik kesintisi, birkaç sürüm atlama) Y8-6'nın
   kurucusu ve Y8-10'un senaryolarıyla ölçülür.

## Lider kararları (itiraz yoksa bağlayıcı)

- **L1 — Kütüphane ayarı sabittir:** `autoDownload: false` (indirmeyi yönetici başlatır), `autoInstallOnAppQuit: false`,
  `allowDowngrade: false`, `allowPrerelease: false`, `disableWebInstaller: true`, `fullChangelog: false`, `logger: null` (kütüphanenin
  günlüğü adres ve yol yazar; olayları kendi günlüğümüz yazar).
- **L2 — Denetim zamanı.** Arka uç ilk kez hazır olduktan 60 sn sonra, sonra 24 saatte bir (program günlerce açık kalsa da). Sayaç
  yöneticinin kendisindedir; gece işleri zamanlayıcısının listesine GİRMEZ (o liste veritabanı işleridir, bekçisi kilitlidir).
- **L3 — Sessizlik.** Kendiliğinden denetimin ve indirmenin hatası yalnız günlüğe yazılır; ekranda hiçbir şey çıkmaz. Hata yalnız
  kullanıcının "Denetle"ye bastığı denetimde gösterilir.
- **L4 — Ağ izni.** Kütüphanenin oturum bölümüne süzgeç bağlanır. İzinli: `https://github.com/<sahip>/<depo>/…` ve sunucu adı
  `.githubusercontent.com` ile biten HTTPS adresleri. Tek alt alan yazılmaz: GitHub indirme sunucusunun adını değiştirirse (ölçülen
  ad `release-assets`) güncelleme kilitlenir ve düzeltmesi de güncellemeyle gelemez. Engellenen isteğin kökeni, var olan
  `ag-engellendi` olayıyla günlüğe yazılır. Test kipinde yalnız verilen `127.0.0.1` kökeni izinlidir.
- **L5 — Sürüm notları düz metindir.** Etiketler ve `<script>` / `<style>` içerikleri atılır, HTML varlıkları çözülür, en çok 4 000
  karakter; ekranda HTML olarak yorumlanmaz.
- **L6 — Kurulum sırası.** (1) ön koşullar → (2) `yedek.al('guncelleme')` → (3) kapı sayfası `guncelleniyor` + kilitle → (4) arka
  ucun durması → (5) kurucu → çıkış. Yedek alınamazsa (2)'de durur, program olduğu gibi çalışır. Arka uç süresinde durmazsa ya da
  kurucu başlatılamazsa kurucu çalışmaz, arka uç yeniden açılır (kilit ekranı gelir), günlüğe yazılır.
- **L7 — Paketsiz çalıştırmada kurucu başlatılmaz** (kural: kurucu geliştirme bilgisayarında çalışmaz). Akış o noktada günlüğe
  `durum: 'paketsiz'` yazar ve program kapanır.
- **L8 — Engeller.** `hazir` iken kurulum iki durumda kapalıdır: kura töreni penceresi açık (`toren`), yedek alınıyor
  (`yedek-suruyor`). Geri yükleme, ilk kurulum, sır kurtarma ve kapanış sürerken açılış durumu zaten `hazir` değildir: akış
  `hazir-degil` döner.
- **L9 — Eski sürüme düşürme iki kilitlidir:** kütüphanenin ayarı ve yöneticinin kendi sürüm karşılaştırması (`x.y.z`; ön sürüm
  ekli sürüm yok sayılır).
- **L10 — Küme sürümü.** Programın PostgreSQL ana sürümü kodda sabittir (`17`); bekçi testi sabiti `arac/surumler.json` ile
  karşılaştırır. Açılışta kümenin `PG_VERSION` dosyası okunur; farklıysa PostgreSQL başlatılmaz, hata ekranı `kume-surumu` nedeniyle
  açılır. Dosya yoksa denetim atlanır (yeni kurulum). `pg_upgrade` yazılmaz (K-Y8-10).
- **L11 — Günlük olayları** (yalnız tanılama ayıklamasının tanıdığı anahtarlar ve sayılar; adres, yol, dosya adı YOK):
  `guncelleme-denetim { tur, durum, surum? }` · `guncelleme-indirme { durum, surum }` ·
  `guncelleme-kurulum { adim, durum }` (`adim`: `yedek`, `durdurma`, `kurucu`; `durum`: `tamam`, `hata`, `paketsiz`) ·
  `kume-surumu-uyusmuyor` (iki sayı). İşlem kaydına (audit) yeni ad eklenmez: güncelleme öncesi yedeğin kendi kaydı vardır.
- **L12 — `paket` betiği `--publish never` alır.** Yayım adresi tanımlıyken `electron-builder` ortamına göre kendiliğinden yükleme
  deneyebilir; yüklemeyi Y8-8'in hattı yapar.
- **L13 — Kütüphane yalnız gerektiğinde yüklenir:** güncelleme etkin değilse hiç, etkinse ilk denetimden hemen önce (dinamik ithal).
  Açılış süresi ve `duman` değişmez.

## Gereksinimler

**Çekirdek (P1)**

- **G1** Yönetici `baslat()`tan 60 sn sonra, ardından 24 saatte bir denetler; `durdur()` sayacı ve süren işi bırakır. Aynı anda tek
  denetim koşar: süren denetim varken gelen istek aynı sonucu bekler.
- **G2** Yeni sürüm yoksa aşama `bos` kalır, `sonDenetim` güncellenir. Yeni sürüm varsa indirme hemen başlar (`indiriliyor`,
  `yuzde`), bitince `hazir`. `hazir` iken sonraki denetim daha yeni sürüm bulursa onu indirir, bitince o hazır olur.
- **G3** Kendiliğinden denetimde ya da indirmede hata: aşama `bos`, `sonHata` DEĞİŞMEZ, günlüğe yazılır, sonraki turda yeniden
  denenir. Elle denetimde (ve onun başlattığı indirmede) hata `sonHata`ya yazılır: ulaşılamadı → `baglanti`, özet tutmadı →
  `dogrulama`, öbürü → `bilinmeyen`. Sonraki başarılı denetim `sonHata`yı `null` yapar.
- **G4** Kuruludan büyük olmayan sürüm ve ön sürüm ekli sürüm "yok" sayılır (L9).
- **G5** Notlar L5'e göre temizlenir; kütüphane dizi verirse (sürüm başına not) yalnız en yeni sürümünki alınır; boşsa `null`.
- **G6** `etkin: false` iken yönetici hiçbir denetim başlatmaz; `denetle()` hiçbir şey yapmadan döner.
- **G7** Küme sürümü (L10): uyuşmazlıkta `KumeSurumuHatasi`; PostgreSQL süreci başlatılmaz, veri kökünde hiçbir dosya değişmez.

**Ana süreç (P2)**

- **G8** `guncelleyici.ts` L1 ayarını kurar; kütüphaneyi yalnız o ithal eder, yalnız dinamik ithalle (L13). Etkin = paketli program
  ya da geçerli test adresi (K-Y8-24).
- **G9** Kütüphanenin oturum bölümündeki her istek L4 kuralından geçer; bölümün adı kütüphanedeki adla aynıdır (test kütüphanenin
  dosyasından okur).
- **G10** Akış L6 sırasını yürütür; her adım günlüğe yazılır. Kurulum için çıkılırken kapanış yedeği ekranı AÇILMAZ ve ikinci yedek
  alınmaz. Normal kapanışta (çarpı, oturum sonu) indirilmiş güncelleme KURULMAZ.
- **G11** Köprünün üç yeni üyesi (A1) yalnız kilit açıkken çalışır; kilit açık değilken durum ve denetim `null`, kurulum
  `hazir-degil` döner. Durumun `engel` alanı köprüde hesaplanır (L8).
- **G12** Açılış hata nedeni: `KumeSurumuHatasi` → `kume-surumu`.
- **G13** Test kipi (K-Y8-24): değişkenin adı `src` ağacında yalnız `cekirdek/guncelleme/test-kipi.ts`te geçer; `giris.ts` ortamı
  ona verir. Paketsiz çalıştırmada kurucuyu başlatan kütüphane işlevi hiç çağrılmaz (L7).

**Ekranlar (P3)**

- **G14** Uyarı şeridi (`AppShell`de yedek şeridinin altı): yalnız aşama `hazir` iken görünür — "Yeni sürüm hazır" + sürüm numarası +
  "Güncelle ve yeniden başlat". Engel varken düğme kapalıdır ve nedeni yazar. İndirilirken, denetlenirken, hata varken, köprü ya da
  durum yokken şerit çizilmez.
- **G15** Düğme önce onay penceresini açar: sürüm notları (düz metin, satır sonları korunur; not yoksa bölüm çizilmez), "Önce yedek
  alınır, sonra program kapanır ve yeni sürümle yeniden açılır." bilgisi, "Güncelle ve yeniden başlat" ve "Sonra". Onaydan sonra
  yedek alınırken pencere kapatılamaz ve düğme meşgul görünür. Sonuç `yedek-alinamadi` ise pencerede yedek hatasının var olan metni
  ve "Yeniden dene"; `engelli` ise nedenin metni; `hazir-degil` ise pencere kapanır ve durum yenilenir; `kurulamadi` ise hata metni.
- **G16** Ayarlar → Okul → **Güncelleme** sayfası (`/settings/okul/guncelleme`; yeni grup açılmaz): kurulu sürüm, son denetimin
  zamanı ("Henüz denetlenmedi" dahil), durum satırı (güncel / denetleniyor / indiriliyor + yüzde / hazır + sürüm), "Denetle" düğmesi,
  hazırsa G15'in düğmesi. Elle denetimin hatası burada gösterilir. `etkin: false` iken "Denetle" kapalıdır ve nedeni yazar. Durumlar:
  yükleniyor (iskelet) · hata (durum okunamadı, "Tekrar dene") · boş karşılığı "güncel".
- **G17** Kapı sayfasında `guncelleniyor` ekranı: düğmesiz ilerleme ekranı ("Güncelleme kuruluyor. Program kapanacak ve yeniden
  açılacak; bilgisayarı kapatmayın."). Açılış hata ekranında `kume-surumu` nedeninin kendi metni: verinin programın başka bir
  sürümüyle oluşturulduğu, önceki sürümün yeniden kurulması ya da yedekten geri yüklenmesi gerektiği.
- **G18** Metinler sade Türkçedir, `messages.ts`tedir, "internet" sözcüğünü kullanmaz (bekçi). Ayar dizinine iki kayıt girer (sürüm ve
  denetim; güncellemeyi kurma), aramada "güncelle" ikisini de bulur.
- **G19** (K-Y8-25 (a) ise) Sihirbazın özetinde giriş `kurulum` iken başka kurulum uyarısının yalnız ilk cümlesi gösterilir; öbür
  girişlerde metin aynen kalır.

## Arayüzler (önceden sabit)

### A1 — Köprü sözleşmesi (P2'nin İLK adımı; `packages/shared/src/masaustu-kopru.d.ts`)

```ts
export type GuncellemeAsamasi = 'bos' | 'denetleniyor' | 'indiriliyor' | 'hazir';
export type GuncellemeHatasi = 'baglanti' | 'dogrulama' | 'bilinmeyen';
export type GuncellemeEngeli = 'toren' | 'yedek-suruyor';
export interface GuncellemeDurumu {
  /** Kurulu sürüm. */
  surum: string;
  /** Güncelleme bu çalıştırmada kullanılabiliyor mu (paketli program ya da test kipi). */
  etkin: boolean;
  asama: GuncellemeAsamasi;
  /** İndirilmekte olan ya da kurulmaya hazır sürüm. */
  yeniSurum: string | null;
  /** Yeni sürümün notları, düz metin. */
  notlar: string | null;
  /** İndirme yüzdesi 0 – 100; `indiriliyor` dışında null. */
  yuzde: number | null;
  /** Son başarılı denetimin zamanı (ISO). */
  sonDenetim: string | null;
  /** Yalnız ELLE denetimin hatası. */
  sonHata: GuncellemeHatasi | null;
  /** `hazir` iken kurulumu şu an engelleyen neden. */
  engel: GuncellemeEngeli | null;
}
export type GuncellemeKurSonucu =
  | { durum: 'hazir-degil' }
  | { durum: 'engelli'; neden: GuncellemeEngeli }
  | { durum: 'yedek-alinamadi'; hata: YedekAlmaHatasi }
  | { durum: 'kurulamadi' };
```

`AcilisDurumu`na `| { asama: 'guncelleniyor' }`, `AcilisHataNedeni`ne `'kume-surumu'` eklenir. Köprü nesnesine üç üye:
`guncellemeDurumu(): Promise<GuncellemeDurumu | null>` · `guncellemeDenetle(): Promise<GuncellemeDurumu | null>` (denetim bitince
döner; indirme arkada sürer) · `guncellemeKur(): Promise<GuncellemeKurSonucu>` (kurulum başlarsa söz çözülmez: pencere kapı sayfasına
geçer). Kanal adları: `ilkadim:guncelleme-durumu`, `ilkadim:guncelleme-denetle`, `ilkadim:guncelleme-kur` (38 → 41).

### A2 — Çekirdek (P1 yazar; P2 kullanır)

```ts
// src/cekirdek/guncelleme/depo.ts
export const GUNCELLEME_DEPOSU = { sahip: 'kariazep', depo: 'ilk-adim-kurulum' } as const; // K-Y8-23

// src/cekirdek/guncelleme/yonetici.ts
export class GuncellemeDogrulamaHatasi extends Error {}
export interface Guncelleyici {
  /** Yeni sürüm varsa sürümünü ve ham notlarını verir, yoksa null. Ulaşılamazsa fırlatır. */
  denetle(): Promise<{ surum: string; notlar: unknown } | null>;
  /** Son denetlenen sürümü indirir. Özet tutmazsa GuncellemeDogrulamaHatasi fırlatır. */
  indir(ilerleme: (yuzde: number) => void): Promise<void>;
}
export type YoneticiDurumu = Omit<GuncellemeDurumu, 'engel'>;
export interface GuncellemeYoneticisi {
  baslat(): void;
  durum(): YoneticiDurumu;
  /** Elle denetim; fırlatmaz. */
  denetle(): Promise<void>;
  /** Kurulum başlatılamadığında: aşama `bos`a döner, sonraki denetim yeniden indirir. */
  kurulamadi(): void;
  durdur(): void;
}
export function guncellemeYoneticisi(girdi: {
  surum: string;
  etkin: boolean;
  guncelleyici: Guncelleyici;
  gunluk: Gunluk;
  simdi: () => number;
}): GuncellemeYoneticisi;

// src/cekirdek/guncelleme/notlar.ts
export function notlariDuzMetneCevir(ham: unknown): string | null;
// src/cekirdek/guncelleme/surum.ts
export function surumBuyukMu(aday: string, kurulu: string): boolean;
// src/cekirdek/surec/kume-surumu.ts
export const PROGRAM_PG_ANA_SURUMU = 17;
export class KumeSurumuHatasi extends Error {}
export function kumeSurumunuDenetle(pgVeriDizini: string): void;
```

Sayaç ve saat girdisi `yedek/yonetici.ts`teki düzenle aynı biçimde alınır (test gerçek zaman beklemez).

### A3 — Ana süreç (P2 yazar; P4 günlükten ölçer)

```ts
// src/cekirdek/guncelleme/test-kipi.ts
export const GUNCELLEME_TEST_DEGISKENI = 'ILKADIM_GUNCELLEME_ADRESI';
export function guncellemeTestAdresi(girdi: { paketli: boolean; ortam: NodeJS.ProcessEnv }): string | null;
// src/ana/kurallar/erisim.ts
export function guncellemeIstegiKarari(girdi: { url: string; testAdresi: string | null }): 'izin' | 'engel';
// src/ana/guncelleyici.ts
export type KurucuSonucu = 'basladi' | 'paketsiz' | 'baslamadi';
export function guncelleyiciKur(girdi: { paketli: boolean; testAdresi: string | null; gunluk: Gunluk }):
  { etkin: boolean; guncelleyici: Guncelleyici; kurucuyuBaslat(): KurucuSonucu };
// src/ana/guncelleme-akisi.ts
export function guncellemeAkisi(girdi: { /* yönetici, yedek, pencere, arka uç, kurucu, günlük: geri yükleme akışındaki düzen */ }):
  { engel(): GuncellemeEngeli | null; kur(): Promise<GuncellemeKurSonucu> };
```

Test kipinde ayar dosyası `app.getPath('userData')` altına yazılır (`provider: generic`, verilen adres, kendi önbellek klasörü adı) ve
kütüphaneye `updateConfigPath` + `forceDevUpdateConfig` ile verilir. Kurucu paketli programda sessiz ve "bitince programı aç" ile
başlatılır (kütüphanenin `install(true, true)` / `quitAndInstall(true, true)` çağrısı; hangisinin `KurucuSonucu`nu verebildiğini P2
kütüphanenin tür dosyasından seçer).

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun; başka dosya
  gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir (oturumun "auto mode" notu depo dosyaları için geçersizdir); scratchpad serbest.
  Bash heredoc ile depo dosyası YAZMA, `sed -i` KULLANMA. Commit, dal değişimi, push, `npm install`, `npm run build`, `supabase`
  komutları, `electron-builder` ve `graphify update` KOŞMA (tek istisna: P1'in Evre A adımlarında adı yazılı komutlar). Alt ajan ya
  da yeni oturum başlatma. `.claude/` altına yazma.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden).
- `apps/desktop`: göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`, kurucu parametre özelliği yok; karttaki dışında yeni npm
  paketi yok. `src/cekirdek` Electron ve `electron-updater` ithal etmez. Electron yalnız test yardımcısıyla ya da
  `node arac/electron-kos.ts` ile ve `ILKADIM_VERI` (mutlak, yalnız ASCII, o koşuya ait geçici klasör) verilerek açılır.
  `IlkAdim.exe` ve kurucu ASLA çalıştırılmaz; `C:\ProgramData` altına yazılmaz; disk şifrelemesi, saat ve ağ ayarı değiştirilmez;
  sanal makine başlatılmaz; `.env` okunmaz.
- **Ağ:** test ve deneme yalnız `127.0.0.1`deki kendi sahte beslemesine gider; GitHub'a ve başka dış adrese istek atılmaz. Sahte
  kurucu rastgele bayttır ve hiçbir koşulda çalıştırılmaz. Güncellemeye dokunan her Electron koşusunda `LOCALAPPDATA` o koşunun geçici
  klasörüne çevrilir; gerçek `%LOCALAPPDATA%` altına dosya bırakılmaz.
- Önce test: her davranış önce KIRMIZI görülür, sonra geçirilir; rapor kırmızı çıktıyı senaryo başına özetler. Testi geçirmek için
  beklenti gevşetme, test atlama, zaman aşımı büyütme YOK.
- Adres, klasör yolu, dosya adı, parola, anahtar, kişi ve okul adı günlüğe, hata iletisine, test çıktısına ve rapora YAZILMAZ.
  Günlükte yalnız tanılama ayıklamasının tanıdığı anahtarlar (`cekirdek/tanilama/ayikla.ts` `DIZE_IZINLI_ANAHTARLAR`) ve sayılar.
- Arayüz metni koda gömülmez (`messages.ts`), sade ve jargonsuz Türkçedir; ekranda ham `<button>` / `<input>` yoktur; ham renk ve
  rastgele ölçü yoktur. Ana süreç metinleri `src/mesajlar/ana.ts`dedir.
- Yoruma ve test başlığına satır numarası yazılmaz. Depo kökünden `node .claude/araclar/satir-atif-tara.js --ozet`,
  `--basliklar --ozet`, `--belgeler --ozet` → `"isaretsiz":0`. Test kimlikleri `GN-1` biçimindedir.
- Yalnız kendi başlattığın süreçleri kapat; sonda sana ait `electron.exe`, `postgres.exe`, `postgrest.exe` kalmadığını ve geçici
  klasörlerinin silindiğini göster.
- Bitince ilgili klasörde tür denetimi (`apps/desktop`: `npm run typecheck`; `apps/web`: `npx tsc --noEmit`), `npm run lint`, hedefli
  `npx vitest run <dosya>`. Tür denetimi başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Rapor: değişen dosyaların tam listesi · kabul tablosunun her satırı için komut + çıktı özeti · kırmızı kanıtı · karttan sapma ·
  kapsam dışı bulgular.

## Sıra

1. Dört oturum birlikte açılır. **P2, P3 ve P4 kartı okur, "okudum" der ve DURUR** (hiçbir komut koşmaz).
2. **Evre A:** yalnız P1 çalışır (bağımlılık koşusu). Bitince durur ve raporlar; lider Evre A'yı denetler.
3. **Evre B:** lider `SendMessage` ile P1'e "Evre B", P2 ve P3'e "başla" der. P2 önce A1'i, P1 önce A2'nin tiplerini yazar; "A1 hazır"
   ve "A2 hazır" liderce öbürlerine iletilir. P1'in `test-kipi` adı `ana-bekcisi`ni P2 bitene dek kırmızı bırakabilir; beklenen durumdur.
4. **P4:** P1 – P3 lider denetiminden geçip lider `apps/web` içinde `npm run build` koşunca başlatılır. Pencere testi yalnız P4'tedir;
   P2 kendi denemesini tek dosyayla (`kilit.spec.ts`) yapabilir.

---

## P1 — Kurulum (Evre A) ve çekirdek (Evre B) (Opus 5.5, efor `high`)

**Dosyalar.** Evre A — değişen: `apps/desktop/package.json`, `apps/desktop/package-lock.json` (yalnız npm yazar),
`apps/desktop/electron-builder.yml`, `apps/desktop/tests/paket-yerlesim-bekcisi.test.ts`; yeni:
`apps/desktop/src/cekirdek/guncelleme/depo.ts`. Evre B — yeni: `apps/desktop/src/cekirdek/guncelleme/{yonetici,notlar,surum}.ts`,
`apps/desktop/src/cekirdek/surec/kume-surumu.ts`, `apps/desktop/tests/{guncelleme-yonetici,guncelleme-notlar,guncelleme-surum,kume-surumu}.test.ts`;
değişen: `apps/desktop/src/cekirdek/arka-uc.ts` ya da `apps/desktop/src/cekirdek/surec/postgres.ts` (küme sürümü çağrısı TEK yerde;
hangisi olduğunu P1 seçer, öbürüne dokunmaz), `apps/desktop/tests/arka-uc.test.ts`.

**İş — Evre A** (yalnız bu adımlarda izinli komutlar: `npm install electron-updater@6.8.12 --save-exact`, `npm audit`, `npm ls`,
`npm run paket-hazirla`, `npm run paket`; hepsi `apps/desktop` içinde).

- [ ] 1. Önce ölçüm: `npm audit --omit=dev` özeti (kurulumdan ÖNCEKİ durum).
- [ ] 2. `npm install electron-updater@6.8.12 --save-exact` → `dependencies` altında, şapkasız. Başka doğrudan paket, `overrides` yok.
- [ ] 3. `depo.ts` (A2). `electron-builder.yml`: `publish` bloğu (`provider: github`, `owner` ve `repo` `depo.ts` ile aynı) ve
      dosya başındaki "publish bloğu YOKTUR" yorumunun güncellenmesi. `package.json` `paket` betiğine `--publish never` (L12).
- [ ] 4. `paket-yerlesim-bekcisi`: önce kırmızı — `publish` bloğu zorunlu, sağlayıcı `github`, sahip ve depo `depo.ts` ile aynı,
      `paket` betiğinde `--publish never`. Bloğun yokluğu, başka sağlayıcı, başka depo ve eksik bayrak dört ayrı ihlaldir.
- [ ] 5. Ölçüm: `apps/web/dist` varsa `npm run paket-hazirla` ve `npm run paket` (yoksa DUR, lidere sor). Üretilen kurucu ve program
      ÇALIŞTIRILMAZ; yalnız dosyalar okunur. Rapora: `app-update.yml`in içeriği (özellikle `updaterCacheDirName`), `latest.yml`in
      alan adları, `.blockmap` dosyasının varlığı, asar içinde `node_modules/electron-updater/package.json`ın varlığı, kurucunun bayt
      boyutu.
- [ ] 6. `npm run typecheck`, `npm run lint`, `npm run duman`. Rapor ver ve DUR.

**İş — Evre B** (liderin iletisinden sonra).

- [ ] 7. A2 tipleri. "A2 hazır".
- [ ] 8. `surum.ts`, `notlar.ts` (G4, G5).
- [ ] 9. `yonetici.ts` (G1 – G3, G6).
- [ ] 10. `kume-surumu.ts` ve tek çağrısı (G7).

**Kabul.**

| Kimlik | Ölçüt | Kanıt |
|---|---|---|
| GN-1 | `npm ls electron-updater` → `electron-updater@6.8.12`; `git diff apps/desktop/package.json` yalnız bağımlılık satırı ve `paket` betiği | komut çıktısı |
| GN-2 | `npm audit --omit=dev`: kritik 0; kurulumdan önceki özetle farkı raporda | komut çıktısı |
| GN-3 | Paketleme çıktısı: `win-unpacked/resources/app-update.yml` var (`provider: github`, sahip, depo, önbellek klasörü adı); `latest.yml` var (`version`, `path`, `sha512`); `.blockmap` var; asar içinde kütüphane var. Hiçbir `.exe` çalıştırılmadı | dosya okuması |
| GN-4 | Bekçi: dört ihlal ayrı ayrı yakalanır, doğru dosya temizdir; `sigorta-bekcisi` ve `paket-kurallari` iddiaları değişmeden yeşil | `npx vitest run tests/paket-yerlesim-bekcisi.test.ts tests/sigorta-bekcisi.test.ts tests/paket-kurallari.test.ts` |
| GN-5 | `npm run duman` → `DUMAN_OK`; `typecheck` 0, `lint` 0 | komut çıktısı |
| GN-6 | Sürüm: `0.9.10` > `0.9.9`; `1.0.0` > `0.99.99`; eşit, küçük, ön sürüm ekli (`1.0.0-beta.1`), boş ve bozuk değer → `false` | `npx vitest run tests/guncelleme-surum.test.ts` |
| GN-7 | Notlar: etiketler atılır; `<script>` ve `<style>` içeriği de atılır; `&amp;` `&lt;` `&#39;` çözülür; satır sonları korunur; 4 000 karakterde kesilir; dizi girdide yalnız en yeni sürümün notu; boş, yalnız etiket, sayı, `null` → `null` | `npx vitest run tests/guncelleme-notlar.test.ts` |
| GN-8 | Zaman: `baslat`tan 59 sn sonra denetim yok, 60. sn'de bir denetim; 24 saat sonra ikinci; `durdur`dan sonra hiç. Elle denetim sürerken gelen ikinci istek yeni denetim başlatmaz | `npx vitest run tests/guncelleme-yonetici.test.ts` |
| GN-9 | Akış: yeni sürüm → `indiriliyor` (yüzde ilerler) → `hazir` (sürüm ve temiz notlar). Kendiliğinden turda ulaşılamama ve özet hatası: aşama `bos`, `sonHata` `null`, günlükte olay; sonraki turda yeniden indirilir | aynı dosya |
| GN-10 | Elle denetim: ulaşılamama → `baglanti`; özet → `dogrulama`; başka hata → `bilinmeyen`; ardından başarılı denetim `sonHata`yı siler ve `sonDenetim`i günceller | aynı dosya |
| GN-11 | Kuruludan eski ve eşit sürüm, ön sürüm ekli sürüm indirilmez; `hazir` iken daha yeni sürüm gelince o indirilir ve hazır olur; `kurulamadi()` aşamayı `bos`a çeker | aynı dosya |
| GN-12 | `etkin: false`: `baslat` ve `denetle` sahte güncelleyiciyi hiç çağırmaz; durum `etkin: false`, aşama `bos` | aynı dosya |
| GN-13 | Günlük olaylarında yalnız L11'deki alanlar; adres, yol, not metni yok | aynı dosya |
| GN-14 | Küme: `PG_VERSION` `17` → geçer; `16`, `18`, boş, okunamayan içerik → `KumeSurumuHatasi`; dosya yok → geçer. Sabit `arac/surumler.json`daki PostgreSQL ana sürümüne eşit. Uyuşmazlıkta PostgreSQL süreci başlamaz, kök bayt bayt aynı | `npx vitest run tests/kume-surumu.test.ts tests/arka-uc.test.ts` |

## P2 — Ana süreç ve köprü (Opus 5.5, efor `high`)

**Dosyalar.** Yeni: `apps/desktop/src/ana/{guncelleyici,guncelleme-akisi}.ts`, `apps/desktop/src/ana/kopruler/guncelleme.ts`,
`apps/desktop/src/cekirdek/guncelleme/test-kipi.ts`,
`apps/desktop/tests/{guncelleyici,guncelleme-akisi,kopru-guncelleme,guncelleme-test-kipi}.test.ts`. Değişen:
`packages/shared/src/masaustu-kopru.d.ts` · `apps/desktop/src/ana/{giris,kopru-kanallari,oturum-kurallari}.ts`,
`apps/desktop/src/ana/kopruler/bagla.ts`, `apps/desktop/src/ana/kurallar/{erisim,acilis-hatasi}.ts` ·
`apps/desktop/src/onyukleme/onyukleme.cts` · `apps/desktop/src/mesajlar/ana.ts` (yalnız gerekiyorsa) ·
`apps/desktop/tests/{ana-bekcisi,kopru-yedek,kopru-imha,kural-erisim,acilis-hatasi}.test.ts` (üç sayım testinde yalnız 38 → 41;
`ana-bekcisi`nde ayrıca aşağıdaki iki iddia) · `apps/web/tests/bulut-bekcisi.test.ts` (yalnız izinli sunucu listesine `github.com`,
HTTPS; varsa o listenin sayım iddiası).

**İş.**

- [ ] 1. A1. "A1 hazır".
- [ ] 2. `test-kipi.ts` (G13) ve `ana-bekcisi` iddiaları: yeni ad izinli listeye girer ve `src` ağacında yalnız `test-kipi.ts`te geçer;
      `electron-updater` `src` ağacında yalnız `ana/guncelleyici.ts`te ve yalnız dinamik ithalle geçer.
- [ ] 3. `erisim.ts` `guncellemeIstegiKarari` (L4) ve bulut bekçisi.
- [ ] 4. `guncelleyici.ts` (G8, G9, L1, L7, L13). CJS paketidir: adlandırılmış ithal yerine varsayılan ithal kullan.
- [ ] 5. `guncelleme-akisi.ts` (G10, L6, L8) — geri yükleme akışının düzeniyle: girdiler işlev olarak verilir, Electron'a dokunmaz.
- [ ] 6. Köprü, kanallar, ön yükleme (G11); `acilis-hatasi.ts` (G12).
- [ ] 7. `giris.ts`: yönetici arka uç ilk kez hazır olunca `baslat()`, kapanışta `durdur()`; akışın pencere, kilit, arka uç ve
      tören penceresi girdileri; açılış durumuna `guncelleniyor`.

**Kabul.**

| Kimlik | Ölçüt | Kanıt |
|---|---|---|
| GN-20 | Test kipi: paketli → her değerde `null`; paketsiz + `http://127.0.0.1:54490/besleme` → o değer; `https://…`, `http://localhost:…`, başka IP, kapı numarasız, boş → `null` | `npx vitest run tests/guncelleme-test-kipi.test.ts` |
| GN-21 | Ağ kuralı: deponun `releases.atom`, `releases/latest`, `releases/download/…` adresleri ve `https://release-assets.githubusercontent.com/…` → izin; başka deponun adresi, `http://github.com/…`, `https://github.com.ornek.com/…`, `https://githubusercontent.com.ornek.com/…`, `https://api.github.com/…`, bozuk adres → engel. Test adresi verilince yalnız o köken izinli, GitHub engelli | `npx vitest run tests/kural-erisim.test.ts` |
| GN-22 | Güncelleyici (kütüphane ve Electron taklit edilerek): L1'in yedi ayarı kurulur; etkin değilken kütüphane hiç ithal edilmez; oturum bölümünün adı `node_modules/electron-updater/out/electronHttpExecutor.js`teki adla aynı; süzgeç engellenen isteği iptal eder ve kökenini bir kez günlüğe yazar; kütüphanenin özet hatası `GuncellemeDogrulamaHatasi`na çevrilir | `npx vitest run tests/guncelleyici.test.ts` |
| GN-23 | Paketsiz: `kurucuyuBaslat()` kütüphanenin kurma işlevlerini 0 kez çağırır ve `paketsiz` döner. Paketli: sessiz + "bitince aç" ile bir kez çağırır; işlev başaramazsa `baslamadi` | aynı dosya |
| GN-24 | Akış — yedek: `al('guncelleme')` `{ tamam: false, hata: 'yer-yok' }` dönünce sonuç `yedek-alinamadi`; kapıya geçilmez, arka uç durdurulmaz, kurucu 0 kez | `npx vitest run tests/guncelleme-akisi.test.ts` |
| GN-25 | Akış — ön koşul: aşama `hazir` değil, açılış `hazir` değil, çıkış sürüyor → `hazir-degil`; tören penceresi açık → `engelli: toren`; yedek sürüyor → `engelli: yedek-suruyor`; hiçbirinde yedek alınmaz | aynı dosya |
| GN-26 | Akış — sıra: başarılı yolda çağrı sırası tam olarak yedek → kapı → kilitle → durdur → kurucu → çıkış. Arka uç durmazsa kurucu 0 kez, arka uç yeniden açılır, yönetici `kurulamadi()`. Kurucu `baslamadi` dönerse aynı. `paketsiz`te çıkılır. Günlükte L11 olayları sırayla | aynı dosya |
| GN-27 | Köprü: kilit açık değilken durum ve denetim `null`, kurulum `hazir-degil`; açıkken durum yöneticinin durumu + `engel`; yabancı çerçeveden gelen çağrı öbür köprülerdeki gibi reddedilir | `npx vitest run tests/kopru-guncelleme.test.ts` |
| GN-28 | Kanal sayısı 41; ön yükleme ile kanal listesi birebir; yeni ad ve kütüphane ithali kuralları | `npx vitest run tests/ana-bekcisi.test.ts tests/kopru-yedek.test.ts tests/kopru-imha.test.ts` |
| GN-29 | `KumeSurumuHatasi` → `kume-surumu`; öbür dört eşleme değişmeden | `npx vitest run tests/acilis-hatasi.test.ts` |
| GN-30 | Bulut bekçisi yeşil; `apps/web` içinde `npx vitest run tests/bulut-bekcisi.test.ts` | komut çıktısı |

## P3 — Ekranlar (Opus 5.5, efor `medium`; `frontend-design` becerisi devrede)

**Dosyalar.** Yeni: `apps/web/src/features/masaustu/{guncelleme-durumu.ts,guncelleme-bildirimi.tsx,guncelleme-onayi.tsx,guncelleme-karti.tsx}`,
`apps/web/src/routes/settings/okul/guncelleme.tsx`,
`apps/web/tests/features/masaustu/{guncelleme-bildirimi,guncelleme-onayi,guncelleme-karti}.test.tsx`,
`apps/web/tests/routes/settings-guncelleme.test.tsx`. Değişen:
`apps/web/src/features/masaustu/{messages.ts,acilis-kapisi.tsx,acilis-hatasi.tsx,geri-yukleme-sihirbazi.tsx}` ·
`apps/web/src/components/layout/app-shell.tsx` · `apps/web/src/routes/router.tsx` ·
`apps/web/src/features/settings/{ayar-rotalari,ayar-dizini}.ts` · `apps/web/src/routes/dev/showcase/acilis-section.tsx` ·
`apps/web/tests/features/masaustu/{acilis-kapisi,acilis-hatasi,geri-yukleme-sihirbazi}.test.tsx`,
`apps/web/tests/features/ayar-rotalari-bekci.test.ts` (sayfa 9 → 10, dizin 39 → 41 ve yeni kayıtların iddiası),
`apps/web/tests/components/app-shell.test.tsx`, `apps/web/tests/lib/masaustu.test.ts` (yalnız yeni üyelerin gerektirdiği satırlar).

**İş.**

- [ ] 1. `guncelleme-durumu.ts`: `useGuncellemeDurumu` (`yedek-durumu.ts`in düzeni; denetlenirken ve indirilirken 2 sn'de bir, öbür
      durumlarda 5 dakikada bir; `networkMode: 'always'`).
- [ ] 2. Şerit ve onay penceresi (G14, G15).
- [ ] 3. Ayarlar sayfası, rota, ayar dizini (G16, G18).
- [ ] 4. Kapı ekranı ve hata nedeni (G17); vitrinde yeni ekranların örnekleri.
- [ ] 5. (K-Y8-25 (a) ise) G19.

**Kabul.**

| Kimlik | Ölçüt | Kanıt |
|---|---|---|
| GN-40 | Şerit: `hazir` → sürüm numarası ve etkin düğme; `engel: toren` ve `yedek-suruyor` → düğme kapalı, iki ayrı neden metni; `bos`, `denetleniyor`, `indiriliyor`, `sonHata` dolu, durum `null`, köprü yok → şerit yok | `npx vitest run tests/features/masaustu/guncelleme-bildirimi.test.tsx` |
| GN-41 | Onay: notlar düz metin olarak çizilir (`<b>x</b>` yazısı etiket olmaz), satır sonları korunur, not yokken bölüm yok; "Sonra" köprüyü çağırmaz; onay `guncellemeKur`u bir kez çağırır; söz beklerken pencere kapanmaz ve düğme meşgul | `npx vitest run tests/features/masaustu/guncelleme-onayi.test.tsx` |
| GN-42 | Onay sonuçları: `yedek-alinamadi` beş yedek hatasının her birinde var olan yedek metnini ve "Yeniden dene"yi gösterir; `engelli` neden metni; `hazir-degil` pencereyi kapatır ve durumu yeniler; `kurulamadi` hata metni; köprü fırlatırsa hata metni | aynı dosya |
| GN-43 | Sayfa: yükleniyor iskeleti; durum okunamadı + "Tekrar dene"; güncel; "Henüz denetlenmedi"; denetleniyor; indiriliyor + yüzde; hazır + düğme; elle denetimin üç hatası üç ayrı metin; `etkin: false` iken "Denetle" kapalı ve nedeni yazar; "Denetle" köprüyü bir kez çağırır ve durumu yeniler | `npx vitest run tests/features/masaustu/guncelleme-karti.test.tsx tests/routes/settings-guncelleme.test.tsx` |
| GN-44 | Kapı: `guncelleniyor` ekranında düğme yok; hata ekranı `kume-surumu` metnini gösterir, öbür dört nedenin metni değişmedi | `npx vitest run tests/features/masaustu/acilis-kapisi.test.tsx tests/features/masaustu/acilis-hatasi.test.tsx` |
| GN-45 | Ayarlar: 10 sayfa, yeni sayfa Okul grubunda Yedekleme'den sonra; dizinde 41 kayıt; "güncelle" araması iki kaydı bulur | `npx vitest run tests/features/ayar-rotalari-bekci.test.ts` |
| GN-46 | (K-Y8-25 (a)) Giriş `kurulum` + başka kurulum → yalnız ilk cümle; giriş `ayar` + başka kurulum → iki cümle (önceki iddia aynen) | `npx vitest run tests/features/masaustu/geri-yukleme-sihirbazi.test.tsx` |
| GN-47 | `npx tsc --noEmit` 0 · `npm run lint` 0 · `npx vitest run tests/yerel-anlatim-bekcisi.test.ts tests/design-guard.test.ts tests/rol-kalinti-bekcisi.test.ts tests/components/app-shell.test.tsx tests/lib/masaustu.test.ts` yeşil (dosya adı farklıysa aynı bekçinin dosyası) | komut çıktısı |

## P4 — Pencere testleri ve belge (Opus 5.5, efor `high`; liderin "başla" iletisinden sonra)

**Dosyalar.** Yeni: `apps/desktop/tests/e2e/guncelleme.spec.ts`, `apps/desktop/tests/e2e/yardimci/besleme-sunucusu.ts`. Değişen:
`apps/desktop/tests/e2e/yardimci/uygulama.ts` (başlatma seçeneği: güncelleme adresi; verilince `LOCALAPPDATA` koşunun veri köküne
çevrilir) · `apps/desktop/tests/e2e/tarama/{dugme,ekran}.tarama.ts` (yeni rota) · `apps/desktop/README.md` · `teknik-mimari.md` (§21:
köprü tablosuna üç üye, olay tablosuna L11 olayları, yeni alt başlık "Güncelleme"; §21 dışına dokunulmaz).

**Sahte besleme** (`besleme-sunucusu.ts`): yalnız `127.0.0.1`, rastgele kapı, yalnız GET / HEAD; `latest.yml`i verilen sürüm ve
rastgele baytlı "kurucu"nun gerçek ya da bilerek yanlış SHA-512 özetiyle üretir; kipler: doğru · özet yanlış · eski sürüm · kapalı
(dinlemeyen kapı). İstek sayacı verir.

**Kabul.** Her senaryo uydurma veriyle, gerçek Electron'da; komut `npx playwright test guncelleme`.

| Kimlik | Ölçüt |
|---|---|
| GN-60 | Besleme yeni sürüm verir: "Denetle"den sonra sayfa indirmeyi, sonra hazır sürümü gösterir; şerit çıkar; sürüm notu ekranda düz metindir (beslemedeki `<script>` çalışmaz, etiket olarak da görünmez) |
| GN-61 | "Güncelle ve yeniden başlat": `yedekler`de `guncelleme` nedenli yeni yedek oluşur; kapı ekranı görünür; program çıkış kodu 0 ile kapanır; günlükte sıra yedek → durdurma → kurucu `paketsiz`; veri kökünde `postmaster.pid` yok; aynı kökle yeniden açılış kurtarmasız ve verisi tam |
| GN-62 | Özeti yanlış besleme: sayfa doğrulama hatasını gösterir, şerit çıkmaz, önbellek klasöründe kurucu kalmaz; besleme düzeltilince yeniden "Denetle" hazır yapar |
| GN-63 | Yedek alınamazken (yedekler klasörünün yerine dosya) güncelleme: onay penceresi yedek hatasını gösterir; program çalışmayı sürdürür (bir kayıt eklenip okunur); günlükte kurucu olayı yok |
| GN-64 | Kapalı besleme: 60 sn beklemeden elle denetimde "öğrenilemedi" metni; şerit, bildirim ve konsol hatası yok; öbür ekranlar çalışır. Eski sürüm veren besleme: "güncel" |
| GN-65 | Tören penceresi açıkken şeridin düğmesi kapalıdır ve nedeni yazar; pencere kapanınca (durum yenilenince) açılır |
| GN-66 | Hazır güncelleme varken pencere çarpıyla kapatılır: kapanış her zamanki gibi; günlükte `guncelleme-kurulum` olayı yok |
| GN-67 | Günlükte ve tanılama dosyasında adres, kapı numarası, yol, dosya adı ve not metni yok. Besleme sayacı: güncelleme adresi verilmeden açılan programdan 0 istek |
| GN-68 | `PG_VERSION` dosyası `16` yapılmış kök: hata ekranı `kume-surumu` metniyle açılır, `postgres.exe` başlamaz; dosya geri alınınca program açılır |
| GN-69 | Taramalar yeni rotayla yeşil (`npm run ui:tara`, `npm run ui:dugme`); değişen yardımcıyı kullanan `yedek.spec.ts` ve `kilit.spec.ts` tek tek yeşil; tam e2e sayısı 192 + yeni testler (tam koşuyu lider yapar) |

## Review Focus (gözden geçirme odağı)

1. **İndirme yarıda kesilir ya da dosya bozuk iner** (zayıf bağlantı, yarım yayımlanmış sürüm). Beklenen: kurulmaz, kullanıcıya
   kendiliğinden hata gösterilmez, sonraki denetimde yeniden iner. → GN-9, GN-22, GN-62
2. **Yedek alınamıyorken güncellemeye basılır** (disk dolu, yedek klasörü yok). Beklenen: kurucu başlamaz, program çalışmayı
   sürdürür, neden söylenir. → GN-24, GN-42, GN-63
3. **Güncelleme en kötü anda istenir:** kura töreni perdedeyken, yedek sürerken, geri yükleme ya da kapanış başlamışken. Beklenen:
   düğme kapalıdır ya da istek hiçbir şeyi durdurmadan reddedilir. → GN-25, GN-40, GN-65
4. **Kurulum başlatılamaz** (arka uç süresinde durmaz, kurucu dosyası açılamaz). Beklenen: program eski sürümle, sağlam veriyle
   yeniden açılır; yarım durumda kalmaz. → GN-26
5. **Bilgisayarda internet hiç yoktur ya da program günlerce kapatılmaz.** Beklenen: her gün sessizce dener, hiçbir bildirim ve hata
   çıkmaz, açılış yavaşlamaz; elle denetimde anlaşılır bir cümle görünür. → GN-8, GN-9, GN-12, GN-64

Aşama planının Review Focus 3 (güncelleme ortasında elektrik kesilir) ve 5'i (birkaç sürüm atlayan güncelleme, göç öncesi yedek)
gerçek kurucu ister: Y8-10 sanal makine senaryolarındadır. Göç öncesi yedek Y8-3'te zorunlu kılındı.

## Lider adımları

1. Onaydan sonra kararlar karta ve aşama planına yazılır; dört oturum açılır, `get_session` ile model ve efor doğrulanır.
2. **Evre A denetimi:** `git diff` (yalnız dört dosya + `depo.ts`), `package-lock.json`da doğrudan yeni paket olmadığı, `npm ls`,
   `npm audit`, üretilen `app-update.yml` / `latest.yml` okuması, GN-1 … GN-5. Önbellek klasörünün ölçülen adı karta yazılır.
3. **Evre B:** "A1 hazır" / "A2 hazır" iletilir; P1 – P3 için `git diff` okuması, dosya listesi denetimi, kabul tablolarının liderce
   koşulması; `apps/web` `npm run build`; P4 "başla".
4. Liderin kendi denemeleri (işçi testinden ayrı): sahte beslemeyle tam tur elle (denetle → hazır → güncelle → kapanış → yeniden
   açılış) · kurulumun yedek, durdurma ve kurucu adımlarında süreç öldürme: sonraki açılış kurtarmasız ve verisi tam · `duman` ve
   soğuk açılış süresi güncellemeden önceki ölçümle karşılaştırılır · koşulardan sonra gerçek `%LOCALAPPDATA%` altında güncelleme
   klasörü ve `C:\ProgramData\IlkAdim` olmadığı.
5. Ekranların açık ve koyu temada gözle denetimi (şerit, onay penceresi, Ayarlar sayfası, kapı ekranı, hata nedeni; 1024 × 640).
6. Tam kapılar (işçiler boştayken): web `tsc`, `lint`, `vitest`, `build` · masaüstü `typecheck`, `lint`, `vitest`, `e2e`, `duman`,
   `ui:tara`, `ui:dugme` · gömülü pgTAP 116 / 4 957 (veritabanı değişmedi; sayı aynı) · satır atıf üç kip 0.
7. Kapanışta lider belgeleri: CLAUDE.md'nin iki cümlesi ("internet yalnız kura rastgeleliği … için kullanılır" ve "izinli dış
   sunucular yalnız iki drand adresi") güncelleme denetimini ve GitHub adresini de sayacak biçimde, köprü sayısı; aşama planına
   K-Y8-23 … 25. `graphify update .` · "Koşu kaydı" · hafıza · 5 satırlık özet → kullanıcı onayıyla tek yerel commit (push Y8-7'ye
   dek yok).

## Kapsam dışı

- Kurucunun kendisi: lisans ekranı, kaldırma düzeni, indirme önbelleğinin temizliği, sürüm numarasının `0.9.x`e geçmesi, simge (Y8-6).
- CI (Y8-7) · yayım hattı, `latest.yml` ve kurucunun GitHub'a yüklenmesi, deponun açılması, sürüm notunun kaynağı (Y8-8).
- Gerçek kurucuyla güncelleme: eski → yeni, kurucunun programı kendiliğinden yeniden açması, elektrik kesintisi, birkaç sürüm atlama,
  gerçek GitHub adresi (Y8-10).
- Kendiliğinden eski sürüme dönüş (K-Y8-12) · `pg_upgrade` (K-Y8-10) · kod imzası · deneme (beta) kanalı · "bu sürümü atla" ·
  indirmeyi duraklatma · güncelleme için ayrı yardım konusu ve rehber (Y8-9).

**Silinen dosya yok; migration yok. Yeni npm paketi yalnız onaylı `electron-updater` 6.8.12.**

---

## Koşu kaydı

- **2026-12-18 — onay ve açılış.** Kullanıcı: "Onaylıyorum" (K-Y8-23, K-Y8-24, K-Y8-25 = (a); dört sapma). Lider kimliği `claude-fable-5-2`,
  efor `high`. Dört oturum açıldı ve `get_session` ile doğrulandı (hepsi `claude-opus-5-5`): P1 `local_b3dcca68-fd8d-4999-b9ef-00ee8134e5df`
  (`high`), P2 `local_8d535a89-00a4-4080-a74e-4a0f8bb45536` (`high`), P3 `local_29480e09-614a-4cb4-ae09-40b72cc90192` (`medium`), P4
  `local_b9bee32c-6895-439d-b382-49820d2b4573` (`high`). Evre A: yalnız P1 çalışıyor; P2 – P4 kartı okuyup bekliyor.
- **2026-12-18 — Evre A kabul (lider denetimi).** Değişen dosyalar yalnız P1'in Evre A listesi (`git diff --name-only`). `npm ls` →
  `electron-updater@6.8.12`; kilit dosyasına giren paketler: `electron-updater`, onun kendi `semver` kopyası, `lodash.escaperegexp`,
  `lodash.isequal`, `tiny-typed-emitter` (hepsi geçişli; `overrides` yok). Üretilen `app-update.yml`: `provider: github`, sahip ve depo
  doğru, **önbellek klasörü adı `ilkadim-updater`**; `latest.yml` alanları `version`, `files` (`url`, `sha512`, `size`), `path`, `sha512`,
  `releaseDate`; `.blockmap` var; asar içinde kütüphane var; kurucu 159 873 064 bayt (çalıştırılmadı). Bekçi 3 dosya 29 / 29,
  `typecheck` 0, `lint` 0, `DUMAN_OK` (Electron 45.7.0), satır atıf üç kip 0, `C:\ProgramData\IlkAdim` yok. GN-1 … GN-5 karşılandı.
  **Açık not:** `npm audit --omit=dev` kurulumdan önce 0, sonra **2 orta düzey, kritik 0** — ikisi de `electron-updater`ın içindeki
  `semver` kopyası (GHSA-rfgr-cjwv-66j6, aralık ayrıştırmada yavaşlama). npm'in önerdiği çözüm kütüphaneyi 6.6.8'e indirmek;
  uygulanmadı. Kabul ölçütü (kritik 0) karşılanıyor; kullanıcıya bildirildi. Karttan sapma: bekçinin eski R-2 testi yayım bloğunun
  varlığını ihlal sayıyordu, artık yalnız kurucu türünü ölçer; yayım iddiaları yeni R-5 … R-8'dedir.
- **2026-12-18 — Evre B başladı.** "A1 hazır" (P2) ve "A2 hazır" (P1) iletildi; ikisi de karttaki metinle aynı (lider okudu). **Lider
  yorumu (P1 sorusu, GN-10):** A2 değişmez; `denetle()` fırlatırsa `baglanti`, `indir()` `GuncellemeDogrulamaHatasi` fırlatırsa
  `dogrulama`, `indir()` başka hata fırlatırsa `bilinmeyen`. **Kartın eksiği (P3 buldu, lider doğruladı):** yeni ayar sayfası
  `apps/web/src/features/settings/messages.ts`te bir satır ister (yoksa `ayar-gruplari.ts` `sayfaMetni` fırlatır) ve
  `apps/web/tests/features/{ayar-gruplari.test.ts,ayar-hub.test.tsx}` sayfa sayımını ölçer; üç dosya P3'ün listesinde yoktu —
  kullanıcıya soruldu, yanıt gelene dek P3 dokunmuyor.
- **2026-12-18 — P1 ve P2 hedefli kabul (lider denetimi).** Lider iki paketin kodunu okudu (`yonetici.ts`, `notlar.ts`, `surum.ts`,
  `kume-surumu.ts`, `test-kipi.ts`, `guncelleyici.ts`, `guncelleme-akisi.ts`, `kopruler/guncelleme.ts`, `giris.ts` / `erisim.ts` /
  `oturum-kurallari.ts` / `arka-uc.ts` farkları): L1 – L13 ve A1 – A3 ile uyumlu; değişen dosyalar iki paketin listesinin içinde
  (`git status`). Lider koşusu: masaüstü `typecheck` 0, `lint` 0; GN-6 … GN-14 ve GN-20 … GN-29'un on dört test dosyası 14 / 14,
  300 / 300; `apps/web` bulut bekçisi 17 / 17 (GN-30); koşu sonunda süreç artığı 0. Tam `vitest` ve e2e kapanış kapısında. P3,
  liste dışı dört dosya (`features/settings/messages.ts`, `tests/features/ayar-gruplari.test.ts`, `tests/features/ayar-hub.test.tsx`,
  `tests/ui/topbar-kilit.test.tsx`) için kullanıcı yanıtını bekliyor.
- **2026-12-18 — dosya listesi genişledi (kullanıcı: "Evet, eklensin").** P3'ün listesine dört dosya eklendi:
  `apps/web/src/features/settings/messages.ts` (yalnız yeni sayfanın ad ve açıklama satırı),
  `apps/web/tests/features/ayar-gruplari.test.ts` ve `apps/web/tests/features/ayar-hub.test.tsx` (yalnız sayfa sayımı),
  `apps/web/tests/ui/topbar-kilit.test.tsx` (sahte köprüye üç üye; iddia değişmez). Kabul ölçütleri ve paket sayısı değişmedi.
- **2026-12-18 — P3 hedefli kabul, P4 başladı.** Lider P3'ün bileşenlerini ve farklarını okudu (şerit, onay penceresi, kartlar, sayfa,
  kapı ekranı, K-Y8-25 kısa uyarı; sürüm notu düz metin, `dangerouslySetInnerHTML` yok, ekran metninde "internet" yok); değişen
  dosyalar P3 listesi + onaylı dört dosyanın içinde, dört dosyadaki değişiklik izinli kapsamla sınırlı. Lider koşusu (`apps/web`):
  `tsc --noEmit` 0, `lint` 0, hedefli 38 dosya 687 / 687 (GN-40 … GN-47 dosyaları, bekçiler, sayım testleri dahil), `npm run build`
  başarılı. P3'ün bildirdiği açık: onay penceresinin beş testi koddan sonra yazıldı, davranış düzeyinde kırmızısı görülmedi (GN-60 /
  GN-63 pencere testleri aynı davranışı gerçek pencerede ölçecek). P4'e "başla" iletildi.
- **2026-12-18 — P4 raporu geldi; kartın ikinci eksiği.** P4: `guncelleme.spec.ts` 9 / 9 (GN-60 … GN-68), tarama rota listeleri,
  `apps/desktop/README.md` ve `teknik-mimari.md` §21 (lider farkı okuyor; gerçek `%LOCALAPPDATA%` altında program klasörü yok).
  **Eksik (P4 buldu, lider ölçtü):** `apps/desktop/tests/paket-bekcisi.test.ts` onaylı bağımlılık adlarını birebir sayar (on iki ad);
  `electron-updater` listede olmadığı için 1 test kırmızı (`+ "electron-updater"`). Dosya hiçbir paketin listesinde yok ve kabul
  komutlarında adı geçmiyor — kullanıcıya soruldu. Lider Evre A denetiminde yalnız GN-4'ün üç dosyasını koşmuştu; tam `vitest`
  koşulsaydı o gün görülürdü (ders: bağımlılık ekleyen kartta `paket-bekcisi` dosya listesine yazılır ve Evre A kapısında koşulur).
- **2026-12-18 — lider tam turu (P1 – P4 sonrası); kartın üçüncü eksiği.** Masaüstü tam `vitest`: 102 dosyanın 100'ü, 1810 testin
  1807'si yeşil; 3 kırmızı. Tam e2e: 201 testin 200'ü yeşil (41,5 dk); 1 kırmızı. Süreç artığı 0; gerçek `%LOCALAPPDATA%` altında
  program klasörü yok. Kırmızıların hepsi kartın dosya listesi eksiğinden, ürün kusuru değil:
  (1) `tests/paket-bekcisi.test.ts` — onaylı ad listesinde `electron-updater` yok (yukarıdaki madde).
  (2) `tests/vm-adim-uret.test.ts` iki test — ekran turu 30 adres bekliyor, yeni ayar sayfasıyla 31 oldu.
  (3) `tests/e2e/surucu.spec.ts` — sürücünün turu yeni sayfayı geziyor, beklenen liste (`tests/e2e/yardimci/tur.ts`) içermiyor.
  Y8-3'te Yedekleme sayfası eklenirken aynı zincir güncellenmişti (`arac/vm/adim-uret.ts`, `arac/vm/tur-beklenen.json`,
  `tests/e2e/yardimci/tur.ts`, `tests/e2e/surucu.spec.ts`, `tests/vm-adim-uret.test.ts`); bu kart zinciri dosya listesine yazmadı
  (ders: ayar sayfası ekleyen kartta "tur zinciri"nin beş dosyası listeye yazılır). Altı dosya için kullanıcıya soruldu.
- **2026-12-18 — dosya listesi ikinci kez genişledi (kullanıcı: "Evet, eklensin").** P1'e `apps/desktop/tests/paket-bekcisi.test.ts`
  (onaylı ad listesine `electron-updater`, "on iki" → "on üç"). P4'e ekran turu zinciri: `apps/desktop/tests/e2e/yardimci/tur.ts`
  (yeni adres, 30 → 31), `apps/desktop/arac/vm/tur-beklenen.json` (yeni kayıt), `apps/desktop/arac/vm/adim-uret.ts` (yalnız yorum),
  `apps/desktop/tests/vm-adim-uret.test.ts` (30 → 31), `apps/desktop/tests/e2e/surucu.spec.ts` (yalnız yorum). Ürün davranışı,
  kabul ölçütleri ve paket sayısı değişmedi. İki oturuma iletildi.
- **2026-12-18 — iki düzeltme geldi.** P1: `paket-bekcisi.test.ts` (onaylı listeye `electron-updater`, "on üç"). P4: ekran turu
  zinciri 31 adres (`tur.ts`, `tur-beklenen.json` yeni kayıt — değer sürücü çıktısından, `adim-uret.ts` ve `surucu.spec.ts` yalnız
  yorum, `vm-adim-uret.test.ts` sayım) ve `apps/desktop/README.md`deki "30 adreslik" → 31. Lider farkları okudu: altı dosyada yalnız
  izinli kapsam. Lider kapıları koşuyor.
- **2026-12-18 — lider kapıları (iki düzeltmeden sonra); kartın dördüncü eksiği.** Masaüstü: `typecheck` 0, `lint` 0, tam `vitest`
  102 / 102 dosya, 1810 / 1810; hedefli pencere testleri (`surucu`, `guncelleme`, `ilk-acilis`, `panel`, `saglik-kilidi`, `yedek`,
  `geri-yukleme`) 69 / 69 (28,7 dk); `ui:tara` 2 / 2, `ui:dugme` 1 / 1; `DUMAN_OK` (Electron 45.7.0); gömülü pgTAP dosya 116,
  iddia 4957 / 4957, `veriDegisti=0`. Süreç artığı 0; gerçek `%LOCALAPPDATA%` altında program klasörü ve `C:\ProgramData\IlkAdim` yok.
  Web: `tsc` 0, `lint` 0, `build` başarılı; tam `vitest` 411 dosyanın 408'i, 7518 testin 7513'ü — **5 kırmızı, üç dosya**, hepsi
  yeni ayar sayfasının web zinciri (Y8-3'te Yedekleme için aynı zincir güncellenmişti, bu kart listeye yazmadı):
  (1) `tests/appshell-lazy-guard.test.ts` — rota sarmalayıcı sayımı 51 → 52 (iki iddia);
  (2) `tests/components/komut-kutusu-mantik.test.ts` — ayar sayfası sayımı 9 → 10, tek kampüste 8 → 9 (iki iddia);
  (3) `tests/features/yardim-icerik.test.ts` — "her ayar sayfası bir yardım konusunda geçer": Güncelleme sayfasının yardım konusu yok.
  (3) yalnız sayım değil: `src/features/help/icerik/konular-yonetici.ts`e yeni bir yardım konusu (ekran metni) ister;
  `tests/features/help-api.test.ts` konu sayımı da değişebilir. Beş dosya ve konu metni için kullanıcıya soruldu.
- **2026-12-18 — dosya listesi üçüncü kez genişledi (kullanıcı: "Evet, eklensin").** P3'e yeni ayar sayfasının web zinciri:
  `apps/web/src/features/help/icerik/konular-yonetici.ts` (yeni yardım konusu `yonetici-guncelleme`; başlık "Programı güncelleme",
  özet ve beş adım kullanıcının onayladığı metinle), `apps/web/tests/features/yardim-icerik.test.ts` ve
  `apps/web/tests/features/help-api.test.ts` (konu sayımı), `apps/web/tests/appshell-lazy-guard.test.ts` (51 → 52),
  `apps/web/tests/components/komut-kutusu-mantik.test.ts` (9 → 10). P3'e iletildi.
- **2026-12-18 — P3'ün web zinciri düzeltmesi geldi; lider okudu.** Beş dosya, başka dosya yok. Yardım konusu `yonetici-guncelleme`
  kullanıcının onayladığı metinle birebir, `yonetici-geri-yukleme` konusunun ardında; konu sayımı 54 → 55 (iki test), rota sarmalayıcı
  sayımı 51 → 52 (toplam 57), ayar sayfası sayımı 9 → 10 (tek kampüste 8 → 9). `yardim-icerik` testine yeni konu için bir `describe`
  eklendi (Y8-3'teki Yedekleme örneğinin biçimi). Lider: `tsc --noEmit` 0, `lint` 0, beş hedefli dosya 106 / 106. **Not:** kartın
  "Kapsam dışı" bölümü "güncelleme için ayrı yardım konusu (Y8-9)" diyordu; "her ayar sayfası bir konuda geçer" bekçisi konuyu bu koşuda
  zorunlu kıldı — konu bu koşuda yazıldı, rehber Y8-9'da kalır.
- **2026-12-18 — lider denemesi, sahte beslemeyle tam tur (işçi testinden ayrı; kendi beslemem, istek başlıkları kaydedildi): geçti.**
  Boş kökten ilk kurulum → "Denetle" → şerit "Yeni sürüm hazır: 0.0.9" → onay penceresi → "Güncelle ve yeniden başlat" → çıkış kodu 0.
  Günlükte sıra `yedek:tamam` → `durdurma:tamam` → `kurucu:paketsiz`; küme `shut down`; bir `-guncelleme.ilkyedek`; kapanış yedeği
  olayı 0; `ag-engellendi` 0; günlükte besleme adresi, dosya adı ve not metni yok. Yeniden açılış 3,4 sn, kurtarma satırı yok, işaret
  kaydı yerinde, adres verilmeyen programdan beslemeye istek 0. Sürüm notu: beslemeye `<b>`, `<script>` ve `&amp;` içeren not kondu;
  pencerede düz metin "Kalin yazi / Ikinci satir & son" göründü, not alanında alt öğe 0, betik çalışmadı.
- **2026-12-18 — lider bulgusu (kart öngörmedi): kütüphane her denetimde beslemeye `x-user-staging-id` başlığı gönderiyor.** Besleme
  isteklerinin başlık adları: `accept`, `accept-encoding`, `accept-language`, `cache-control`, `connection`, `host`, `sec-fetch-*`,
  `user-agent` (`electron-builder`), `x-user-staging-id`; çerez ve yetki başlığı yok. Kaynak: `electron-updater` `AppUpdater.js`
  `getOrCreateStagingUserId` — rastgele bir kimlik üretir, `userData\.updaterId` dosyasına yazar ve her denetimde aynısını gönderir
  (kademeli dağıtım içindir; bu üründe kullanılmıyor). Okul verisi değildir, ama kuruluma özgü kalıcı bir kimliktir ve gerçek programda
  GitHub'a gider. Ürün kodu değişikliği ister (güncelleme oturumunun giden başlıklarından silmek); kullanıcıya soruldu.
- **2026-12-18 — soğuk açılış:** kütüphane yalnız ilk denetimden hemen önce dinamik ithalle yüklenir (`src/ana/guncelleyici.ts`), ilk
  denetim arka uç hazır olduktan 60 sn sonradır (`ILK_GECIKME_MS`); açılış yoluna kod eklenmedi. Ölçülen yeniden açılış 3,4 sn
  (Y7-10'da 3,5 – 3,9 sn).
- **2026-12-18 — lider denemesi, kurulum sırasında ana süreç zorla sonlandırıldı: 10 / 10 temiz.** Onaya basıldıktan 100, 200, 350 ve
  500 ms sonra ana süreç öldürüldü (yedek alınırken ve yedek bittikten sonra, durdurma sırasında); 700 – 2 600 ms'lik altı denemede
  kurulum zaten bitmişti (küçük veride yedek + durdurma 0,7 sn'den kısa; paketsiz programda kurucu adımı anlıktır). Her denemede küme
  0,5 – 0,6 sn içinde `shut down` durumuna geldi (nöbetçi), sonraki açılış 3,3 – 3,4 sn, kurtarma satırı yok, onaydan önce eklenen
  işaret kaydı yerinde. Gerçek kurucunun çalıştığı an bu bilgisayarda denenemez; Y8-10'un sanal makine turundadır.
- **2026-12-18 — ekranların gözle denetimi (liderin kendi pencere denemesi, 1024 × 640, açık ve koyu tema): sorun yok.** Altı ekran,
  iki temada: Ayarlar → Okul → Güncelleme ("Henüz denetlenmedi" ve "Yeni sürüm hazır"), panelin üstündeki şerit, onay penceresi (sürüm,
  not kutusu, "Sonra" / "Güncelle ve yeniden başlat"), kapı sayfasında "Güncelleme kuruluyor" (düğmesiz), açılış hata ekranında küme
  sürümü nedeni. Taşma, kesilme, okunmayan renk yok. Küme sürümü ekranı gerçek durumla üretildi: kökün `pg\PG_VERSION` dosyası `16`
  yapıldı → PostgreSQL başlatılmadı, günlükte `kume-surumu-uyusmuyor {"kume":16,"program":17}`, dosyaya dokunulmadı.
- **2026-12-18 — web kapıları yinelendi (P3 düzeltmesinden sonra): yeşil.** `tsc --noEmit` 0, `lint` 0, tam `vitest` 411 / 411 dosya,
  7519 / 7519 test, `npm run build` başarılı. Satır atıf üç kip `"isaretsiz":0`. Dosya sahipliği: çalışma ağacında 81 dosya, hepsi
  paket listelerinde ya da liderin belgeleri. `npm audit --omit=dev` değişmedi: 2 orta düzey (kütüphanenin içindeki `semver`),
  kritik 0. Masaüstü pencere testleri bu son web değişikliğinden (yardım konusu, test sayımları) sonra yeniden koşulmadı: değişen
  ürün dosyası yalnız yardım içeriğidir.
- **2026-12-18 — kabul ölçütü genişledi (kullanıcı: "Evet, silinsin"): kurulum kimliği başlığı beslemeye gitmez.** P2: saf işlev
  `src/ana/kurallar/erisim.ts` + güncelleme oturumunda `onBeforeSendHeaders` (`src/ana/oturum-kurallari.ts`) + `tests/kural-erisim.test.ts`.
  P4: sahte besleme başlık adlarını kaydeder, pencere testinde "beslemeye `x-user-staging-id`, çerez ve yetki başlığı gelmedi" iddiası;
  README ve teknik-mimari §21.20'ye birer cümle. Dosyalar iki paketin listesindeydi; yeni dosya yok. İki oturuma iletildi.
- **Not:** P3 yardım konusunu Yedekleme'nin değil Geri yükleme konusunun ardına koydu (Y8-4'ün "geri yükleme konusu yedekleme konusundan
  hemen sonra gelir" testi öbür sırayı düşürüyordu); lider kabul etti, metin birebir.
- **2026-12-18 — kurulum kimliği başlığı işi geldi; lider okudu ve ölçtü: kabul.** P2: `guncellemeBasliklari` (saf, harf biçiminden
  bağımsız, girdiyi değiştirmez), güncelleme oturumunda `onBeforeSendHeaders`, `kural-erisim` testine dört iddia, `guncelleyici` testinin
  Electron taklidine dinleyici + bir bağlantı iddiası (taklitte dinleyici yoktu, 15 test düşüyordu; dosya P2'nin listesinde). P4: sahte
  besleme başlık adlarını kaydeder, GN-60'a "hiçbir istekte `x-user-staging-id`, `cookie`, `authorization` yok" iddiası (P2'den önce
  kırmızı görüldü), README ve teknik-mimari §21.20'ye birer cümle. Lider: `typecheck` 0, `lint` 0, `derle` 0; pencere testleri
  `guncelleme` + `kopruler` + `acilis-hatasi` 23 / 23; `DUMAN_OK`; **kendi beslemesiyle tam tur yinelendi: başlık adlarında
  `x-user-staging-id` artık yok**, turun öbür ölçümleri aynı (sıra, yedek, kurtarmasız açılış 3,3 sn). Tam `vitest` 102 dosya, 1815
  testin 1814'ü: tek kırmızı `tests/kilit-yonetici.test.ts` "parola ve anahtar denemeleri aynı sayaçta …" 5 000 ms sınırını 32 ms aştı
  (dosya ve kilit kodu bu koşuda değişmedi; tek başına üç koşuda 50 / 50) — yük altında sınıra yakın test, kapsam dışı bulgu.
  Tam pencere testi turu (201 test), `ui:tara` ve `ui:dugme` bu son değişiklikten sonra yeniden koşulmadı; değişen ürün kodu yalnız
  güncelleme oturumunun giden başlık süzgecidir.
- **2026-12-18 — kapanış:** kullanıcı onayıyla ("Evet, commit at") tek yerel commit; push yok. `graphify update .` koşuldu.
