# Y8-4 — Geri yükleme sihirbazı

> **DURUM:** ONAYLI 2026-12-17 (K-Y8-21 = (a), K-Y8-22 = (a), plandan dört sapma dahil). KAPANDI 2026-12-18 (commit onayı: kullanıcı
> "Evet, commit at"); dört paket kabul, kapılar yeşil.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.

**Goal:** Kullanıcı bir yedeği destek almadan geri yükler: yeni bilgisayarda "Yedekten kur", çalışan programda "Yedekten geri yükle",
açılmayan programda hata ekranından. Acil durumda başka bilgisayarda açılan kopya "Yedek al ve bu kopyayı kapat" ile kapanır ve bir
daha düzenlemeye açılmaz.

**Architecture:** Geri yüklemeyi Y8-2'nin çekirdeği yapar (`yedek/geri-yukle.ts`); bu koşu ona önceden sınama, boş yer denetimi,
önceki veriye dönüş ve kenara alma ekler. Sırayı ana süreçteki tek bir durum makinesi kurar (`geri-yukleme-akisi.ts`): güvenlik
yedeği → arka ucun durması → geri yükleme → yeniden açılış. Sihirbaz kapı sayfasındadır (`acilis.html`); dosya yolu arayüze ne gider
ne arayüzden gelir.

**Spec:** tasarım `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §6 madde 11, K-YW-51 · aşama planı
`docs/superpowers/plans/2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md` (K-Y8-1, K-Y8-6, K-Y8-8, K-Y8-9, K-Y8-12, Review Focus 2,
3, 4) · önceki kartlar `y8-2-yedek-cekirdegi.md`, `y8-3-yedegin-gunluk-kullanimi.md`.

## Kanıt (lider okuması ve ölçümü, 2026-12-17, HEAD `91ded463`)

Ölçümler gömülü PostgreSQL ile geçici kökte yapıldı (tohum verisi; ikinci turda 1,5 milyon uydurma satır); betik depoya girmedi.

| Soru | Sonuç |
|---|---|
| "Bu bilgisayardaki son değişiklik" nereden okunur | 72 tablonun 61'inde `created_at`, 40'ında `updated_at` var; 8 tabloda ikisi de yok. Bütün tabloların en büyüğü + `audit_log`un `backup.` ile başlamayan son satırı tek sorguda 151 ms, 1,5 milyon satırlı tabloyla 274 ms |
| Ne kadar boş yer gerekir | Küme 71 MB iken döküm 1,6 MB; küme 1 267 MB iken (640 MB'ı PostgreSQL'in yazma günlüğü) döküm 38,5 MB. Oran en çok 33 |
| Boş yer denetimi | Üründe yok (`statfs` hiç geçmiyor); disk dolunca hata adı çoğu yerde `kurulamadi` |
| Önceki veriye dönüş | `geri-yukleme\eski` klasörü `yeni` diye adlandırılınca var olan `yarimKalaniTamamla` ters takası kendisi yapıyor: denemede kökte eski, kenarda yeni veri. Ayrı bir taşıma kodu gerekmez |
| Bozuk `hazir.json` | `isaretOku` hata fırlatır, açılış ve yeni geri yükleme durur. İşaret geçici adla yazılıp taşındığından son adıyla VARLIĞI kurulumun tamamlandığını gösterir |
| **K-Y8-8 ile çelişki** | `eskiVeriyiSil` ilk başarılı açılışta her zaman siler; açılmayan veritabanının klasörü de silinir. Plan "silinmez, kenara alınır" der (G9) |
| **Güvenlik yedeği seçilen yedeği silebilir** | İşlem öncesi havuzda 3 dosya kalır (Y8-3 G8). Kullanıcı en eskisini seçerse ondan önce alınan `geri-yukleme` yedeği tam o dosyayı saklama dışına iter (G5) |
| Yedek izi | Geri yüklenen küme işlem numarasını baştan sayar; `yedek.json`daki eski iz rastlantıyla tutarsa değişiklik görünmez (G11) |
| Yarım kalan durumlar | `kilit-bozuk` ekranının eylemi yok; `sir-kurtarma` yalnız kurtarma anahtarı kabul ediyor. İkisi de yedek ve parolayla çözülür: geri yükleme `kilit.json` ile `sirlar.bin`i yeniden yazar |
| Kapanış kararı | `kapanisKarari` arka uç yokken "olağan kapanış" der; geri yükleme sürerken arka uç yoktur, çarpı programı kapatırdı (G14) |
| Yeniden başlatma | `arkaUcuAc` aynı süreçte yeniden çağrılabiliyor (sır kurtarma bugün kullanıyor); sayfa bağlantıyı her yüklenişte yeniden okur |
| Tabanlar (Y8-3) | Masaüstü vitest 90 dosya / 1 562 · e2e 180 · web vitest 401 / 7 340 · gömülü pgTAP 116 / 4 957 · migration 293 · köprü kanalı 29 · Yardım konusu 53 · ayar sayfası 9 · ayar araması 37 · tur adresi 30 |

## Kullanıcı kararları (2026-12-17: ikisinde de (a))

- **K-Y8-21 = (a) — Kapatılan kopya nasıl yeniden açılır?** "Yedek al ve bu kopyayı kapat" yanlış bilgisayarda basılmış olabilir.
  (a) **Yalnız o ekrandaki "Yedekten geri yükle" ile** (önerilen): az önce alınan yedek seçilir, parola sorulmaz, veri kaybolmaz. İki
  kopyanın aynı anda kullanılması zorlaşır. (b) Ayrıca "Yeniden aç" düğmesi: daha kolay, ama kapatmanın anlamı azalır.
- **K-Y8-22 = (a) — Açılmadığı için kenara alınan eski veri ne kadar dursun?** Belki destekle kurtarılır; ama kişisel veri taşır ve yer
  kaplar. (a) **30 gün sonra kendiliğinden silinsin** (önerilen). (b) Siz silene dek dursun.

**Plandan sapmalar (onaylandı, 2026-12-17):**

1. Üç yerine dört paket: pencere testleri ve belge, Y8-3'teki gibi ayrı pakettir (P4).
2. Sözleşmedeki tek `geri-yukleniyor` aşamasına dört aşama eklenir: `geri-yukleme`, `geri-yukleme-bitti`, `kopya-kapatiliyor`,
   `kopya-kapali`.
3. Geri yükleme iki ekrandan daha açılır: "Uygulama kilidi okunamadı" ve "güvenlik anahtarları" kurtarma formu.
4. "Yedek al ve bu kopyayı kapat" her kurulumda görünür; program hangi bilgisayarın okul bilgisayarı olduğunu bilmez. Okul bilgisayarını
   değiştirirken de işe yarar.

## Lider kararları (itiraz yoksa bağlayıcı)

**Nereden açılır**

- **G1 — Giriş kuralı** (saf işlev `kurallar/geri-yukleme.ts`):

| Durum | Geri yükleme | Güvenlik yedeği | Eski veri |
|---|---|---|---|
| Ayarlar → Yedekleme, kilit açık | Var | Zorunlu | İlk başarılı açılışta silinir |
| `kurulum-gerekli` (okul yok) | Var ("Yedekten kur") | Gereksiz | Silinir |
| `hata`: `veritabani`, `sirlar` | Var | Alınamaz | Kenara alınır |
| `sir-kurtarma` | Var | Alınamaz | Kenara alınır |
| `kilit-bozuk` | Var | Alınamaz | Kenara alınır |
| `kopya-kapali` | Var | Gereksiz (kapatma yedeği var) | Silinir |
| `hata`: `yedek`, `veri-koku-kullanimda` · `kilitli` · `parola-belirle` · öbürleri | YOK | — | — |

- **G2 — Kilitli programdan geri yükleme açılmaz:** yoldan geçen biri okulun verisini eski yedekle değiştiremesin. Ayarlar'dan açılan
  sihirbaz sürerken program kilitlenirse sihirbaz kapanır. Öbür girişlerde parola önceden sorulmaz; geri yüklenen program kilitli açılır.

**Sıra**

- **G3 — Yedek listesi** iki yerden gelir: `<veri kökü>\yedekler` ve seçili klasör. Tarih ve neden dosya ADINDAN okunur; listelemek için
  dosya açılmaz (Google Drive içindeki dosyayı açmak indirme başlatabilir). Aynı ad iki yerdeyse bilgisayardaki gösterilir. "Başka dosya
  seç" Windows'un dosya penceresini ana süreçte açar. Arayüz dosyayı yalnız rastgele bir kimlikle tanır.
- **G4 — Sınama** (`yedegiSina`) seçimden hemen sonra yapılır: önce sormadan bu bilgisayarın anahtarı denenir; uymazsa ya da `sirlar.bin`
  okunamıyorsa parola / kurtarma anahtarı sorulur. Sonuç `anahtar-gerekli`, `anahtar-yanlis`, `bozuk`, `surum-yeni`, `okunamadi`
  olarak ayrıdır. Sınanan anahtar ana sürecin belleğinde durur, arayüz yeniden göndermez; vazgeçilince ve iş bitince bırakılır.
- **G5 — Başlama:** kaydedilmemiş değişiklik sorusu sihirbaza GİRERKEN çıkar ("Sayfada kal" girişi iptal eder). "Geri yükle"ye basılınca
  program kilitlenir, ikincil pencereler kapanır, `yedek.al('geri-yukleme', { koru })` koşar (`koru`: seçilen dosyanın adı; saklama
  ona dokunmaz), arka uç durur, `geriYukle` koşar. Güvenlik yedeği alınamazsa arka uç durdurulmaz ve hiçbir şey değişmez (K-Y8-9).
- **G6 — Bitiş:** başarıda arka uç hemen yeniden açılır ve açılınca sonuç ekranı çıkar; açılamazsa olağan hata ekranı gelir (G8).
  Başarısızlıkta ÖNCE sonuç ekranı nedeni söyler; arka uç "Devam"a basılınca açılır (yoksa hata ekranı nedeni örterdi).
- **G7 — Boş yer:** birinci geçişten sonra, diske hiçbir şey yazılmadan ölçülür. Gereken = dosyaların baytı + dökümün 40 katı + 1 GB.
  Yetmezse `yer-yok`. Boş yer okunamazsa denetim atlanır (kurulum sırasındaki `ENOSPC` yine `yer-yok`tur).

**Eski veri**

- **G8 — "Önceki verilere dön"** yalnız açılış hata ekranında ve yalnız tamamlanmamış bir geri yüklemenin `eski\pg` klasörü varken
  görünür. Kesilmeye dayanıklı sıra: (1) `hazir.json` `donus: true` ile yeniden yazılır, (2) `eski` → `yeni` adlandırılır, (3) var olan
  takas koşar, (4) `eski` silinir, (5) işaret, sonra klasör silinir. `yarimKalaniTamamla` `donus` işaretini görünce: `yeni` yoksa (2)'den,
  varsa (3)'ten sürer. Bu yüzden `yeni` işaretten önce SİLİNMEZ. Sonuçta kök geri yüklemeden önceki hâlindedir; sonraki geri yükleme
  asıl eski veriyi ezmez.
- **G9 — Kenara alma:** `eskiVeriyiSil` yalnız işaret okunuyor ve `eskiyiSakla: false` diyorsa siler. Aksi hâlde (işaret yok, okunamıyor ya
  da `true`) `eski`, `<veri kökü>\kenara-alinan\<YYYY-AA-GG-SSDDss>` klasörüne taşınır. Her başarılı açılışta 30 günden eskileri silinir
  (K-Y8-22 (a)).
- **G10 — Okunamayan `hazir.json`:** dört öğe de işlenir (takas yalnız `yeni` altında bulunanı taşır), günlüğe uyarı düşer, açılış durmaz.
- **G11 — `yedek.json`** işaret yazılmadan hemen önce güncellenir: yedeğin kurulum kimliği `kurulumlar`a eklenir, son yedeğin izi boşaltılır
  (ilk tur yeni yedek alır), `goc` kaydı düşer. Seçili klasör, seçim ve erteleme değişmez: yeni bilgisayarda dosya olmadığından klasör
  sorulur ve seçilmeden klasöre yazılmaz (tasarım §6 madde 11).
- **G12 — İşlem kaydı `backup.restored`** (fark: yedeğin tarihi) geri yüklemeden sonraki ilk başarılı açılışta, işaretten okunarak yazılır;
  "Önceki verilere dön"den sonra yazılmaz.

**Kopyayı kapatma**

- **G13 — Sıra:** klasör seçili değilse başlamaz. Kapı sayfası → kilit → `yedek.al('kopya-kapat')` → YALNIZ klasör kopyası `tamam` ise
  `<veri kökü>\kopya-kapali.json` yazılır → arka uç durur. Klasöre yazılamadıysa kopya kapanmaz: "Yeniden dene" ya da "Vazgeç". İşaret
  varken arka uç HİÇ başlatılmaz; bozuk işaret de kapalı sayılır. İşaretin yanında `hazir.json` varsa kopya kapalı sayılmaz (geri
  yükleme işareti silerken kesilmiştir); takas bitince işaret silinir. `--duman` kapalı kopyada arka ucu açmadan `DUMAN_OK` verir.
- **G14 — Pencerenin çarpısı** geri yükleme ve kapatma yedeği sürerken hiçbir şey yapmaz; Windows oturum sonu bekletmeden kapatır (Review
  Focus 3 düzeni korur). Sihirbaz ve sonuç ekranında olağan kapanıştır.

**Ekran**

- **G15 — Özet ekranı** (Review Focus 2): yedeğin tarihi ile bu bilgisayardaki son değişiklik yan yana. Yedek eskiyse "… ile … arasında
  girilen kayıtlar (yaklaşık 3 gün) silinecek"; değişiklik yoksa "Bu yedekten sonra değişiklik yapılmamış"; okunamıyorsa "okunamadı" ve
  son yedeğin tarihi. Yedeğin kurulum kimliği bu kopyanınkilerden değilse ek uyarı: "Bu yedek başka bir kurulumda alınmış. O kopya
  kullanılırken bu bilgisayarda yaptığınız değişiklikler yedekte yoktur." Tarihler tek başına bunu göstermez: yedek daha yeni görünür.
- **G16 — Parola:** bu bilgisayarın anahtarıyla açılan yedekte parola DEĞİŞMEZ; parola ya da kurtarma anahtarıyla açılanda yedeğin alındığı
  günkü parola ve kurtarma anahtarı geçerli olur. Özet ve sonuç ekranı hangisi olduğunu söyler.
- **G17 — Söylenmesi zorunlu iki cümle:** "Yalnız kendi aldığınız yedeği seçin." (sahte yedeğe karşı; sahte yedek kendi parolasıyla açılır) ·
  "Parolanızı da kurtarma anahtarınızı da bilmiyorsanız bu yedek açılamaz; destek de açamaz."
- **G18 — Açılış hatası metni (K-Y8-12):** `veritabani` nedeninde ek satır: "Bu hata güncellemeden sonra başladıysa önceki sürümü yeniden
  kurun; verileriniz güncellemeden önceki hâlindedir. Yine açılmazsa güncellemeden önce alınan yedeği geri yükleyin."

## Arayüzler (önceden sabit)

### A1 — Köprü sözleşmesi (P2'nin İLK adımı; `packages/shared/src/masaustu-kopru.d.ts`)

```ts
export type GeriYuklemeGirisi = 'ayar' | 'kurulum' | 'hata' | 'kopya-kapali';   // sir-kurtarma ve kilit-bozuk: 'hata'
export type GeriYuklemeAdimi = 'guvenlik-yedegi' | 'denetim' | 'kurulum' | 'dosyalar' | 'tamamlama';
export type GeriYuklemeHataNedeni =
  | 'guvenlik-yedegi' | 'anahtar-yanlis' | 'bozuk' | 'surum-yeni' | 'okunamadi' | 'yer-yok' | 'kurulamadi';
export type YedekDosyasiNedeni =
  | 'gunluk' | 'kapanis' | 'elle' | 'kopya-kapat' | 'guncelleme' | 'goc' | 'imha' | 'geri-yukleme';
export interface GeriYuklenebilirYedek {
  kimlik: string;                       // ana sürecin verdiği rastgele kimlik; yol DEĞİL
  tarih: string;                        // ISO
  neden: YedekDosyasiNedeni;
  bayt: number;
  yer: 'bilgisayar' | 'klasor' | 'secilen';
}
export interface GeriYuklemeListesi { yedekler: GeriYuklenebilirYedek[]; klasorOkunamadi: boolean }  // yeniden eskiye
export type GeriYuklemeDosyaSecimi =
  | { durum: 'secildi'; yedek: GeriYuklenebilirYedek }
  | { durum: 'vazgecildi' }
  | { durum: 'hata'; neden: 'bozuk' | 'surum-yeni' | 'okunamadi' };
export interface GeriYuklemeOzeti {
  yedekTarihi: string;
  sonDegisiklik: string | null;         // null: okul yok ya da okunamadı
  sonYedek: string | null;              // yedek.json'daki son yedeğin tarihi
  okulVar: boolean;                     // false: "Yedekten kur", kaybolacak veri yok
  baskaKurulum: boolean;                // G15
  parolaDegisir: boolean;               // G16
  guvenlikYedegi: boolean;              // G1
}
export type GeriYuklemeSinamasi =
  | { tamam: true; ozet: GeriYuklemeOzeti }
  | { tamam: false; hata: 'anahtar-gerekli' | 'anahtar-yanlis' | 'bozuk' | 'surum-yeni' | 'okunamadi' };

// AcilisDurumu: `hata` aşaması genişler, beş aşama eklenir
  | { asama: 'hata'; neden: AcilisHataNedeni; geriYuklenebilir: boolean; oncekiVeri: boolean }
  | { asama: 'geri-yukleme'; giris: GeriYuklemeGirisi }                    // sihirbaz
  | { asama: 'geri-yukleniyor'; adim: GeriYuklemeAdimi }                   // yoklanır
  | { asama: 'geri-yukleme-bitti'; sonuc:
        | { tamam: true; yedekTarihi: string; parolaDegisti: boolean }
        | { tamam: false; hata: GeriYuklemeHataNedeni } }
  | { asama: 'kopya-kapatiliyor'; adim: YedekAdimi | null; hata: YedekAlmaHatasi | null }   // yoklanır
  | { asama: 'kopya-kapali'; tarih: string | null }

// IlkadimKoprusu'na dokuz üye (kanal 29 → 38):
  geriYuklemeyeGec(): Promise<boolean>;              // girişi ana süreç bulunulan aşamadan çıkarır (G1)
  geriYuklemeListesi(): Promise<GeriYuklemeListesi | null>;            // bundan sonraki dördü yalnız `geri-yukleme`de
  geriYuklemeDosyasiSec(): Promise<GeriYuklemeDosyaSecimi>;
  geriYuklemeSina(girdi: { kimlik: string; anahtar: { tur: 'parola' | 'kurtarma'; sir: string } | null }): Promise<GeriYuklemeSinamasi>;
  geriYuklemeBaslat(): Promise<boolean>;             // son başarılı sınamayı kullanır; yoksa false
  geriYuklemedenCik(): Promise<void>;                // sihirbazda "Vazgeç", sonuç ekranında "Devam"
  oncekiVeriyeDon(): Promise<boolean>;               // yalnız `hata` aşamasında ve `oncekiVeri` iken
  kopyayiKapat(): Promise<{ basladi: true } | { basladi: false; neden: 'klasor-yok' | 'vazgecildi' | 'bilinmeyen' }>;
  kopyaKapatmaYaniti(yanit: 'yinele' | 'vazgec'): Promise<void>;       // yalnız `kopya-kapatiliyor`da, hata varken
```

Klasöre kopya tutmadığında `kopya-kapatiliyor` aşamasının `hata`sı `klasor-yok`tur.

### A2 — Çekirdek (P1 yazar; P2 kullanır)

```ts
// yollar.ts: kenaraAlinanDizini = <veriKoku>\kenara-alinan · kopyaKapaliIsareti = <veriKoku>\kopya-kapali.json
// yedek/geri-yukle.ts — geriYukle girdisine: eskiyiSakla: boolean; bosYer?: () => Promise<number | null>
export function yedegiSina(g: { yollar: Yollar; depo: GuvenliDepo; anahtarKaliciMi: () => boolean; dosya: string; anahtar: GeriYukleAnahtari }):
  Promise<{ tamam: true; baslik: { tarih: string; kurulum: string } }
        | { tamam: false; hata: 'anahtar-yanlis' | 'bozuk' | 'surum-yeni' | 'okunamadi' }>;
  // 'bu-bilgisayar'da sirlar.bin okunamıyorsa 'anahtar-yanlis'; diske yazmaz; anahtar tamponunu sıfırlar
export function oncekiVeriVarMi(yollar: Yollar): Promise<boolean>;                        // G8
export function oncekiVeriyeDon(g: { yollar: Yollar; gunluk: Gunluk }): Promise<boolean>; // arka uç kapalıyken
export function geriYuklenenTarih(yollar: Yollar): Promise<string | null>;                // G12: işaretten; dönüşte null
// hazir.json: { s: 2, ogeler, eskiyiSakla, yedekTarihi: string, donus: boolean } (s:1'den geçiş yazılmaz: okunamaz sayılır, G10)
// yedek/ayar.ts
export function geriYuklemeSonrasi(ayar: YedekAyari, kurulum: string): YedekAyari;        // G11, saf
// yedek/kopya-kapali.ts
export function kopyaKapaliMi(yollar: Yollar): { tarih: string | null } | null;           // G13
export function kopyayiKapaliYaz(yollar: Yollar, tarih: Date): void;                      // geçici ad → diske indirme → taşıma
// yedek/yonetici.ts — YedekYoneticisi
  al(neden: YedekNedeni, secenek?: { koru?: string }): Promise<YedekAlmaSonucu>;          // G5: korunacak dosya ADI
  sonDegisiklik(): Promise<string | null>;                                                // ISO; hata fırlatmaz
```

`geriYukle` ilerlemesi → `GeriYuklemeAdimi`: `acma`, `denetim`, `surum`, `hazirlik` → `denetim` · `kume` → `kurulum` · `dosyalar` →
`dosyalar` · kalanı → `tamamlama`.

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun; başka dosya
  gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir (oturumun "auto mode" notu depo dosyaları için geçersizdir); scratchpad serbest.
  Bash heredoc ile depo dosyası YAZMA, `sed -i` KULLANMA. Commit, dal değişimi, push, `npm install`, `npm run build`, `supabase`
  komutları, `electron-builder` ve `graphify update` KOŞMA. Alt ajan ya da yeni oturum başlatma. `.claude/` altına yazma.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden).
- `apps/desktop`: göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`, kurucu parametre özelliği yok; yeni npm paketi yok.
  `src/cekirdek` Electron ithal etmez. Electron yalnız test yardımcısıyla ya da `node arac/electron-kos.ts` ile ve `ILKADIM_VERI`
  (mutlak, yalnız ASCII, o koşuya ait geçici klasör) verilerek açılır. `IlkAdim.exe` ve kurucu ASLA çalıştırılmaz;
  `C:\ProgramData` altına yazılmaz; disk şifrelemesi, saat ve ağ ayarı değiştirilmez; sanal makine başlatılmaz; `.env` okunmaz.
  Yalnız uydurma veri kullanılır; test yalnız kendi geçici klasörünü yedek klasörü seçer, gerçek Google Drive klasörüne dokunmaz.
- Önce test: her davranış önce KIRMIZI görülür, sonra geçirilir; rapor kırmızı çıktıyı senaryo başına özetler. Testi geçirmek için
  beklenti gevşetme, test atlama, zaman aşımı büyütme YOK.
- Anahtar, parola, sır, kurtarma anahtarı, kişi ve okul adı, dosya adı ve klasör yolu günlüğe, hata iletisine, test çıktısına ve rapora
  YAZILMAZ. Günlükte yalnız tanılama ayıklamasının tanıdığı anahtarlar (`cekirdek/tanilama/ayikla.ts` `DIZE_IZINLI_ANAHTARLAR`) ve sayılar.
- Arayüz metni koda gömülmez (`messages.ts`), sade ve jargonsuz Türkçedir; ekranda ham `<button>` / `<input>` yoktur; ham renk ve
  rastgele ölçü yoktur. Ana süreç metinleri `src/mesajlar/ana.ts`dedir.
- Yoruma ve test başlığına satır numarası yazılmaz. Depo kökünden `node .claude/araclar/satir-atif-tara.js --ozet`,
  `--basliklar --ozet`, `--belgeler --ozet` → `"isaretsiz":0`. Test kimlikleri `GK-1` biçimindedir.
- Yalnız kendi başlattığın süreçleri kapat; sonda sana ait `electron.exe`, `postgres.exe`, `postgrest.exe`, `pg_dump.exe`,
  `pg_restore.exe` kalmadığını ve geçici klasörlerinin silindiğini göster.
- Bitince ilgili klasörde tür denetimi (`apps/desktop`: `npm run typecheck`; `apps/web`: `npx tsc --noEmit`), `npm run lint`, hedefli
  `npx vitest run <dosya>`. Tür denetimi başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Rapor: değişen dosyaların tam listesi · kabul tablosunun her satırı için komut + çıktı özeti · kırmızı kanıtı · karttan sapma ·
  kapsam dışı bulgular.

## Sıra

1. Dört oturum birlikte açılır. P2 önce A1'i, P1 önce A2'nin tiplerini yazar; "A1 hazır" ve "A2 hazır" liderce öbürlerine iletilir.
2. **P4 okur, "okudum" der ve DURUR.** P1 – P3 lider denetiminden geçip lider `apps/web` içinde `npm run build` koşunca `SendMessage`
   ile başlatılır. Pencere testi yalnız P4'tedir; P2 kendi denemesini tek dosyayla (`kilit.spec.ts`) yapabilir.
3. `teknik-mimari.md` önce P1'indir (yalnız §7.2c "Katalog:" satırı), P1 kabul edildikten sonra P4'ün (§21).

---

## P1 — Çekirdek (Opus 5.5, efor `high`)

**Dosyalar.** Yeni: `apps/desktop/src/cekirdek/yedek/kopya-kapali.ts` · `apps/desktop/tests/yedek-kopya-kapali.test.ts`. Değişen:
`apps/desktop/src/cekirdek/{arka-uc,yollar}.ts`, `yedek/{geri-yukle,ayar,yonetici}.ts` ·
`apps/desktop/tests/{yedek-geri-yukle,yedek-ayar,yedek-yonetici,arka-uc,yollar,zamanlayici-bekcisi}.test.ts`, `yedek-al.test.ts` (yalnız
`geriYukle` çağrısına yeni zorunlu alan), `apps/desktop/tests/fikstur/yedek/kesilen-geri-yukleme.ts` (yalnız aynı alan; kullanıcı izni
2026-12-17) ·
`packages/shared/src/audit-actions.ts` · `apps/web/src/features/audit/etiketler.ts` ·
`apps/web/tests/shared/audit-actions.test.ts`, `apps/web/tests/features/audit-etiketleri.test.ts` · `teknik-mimari.md` (yalnız §7.2c
"Katalog:" satırı).

**İş.**

- [ ] 1. A2 tipleri ve `yollar.ts` alanları. "A2 hazır".
- [ ] 2. `geri-yukle.ts`: `yedegiSina` (G4), boş yer (G7), işaret `s: 2` (G10), `geriYuklemeSonrasi` çağrısı işaretten hemen önce (G11),
      `oncekiVeriVarMi` / `oncekiVeriyeDon` (G8), `eskiVeriyiSil`in kenara alma dalı ve 30 gün temizliği (G9), takas bitince
      `kopya-kapali.json`un silinmesi (G13).
- [ ] 3. `kopya-kapali.ts` (G13).
- [ ] 4. `yonetici.ts`: `al`ın `koru` seçeneği (var olan `korunan` kümesine girer), `sonDegisiklik` (Kanıt'taki sorgu: `public` tablolarının
      `created_at` / `updated_at` en büyüğü ve `audit_log`un `backup.` dışındaki son satırı; tablo adları katalogdan, dışarıdan girdi yok).
- [ ] 5. `arka-uc.ts`: hazır olunca önce `backup.restored` kaydı (G12), sonra `eskiVeriyiSil`. Kayıt yazılamazsa açılış sürer.
- [ ] 6. İşlem kaydının adı, Türkçe etiketi ("Yedekten geri yüklendi"), belge satırı.

**Kabul.**

| Kimlik | Ölçüt | Kanıt |
|---|---|---|
| GY-10 | Sınama: doğru parola, doğru kurtarma anahtarı (küçük harf, boşluk, tiresiz), bu bilgisayar → tamam; yanlış anahtar, ilk parçası bozuk dosya, yeni sürüm, olmayan dosya → dört ayrı hata; veri kökünde hiçbir dosya değişmez; `sirlar.bin` bozukken bu bilgisayar → `anahtar-yanlis` | `npx vitest run tests/yedek-geri-yukle.test.ts` |
| GY-11 | Boş yer gerekenden 1 bayt azken `yer-yok`, kök bayt bayt aynı, `geri-yukleme` klasörü yok; tam yetince geçer; okunamayınca (`null`) denetim atlanır | aynı dosya |
| GY-12 | Okunamayan ve `s: 1` biçimli `hazir.json` ile açılış tamamlanır, kök TAM yeni veri; `eski` silinmez, kenara alınır | aynı dosya ve `arka-uc.test.ts` |
| GY-13 | Önceki veriye dönüş beş adımının her birinde kesilince sonraki açılış geri yüklemeden önceki veriyle TAM açılır; ardından ikinci geri yükleme bu veriyi ezmez | aynı dosya |
| GY-14 | `eskiyiSakla: true`: başarılı açılıştan sonra asıl eski klasör `kenara-alinan` altında, bayt bayt aynı; 29 günlük kalır, 31 günlük silinir (saat girdisiyle); adı kalıba uymayan klasöre dokunulmaz | aynı dosya |
| GY-15 | Geri yüklemeden sonra ilk yedek turu yedek alır (iz boş); yedeğin kurulum kimliği `kurulumlar`da; seçili klasör aynı; `yedek.json` olmayan kökte klasör sorulur ve klasöre dosya yazılmaz | `yedek-ayar`, `arka-uc` testleri |
| GY-16 | İşlem öncesi havuzda 3 dosya varken en eskisi `koru` ile verilir: yeni `geri-yukleme` yedeğinden sonra dosya yerindedir; `koru`suz silinir | `yedek-yonetici.test.ts` |
| GY-17 | `sonDegisiklik`: yeni satır, güncelleme ve işlevle silme sonrası ilerler; yedek almak ilerletmez; veritabanı yokken `null` | `yedek-yonetici.test.ts` |
| GY-18 | Geri yüklemeden sonraki ilk açılışta tek `backup.restored`; ikinci açılışta ve önceki veriye dönüşte yok; kayıtta yol ve dosya adı yok | `arka-uc.test.ts` |
| GY-19 | Kapalı işareti: var / bozuk → kapalı; `hazir.json` varken değil; geri yükleme bitince silinmiş | `yedek-kopya-kapali.test.ts` |
| GY-20 | Var olan GY-1 … GY-9 yeşil, iddiaları değişmeden (yalnız çağrıya `eskiyiSakla: false` eklenir; GY-6 adım listesi birebir aynı). `arka-uc.test.ts`te yalnız okunamayan `hazir.json` iddiası değişir: açılış düşmez (G10) | `yedek-geri-yukle`, `yedek-al`, `arka-uc` testleri |

## P2 — Ana süreç akışı ve köprü (Opus 5.5, efor `high`)

**Dosyalar.** Yeni: `apps/desktop/src/ana/{geri-yukleme-akisi.ts,kopruler/geri-yukleme.ts,kurallar/geri-yukleme.ts}` ·
`apps/desktop/tests/{geri-yukleme-akisi,kopru-geri-yukleme,kural-geri-yukleme}.test.ts`. Değişen:
`packages/shared/src/masaustu-kopru.d.ts` · `apps/desktop/src/ana/{giris,kopru-kanallari}.ts`, `kopruler/bagla.ts`,
`kurallar/kapanis.ts` · `apps/desktop/src/onyukleme/onyukleme.cts` · `apps/desktop/src/mesajlar/ana.ts` ·
`apps/desktop/tests/{ana-bekcisi,kural-kapanis,mesajlar,kopru-yedek}.test.ts`.

**İş.**

- [ ] 1. A1 sözleşmesi, dokuz kanal, ön yükleme; `ana-bekcisi` kanal sayısı 38. "A1 hazır".
- [ ] 2. `kurallar/geri-yukleme.ts`: G1 tablosu (aşama + hata nedeni → giriş, güvenlik yedeği, `eskiyiSakla`) ve adım eşlemesi; saf.
- [ ] 3. `geri-yukleme-akisi.ts`: durum makinesi (`yok` → `sihirbaz` → `suruyor` → `olmadi` / `acilista` → `bitti`) ve kopya kapatma. Arka uç
      işlemleri, çekirdek işlevleri ve saat girdidir; Electron ithal etmez. Aynı anda tek iş: ikinci `baslat` `false` döner.
- [ ] 4. `kopruler/geri-yukleme.ts`: gönderen denetimi ve kapalı devre `kopruler/yedek.ts` düzeninde; her kanal yalnız yazılı aşamasında
      çalışır. `geriYuklemeyeGec` ve `kopyayiKapat` Ayarlar'dan yalnız kilit `acik`ken. Dosya penceresi `dialog.showOpenDialog` (yalnız
      `.ilkyedek`, tek dosya), aynı anda tek pencere; pencere açıkken aşama değişirse seçim uygulanmaz. Kimlik → yol eşlemesi ana
      süreçtedir, sihirbazdan çıkınca boşalır.
- [ ] 5. `giris.ts`: yeni aşamalar (öncelik: `kapaniyor` → akışın aşamaları → `kopya-kapali` → bugünküler), açılışta `kopyaKapaliMi`,
      arka ucun durdurulup yeniden açılması (`arkaUc = null`, sır kurtarma bayrağı sıfır), G2'deki kilitlenince kapanma, sihirbazdan
      çıkınca Ayarlar'a dönüş (`donus`).
- [ ] 6. `kapanisKarari`na `mesgul` alanı (G14).

**Kabul.**

| Kimlik | Ölçüt | Kanıt |
|---|---|---|
| GK-1 | 38 kanal ön yükleme ve ana süreçte birebir aynı; her kanalın tek işleyicisi var | `npx vitest run tests/ana-bekcisi.test.ts` |
| GK-2 | G1 tablosunun her satırı; tanınmayan aşama → giriş yok | `kural-geri-yukleme.test.ts` |
| GK-3 | Yabancı köken, alt çerçeve, yanlış aşama, kilitli program: çekirdek HİÇ çağrılmaz, kapalı devre yanıt döner; geçersiz `kimlik` ve `anahtar` biçimi reddedilir | `kopru-geri-yukleme.test.ts` |
| GK-4 | Hiçbir yanıtta yol ve dosya adı yok (pencereyle seçilen dosya dahil); günlüğe yazılmaz | `kopru-geri-yukleme.test.ts` |
| GK-5 | Sıra: kilit → güvenlik yedeği → durdur → geri yükle → aç. Güvenlik yedeği düşerse durdur ve geri yükle HİÇ çağrılmaz, sonuç `guvenlik-yedegi` | `geri-yukleme-akisi.test.ts` |
| GK-6 | Geri yükleme düşerse sonuç ekranı arka uç açılmadan önce; "Devam" bir kez açar. Başarıda sonuç arka uç hazır olunca; açılış düşerse `hata` ve `oncekiVeri: true` | `geri-yukleme-akisi.test.ts` |
| GK-7 | Kopya kapatma: kopya `olmadi` → işaret yazılmaz, hata `klasor-yok`; "Vazgeç" → `kilitli`; `tamam` → işaret, sonra arka uç durur. Klasör seçili değilken başlamaz, yedek alınmaz | `geri-yukleme-akisi.test.ts` |
| GK-8 | Kapanış kararı tablosu `mesgul` ile; oturum sonu her durumda `olagan` | `kural-kapanis.test.ts` |
| GK-9 | Ayarlar'dan açılan sihirbaz kilitlenince kapanır, sınanmış anahtar ve kimlik listesi boşalır; `geriYuklemeBaslat` `false` döner | `geri-yukleme-akisi.test.ts` |
| GK-10 | `npm run typecheck` ve `npm run lint` temiz; `node arac/electron-kos.ts . --duman` olağan ve kapalı kökte `DUMAN_OK`, çıkış 0 | komut |

## P3 — Ekranlar (Opus 5.5, efor `high`; `frontend-design` becerisi devrede)

**Dosyalar.** Yeni: `apps/web/src/features/masaustu/{geri-yukleme-sihirbazi,geri-yukleme-ilerleme,geri-yukleme-sonucu,kopya-kapatma-ekrani,kopya-kapali-ekrani,geri-yukleme-karti}.tsx` ·
aynı adlarla `apps/web/tests/features/masaustu/*.test.tsx`. Değişen:
`apps/web/src/features/masaustu/{messages.ts,acilis-kapisi.tsx,acilis-hatasi.tsx,kurulum-sihirbazi.tsx,kurtarma-formu.tsx,yedek-karti.tsx}` ·
`apps/web/src/routes/settings/okul/yedekleme.tsx` · `apps/web/src/features/settings/ayar-dizini.ts` ·
`apps/web/src/features/help/icerik/konular-yonetici.ts` · `apps/web/src/routes/dev/showcase/acilis-section.tsx` · var olan testler:
`tests/features/masaustu/{acilis-kapisi,acilis-hatasi,kapanis-ekrani,kurulum-sihirbazi,kurtarma-formu}.test.tsx`,
`tests/routes/settings-yedekleme.test.tsx`, `tests/features/{ayar-rotalari-bekci,yardim-icerik,help-api}.test.ts`,
`tests/lib/masaustu.test.ts`, `tests/ui/topbar-kilit.test.tsx`.

**İş.**

- [ ] 1. Sihirbaz: yedek seç (tarih, sade neden adı, boyut, yer; "Başka dosya seç") → gerekiyorsa parola ya da kurtarma anahtarı → özet ve
      onay (G15 – G17; düğme "Geri yükle", "Yedekten kur"da "Kur") → `geriYuklemeBaslat`. "Vazgeç" her adımda. Adım değişince odak başlığa
      gider. Sır yalnız bileşen durumunda; sınama bitince alan boşalır. Liste boşsa "Bu bilgisayarda yedek yok" ve dosya seçme.
- [ ] 2. İlerleme (yoklanır; "Bilgisayarı kapatmayın"; yüzde yok), sonuç ekranı, kapatma ve kapalı kopya ekranları.
- [ ] 3. Kapalı kopya ekranı sırayı anlatır: 1) yedek klasörünün eşitlenmesini bekleyin, 2) okul bilgisayarında Ayarlar → Yedekleme →
      "Yedekten geri yükle" ile en yeni yedeği yükleyin, 3) oradaki kayıtları denetleyin, 4) bu bilgisayardan İLK ADIM'ı "Verileri de
      sil" seçeneğiyle kaldırın. Altında "Yedekten geri yükle" (K-Y8-21).
- [ ] 4. Girişler: kurulum sihirbazının ilk adımında "Elimde yedek var"; hata ekranında "Yedekten geri yükle", "Önceki verilere dön" (onay
      sorusuyla) ve G18; `kilit-bozuk` ve `sir-kurtarma` ekranlarında "Yedekten geri yükle" (kurtarma formu kilit ekranında da
      kullanılır; orada düğme ÇIKMAZ, G2).
- [ ] 5. Yedekleme sayfasına iki kart: "Yedekten geri yükle" (`#ayar-geri-yukleme`) ve "Bu kopyayı kapat" (`#ayar-kopya-kapat`; ne zaman
      kullanılacağını söyler, onay penceresi; klasör seçili değilse düğme kapalı ve nedeni yazılı).
- [ ] 6. Ayar aramasına iki kayıt (37 → 39), Yardım konusu `yonetici-geri-yukleme` (53 → 54), vitrin örnekleri.

**Kabul.**

| Kimlik | Ölçüt | Kanıt |
|---|---|---|
| GE-1 | Özet: yedek eski (silinecek aralık ve süre), değişiklik yok, yedek daha yeni, okunamadı, okul yok; `baskaKurulum` uyarısı her birinde ayrıca çıkar | `geri-yukleme-sihirbazi.test.tsx` |
| GE-2 | `anahtar-yanlis`, `bozuk`, `surum-yeni`, `okunamadi` dört ayrı metin; `anahtar-gerekli` hata gibi değil, soru olarak görünür; G17'nin iki cümlesi ekranda | aynı dosya |
| GE-3 | "Geri yükle"ye iki kez basınca tek çağrı; `false` dönerse durum yeniden okunur; vazgeçince sır bileşende kalmaz | aynı dosya |
| GE-4 | Kapı: yeni beş aşama; `geri-yukleniyor` ve `kopya-kapatiliyor` yoklanır, öbürleri yoklanmaz | `acilis-kapisi.test.tsx` |
| GE-5 | Hata ekranı: iki düğme yalnız kendi bayrağı doğruyken; G18 yalnız `veritabani`da | `acilis-hatasi.test.tsx` |
| GE-6 | Kopya kapatma: klasör yokken düğme kapalı; onay verilmeden çağrı yok; hata ekranında iki yanıt | ilgili testler |
| GE-7 | Sekiz yedek nedeninin ve yedi hata nedeninin sade metni var (tür dışı kalan olursa derleme düşer); "Drive'a yüklendi", "senkron", "bulut" geçmez | metin testi |
| GE-8 | Giriş paketi bekçisi (veritabanı istemcisi girmez), `npx tsc --noEmit`, `npm run lint`, ilgili testler yeşil; ayar sayfası 9, Yardım 54, ayar araması 39 | komut |

## P4 — Pencere testleri ve belge (Opus 5.5, efor `high`; liderin "başla" iletisinden sonra)

**Dosyalar.** Yeni: `apps/desktop/tests/e2e/geri-yukleme.spec.ts`. Değişen: `apps/desktop/tests/e2e/yardimci/uygulama.ts` ·
`apps/desktop/tests/e2e/tarama/{dugme,ekran}.tarama.ts` · `apps/desktop/tests/e2e/{acilis-hatasi,ilk-acilis,kilit,yedek}.spec.ts` (yalnız yeni
düğmelerin gerektirdiği satırlar) · `apps/desktop/README.md` · `teknik-mimari.md` (§21.2, §21.3, §21.6, §21.17, §21.18'in ilgili
cümleleri + yeni §21.19 "Geri yükleme sihirbazı").

**Kabul.** Her senaryo uydurma veriyle, gerçek Electron'da; komut `npx playwright test geri-yukleme`.

| Kimlik | Ölçüt |
|---|---|
| GP-1 | **Acil durum turu:** A kökü (öğrenci + belge) → yedek → boş B kökünde "Elimde yedek var" → parolayla kur → klasör sorulur → kayıt ve belge ekle → "Yedek al ve bu kopyayı kapat" → A'da Ayarlar'dan bu yedek (parola sorulmadan, "başka kurulum" uyarısıyla) → B'nin kaydı ve belgesi A'da, belge açılıyor, A'nın parolası değişmemiş |
| GP-2 | Kapatılan B yeniden açılınca yalnız kapalı ekranı çıkar; `postgres.exe` başlamaz; oradan geri yükleyince B yeniden çalışır |
| GP-3 | Yerinde geri yükleme: yedekten sonra eklenen kayıt gider, özet bunu önceden söyler; `yedekler`de `geri-yukleme` yedeği vardır ve onu geri yükleyince kayıt geri gelir |
| GP-4 | Güvenlik yedeği alınamazken (yedekler klasörünün yerine dosya) geri yükleme başlamaz; "Devam"dan sonra program aynı veriyle açılır |
| GP-5 | Geri yükleme sürerken ana süreç zorla sonlandırılır (küme kurulurken ve takasın ortasında): sonraki açılış ya tam eski ya tam yeni veri; `yeni` klasörü kalmaz |
| GP-6 | `pg_control` bozuk kök: hata ekranı → geri yükle → açılır; eski küme `kenara-alinan` altında |
| GP-7 | Geri yüklenen veri açılmazsa (yeni `sirlar.bin` bozularak) "Önceki verilere dön" önceki veriyi açar |
| GP-8 | Kurtarma anahtarı yenilendikten sonra eski yedek: parola sorulur; yanlış parola ve bozuk dosya ayrı ileti; eski kurtarma anahtarıyla (küçük harf, tiresiz) açılır; sonra eski parola ve eski kurtarma anahtarı geçerlidir |
| GP-9 | `kilit.json` silinmiş kök: "kilidi okunamadı" ekranından parolayla geri yükle → kilit ekranı → parola açar |
| GP-10 | Kaydedilmemiş formda "Sayfada kal" sihirbaza girişi iptal eder; sihirbaz açıkken kilitlenince kilit ekranı gelir; sürerken çarpı işlemez, oturum sonu kapatır |
| GP-11 | Günlük, işlem kaydı ve tanılama dosyasında yol, dosya adı, parola ve kurtarma anahtarı yok |
| GP-12 | Değişen öbür spec'ler tek tek yeşil; tam e2e sayısı 180 + yeni testler (tam koşuyu lider yapar) |

## Review Focus (gözden geçirme odağı)

1. **Acil durum bitmeden okulda da kayıt girilmiştir.** Evdeki yedek daha yeni tarihlidir ama okulun kayıtlarını taşımaz. Beklenen: özet
   bunu açıkça söyler ve güvenlik yedeği alınır. → GE-1, GP-1, GP-3
2. **Yanlış yedek yüklenir, kullanıcı geri dönmek ister.** Beklenen: az önceki güvenlik yedeği listede görünür ve seçilebilir; onu
   yüklemek onu silmez. → GY-16, GP-3
3. **Dosya Google Drive'da görünür ama henüz inmemiştir ya da internet yoktur.** Beklenen: liste hızlı açılır, hata "dosya bozuk" değil "dosya
   okunamadı"dır, veri değişmez. → GY-10, GE-2
4. **Elektrik geri yüklemenin, dönüşün ya da kopya kapatmanın ortasında kesilir.** Beklenen: karışık veri yok; kapatma yarım kaldıysa kopya
   açık kalır. → GY-13, GY-19, GP-5
5. **Program yalnız o gün açılmadı diye eski yedek yüklenir** (geçici bir sorun vardı). Beklenen: açılmayan veri silinmez, 30 gün kenarda
   durur. → GY-14, GP-6

## Lider adımları

1. Onaydan sonra kararlar karta ve plana yazılır; dört oturum açılır, `get_session` ile model ve efor doğrulanır; "A1 hazır" ve "A2
   hazır" iletilir.
2. P1 – P3: `git diff` okuması, dosya listesi denetimi, kabul tablolarının liderce koşulması; `apps/web` `npm run build`; P4 "başla".
3. Liderin kendi denemeleri (işçi testinden ayrı): 2 GB uydurma dosyayla geri yükleme süresi ve en çok kullanılan yer (G7'nin 40 kat + 1 GB
   kuralı gerçek ölçüyle karşılaştırılır) · takasın rastgele anlarında süreç öldürme · tam acil durum turunun elle yürütülmesi.
4. Ekranların açık ve koyu temada gözle denetimi (1024 × 640; `npm run ui:tara`, `npm run ui:dugme`).
5. Tam kapılar (işçiler boştayken, bilgisayar kullanılmazken): web `tsc`, `lint`, `vitest`, `build` · masaüstü `typecheck`, `lint`,
   `vitest`, `e2e`, `duman` · gömülü pgTAP 116 / 4 957 · `yedek-parite.ts` fark 0 · satır atıf üç kip 0.
6. `graphify update .` · "Koşu kaydı" · hafıza · 5 satırlık özet → kullanıcı onayıyla tek yerel commit (push Y8-7'ye dek yok).

## Kapsam dışı

- Seçerek geri yükleme (tek öğrenci, tek tablo), iki kopyanın kayıtlarını birleştirme, geri yüklemeyi yarıda bırakma düğmesi, yüzde göstergesi.
- "Verileri de sil" seçeneğinin kendisi (Y8-6; `kenara-alinan` klasörünü de siler, `yedekler`e dokunmaz) · güncelleme öncesi yedek ve geri
  yükleme sürerken güncelleme düğmesinin kapanması (Y8-5) · ev bilgisayarı provası (Y8-10, K-Y8-4).
- Kenara alınan veriyi arayüzden geri getirme: yalnız destekle, elle.

**Silinen dosya yok; yeni npm paketi ve migration yok.**

---

## Koşu kaydı

- 2026-12-17: kullanıcı onayı ("Onaylıyorum"). Dört oturum açıldı (hepsi `claude-opus-5-5`, efor `high`; P1 – P4 `get_session` ile
  doğrulandı). P4 yalnız okur, "başla" iletisini bekler.
- 2026-12-17: A1 ve A2 imzaları karta karşı okundu ve iletildi (alan adı `kenaraAlinanDizini` düzeltmesi P1'de).
- 2026-12-17: kullanıcı, P1 listesine `kesilen-geri-yukleme.ts` dosyasının eklenmesini onayladı ("Evet, eklesin"; yalnız
  `eskiyiSakla: false`). Liderin dosya listesi eksiğiydi.
- 2026-12-17: P4'ün okurken bulduğu boşluk (GP-7): geri yüklenen kökün sırları açılmazsa `sir-kurtarma` ekranı "Önceki verilere dön"
  düğmesini gizlerdi. Karar: `oncekiVeri` doğruyken sır hatası `hata` aşamasına gider (P2, `giris.ts`). `yedek.spec.ts` YP-7
  iddiasına A1'in iki yeni alanı eklenir.
- 2026-12-17: lider P1 – P3 denetimi. Kod okundu, dosya listeleri karşılaştırıldı (dışarıda dosya yok). Liderin koşuları: masaüstü
  `typecheck` ve `lint` 0; P1 sekiz dosya 206 / 206 (975 sn); P2 yedi dosya 167 / 167; web `tsc`, `lint`, `build` 0, tam `vitest`
  407 dosya / 7 461; satır atıf üç kip 0; kapı sayfasının betiklerinde veritabanı istemcisi ve sorgu önbelleği yok.
- 2026-12-17: P2'ye bir geri gönderim (iki yarış, ikisi de kapandı). (1) Geri yükleme biterken program kapanıyorsa arka uç yeniden
  açılmaz. (2) Sırlar kurtarılırken sihirbaza geçilmez; işçi aynı kusuru ilk kurulumda da bulup kapattı. Dört yeni test önce kırmızı
  görüldü. `--duman` düzeltmeden sonra üç kökte `DUMAN_OK` (işçi beyanı; lider tam kapılarda yineler).
- Uç durum (bilinçli, karar gerekmedi): kapalı kopyaya geri yüklenen veri açılmaz ve "Önceki verilere dön" seçilirse kopya artık kapalı
  sayılmaz.
- Metin notu: "Yedekten kur"da `baskaKurulum` uyarısı da çıkar (GE-1 böyle istiyor); "Bu bilgisayarda yaptığınız değişiklikler yedekte
  yoktur" cümlesi boş bilgisayarda yersizdir. Değişmesi GE-1'i değiştirir, kullanıcıya sorulur.
- 2026-12-18: P4 bitti ve okundu (`geri-yukleme.spec.ts` 12 test, README, §21.19); ürün kusuru bulmadı. Ölçülmeyen: sırlar kurtarılırken
  `geriYuklemeyeGec`in `false` dönmesi pencerede sınanmadı (akış testinde var).
- 2026-12-18: lider denemesi, büyük veri: 2 025 MB dosya (400 adet) + 400 000 satır (küme 438 MB, yedek 2 047 MB). Yedek 8 sn, geri
  yükleme 22 – 27 sn, en çok ek yer 2 395 MB (programın istediği yaklaşık 3,9 GB; dökümün açılmış hâli 17 kat, sınır 40 kat), bellek en
  çok 164 MB; dosyalar birebir aynı, satır sayısı tam.
- 2026-12-18: lider denemesi, rastgele kesinti: 24 koşu (12 rastgele an, 12 takas anı) → 12 tam eski, 12 tam yeni, karışık 0.
- 2026-12-18: aynı denemenin ilk koşusunda bulunan kusur: kesinti `initdb` anına denk gelir ve program hemen açılırsa açılış düşüyor
  (yetim tek kullanıcılı sunucu; veri sağlam). P1'e bir geri gönderim.
- 2026-12-18: P1 geri gönderimi kapandı (yalnız `geri-yukle.ts` ve testi; yedi yeni test, beşi düzeltmeden önce kırmızı, ikisi
  denetim kaldırılarak kırmızı görüldü). Hazır işareti yokken yan kökün sunucusu durdurulamaz ya da klasör silinemezse en çok 15 sn yeniden
  denenir, sonra `geri-yukleme-artigi-silinemedi` uyarısıyla açılış kökteki veriyle sürer; yeni geri yükleme ve dönüş bu durumda
  başlamaz. İşaret varken davranış aynı, yalnız bekleme eklendi. İşçi beyanı: `yedek-geri-yukle` 78, `arka-uc` 60, `yedek-kopya-kapali` 6.
- 2026-12-18: ekranlara vitrinde açık ve koyu temada bakıldı (liste, parola, özetin üç durumu, ilerleme, sonuç, kopya kapatma, kapalı
  kopya, iki ayar kartı, hata ekranı): kusur yok, konsol hatası yok.
- 2026-12-18: P4 belge eki (§21.17: yetim `initdb` kuralı, `geri-yukleme-artigi-silinemedi`, bilinen sınır) okundu, kodla uyumlu.
- 2026-12-18: lider kapıları (P1 düzeltmesinden sonra, işçiler boştayken): kesinti denemesi yinelendi, kusurun çıktığı ana
  yoğunlaştırılarak 20 koşu → 10 tam eski, 10 tam yeni, açılış düşmesi 0, artık 0 · `typecheck` 0 · `lint` 0 · `DUMAN_OK`
  (Electron 45.7.0) · `ui:tara` 2 / 2 · `ui:dugme` 1 / 1 · gömülü pgTAP 116 / 4 957, başarısız 0 · `yedek-parite.ts` fark 0,
  116 / 4 957 · satır atıf üç kip işaretsiz 0 · web bekçileri 4 dosya / 147.
  - e2e 192 testin 191'i geçti (42,8 dk). Düşen: `veri-paketi.spec.ts` VP-2, `route.continue: Route is already handled!`. Bu,
    VP-1'in 3 sn gecikmeli yönlendirmesinin `unroute`tan sonra tetiklenmesidir; dosya Y7-7'den beri değişmedi, Y8-4 ile ilgisi yok.
    Dosya tek başına yeniden koşuldu: 2 / 2. Kapsam dışı bulgu olarak kaydedildi (kararsız test).
  - `vitest` 94 dosya / 1 710 testin 1 709'u geçti. Düşen: `kopru-imha.test.ts` kanal sayımı 29 bekliyor, Y8-4 ile 38 oldu
    (`ana-bekcisi` ve `kopru-yedek` 38'e güncellenmişti). Dosya hiçbir paketin listesinde değil ve kabul komutunda adı geçmiyor:
    düzeltme kullanıcı onayı ister.
- Kapsam dışı bulgular: §21.6 köprü tablosunda Y8-3 yedek üyeleri, §21.7 olay tablosunda yedek / geri yükleme olayları yok (P4) ·
  `veri-paketi.spec.ts` VP-1 gecikmeli yönlendirmesi sonraki testi düşürebiliyor.
- 2026-12-18: kullanıcı onayıyla ("Evet, düzeltsin") P2 `kopru-imha.test.ts` kanal sayımını 29 → 38 yaptı (tek satır). Lider:
  `kopru-imha` + `ana-bekcisi` + `kopru-yedek` 51 / 51, `typecheck` 0, `lint` 0. Tam `vitest` bu tek satırdan sonra yinelenmedi
  (önceki koşu 94 dosya, 1 709 / 1 710; düşen tek test buydu).
- **Koşu bitti 2026-12-18.** Dört paket kabul; geri gönderim: P2 bir (program kapanırken ve başka iş sürerken geri yükleme), P1 bir
  (yetim `initdb`). Yeni npm paketi ve migration yok. Köprü 38 kanal. Kullanıcıya açık soru: "Yedekten kur"da başka kurulum uyarısının
  ikinci cümlesi. Commit onayı bekleniyor.
