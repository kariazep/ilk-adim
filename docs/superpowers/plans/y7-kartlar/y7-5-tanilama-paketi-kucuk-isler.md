# Y7-5 — Tanılama paketi ve küçük işler

> **DURUM:** ONAYLI 2026-12-15 — kullanıcı "Evet, onaylıyorum": kartın tamamı, K-Y7-23 / 24 / 25 (hepsinde (a))
> ve "A4 — Metinler" bölümündeki yeni cümleler. **KOŞU BİTTİ 2026-12-15** — kapıların tamamı yeşil, bir geri
> gönderim (P1) ilk seferde kapandı (ayrıntı "Koşu kaydı"). **KAPANDI 2026-12-15, commit `f6990357`** (kullanıcı
> onayıyla — "Evet, commit at" — tek yerel commit; push Y7 kapanışında).
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-11-y7-yerel-karsiliklar-plani.md` (Y7-5 satırı, K-Y7-9, modül
> yerleşimi, Güvenlik girdisi 3, silme listesi "Y7-5"). **Devirler:** Y7-1 K-Y7-14 (a) (mazeret belgesi yolu; tanılama
> paketinde dosya klasörü yalnız sayı ve toplam boyut) · Y7-4 (Sahne doğrulama şeridindeki "tarayıcınız" metni) ·
> K-Y6-18 (Y5'ten iki küçük iş) · Y5-7 kapsam dışı bulguları (bu koşunun dosyalarına düşenler).

**Hedef:** Bu koşunun sonunda (1) Ayarlar → Hesabım → Profilim'deki "Tanılama dosyası oluştur" düğmesi, içinde
kişisel veri, okul adı ve gizli değer bulunmayan tek bir düz metin dosyasını kullanıcının seçtiği yere kaydeder;
(2) uygulamanın hiçbir ekran metni internet bağlantısından, tarayıcıdan, sayfa yenilemekten ya da sunucudan söz
etmez ve bunu bir bekçi testi korur; (3) Yardım Merkezi yerel uygulamanın beş konusunu anlatır; (4) mazeret
kaydındaki kullanılmayan belge yolu veritabanından, işlevden ve ekrandan kalkmıştır; (5) Y5'ten devreden iki küçük
iş kapanmıştır.

**Yaklaşım:** Tanılama ayıklaması **izin listesiyle** çalışır: günlük satırından yalnız bilinen, kısa ve desenli
değerler geçer; geri kalan her şey (serbest metin, hata iletisi, yol) atılır. Yeni tek köprü kanalı açılır; kayıt
penceresi "PDF raporu" köprüsünün (`kopruler/pdf.ts`) düzenini izler. Metin taraması mekaniktir: aynı eski cümle her
yerde aynı yeni cümleyle değişir; yeni cümleler bu kartta birebir yazılıdır. Mazeret belgesi yolu tek migration ile
kalkar; işlev gövdesi katalogdan alınır.

---

## Kanıt (lider ölçümü, 2026-12-15, HEAD `baacd22f`)

| Konu | Yer | Ölçüm |
| --- | --- | --- |
| Günlük biçimi | `apps/desktop/src/cekirdek/gunluk.ts` | Satır başına JSON `{"z","d","o","a"}`; düzeyler `bilgi` / `uyari` / `hata`; 1 MB'ta döner, 5 dosya; adı sır sözcüğü içeren anahtar `[gizli]`; `hatayiSerilestir` `ad` / `mesaj` / `yigin` yazar (serbest metin). Serbest metin taşıyabilen olaylar: `beklenmeyen-hata`, `kilitle` (hata nesnesi), `ef-cikti` (`satir`), `ag-engellendi` (`koken`) |
| Kayıt penceresi örneği | `apps/desktop/src/ana/kopruler/pdf.ts`, `packages/shared/src/masaustu-kopru.d.ts` | `KaydetSonucu = { durum: 'kaydedildi' } \| { durum: 'vazgecildi' } \| { durum: 'hata' }`; işleyici hata fırlatmaz; günlüğe yalnız durum / bayt / hata kodu |
| Köprü kanalları | `apps/desktop/src/ana/kopru-kanallari.ts`, `tests/ana-bekcisi.test.ts` | `KANALLAR` 20 anahtar; bekçi `toHaveLength(20)` ve preload ile birebir küme arar. Köprüler `kopruler/bagla.ts` içinde sırayla bağlanır |
| Kayıt penceresi test yardımcısı | `apps/desktop/tests/e2e/yardimci/uygulama.ts` | `showSaveDialogSync` sahtesi `kaydetYolu` döndürür ve çağrıyı `kaydetPencereleri` listesine yazar |
| Köprünün tam tipli sahteleri | `apps/web/tests/features/masaustu/acilis-kapisi.test.tsx`, `apps/web/tests/lib/masaustu.test.ts`, `apps/web/src/routes/dev/showcase/acilis-section.tsx` | Üçü `IlkadimKoprusu` tipinde tam nesne kurar; arayüze yöntem eklenince `tsc` düşer |
| Uygulama kilidi kartının yeri | `apps/web/src/routes/settings/hesabim/profil.tsx` | `id="ayar-giris-yontemi"` kartında köprü varken `KilitAyarlariBolumu` |
| "Okul müdürü" çapası | `routes/settings/okul/bilgiler.tsx`, `features/settings/ayar-dizini.ts` | Çapalar `ayar-logo`, `ayar-okul-adi`, `ayar-sehir`, `ayar-okul-telefonu`, `ayar-adres`; `principalName` alanının çapası ve dizin kaydı YOK |
| "Yetkili İmza" hizası | `features/official-letter/components/belge-govde.tsx` | Yetkili sütununda ad satırı `imzaYetkiliAdi` boşken hiç çizilmiyor; veli sütununda dört satır, yetkili sütununda üç satır kalıyor |
| Web dönemi cümleleri | `apps/web/src/**/messages.ts`, `routes/route-messages.ts` | "Bağlantınızı kontrol edip tekrar / yeniden deneyin." 42 satır, 35 dosya · "Tarayıcı pano erişimine izin vermiyor olabilir." 9 satır, 7 dosya · "Sayfayı yenileyip tekrar deneyin" 7 satır, 5 dosya + kök hata ekranı 1 · "İnternet bağlantısı…" 10 satır, 10 dosya · Sahne `features/lottery/sahne/messages.ts` 8 satır · "sunucu tarafında / tarafından" 3 satır · dış adres (`http`) 0 |
| Metni birebir anan testler | `apps/web/tests/routes/hukuki-onay.test.tsx`, `tests/features/privacy-api.test.ts`, `apps/desktop/tests/mesajlar.test.ts`, `apps/desktop/tests/e2e/kura.spec.ts` | Dördü değişecek cümlelerden birini düz metin olarak taşıyor |
| Yardım Merkezi | `features/help/icerik/konular-yonetici.ts`, `tests/features/yardim-icerik.test.ts` | 47 konu, 5 sık sorulan; yerel uygulama konusu 0; `yonetici-profilim` özeti "şifrenizi" diyor. Test kuralları: özet ≤ 160, adım ≤ 200 ve 1–6 adet, ikinci tekil şahıs yok, her etiket adımda ve bir `messages.ts` dosyasında AYNEN geçer, `ekran.yol` geçerli rota |
| Mazeret belgesi yolu | Katalog (yerel yığın) | Kolon `public.absence_notices.document_path` (1 satır, dolu 0) · işlev `create_absence_notice(uuid,uuid,date,date,text,text,text)`: yedinci parametre dolu gelirse `gecersiz_girdi` · EXECUTE: `authenticated`, `postgres`, `service_role` · kolonu anan politika, görünüm, tetikleyici 0 |
| Mazeret belgesi — istemci | `features/absence/api.ts`, `features/attendance/components/bekleyen-mazeretler.tsx`, `features/absence/messages.ts` | `documentPath` alanı, `p_document_path` argümanı, `signAbsenceDocumentView`, "Belgeyi Görüntüle" düğmesi, `belge` metin bloğu (8 anahtar) |
| Mazeret belgesi — testler | `supabase/tests/database/35_absence_notices.sql` (`plan(48)`, 29 numaralı iddia), `147_y5_yonetici_duman.sql` (yedi argümanlı tek çağrı), `apps/web/tests/features/absence-api.test.ts`, `tests/routes/attendance-excuses.test.tsx`, `tests/routes/attendance-mazeret.test.tsx` | — |
| Y5-7 devirleri | `features/children/messages.ts`, `features/bulletins/messages.ts`, `features/absence/api.ts` | `davet_zaten_var` kodunu üreten işlev katalogda 0; `zaten_bagli` kodunu yalnız `link_guardian_child` üretir · `BULLETINS_METIN.veli` bloğunda okunmayan anahtarlar (Y5-7 kaydı: üç) · `absenceKeys.mine` yalnız tanım + bir geçersizleme, okuyan sorgu 0 |
| Tabanlar (Y7-4 kapanışı) | Y7-4 kartı "Koşu kaydı" | Masaüstü vitest 73 dosya / 1 174 test · e2e 119 · duman `DUMAN_OK` · gömülü pgTAP 116 dosya / 4 954 iddia · parite `PARITE_OK kume=0 govde=0 bilinenDisi=0` · web vitest 412 / 7 443 · giriş paketi 248,04 KB (bütçe 296) · migration 292, en büyük damga `20261213100000` |

## Kullanıcı kararları (2026-12-15)

- **K-Y7-23 (a) — Metin taramasının genişliği:** ölçülen web dönemi cümlelerinin hepsi bu koşuda düzeltilir.
- **K-Y7-24 (a) — Yardım Merkezi:** beş yeni konu eklenir (uygulama kilidi, kurtarma anahtarı, sağlık bilgileri
  kilitli, bekleyen imha, tanılama dosyası).
- **K-Y7-25 (a) — Tanılama paketinde hata iletisi:** ileti metni pakete GİRMEZ; yalnız olay adı, hata türü, hata
  kodu ve kodun hangi dosyasında oluştuğu yazılır.

## Lider kararları

- **G1 — Ayıklama izin listesiyledir.** Tanınmayan her değer atılır; "yasak kalıpları sil" yaklaşımı tek başına
  kullanılmaz (ad-soyad kalıpla yakalanamaz). Kurallar A2'de.
- **G2 — Tanılama kartının yeri:** Ayarlar → Hesabım → Profilim, "Uygulama kilidi" kartından sonra; yalnız köprü
  varken çizilir. Ayar aramasına kayıt EKLENMEZ: tarayıcı kipinde çapa bulunmaz; kayıt Y7-7'de tarayıcı kipi
  kalkınca eklenir.
- **G3 — Dosya adı ve içerik:** varsayılan ad `IlkAdim-Tanilama-<YYYY-AA-GG>.txt` (yerel tarih); UTF-8, BOM yok;
  son 1 000 günlük satırı. Bilgisayar adı, Windows kullanıcı adı, veri kökü yolu ve okul adı pakete yazılmaz.
- **G4 — "İnternet bağlantısı…" cümleleri de taramaya girer.** Kullanıcıya sayımı sunulan beş kümenin dışında, aynı
  türden 10 satır daha ölçüldü; K-Y7-23 (a) kapsamında sayıldı ve yeni cümleleri A4'te yazıldı.
- **G5 — Dokunulmayan metinler (izinli):** `features/legal/metinler.ts` (hukuki; Y10, K-YW-53) ·
  `features/settings/messages.ts` "Giriş yöntemi" kartı ve `features/onboarding/messages.ts` (tarayıcı kipi; Y7-7) ·
  `packages/shared/src/announcement-templates.ts` "okulumuz web sitesini" (okulun kendi sitesi) ·
  `supabase/functions/lottery-report/sozlesme.ts` "Drand (çevrimiçi rastgelelik ışını)" (yöntem adı) ·
  `apps/web/e2e/kura-kabul.spec.ts` (Y7-7 taşıma tablosu).
- **G6 — Yardım konusunda arama sözcüğü olarak "şifre" KALIR.** Kullanıcı "şifre" yazarak arar; sözcük ekranda
  görünmez. Düzeltilen yalnız görünen özet cümlesidir.
- **G7 — Mazeret işlevi:** eski yedi parametreli imza `drop` edilir, altı parametreli yeni imza yaratılır; gövde
  katalogdaki gövdenin aynısıdır, yalnız `p_document_path` parametresi, onu sınayan `if` bloğu ve `insert`teki
  `document_path` kolonu çıkar. Yetkiler bugünküyle aynı kalır (G40 üçlü `revoke` + bugünkü `grant`ler).
- **G8 — `manage-child-documents` programındaki `absence-notice` dalı bu koşuda DEĞİŞMEZ.** Silme listesi üç kalemi
  sayar (kolon, parametre, ekran bağlantısı); program birden çok bekçi testine bağlı. Kolon kalkınca o klasöre yol
  yazan hiçbir kayıt kalmaz. Dalın silinmesi Y10 temizlik adayıdır.
- **G9 — Sayım iddiaları:** `ana-bekcisi` 20 → 21; `yardim-icerik` 47 → 52; `35_absence_notices.sql` `plan(48)` →
  `plan(51)` (29 numaralı iddia çıkar, dört yeni iddia girer); gömülü pgTAP toplamı 4 954 → 4 957.

---

## Arayüzler (paketler arası; önceden sabit)

### A1 — Köprü (P1 yazar, P2 kullanır)

`packages/shared/src/masaustu-kopru.d.ts` — `IlkadimKoprusu` arayüzüne tek yöntem:

```ts
/** Tanılama dosyasını kullanıcının seçtiği yere kaydeder. Hata fırlatmaz. */
tanilamaKaydet(): Promise<KaydetSonucu>;
```

Kanal: `KANALLAR.tanilamaKaydet = 'ilkadim:tanilama-kaydet'` (`invoke`, yük yok). P1 bu dosyayı İLK adımda
düzenler; P2 tipi orada bulamazsa beklemez, lidere sorar.

### A2 — Ayıklama kuralları (P1)

Girdi günlük satırı `{"z","d","o","a"}`. Çıktı satırı: `<z> <d> <o> <anahtar=değer …>`.

- Satır JSON değilse, `z` ISO tarih-saat değilse, `d` üç düzeyden biri değilse ya da `o`
  `^[a-z0-9-]{1,40}$` desenine uymuyorsa satır atılır ve "atılan satır" sayacı artar.
- `a` içindeki her anahtar için (anahtar adı `^[A-Za-z][A-Za-z0-9]{0,30}$` değilse anahtar atılır):
  - sayı: sonlu sayı geçer; mutlak değeri 10 000 000 000 ve üstü olan tam sayı `[sayı]` yazılır;
  - mantıksal ve `null`: geçer;
  - dize: yalnız anahtar `DIZE_IZINLI_ANAHTARLAR` kümesindeyse, uzunluğu ≤ 64 ise,
    `^[A-Za-z0-9_.:/-]+$` desenine uyuyorsa ve içinde 20 ya da daha uzun kesintisiz `[A-Za-z0-9_-]` dizisi ile 11
    ya da daha uzun rakam dizisi yoksa geçer; yoksa `[çıkarıldı]` yazılır;
  - hata nesnesi (`ad` / `mesaj` / `yigin` taşıyan): `ad` (`^[A-Za-z]{1,40}$`) ve varsa `kod`
    (`^[A-Z0-9_]{1,24}$`) geçer; `mesaj` ATILIR; `yigin`den en çok 5 çerçeve, her biri yalnız `dosyaAdı:satır`
    (klasör yolu yok; dosya adı `^[A-Za-z0-9_.-]+\.(ts|js|cjs|mjs|cts)$`);
  - başka her nesne ve dizi: `[çıkarıldı]`.
- `DIZE_IZINLI_ANAHTARLAR`, `apps/desktop/src` içindeki günlük çağrılarının envanterinden çıkarılır ve P1 raporunda
  tablo olarak verilir (anahtar · örnek değer · hangi olay). `mesaj`, `satir`, `yigin`, `yol`, `dosya`, `kok`,
  `dizin` ve kişi ya da okul adı taşıyabilecek hiçbir anahtar kümeye GİRMEZ.
- Son süzgeç (bütün metne): veritabanı sırları bellekteyse `maskele` (`cekirdek/vt-sirlari.ts`); e-posta deseni,
  `eyJ` ile başlayan belirteç deseni ve 11+ rakam dizisi `[çıkarıldı]` olur.

### A3 — Dosyanın başlığı (P1)

```
İLK ADIM tanılama dosyası
Oluşturulma: <ISO 8601>
Uygulama sürümü: <sürüm> (paketli: evet | hayır)
Electron <sürüm> · Chrome <sürüm> · Node <sürüm>
Windows <sürüm> (<mimari>) · bellek <toplam GB>
Disk şifrelemesi: <durum kodu>
Dosya klasörü: <dosya sayısı> dosya, <toplam bayt> bayt
Günlük: <okunan dosya sayısı> dosya, son <n> satır, atılan <k> satır
--- günlük ---
```

Disk şifrelemesi ya da dosya klasörü okunamazsa o satıra `okunamadı` yazılır; paket yine üretilir.

### A4 — Metinler (BİREBİR)

**P1 — `apps/desktop/src/mesajlar/ana.ts`:** yeni blok `tanilama: { baslik: 'Tanılama dosyasını kaydet', suzgec:
'Metin dosyası' }` · `dosyaAc.okunamadi`: `'Belge okunamadı. Lütfen yeniden deneyin.'`

**P2 — `features/masaustu/messages.ts`, yeni blok `tanilama`:**

| Anahtar | Metin |
| --- | --- |
| `baslik` | Tanılama dosyası |
| `aciklama` | Bir sorun yaşadığınızda destek için bu dosyayı oluşturup iletin. Dosyada öğrenci, veli ya da okul bilgisi bulunmaz; yalnız uygulamanın teknik kayıtları yer alır. |
| `kaydet` | Tanılama dosyası oluştur |
| `kaydedildi` | Tanılama dosyası kaydedildi. |
| `hata` | Tanılama dosyası oluşturulamadı. Lütfen tekrar deneyin. |

**P2 — `features/settings/messages.ts`:** `hesabim.aciklama` → `Kişisel bilgileriniz, uygulama parolanız ve
sistemdeki verileriniz.` · `hesabim.sayfalar.profil.aciklama` → `Ad, tema, uygulama kilidi ve sistemdeki
verileriniz.` · iki "Bağlantınızı kontrol…" satırı T1'e göre.

**P3 / P4 — değişim tablosu** (cümlenin geri kalanı ve noktalaması korunur):

| No | Eski | Yeni |
| --- | --- | --- |
| T1 | `Bağlantınızı kontrol edip tekrar deneyin.` · `Bağlantınızı kontrol edip yeniden deneyin.` | `Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.` |
| T2 | `Tarayıcı pano erişimine izin vermiyor olabilir.` | `Lütfen tekrar deneyin.` |
| T3 | `Sayfayı yenileyip tekrar deneyin.` · `— sayfayı yenileyip tekrar deneyin.` | `Uygulamayı kapatıp yeniden açın ve tekrar deneyin.` · `— uygulamayı kapatıp yeniden açın ve tekrar deneyin.` |
| T4 | `route-messages.ts` `kokHata.aciklama` | `Beklenmeyen bir sorun oluştu. Yeniden yüklemek genellikle çözer.` |
| T5 | `İnternet bağlantısı yok görünüyor.` | `İşlem şu anda yapılamıyor.` |
| T6 | `— bağlantı gelince tekrar deneyin.` | `— tekrar deneyin; sorun sürerse uygulamayı kapatıp yeniden açın.` |
| T7 | `auth/messages.ts`: `Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.` | `İşlem şu anda yapılamıyor. Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.` |
| T8 | `attendance-alerts/messages.ts`: `İnternet bağlantınızda bir sorun var.` | `İşlem şu anda yapılamıyor. Tekrar deneyin.` |
| T9 | `attendance-alerts/messages.ts` (2 satır): `belge üretilirken sunucu tarafında otomatik doldurulur` | `belge üretilirken otomatik doldurulur` |
| T10 | `lottery/messages.ts`: `…gruba göre sunucu tarafından belirlenir.` | `…gruba göre kendiliğinden belirlenir.` |

T5 notu: `features/lottery/messages.ts` içindeki `baglanti` satırı yalnız drand çekimi hatasında kullanılıyorsa
DEĞİŞMEZ ve bekçinin izinli listesine gerekçesiyle yazılır; genel hata eşlemesiyse T5'e göre değişir.

**P3 — Sahne (`features/lottery/sahne/messages.ts`), sırayla sekiz metin:**

| Eski | Yeni |
| --- | --- |
| Tarayıcı bağımsız doğrulama | Bağımsız doğrulama |
| Çekiliş sonucunu tarayıcınız bağımsız olarak üretti ✅ | Çekiliş sonucu bu pencerede bağımsız olarak yeniden üretildi ✅ |
| Çekiliş sonucu tarayıcınızda doğrulanamadı ❌ | Çekiliş sonucu bu pencerede doğrulanamadı ❌ |
| Tarayıcınızda hesaplanıyor… | Bu pencerede hesaplanıyor… |
| …hash'ler tarayıcınızda hiçbir veri sunucuya gönderilmeden yeniden hesaplanır. | …hash'ler bu pencerede yeniden hesaplanır. |
| …içerdiğinden tarayıcıda yeniden üretilmez; … | …içerdiğinden bu pencerede yeniden üretilmez; … |
| …değiştiremez; tarayıcınız bunu bilgisayarınızda bağımsız olarak yeniden hesaplayarak gösteriyor. | …değiştiremez; bu pencere sonucu bağımsız olarak yeniden hesaplayarak gösteriyor. |
| …tohum özeti, tarayıcınızda bağımsız olarak yeniden hesaplanır — sunucuya hiçbir veri gönderilmez. | …tohum özeti, bu pencerede bağımsız olarak yeniden hesaplanır. |

**P3 — Yardım Merkezi.** `yonetici-profilim` özeti: `Adınızı, temanızı ve uygulama parolanızı Profilim sayfasından
düzenlersiniz.`; arama sözcüklerine `'parola'` eklenir (`'şifre'` kalır, G6). Beş yeni konu `grup: 'Yönetim'` ile,
`yonetici-profilim` konusundan sonra:

1. **`yonetici-uygulama-kilidi`** — başlık `Uygulama parolasını değiştirme ve kilitleme` · özet `Uygulama parolasını
   değiştirir, kullanılmadığında kilitlenme süresini seçer ve uygulamayı elle kilitlersiniz.` · ekran `Profilim`,
   `/settings/hesabim` · etiketler `Profilim`, `Uygulama kilidi`, `Parolayı değiştir`, `Kullanılmadığında kilitle`,
   `Şimdi kilitle` · arama `parola`, `şifre`, `kilit`, `kilitle` · adımlar:
   - Menüde Yönetim başlığı altından Ayarlar ekranını açın.
   - Hesabım grubunda Profilim sayfasını seçin ve Uygulama kilidi kartına inin.
   - Parolayı değiştirmek için geçerli ve yeni parolayı yazıp Parolayı değiştir düğmesine tıklayın.
   - Kullanılmadığında kilitle seçeneğinden uygulamanın kendiliğinden kilitleneceği süreyi seçin.
   - Bilgisayarın başından ayrılırken Şimdi kilitle düğmesine tıklayın.
2. **`yonetici-kurtarma-anahtari`** — başlık `Parola unutulursa: kurtarma anahtarı` · özet `Uygulama parolası
   unutulduğunda, ilk kurulumda verilen kurtarma anahtarıyla yeni parola belirlersiniz.` · ekran `Profilim`,
   `/settings/hesabim` · etiketler `Parolamı unuttum`, `Kurtarma anahtarı`, `Parolayı yenile` · arama `parola`,
   `şifre`, `unuttum`, `kurtarma`, `anahtar` · adımlar:
   - Kilit ekranında Parolamı unuttum bağlantısına tıklayın.
   - Kurtarma anahtarı alanına ilk kurulumda kâğıda yazdığınız 24 karakterlik anahtarı girin.
   - Yeni parolayı iki alana da yazıp Parolayı yenile düğmesine tıklayın.
   - Parola da kurtarma anahtarı da kaybolursa uygulama açılamaz; anahtarı okulda kilitli bir yerde saklayın.
3. **`yonetici-saglik-kilidi`** — başlık `Sağlık bilgileri kilitliyse` · özet `Bilgisayarda disk şifrelemesi açık
   değilse sağlık bilgileri kilitlenir; şifrelemeyi açınca kendiliğinden açılır.` · ekran `Sağlık`, `/health` ·
   etiketler `Sağlık`, `Nasıl açılır?`, `Yeniden denetle` · arama `sağlık`, `kilitli`, `bitlocker`,
   `disk şifrelemesi` · adımlar:
   - Menüde Öğrenci Takibi başlığı altından Sağlık ekranını açın.
   - Kilitli ekrandaki ya da üstteki uyarı şeridindeki Nasıl açılır? düğmesine tıklayın.
   - Açılan rehberdeki adımları izleyerek Windows’ta disk şifrelemesini (BitLocker) açın.
   - Şifreleme bitince rehberdeki Yeniden denetle düğmesine tıklayın; sağlık bilgileri açılır.
4. **`yonetici-bekleyen-imha`** — başlık `Süresi dolan kayıtları silme (bekleyen imha)` · özet `Saklama süresi
   dolan kayıtlar kendiliğinden silinmez; listeyi gözden geçirip onayladığınızda kalıcı olarak silinir.` · ekran
   `KVKK ve Onaylar`, `/settings/kayit/kvkk` · etiketler `KVKK ve Onaylar`, `Bekleyen imha`,
   `Gözden geçir ve onayla`, `Onayla ve sil`, `30 gün sonra hatırlat` · arama `imha`, `silme`, `saklama süresi`,
   `kvkk` · adımlar:
   - Menüde Yönetim başlığı altından Ayarlar ekranını açın.
   - KVKK ve Onaylar sayfasında Bekleyen imha kartını bulun.
   - Gözden geçir ve onayla düğmesine tıklayıp silinecek kayıtların sayılarını kontrol edin.
   - Onayla ve sil düğmesine tıklayın; silinen kayıtlar geri getirilemez.
   - Kararı ertelemek için uyarı şeridindeki 30 gün sonra hatırlat düğmesini kullanın.
5. **`yonetici-tanilama-dosyasi`** — başlık `Destek için tanılama dosyası oluşturma` · özet `Bir sorun yaşandığında
   destek için teknik kayıt dosyası oluşturursunuz; dosyada öğrenci, veli ya da okul bilgisi bulunmaz.` · ekran
   `Profilim`, `/settings/hesabim` · etiketler `Profilim`, `Tanılama dosyası`, `Tanılama dosyası oluştur` · arama
   `tanılama`, `destek`, `hata`, `sorun` · adımlar:
   - Menüde Yönetim başlığı altından Ayarlar ekranını açın.
   - Hesabım grubunda Profilim sayfasını seçin ve Tanılama dosyası kartına inin.
   - Tanılama dosyası oluştur düğmesine tıklayın.
   - Açılan pencerede dosyanın kaydedileceği klasörü seçip kaydedin.
   - Kaydedilen dosyayı destek aldığınız kişiye iletin.

`yardim-icerik` testinin bir kuralı (uzunluk, hitap, etiket) bu metinlerden birini reddederse işçi yalnız kuralın
zorladığı en küçük sözcük değişikliğini yapar ve raporda eski / yeni hâlini verir.

**P4 — `features/absence/messages.ts`:** `belge` bloğu (8 anahtar) silinir; iki "Bağlantınızı kontrol…" satırı
T1'e göre.

---

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir; scratchpad serbest. Depo dosyası için Bash heredoc ile
  taslak YAZMA, `sed -i` KULLANMA. Commit, dal değişimi, push, `npm install`, `supabase db reset`,
  `supabase test db`, `electron-builder` ve `graphify update` KOŞMA. `apps/web` içinde `npm run build` yalnız brief
  açıkça izin veriyorsa koşulur. Alt ajan ya da yeni oturum başlatma. `.claude/` altına yazma.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden); ham dosyayı yalnız grafiğin ya da
  kartın işaret ettiği yer için oku.
- `apps/desktop` kuralları: TypeScript, göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`, kurucu parametre
  özelliği yok; yeni npm paketi yok. Electron yalnız `node arac/electron-kos.ts` ya da test yardımcısıyla ve
  `ILKADIM_VERI` (mutlak, yalnız ASCII, boş ya da o koşuya ait geçici klasör) verilerek açılır; paketlenmiş
  `IlkAdim.exe` ASLA çalıştırılmaz.
- Önce test: her davranış için test önce KIRMIZI görülür, sonra geçirilir. Kabul tablosunda "önce kırmızı" yazan her
  satır için raporda o senaryonun kırmızı çıktısının özeti AYRI AYRI yer alır.
- Belirteç, anahtar, parola, imzalı adres, nesne yolu, öğrenci ve veli adı günlüğe, test çıktısına ve rapora
  YAZILMAZ; yalnız sayı, durum kodu, hata adı ve süre yazılır. Testte kullanılan "zehir" değerler uydurmadır
  (gerçek kişi, okul ya da sır değildir).
- Arayüzde görünen her metin i18n nesnesinden gelir; A4'teki metinler BİREBİR yazılır. Yoruma ve test başlığına
  satır numarası yazılmaz; simge adı yazılır. Test kimlikleri `TN-1` biçimindedir (harften sonra tire).
- Tasarım sistemi: ham hex renk, rastgele ölçü, `dark:` öneki, ham `<button>` / `<input>` yok; yalnız
  `components/ui/` bileşenleri. Arayüzde rol ya da izin soran kod YAZILMAZ.
- Windows dosyalarını yalnız kendi yarattığın geçici klasörlerde değiştir (`os.tmpdir()` altında); `C:\ProgramData`
  altına hiçbir şey yazma. Bilgisayarın saatini ve disk şifrelemesi durumunu değiştiren komut KOŞMA.
- Başlattığın her süreci kapat; koşu sonunda `tasklist` ile `electron.exe`, `postgres.exe`, `postgrest.exe`
  süreçlerinin kalmadığını göster (başka paketin koşan testine ait süreçleri öldürme; süreç numarasıyla ayır). Bir
  test yalnız zaman aşımıyla düşerse bir kez yeniden koş ve rapora yaz.
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve hedefli `npx vitest run <dosya>` koş
  (`apps/web` paketi: `npx tsc --noEmit`, `npm run lint`, hedefli vitest). `tsc` başka paketin yarım işinden hata
  verirse o dosyaya dokunma, raporla. Satır atıf aracını depo KÖKÜNDEN koş:
  `node .claude/araclar/satir-atif-tara.js --ozet`, `--basliklar --ozet`, `--belgeler --ozet` → `"isaretsiz":0`.
- Rapor: değişen / eklenen / silinen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti ·
  kırmızı görülen testler (senaryo başına) · karttan sapma (varsa, gerekçesiyle) · kapsam dışı bulgular.

---

## P1 — Tanılama çekirdeği ve köprü (efor `high`)

**İş:** A1, A2, A3 ve A4'ün P1 metinleri. Evre A'da çekirdek, köprü ve birim testleri; Evre B'de (öbür üç paket
bittikten sonra, liderin mesajıyla, AYNI oturumda) web derlemesi ve pencere testleri.

**Dosyalar (tam liste):**

- Yeni: `apps/desktop/src/cekirdek/tanilama/ayikla.ts`, `apps/desktop/src/cekirdek/tanilama/paket.ts`,
  `apps/desktop/src/ana/kopruler/tanilama.ts`, `apps/desktop/tests/tanilama-ayikla.test.ts`,
  `apps/desktop/tests/tanilama-paket.test.ts`, `apps/desktop/tests/kopru-tanilama.test.ts`
- Değişen: `packages/shared/src/masaustu-kopru.d.ts`, `apps/desktop/src/ana/kopru-kanallari.ts`,
  `apps/desktop/src/onyukleme/onyukleme.cts`, `apps/desktop/src/ana/kopruler/bagla.ts`,
  `apps/desktop/src/mesajlar/ana.ts`, `apps/desktop/tests/ana-bekcisi.test.ts` (yalnız sayım 20 → 21),
  `apps/desktop/tests/mesajlar.test.ts`
- Koşullu: `apps/desktop/src/ana/giris.ts` — yalnız `bagla` çağrısına köprünün ihtiyaç duyduğu yeni alanı geçirmek
  için.
- Evre B: yeni `apps/desktop/tests/e2e/tanilama.spec.ts`; `apps/desktop/tests/e2e/kura.spec.ts` (yalnız A4'teki
  Sahne metninin düz metin kopyası).

**Yapı:** `ayikla.ts` saf işlevdir (`satiriAyikla(ham: string): string | null`, `sonSuzgec(metin, sirlar?)`);
`paket.ts` günlük dizinini ve ortam bilgisini parametre olarak alıp metni döndürür (Electron ithal etmez, birim
testinde geçici klasörle koşar); `kopruler/tanilama.ts` gönderen denetimini ve kayıt penceresini `kopruler/pdf.ts`
ile aynı düzende yapar, günlüğe `tanilama-kaydet` olayını yalnız `durum`, `bayt`, `satir` ve hata koduyla yazar.

**Kabul:**

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P1-1 | Ayıklama (önce kırmızı) | `npx vitest run tests/tanilama-ayikla.test.ts` | Yeşil. Senaryolar: serbest metin anahtarı atılır · hata nesnesinde `mesaj` yok, `ad` var · yığında klasör yolu yok, yalnız dosya adı ve satır · e-posta, 11 haneli sayı (sayı ve dize), `eyJ…` belirteci, 36 karakterlik kimlik, 24 karakterlik parola benzeri dize → `[çıkarıldı]` / `[sayı]` · izinli kısa değer (`durum`, süre, bayt) korunur · bozuk JSON ve desen dışı olay adı → `null` |
| P1-2 | Paket, zehirli kök (önce kırmızı) | `npx vitest run tests/tanilama-paket.test.ts` | Yeşil. Geçici günlük dizinine dönmüş dosyalarla birlikte zehirli satırlar yazılır; üretilen metinde şu değerlerin her biri 0 eşleşme: uydurma okul adı, kişi adı, e-posta, 11 haneli sayı, belirteç, üç veritabanı sırrı, `os.hostname()`, `os.userInfo().username`, günlük dizininin yolu. A3 başlığının sekiz satırı var; günlük satırı ≤ 1 000 ve zaman sırasında; günlük dizini yokken ve boşken paket yine üretilir |
| P1-3 | Köprü (önce kırmızı) | `npx vitest run tests/kopru-tanilama.test.ts` | Yeşil. Kanal adı A1 · pencere boş dönerse `vazgecildi`, dosya yazılmaz · yol dönerse dosya yazılır, `kaydedildi` · yazma hatasında `hata`, işleyici fırlatmaz · yabancı gönderen reddedilir · varsayılan ad `^IlkAdim-Tanilama-\d{4}-\d{2}-\d{2}\.txt$` · günlük kaydında dosya yolu yok |
| P1-4 | Bekçiler | `npx vitest run tests/ana-bekcisi.test.ts tests/mesajlar.test.ts` | Yeşil; kanal sayısı 21; preload kümesi birebir |
| P1-5 | Tip ve biçim | `npm run typecheck` · `npm run lint` | İkisi 0 |
| P1-6 | Evre B: pencere testi (önce kırmızı) | `apps/web` içinde `npm run build`, sonra `apps/desktop` içinde hedefli e2e: `tanilama.spec.ts` ve `kura.spec.ts` | TN-1: Profilim → "Tanılama dosyası oluştur" → kayıt penceresi bir kez, varsayılan ad desene uyar → dosya diskte, ilk satır A3 başlığı, teste özel zehir satırı (tıklamadan önce günlüğe eklenir) dosyada 0 eşleşme, "Tanılama dosyası kaydedildi." bildirimi görünür · TN-2: pencere vazgeçilirse dosya yok, bildirim yok · `kura.spec.ts` yeşil |

---

## P2 — Ayarlar: tanılama kartı ve iki küçük iş (efor `medium`, `frontend-design` becerisi)

**İş:** (1) Tanılama kartı (G2, A4); (2) "Okul müdürü" alanına çapa `ayar-okul-muduru` ve ayar dizini kaydı (ad ve
açıklama `SETTINGS_METIN.organizasyon.alanlar.principalName`'den; öbür okul bilgisi kayıtlarının düzeninde);
(3) resmî yazı önizlemesinde yetkili sütununda ad boşken ad satırının yerine aynı sınıflarla boş bir satır
(`aria-hidden`) çizilir — iki sütun da dört satır olur; (4) A4'teki iki Ayarlar açıklaması ve T1 satırı; (5) köprünün
üç tam tipli sahtesine `tanilamaKaydet` eklenir.

**Dosyalar (tam liste):**

- Yeni: `apps/web/src/features/masaustu/tanilama-karti.tsx`,
  `apps/web/tests/features/masaustu/tanilama-karti.test.tsx`
- Değişen: `apps/web/src/features/masaustu/messages.ts`, `apps/web/src/routes/settings/hesabim/profil.tsx`,
  `apps/web/src/routes/settings/okul/bilgiler.tsx`, `apps/web/src/features/settings/ayar-dizini.ts`,
  `apps/web/src/features/settings/messages.ts`,
  `apps/web/src/features/official-letter/components/belge-govde.tsx`,
  `apps/web/src/routes/dev/showcase/acilis-section.tsx` (yalnız sahteye yöntem),
  `apps/web/tests/features/masaustu/acilis-kapisi.test.tsx` (yalnız sahteye yöntem),
  `apps/web/tests/lib/masaustu.test.ts` (yalnız sahteye yöntem),
  `apps/web/tests/routes/settings-profile.test.tsx`, `apps/web/tests/routes/settings-organization.test.tsx`,
  `apps/web/tests/features/ayar-rotalari-bekci.test.ts`, `apps/web/tests/features/resmi-yazi.test.tsx`
- Koşullu: `apps/web/tests/routes/settings-shell.test.tsx` (ayar araması senaryosu ya da sayım iddiası),
  `apps/web/tests/features/ayar-hub.test.tsx` (yalnız değişen açıklama metni ya da sayım iddiası)

**Kabul:**

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P2-1 | Kart (önce kırmızı) | `npx vitest run tests/features/masaustu/tanilama-karti.test.tsx` | Yeşil. Düğme `kopru.tanilamaKaydet`i bir kez çağırır · `kaydedildi` → başarı bildirimi · `vazgecildi` → bildirim yok · `hata` ve fırlatma → hata bildirimi · beklerken düğme yükleniyor durumunda, ikinci tık çağrı üretmez |
| P2-2 | Yerleşim (önce kırmızı) | `npx vitest run tests/routes/settings-profile.test.tsx` | Yeşil; köprü varken kart "Uygulama kilidi"nden sonra, köprü yokken kart yok |
| P2-3 | Okul müdürü çapası (önce kırmızı) | `npx vitest run tests/routes/settings-organization.test.tsx tests/features/ayar-rotalari-bekci.test.ts` | Yeşil; `#ayar-okul-muduru` var; dizinde `okul/bilgiler` sayfasına bağlı kayıt var; ayar aramasında "müdür" bu kaydı bulur |
| P2-4 | İmza hizası (önce kırmızı) | `npx vitest run tests/features/resmi-yazi.test.tsx` | Yeşil; müdür adı boşken yetkili ve veli sütunlarının satır sayısı eşit; ad doluyken çıktı değişmedi |
| P2-5 | Tip, biçim, bekçiler | `npx tsc --noEmit` · `npm run lint` · `npx vitest run tests/design-guard.test.ts tests/rol-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts` | Hepsi 0 / yeşil (`tsc` yalnız P1'in `masaustu-kopru.d.ts` düzenlemesi bekleniyorsa düşebilir: raporla, lidere sor) |

---

## P3 — Metin taraması ve Yardım Merkezi (efor `medium`)

**İş:** A4'teki T1–T10 ve Sahne tablosu; `yonetici-profilim` düzeltmesi ve beş yeni konu; yeni bekçi testi; Y5-7'den
iki devir: (a) `features/children/messages.ts` `davet_zaten_var` satırı silinir; `zaten_bagli` satırının eşlemesi
`link_guardian_child` hatasında okunuyorsa metni `GUARDIANS_METIN.hatalar.zaten_bagli` ile aynı olur, okunmuyorsa
silinir; (b) `BULLETINS_METIN.veli` altında hiçbir yerden okunmayan anahtarlar kullanım 0 ölçülerek silinir (adları
raporda). Sıra: önce metin taraması, sonra yardım konuları (tanılama konusunun etiketi P2'nin
`MASAUSTU_METIN.tanilama.kaydet` metnine bağlıdır; test yalnız bu etikette düşerse lidere sorulur).

**Dosyalar (tam liste):**

- `apps/web/src/components/ui/messages.ts`, `apps/web/src/routes/route-messages.ts`
- `apps/web/src/features/<ad>/messages.ts` — `academic-year`, `announcements`, `attendance-alerts`, `attendance`,
  `auth`, `bulletins`, `calendar`, `children`, `classes`, `contacts`, `dashboard`, `distribution`, `documents`,
  `fees`, `finance`, `guardians`, `health`, `leave`, `legal`, `locations`, `lottery`, `media`, `medication`,
  `meeting-notes`, `official-letter`, `privacy`, `registration-forms`, `reminders`, `reports`, `staff-members`,
  `summaries`, `transport`
- `apps/web/src/features/lottery/sahne/messages.ts`, `apps/web/src/features/help/icerik/konular-yonetici.ts`
- Testler: yeni `apps/web/tests/yerel-anlatim-bekcisi.test.ts`; `apps/web/tests/features/yardim-icerik.test.ts`
  (sayım 47 → 52 ve gerekiyorsa adım sayım sigortası), `apps/web/tests/routes/hukuki-onay.test.tsx` ve
  `apps/web/tests/features/privacy-api.test.ts` (yalnız düz metin kopyası)
- Koşullu (yalnız sayım / metin iddiası): `apps/web/tests/routes/help.test.tsx`; değişen bir cümleyi düz metin
  olarak anan başka bir web testi çıkarsa adıyla lidere sorulur.
- DOKUNULMAZ: `features/absence/messages.ts` (P4), `features/settings/messages.ts` ve
  `features/masaustu/messages.ts` (P2), `features/legal/metinler.ts`, `features/onboarding/messages.ts`.

**Bekçi (`yerel-anlatim-bekcisi.test.ts`):** `apps/web/src` altındaki bütün `messages.ts` dosyalarını,
`routes/route-messages.ts`i ve `features/help/icerik/*.ts`i tarar; yorum satırı dışında şu kalıpların hiçbiri
geçmez: `https?://`, `[Tt]arayıcı`, `[Çç]evrimiçi`, `[İi]nternet`, `[Ss]unucu` (`sunucuKodlari` anahtar adı
hariç), `[Bb]ağlantınızı kontrol`, `[Ss]ayfayı yenile`. İzinli liste dosya + kalıp + gerekçe üçlüsüdür ve en çok 3
satır taşır (beklenen: `features/settings/messages.ts` "Giriş yöntemi" kartı ve `features/onboarding/messages.ts`
eşleşiyorsa onlar; `lottery` `baglanti` satırı T5 notuna göre). Kör tarama sigortası: taranan dosya sayısı ≥ 30.
Bekçi, P2 (`settings`) ve P4 (`absence`) kendi T1 satırlarını bitirene dek o iki dosyada düşebilir: P3 kendi
dosyalarında 0 eşleşmeyi gösterir ve kalan eşleşmeleri dosya adıyla raporlar; bütününü lider birleşimde ölçer.

**Kabul:**

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P3-1 | Bekçi (önce kırmızı) | `npx vitest run tests/yerel-anlatim-bekcisi.test.ts` | Önce kırmızı (bugünkü metinlerle), sonra P3'ün dosyalarında 0 eşleşme (kalan yalnız `settings` / `absence` olabilir); izinli liste ≤ 3 satır, her biri gerekçeli |
| P3-2 | Yardım içeriği | `npx vitest run tests/features/yardim-icerik.test.ts tests/routes/help.test.tsx` | Yeşil; 52 konu; beş yeni kimlik var |
| P3-3 | Metni anan testler | `npx vitest run tests/routes/hukuki-onay.test.tsx tests/features/privacy-api.test.ts` | Yeşil |
| P3-4 | Değişim dökümü | Rapor | Değişen her satır için dosya + eski cümle + yeni cümle; T numarasına göre sayım (T1 38, T2 9, T3 7, T4 1, T5 + T6 + T7 + T8 10, T9 2, T10 1, Sahne 8) ve sapma varsa gerekçesi |
| P3-5 | Devirler | `grep -rn "davet_zaten_var" apps/web/src` | 0 satır; `veli` bloğundan silinen anahtarların adı ve kullanım 0 kanıtı raporda |
| P3-6 | Tip, biçim, etkilenen ekran testleri | `npx tsc --noEmit` · `npm run lint` · `npx vitest run tests/routes tests/features` | 0 / yeşil (başka paketin yarım işinden düşen dosya adıyla raporlanır) |

---

## P4 — Mazeret belgesi yolunun sökümü (efor `high`)

**İş:** G7 ve G8. Migration `supabase/migrations/20261214100000_y7_mazeret_belge_yolu.sql`: başta geri alma SQL'i
yorumu (kolonu geri ekleyen ve yedi parametreli işlevi geri kuran); `drop function` (yedi parametreli imza);
altı parametreli `create function` (gövde KATALOGDAN: yerel yığında `pg_get_functiondef`, yalnız okuma);
`revoke all on function … from public, anon, authenticated;` + bugünkü `grant execute`ler;
`alter table public.absence_notices drop column document_path;`. İstemcide `documentPath` alanı, `p_document_path`
argümanı, `signAbsenceDocumentView`, "Belgeyi Görüntüle" düğmesi ve işleyicisi, `ABSENCE_METIN.belge` bloğu ve
okunmayan `absenceKeys.mine` (tanım + geçersizleme) kalkar; yorumlar yeni imzaya göre düzeltilir.

**Dosyalar (tam liste):**

- Yeni: `supabase/migrations/20261214100000_y7_mazeret_belge_yolu.sql`
- Değişen: `supabase/tests/database/35_absence_notices.sql`, `supabase/tests/database/147_y5_yonetici_duman.sql`
  (yalnız çağrının yedinci argümanı), `apps/web/src/features/absence/api.ts`,
  `apps/web/src/features/absence/messages.ts`, `apps/web/src/features/absence/components/mazeret-kaydi-dialog.tsx`
  (yalnız yorum), `apps/web/src/features/attendance/components/bekleyen-mazeretler.tsx`,
  `apps/web/tests/features/absence-api.test.ts`, `apps/web/tests/routes/attendance-excuses.test.tsx`,
  `apps/web/tests/routes/attendance-mazeret.test.tsx`
- Koşullu (yalnız sayım / liste iddiası): `supabase/tests/database/95_g40_grant_paritesi.sql`.
- DOKUNULMAZ: `supabase/functions/manage-child-documents/` (G8), `features/data-export/`.

**pgTAP:** `35_absence_notices.sql` içinde 29 numaralı iddia çıkar; dört yeni iddia girer — kolon yok
(`hasnt_column`), yedi parametreli eski imza yok (`hasnt_function`), yeni imzada `authenticated` rolünün yetkisi
yalnız EXECUTE ve `anon` rolünün yetkisi yok (`function_privs_are` × 2); `plan(51)`. Docker yığınına dokunulmaz;
gömülü pgTAP `apps/desktop` içinde `ILKADIM_VERI` geçici klasörüyle koşulur.

**Kabul:**

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P4-1 | Migration biçimi | Dosyanın okunması | Geri alma yorumu başta; damga `20261214100000`; üçlü `revoke`; `grant`ler katalogdaki bugünkü kümeyle aynı (`authenticated`, `service_role`) |
| P4-2 | Gömülü pgTAP | `apps/desktop` içinde `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4957` | Koşucunun başarı satırı; `35` dosyası 51 iddia |
| P4-3 | İstemci (önce kırmızı) | `npx vitest run tests/features/absence-api.test.ts tests/routes/attendance-excuses.test.tsx tests/routes/attendance-mazeret.test.tsx` | Yeşil; işlev altı argümanla çağrılır; listede "Belgeyi Görüntüle" düğmesi yok |
| P4-4 | Kalıntı | `grep -rn "document_path\|documentPath\|p_document_path\|signAbsenceDocumentView\|absenceKeys.mine" apps/web/src/features/absence apps/web/src/features/attendance` | 0 satır |
| P4-5 | Tip ve biçim | `npx tsc --noEmit` · `npm run lint` | İkisi 0 |

---

## Review Focus (gözden geçirme odağı)

1. **Günlüğe beklenmedik yoldan düşmüş kişisel veri** (hata iletisi, program çıktısı, Windows kullanıcı adını
   taşıyan klasör yolu): paket bunları ASLA taşımaz → P1-1, P1-2 zehir testleri ve TN-1.
2. **Kayıt penceresinde yazılamayan klasör ya da var olan dosya:** uygulama çökmez, sonuç `hata` ya da üzerine
   yazma olur, ekranda hata bildirimi görünür → P1-3, P2-1.
3. **Günlük yok, boş, bozuk satırlı ya da çok büyük (5 dosya × 1 MB):** paket yine üretilir, 1 000 satırı aşmaz →
   P1-2.
4. **Eski yedi argümanlı çağrı bir yerde kalırsa** mazeret kaydı ekranı "işlev bulunamadı" hatasına düşer → P4-4
   ve lider ekran turunda gerçek pencerede mazeret kaydı.
5. **Mekanik değişimden bozuk cümle** (çift nokta, küçük harfle başlayan cümle, yarım kalan tire) → P3-4 dökümü
   lider tarafından satır satır okunur.

## Lider adımları

1. Onay sonrası: `get_session` ile kimlik (Fable 5.2, `high`); Evre A — P1 ∥ P2 ∥ P3 ∥ P4 dört ayrı oturum; her
   birinde model ve efor doğrulanır.
2. Evre A raporları: `git status` / `git diff --name-only` ile sahiplik paket listelerine karşı ölçülür; her kabul
   satırı lider tarafından yeniden koşulur; P3 değişim dökümü okunur. Aynı paket iki geri gönderimde kapanmazsa
   durulur, kullanıcıya taşınır.
3. Evre B — P1 oturumuna `SendMessage`: web derlemesi ve iki pencere testi (öbür işçiler boştayken).
4. Kapanış kapıları (işçiler boştayken, tek arka plan zinciri): `apps/desktop` `npm run typecheck`, `npm run lint`,
   `npx vitest run` (taban 73 / 1 174; + 3 dosya), `npm run e2e` (taban 119; + `tanilama.spec.ts`),
   `npm run duman`, `node arac/pgtap-kos.ts` (116 / 4 957) · `apps/web` `npx tsc --noEmit`, `npm run lint`, tam
   `npx vitest run` (taban 412 / 7 443; + 2 dosya), `npm run build`, `check:bundle`, `check:headers` · Docker
   yığını: `npx -y supabase@2.122.0 db reset`, `test db`, `node arac/parite.ts` →
   `PARITE_OK kume=0 govde=0 bilinenDisi=0` · satır atıf aracı üç modda `"isaretsiz":0`.
5. Ekran turu (geçici pencere testi, sonra silinir): tanılama kartı ve kaydedilen dosyanın okunması · beş yeni
   yardım konusu · Ayarlar aramasında "müdür" · müdür adı boşken resmî yazı önizlemesi · mazeret kaydı açma ·
   Sahne doğrulama şeridi.
6. `graphify update .`; koşu kaydı; hafıza; aşama planında Y7-5 satırı; kullanıcıya 5 satırlık özet ve commit onayı
   sorusu. Onaysız commit ve push yok.

## Koşu sonunda bilinçli olarak açık kalanlar

- Uygulama hiç açılamadığında (açılış hatası, kilit dosyası bozuk) Ayarlar'a ulaşılamaz; tanılama dosyası o durumda
  oluşturulamaz. K-Y7-9 düğmeyi Ayarlar'a koydu; açılış hata ekranına ikinci bir düğme ayrı karar ister → Y7-7
  öncesi kullanıcıya sorulur.
- Tanılama kartının ayar aramasına kaydı → Y7-7 (G2).
- Tanılama başlığında uygulanan migration sayısı yok (veritabanı sorgusu gerektirir) → gerekirse Y7-7.
- `manage-child-documents` programındaki `absence-notice` dalı → Y10 temizlik adayı (G8).
- `features/settings/messages.ts` "Giriş yöntemi" kartı, `features/onboarding/messages.ts` ve
  `apps/web/e2e/kura-kabul.spec.ts` → Y7-7 (tarayıcı kipinin kalkması).
- Y5-7 bulgularından bu koşunun dosyalarına düşmeyenler (`fetchAnnouncements` `before` parametresi, `kvkk.tsx`
  abonelik dönemi anlatımı, `data-export/paketler.ts` yorumu, `veliHataMetni` sarmalayıcısı, test sahteleri,
  `README.en.md`) → Y10 temizlik adayı.
- CLAUDE.md "en büyük migration damgası" notu → Y7 kapanışındaki kural commit'inde `20261214100000`.

## Koşu kaydı

### 2026-12-15 — Evre A başladı

- Lider kimliği `claude-fable-5-2`, efor `high`. Dört işçi `claude-opus-5-5`: P1 `high`, P2 `medium`, P3 `medium`,
  P4 `high` (hepsi `get_session` ile doğrulandı).
- **Dosya listesi eki 1 (kullanıcı onayı "Evet, güncellesin"):** P1 — `apps/desktop/tests/kopru-imha.test.ts`,
  yalnız kanal sayımı iddiası 20 → 21. Kanıt toplarken kaçmıştı (lider ölçümü: `toHaveLength(20)` iki dosyada).
- **Dosya listesi eki 2 (kartın P3 "Koşullu" maddesi; lider izni):** P3 —
  `apps/web/tests/features/attendance-api.test.ts`, yalnız `baglanti` cümlesinin düz metin kopyası (T5 + T6).
- **Geri gönderim 1 (P1, lider ekran turu bulgusu):** gerçek pencerede kaydedilen tanılama dosyasında
  `Dosya klasörü: okunamadı` görüldü; `<veriKoku>\dosyalar` ilk yüklemeye dek yaratılmadığı için hiç belge yüklememiş
  okulun olağan durumu arıza gibi okunuyordu. İstenen: klasör yoksa `0 dosya, 0 bayt`, başka hata `okunamadı`
  (yalnız `paket.ts` ve `tanilama-paket.test.ts`; A3'ün "okunamazsa" cümlesinin daraltılmış okuması).
- **Kullanıcı kararı K-Y7-26 ("Evet, koşu boyunca", 2026-12-15):** Y7-5 koşusu boyunca, kartta adı geçmeyen bir
  test dosyasında YALNIZ sayım iddiası değişecekse (ürün kodu ve başka iddia değişmeden) izni lider verir, karta
  not düşer ve kullanıcıya özetle bildirir. Blok silme ya da başka tür değişiklik yine kullanıcıya sorulur. Yalnız
  bu koşu için geçerlidir; CLAUDE.md kuralı değişmedi.
- **Dosya listesi eki 5 (K-Y7-26):** P3 — `apps/web/tests/features/help-api.test.ts`, yalnız konu sayımı 47 → 52
  (yorum, `it` başlığı, `toHaveLength`). Lider ölçümü: P3'ün 260 dosyalık koşusunda ve liderin 21 dosyalık
  koşusunda düşen tek dosya.
- **Lider kararı G10 (P1 sorusu — sırların maskelenmesi):** köprüye veritabanı sırrı taşınmaz; `arka-uc.ts` pakete
  girmez. Gerekçe: üç sır en az 24 karakterlik kesintisiz `[A-Za-z0-9_-]` dizisidir, izin listesinin 20+ kuralı
  bunları her izinli anahtarda `[çıkarıldı]` yapar; serbest metin anahtarları hiç geçmez. `sonSuzgec`in `sirlar`
  parametresi isteğe bağlı kalır. Kanıt olarak P1 `tanilama-paket.test.ts` içine sırsız çağrı senaryosu (TP-1b) ekler.
- **Evre A lider denetimi (2026-12-15):** sahiplik — `git status` 84 satır, hepsi paket listelerinde ya da yukarıdaki
  eklerde. Dört paketin kaynak değişikliği okundu (P3'ün 76 satırı T tablosuyla, beş yardım konusu kart metniyle
  karşılaştırıldı; migration gövdesi katalog gövdesiyle üç fark dışında aynı). Lider koşusu `apps/web`: 21 hedefli
  dosyadan 20'si yeşil (539 / 540); düşen tek dosya `help-api.test.ts` (47 sayımı — kullanıcı izni bekliyor).
  Kalıntı aramaları (P3-5, P4-4) 0 satır. `npx tsc --noEmit` 0 hata (P2'nin iki sahte satırından sonra). Satır atıf
  aracı `--ozet` `"isaretsiz":0`. Masaüstü kapıları ve gömülü pgTAP, P1'in Evre B koşusu bitince ölçülecek.
- **Dosya listesi eki 4 (kullanıcı onayı "Evet, eklesin"):** P2 — `apps/web/tests/routes/giris-sonrasi-kapi.test.tsx`
  ve `apps/web/tests/ui/topbar-kilit.test.tsx`, yalnız köprü sahtesine `tanilamaKaydet` satırı. Lider ölçümü:
  `npx tsc --noEmit` tam 2 hata (TS2741), ikisi de bu dosyalarda; kartın saydığı üç sahteye ek olarak kaçmıştı.
- **Lider kararı (P4 sorusu):** `35_absence_notices.sql` (58) numaralı iddia da yedi argümanlı çağrıydı (kartta
  sayılmamıştı). Silinmez; "yedi argümanlı eski çağrı `42883` ile reddedilir" iddiasına dönüşür. `plan(51)` ve
  toplam 4 957 değişmez; dosya P4'ün listesinde.
- **Dosya listesi eki 3 (kullanıcı onayı "Evet, silsin"):** P3 — `apps/web/tests/features/children-api.test.ts`
  içinde `zaten_bagli` ve `davet_zaten_var` eşlemesini sınayan iki `it` bloğu silinir (eşleme satırları kartın P3
  devri gereği siliniyor; lider ölçümü: `link_guardian_child` hatası `mapGuardianError` ile okunuyor,
  `mapChildError`dan geçmiyor).
- **2026-12-15 — Koşu kapanışı (lider ölçümü; işçi beyanı değil).**
  - **Geri gönderim 1 kapandı (P1, ilk seferde):** `klasorOzeti` klasör yokken (`ENOENT`) `0 dosya, 0 bayt`, başka
    hatada `okunamadı`; TP-5 beklentisi değişti (önce kırmızı görüldü), TP-5b eklendi. Gerçek pencerede kaydedilen
    dosyada satır `Dosya klasörü: 0 dosya, 0 bayt`.
  - **Sahiplik:** `git status` 88 satır (87 + aşama planı); hepsi paket listelerinde ya da yukarıdaki beş ekte.
    Liderin dosyaları bu kart ve aşama planındaki Y7-5 satırı. Geçici tur dosyası (`tests/e2e/gecici-y75-tur.spec.ts`) silindi.
  - **`apps/desktop`:** `npm run typecheck` 0 · `npm run lint` 0 · `npx vitest run` 76 dosya / 1 203 test (taban 73 /
    1 174; + 3 dosya) · `npm run e2e` 121 / 121 (taban 119; + TN-1, TN-2) · `npm run duman` `DUMAN_OK` ·
    `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4957` → `PGTAP dosya=116 kirilan=0 toplam=4957
    gecen=4957 basarisiz=0 veriDegisti=0`. Sıra notu: tam vitest geri gönderimden SONRA yeniden koşuldu (1 203);
    tam e2e, duman ve gömülü pgTAP geri gönderimden ÖNCE koşuldu, sonrasında yalnız `tanilama.spec.ts` (2 / 2) ve
    ekran turu yeniden koşuldu (geri gönderim yalnız `paket.ts` içindeki tek işlevi ve testini değiştirdi).
  - **`apps/web`:** `npx tsc --noEmit` 0 · `npm run lint` 0 · `npx vitest run` 414 dosya / 7 459 test (taban 412 /
    7 443; + 2 dosya; ilk tam koşuda yalnız `help-api.test.ts` düştü, ek 5 sonrası tam koşu yeniden yeşil) ·
    `npm run build` 0 · `check:bundle` 248,05 KB (bütçe 296) · `check:headers` geçti.
  - **Docker yığını:** `npx -y supabase@2.122.0 db reset` 0 · `test db` `Files=116, Tests=4957, Result: PASS` ·
    `node arac/parite.ts` → `PARITE_OK kume=0 govde=0 bilinenDisi=0`. Migration sayısı 292 → 293; en büyük damga
    `20261214100000`.
  - **Depo kökü:** satır atıf aracı üç modda `"isaretsiz":0` · `graphify update .` koşuldu · koşu sonunda
    `electron` / `postgres` / `postgrest` süreci yok.
  - **Ekran turu (geçici pencere testi, tohumlu kök; dosya silindi):** Profilim'de "Tanılama dosyası" kartı ve
    "Tanılama dosyası kaydedildi." bildirimi · kaydedilen dosya okundu (sekiz başlık satırı, altı günlük satırı; kişi,
    okul, yol, bilgisayar adı yok) · beş yeni yardım konusu aramada bulunuyor ve adımları çiziliyor · Ayarlar
    aramasında "müdür" → "Okul müdürü — Okul › Okul Bilgileri", tıklayınca `/settings/okul/bilgiler#ayar-okul-muduru` ·
    müdür adı boşken "Resmî Yazı Hazırla" penceresinde "Veli Adı Soyadı & İmza" ile "Yetkili İmza" aynı satırda ·
    devamsızlık yazısı önizlemesinde "belge üretilirken otomatik doldurulur" · "Mazeret Kaydı Ekle" ile kayıt açıldı
    (`absence_notices` 1 → 2, "Mazeret kaydedildi ve onaylandı."). Sahne doğrulama şeridinin ekran görüntüsü alınmadı;
    yeni `dogrulandi` metnini `kura.spec.ts` gerçek pencerede doğruluyor (17 / 17), öbür yedi Sahne metni yalnız
    kaynak okumasıyla ve `yerel-anlatim-bekcisi` ile ölçüldü.
  - **Karttan sapmalar (kabul edildi):** `tanilamaMetni` `{ metin, satir }` döndürür (köprü günlüğe satır sayısını
    yazar) · üst düzey `ad` anahtarı dize izin listesinde değil (kişi adı taşıyabilir) · P1-6 "önce kırmızı" spec
    senaryosunda değil, bayat web derlemesini reddeden ön adımda görüldü · P3 bekçisinin `sunucu` kalıbı
    `(?![Kk]odlari)` · `35_absence_notices.sql` (58) anlam değiştirdi (yukarıda).
  - **Lider kazası (2026-12-15, yan etkisi giderildi):** bu kaydı yazan ilk komut Bash aracına çift tırnaklı
    `node -e` metni olarak verildi; metindeki ters tırnaklı parçalar kabukta komut olarak çalıştı. Depo kökünde
    `npm run typecheck` ve `npm run lint` hata verip çıktı (kökte package.json yok), ardından `npx vitest run` npm
    önbelleğindeki bir vitest ile ayarsız başladı. Komut durduruldu, kalan iki süreç kimliğiyle sonlandırıldı, dört
    geçici klasör silindi. `git status` öncesi ve sonrası 87 satır; sıradaki ters tırnaklı komutlar (e2e, duman,
    `db reset`) ÇALIŞMADI. Kayıt bu kez Write ile yazılan betikten yazıldı.
  - **Dersler:** (1) kanıt toplarken arama çıktısı `head` ile KESİLMEZ — bu koşunun beş dosya ekinden dördü kesik
    çıktıdan doğdu (ikinci kanal sayımı, iki köprü sahtesi, ikinci konu sayımı, ikinci yedi argümanlı çağrı); sayım
    iddiası ve köprü sahtesi aranırken çıktının TAMAMI okunur. (2) Köprüye yöntem eklenen her koşuda
    `IlkadimKoprusu` sahtesi kuran bütün test dosyaları `tsc` ile önceden sayılır. (3) "Okunamadı" türü durum
    metinleri gerçek pencerede, boş bir kökte görülmeden kabul edilmez. (4) Ekran turu betiğinde zaman uyumsuz
    yüklenen listede `first()` seçicisi yanlış öğeyi tıklar; öğe adıyla seçilir. (5) Ters tırnak içeren metin Bash
    aracına satır içi verilmez; betik Write ile dosyaya yazılır, sonra koşulur.
  - **Açık kalanlar / devirler:** açılış hata ekranına ikinci tanılama düğmesi (Y7-7 öncesi kullanıcıya sorulur) ·
    tanılama kartının ayar aramasına kaydı Y7-7 · CLAUDE.md migration damga notu (`20261214100000`) Y7 kapanışında ·
    kapsam dışı bulgular: `tests/routes/lottery-sahne.test.tsx` içinde bir test başlığı "tarayıcı bağımsız doğrulama"
    diyor (iddia sabitten okuyor) · `apps/web/e2e/saglik-kayit.spec.ts` ve `packages/shared/src/absence.ts`
    yorumlarında `create_absence_notice` adı geçiyor (argüman sayısı yok).
