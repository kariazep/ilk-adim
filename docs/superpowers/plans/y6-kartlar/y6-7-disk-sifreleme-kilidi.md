# Y6-7 — Disk şifrelemesi denetimi ve sağlık kilidi (paket kartı)

> **DURUM:** ONAYLI 2026-12-11 — kullanıcı kartın tamamını, sağlık kilidi envanterini (K-Y6-20) ve K-Y6-21 … K-Y6-23'ün
> dördünde de (a) seçeneğini onayladı ("onaylıyorum, başla"). **KOŞU BİTTİ 2026-12-11** — üç paket, iki evre, bir geri
> gönderim (P1); ölçümler ve sapmalar "Koşu kaydı"nda.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md` (Y6-7 satırı, "Y6-0 sonucu"
> bölümü, K-Y6-6, K-Y6-9, K-Y6-12, Review Focus 2). **Tasarım:**
> `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` (K-YW-48, §6 madde 10). **Ölçüm:**
> `docs/superpowers/specs/2026-12-08-y6-0-disk-sifreleme-olcumu.md` ("Y6-7 için girdiler").

**Hedef:** Bu koşunun sonunda uygulama, bilgisayarın disk şifrelemesinin (BitLocker ya da Cihaz Şifrelemesi —
bilgisayar çalınırsa diskteki verinin okunamamasını sağlayan Windows özelliği) açık olup olmadığını açılışta ve
çalışırken denetler. Şifreleme açık değilse ya da durumu doğrulanamıyorsa yönetici her ekranın üstünde bir uyarı ve
"nasıl açılır" rehberi görür; sağlık, ilaç ve özel durum bilgileri ile bu bilgileri taşıyan çıktı ve dışa aktarmalar
"kilitli" durumuyla kapanır. Öbür ekranlar çalışmaya devam eder. Şifreleme açılınca kilit uygulama yeniden
başlatılmadan kalkar.

**Yaklaşım:**

1. **Durumun tek kaynağı ana süreçtir.** Ana süreç Y6-0'da ölçülen yolla (Windows kabuğunun
   `System.Volume.BitLockerProtection` özelliği; yönetici yetkisi istemez) veri kökünün bulunduğu sürücüyü okur.
   Yalnız 1 değeri "açık"tır; başka her sonuç "kilitli"dir (kapalı devre). Arayüz durumu köprüden sorar.
2. **Kilit iki katmandır.** (a) Arayüz: envanterdeki her giriş yolu "kilitli" durumunu gösterir ve sağlık sorgusunu
   hiç atmaz. (b) Yerel ağ geçidi: kilitliyken sağlık tablolarına ve sağlık işlevlerine giden istekleri reddeder —
   arayüzde atlanmış bir yol olsa bile veri dönmez. Veritabanına, migration'a ve sunucu programlarına dokunulmaz.
3. **Kilit veriyi silmez, gizlemez de:** veri veritabanında durur; şifreleme açılınca aynen görünür.
4. **Test kipi (K-Y6-9).** Geliştirme bilgisayarında şifreleme kapalıdır; testlerin üç durumu da görebilmesi için
   okuma sonucu yalnız PAKETLENMEMİŞ çalıştırmada bir ortam değişkeniyle zorlanabilir. Paketli üründe bu yol yoktur.

---

## Kanıt (lider ölçtü, 2026-12-11, HEAD `e19662a7`)

| Olgu | Değer | Nasıl ölçüldü |
|---|---|---|
| Sağlık verisinin durduğu yer | iki tablo: `child_health_profiles`, `medication_logs`. `children` tablosundaki eski sağlık sütunları (`blood_type`, `allergies`, `medical_notes`, `special_notes`) düşmüş | migration taraması; arayüzde `.from('child_health_profiles')` 1, `.from('medication_logs')` 1 |
| Sağlık işlevleri | `get_child_health_summary`, `get_org_health_roster`, `save_health_profile`, `log_medication`, `log_health_export` (salt sağlık) · `get_registration_form_data` (karma: sağlık alanını yalnız `p_form = 'ogrenci-bilgi-formu'` iken döndürür) | her işlevin SON migration gövdesi tarandı (üst küme; Docker kapalıydı, katalog okunamadı — kesin liste P1 bekçisinde katalogdan) |
| Sağlık verisi okuyan sunucu programı | yalnız `document-pdf` (Öğrenci Bilgi Formu); veriyi kullanıcı belirteciyle `get_registration_form_data` üzerinden alır | `grep` `supabase/functions` |
| Programların veritabanı yolu | programlara verilen adres ağ geçidinin adresidir (`SUPABASE_URL: gecit.adres`) — programın işlev çağrısı da ağ geçidinden geçer | `arka-uc.ts` |
| Ağ geçidi | REST isteğinin gövdesi iletilmeden önce bütünüyle okunuyor; `/storage/v1` masaüstünde 404 (`gecit-desteklenmiyor`) — dosya saklama Y7'de | `gecit.ts` |
| Arayüzde sağlık verisi gösteren yerler | aşağıdaki envanter (K-Y6-20) | sağlık sözcüklerini anan 123 dosya tek tek sınıflandı |
| "Kilitli" bileşeni | hazır: `components/ui/unauthorized-state.tsx` `tur="kilitli"`; hiçbir ekrana bağlı değil | dosya okundu |
| Köprü sözleşmesi | `IlkadimKoprusu` 15 üye; sahte köprü kuran dosyalar: vitrin 1 + test 5 | `grep kilitAyariYaz` |
| Bekçi | `tests/ana-bekcisi.test.ts` B2: `src` ağacında `ILKADIM_VERI` dışında `ILKADIM_` önekli ad yasak | dosya okundu |
| Okuma yolu | sonda betiği `spike/yerel-windows/arac/vm/disk-sifreleme-sonda.ps1`; ayrı `powershell.exe` süreciyle 1,0 – 1,6 sn | Y6-0 ölçümü |
| Bu bilgisayar | `C:` ve `E:` = 2 (şifreleme yok) → gerçek okumada kilit hep devrede | Y6-0 |

---

## Kullanıcı kararları (onayda bağlanır; her birinde ilk seçenek öneridir)

### K-Y6-20 — Sağlık kilidi envanteri (K-Y6-12'nin listesi)

Şifreleme açık değilken aşağıdaki her yol "kilitli" durumunu gösterir:

| No | Nerede | Kilitliyken ne olur |
|---|---|---|
| 1 | **Sağlık ekranı** (`/health`), "Sağlık Bilgileri" sekmesi: liste, istatistik, düzenleme, sağlık kartı ve mutfak listesi yazdırma, Excel | Ekranın gövdesi "kilitli" durumunu gösterir; liste, yazdırma ve Excel'e ulaşılamaz |
| 2 | **Sağlık ekranı**, "İlaç Kayıtları" sekmesi (ilaç kaydı listesi ve yeni kayıt) | Aynı ekran, aynı kilit; `?sekme=ilac` adresi de kilitli ekrana varır |
| 3 | **Öğrenci dosyası** → "Genel" sekmesindeki **Sağlık kartı** | Kartın içi "kilitli"; dosyanın öbür bölümleri çalışır |
| 4 | **Öğrenci dosyası** → **"Notlar" sekmesi** (özel durum notu) | Sekmenin içi "kilitli" |
| 5 | **Öğrenci ekleme / düzenleme formu**ndaki sağlık bölümü | Bölüm "kilitli"; formun öbür alanları kaydedilir. Sağlık verisi rızası kutusu çalışır (rıza sağlık bilgisi değildir) |
| 6 | **Resmi yazı** penceresinde "Öğrenci Tıbbi Kayıt ve Sağlık Bilgi Formu" | Bu tür seçilemez; öbür üç yazı türü çalışır |
| 7 | **Öğrenci Bilgi Formu** (kayıt belgesi): ekran önizlemesi, yazdırma, PDF, toplu baskı | K-Y6-21 |
| 8 | **Okul veri paketi** (Ayarlar → KVKK) "Sağlık" seçeneği | Seçenek işaretlenemez; paketin geri kalanı iner |
| 9 | **Öğrenci veri paketi** (öğrenci dosyası) | Paket sağlık ve ilaç sayfaları olmadan iner; "sağlık bölümü eklenmedi" bildirimi çıkar |
| 10 | **Menü, hızlı eylem ("İlaç kaydı"), komut kutusu** | Gizlenmez; hepsi kilitli ekrana varır (kullanıcı neden kilitli olduğunu orada görür) |

Kilit DIŞINDA kalanlar (lider önerisi; sağlık bilgisi taşımadıkları ya da tek sözcüklük kategori oldukları için):
mazeret nedeni "Hastalık" · Görüşme Notları (serbest metin) · şoförün sağlık raporu tarihi (personel belgesi) · rıza
kayıtları · İşlem ve Erişim Kayıtları (yalnız olay adı) · Acil Durum Listesi, Acil Durum Formu ve Veli Sözleşmesi
(sağlık bilgisi içermezler) · Yardım Merkezi metni.

- **(a) (öneri)** Liste böyle onaylanır.
- **(b)** Listeye ekleme ya da çıkarma yapılır (hangisi olduğu yazılır).

### K-Y6-21 — Öğrenci Bilgi Formu kilitliyken

Form, öğrencinin sağlık beyanını da taşıyan tek kayıt belgesidir.

- **(a) (öneri)** Kilitliyken form hiç üretilmez: önizleme, yazdırma, PDF ve toplu baskı "kilitli" gösterir. Tasarım
  kararıyla (K-YW-48: "bu alanları içeren PDF'ler kilitlenir") birebir; en sade yol.
- **(b)** Form üretilir, sağlık bölümü boş basılır ve altına "disk şifrelemesi kapalı olduğu için boş bırakıldı" notu
  düşer. Kayıt günü işi aksatmaz; karşılığında PDF programı ve ağ geçidi değişir (iş ≈ yarım paket büyür) ve eksik
  bir belge imzaya gidebilir.

### K-Y6-22 — Kura başvurusundaki "özel eğitim önceliği" kutusu

Başvuruda tek bir işaret kutusudur (tanı ya da rapor tutulmaz), ama işaretlenince sağlık verisi rızası ister.

- **(a) (öneri)** Kilit dışında kalır: şifreleme kapalıyken de kura başvurusu eksiksiz alınır.
- **(b)** Kilitlenir: şifreleme kapalıyken kutu işaretlenemez ve başvuru listesinde bu öncelik gösterilmez.

### K-Y6-23 — Uyarının biçimi

- **(a) (öneri)** Şifreleme açılana dek her ekranın üstünde ince, kapatılamayan bir uyarı şeridi durur; üstündeki
  "Nasıl açılır?" düğmesi rehber penceresini açar. Kilitli ekranlarda da aynı düğme bulunur.
- **(b)** Uyarı yalnız açılışta bir kez pencere olarak çıkar; sonrasında yalnız kilitli ekranlarda görünür.

### Metin taslağı (onayla birlikte kesinleşir; hukuki metin değildir)

Şerit:

| Durum | Şerit metni | Düğme |
|---|---|---|
| Şifreleme kapalı | "Bu bilgisayarda disk şifrelemesi kapalı. Sağlık bilgileri kilitli." | Nasıl açılır? |
| Şifreli ama koruma açılmamış | "Bu bilgisayarda disk şifrelemesi etkinleştirilmemiş. Sağlık bilgileri kilitli." | Nasıl açılır? |
| Şifreleniyor | "Disk şifreleniyor. İşlem bitince sağlık bilgileri kendiliğinden açılır." | — |
| Şifre çözülüyor | "Disk şifrelemesi kapatılıyor. Sağlık bilgileri kilitli." | Nasıl açılır? |
| Koruma askıda | "Disk şifrelemesi geçici olarak durdurulmuş. Bilgisayarı yeniden başlatın; o zamana dek sağlık bilgileri kilitli." | — |
| Doğrulanamadı | "Disk şifrelemesinin durumu doğrulanamadı. Sağlık bilgileri kilitli." | Nasıl açılır? |

Kilitli ekran: başlık "Bu bölüm kilitli", açıklama "Sağlık bilgilerini açmak için bu bilgisayarda disk şifrelemesi
açık olmalı." (bugünkü metin), düğme "Nasıl açılır?".

Rehber penceresi — başlık "Disk şifrelemesi nasıl açılır?":

> Sağlık bilgileri özel korunması gereken bilgilerdir. Bilgisayar çalınır ya da kaybolursa bu bilgilerin
> okunamaması için disk şifrelemesi açık olmalıdır.
>
> 1. Başlat menüsünü açın, "BitLocker" yazın ve "BitLocker'ı yönet" seçeneğini açın.
> 2. "C:" sürücüsünün yanındaki "BitLocker'ı aç" bağlantısına tıklayın.
> 3. Kurtarma anahtarını Microsoft hesabınıza kaydedin ya da yazdırıp okulda kilitli bir yerde saklayın. Anahtarı bu
>    bilgisayarda saklamayın.
> 4. Şifreleme bitene dek bekleyin; bu sırada bilgisayarı kullanabilirsiniz.
> 5. Bu pencereye dönüp "Yeniden denetle" düğmesine basın.
>
> "BitLocker" seçeneğini bulamıyorsanız: Ayarlar → Gizlilik ve güvenlik → Cihaz şifrelemesi → Aç.

Düğmeler: "Yeniden denetle" · "Kapat". Yeniden denetleme sonucu: "Disk şifrelemesi açık. Sağlık bilgileri açıldı." ya
da "Disk şifrelemesi hâlâ açık görünmüyor."

---

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **G1 — Okuma:** `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe` tam yoluyla (PATH'e güvenilmez),
  `-NoProfile -NonInteractive -Command` ve SABİT bir betikle; betik yalnız `Shell.Application` →
  `NameSpace('<harf>:').Self.ExtendedProperty('System.Volume.BitLockerProtection')` değerini yazar. WMI yolu
  denenmez. Sürücü harfi veri kökünün yolundan alınır ve `/^[A-Z]$/` ile doğrulanır; harf çıkarılamıyorsa (ağ yolu
  vb.) okuma yapılmaz, sonuç "okunamadı"dır. Çocuk sürecin ortamı kısıtlıdır (`SystemRoot` + `PATH=System32`),
  penceresi gizlidir. Çıktı yalnız `/^-?\d+$/` ise sayıdır. Zaman aşımı 10 sn: aşılırsa süreç öldürülür, sonuç
  "okunamadı".
- **G2 — Eşleme (kapalı devre):** 1 → açık · 2 → `kapali` · 3 → `sifreleniyor` · 4 → `cozuluyor` · 5 → `askida` ·
  8 → `etkin-degil` · başka sayı (0 dahil), boş çıktı, hata, zaman aşımı → `okunamadi`. Açık dışındaki her sonuç
  kilitlidir.
- **G3 — Ne zaman okunur:** arka uç açılırken bir kez (sonuç gelmeden açılış "hazır" olmaz; arayüz "denetleniyor"
  diye bir durum görmez) · sonra kilitliyken 60 sn'de bir, açıkken 10 dk'da bir · rehberdeki "Yeniden denetle" ile
  hemen. Aynı anda tek okuma koşar (tek uçuş). Arka uç dururken zamanlayıcı temizlenir.
- **G4 — Test kipi (K-Y6-9):** ortam değişkeni `ILKADIM_DISK_SIFRELEME` = `acik` | `kapali` | `okunamiyor`; yalnız
  `paketli === false` iken okunur. Verilmişse gerçek okuma yapılmaz; tanınmayan değer `okunamiyor` sayılır.
  Paketliyken değişken HİÇ okunmaz. `tests/ana-bekcisi.test.ts` B2'nin izinli ad listesine yalnız bu ad eklenir
  (K-Y6-9'un onaylı istisnası); yeni bekçi iddiaları: ad `src` ağacında yalnız `cekirdek/disk-sifreleme/test-kipi.ts`
  içinde geçer; `testKipiDegeri({ paketli: true, … })` her girdi için `null` döner.
- **G5 — Ağ geçidi sağlık kapısı:** kilitliyken şu istekler PostgREST'e gitmeden 403 `gecit-saglik-kilitli` alır:
  `/rest/v1/child_health_profiles` ve `/rest/v1/medication_logs` (her yöntem) · `/rest/v1/rpc/` altında beş salt
  sağlık işlevi · `select` parametresinde bu iki tablodan birini anan her `/rest/v1` isteği (gömülü kaynak) ·
  `/rest/v1/rpc/get_registration_form_data`, istek gövdesindeki ya da sorgudaki `p_form` `ogrenci-bilgi-formu` ise
  ya da gövde çözülemiyorsa. Kapı servis yetkili istekleri de kapsar (hiçbir program sağlık tablosunu servis
  yetkisiyle okumuyor). Böylece `document-pdf` programı Öğrenci Bilgi Formu için veri alamaz ve hata döner; program
  kodu değişmez. Kapının yeri: belirteç doğrulamasından sonra, üst akışa iletimden önce.
- **G6 — Katalog bekçisi:** bir masaüstü testi gömülü veritabanının kataloğunu okur: gövdesi `child_health_profiles`
  ya da `medication_logs` anan her `public` işlevi ya kapının listesindedir ya da testteki gerekçeli istisna
  listesinde (tetikleyici, dışarıdan çağrılamayan yardımcı). Yeni bir sağlık işlevi eklenirse test düşer. İşçi,
  listede olmayan ve `authenticated` rolünün çağırabildiği bir işlev bulursa DURUR ve lidere sorar.
- **G7 — Arayüzün durum kaynağı:** `useSaglikKilidi()` kancası köprünün `diskSifreleme()` üyesini sorar (30 sn'de bir
  ve pencere odağa gelince yeniler). Köprü yoksa (tarayıcı) kilit yoktur: web dönemi davranışı ve 30 web e2e spec'i
  değişmez. Ana süreçten sayfaya olay iten kanal YAZILMAZ.
- **G8 — Kilitli ekran davranışı:** kilitliyken sağlık sorgusu hiç atılmaz (`enabled`), değiştirme düğmeleri
  görünmez; yerinde `UnauthorizedState tur="kilitli"` ve "Nasıl açılır?" eylemi durur. Kilit kalkınca sorgular
  kendiliğinden çalışır (sayfa yenilemesi gerekmez).
- **G9 — Evrak taramaları Y7'ye:** sağlık rızası arayan iki belge türünün (aşı kartı, RAM raporu) taranmış kopyası
  bu kartta kilitlenmez, çünkü masaüstünde dosya saklama henüz yok (`/storage/v1` 404). Y7 dosya saklama kartına
  girdi: "bu iki türün taraması disk şifrelemesi kilidine bağlanır".
- **G10 — Uçtan uca testlerin varsayılanı:** test yardımcısı uygulamayı `ILKADIM_DISK_SIFRELEME=acik` ile açar
  (var olan 71 test değişmeden geçer); kilit testleri `kapali` ve `okunamiyor` verir. Elle geliştirme çalıştırması
  değişken vermez ve gerçek durumu okur (bu bilgisayarda kilitli).
- **G11 — Günlük:** durum her DEĞİŞTİĞİNDE bir satır: olay `disk-sifreleme`, alanlar `durum`, `neden`, `ham` (sayı
  ya da `null`), `sureMs`, `kaynak` (`okuma` | `test-kipi`). Sürücü harfi dışında yol yazılmaz.
- **G12 — Metinler tek yerde:** kilit, şerit ve rehber metinleri `features/masaustu/messages.ts` içinde
  `MASAUSTU_METIN.diskSifreleme` altında durur; öbür modüllerin `messages.ts` dosyaları değişmez.
- **G13 — Uygulama Windows ayarlarını açmaz:** rehber yalnız metindir (dış bağlantı ve `ms-settings:` çağrısı yok).

---

## Arayüzler (paketler arası sözleşme; imzalar bağlayıcı)

### A1 — Çekirdek modül `apps/desktop/src/cekirdek/disk-sifreleme/` (P1 yazar, P3 kullanır)

```ts
// esle.ts
export type KilitNedeni = 'kapali' | 'sifreleniyor' | 'cozuluyor' | 'askida' | 'etkin-degil' | 'okunamadi';
export type DiskSifrelemeDurumu = { durum: 'acik' } | { durum: 'kilitli'; neden: KilitNedeni };
export function diskDurumu(ham: number | null): DiskSifrelemeDurumu; // G2

// oku.ts
export interface DiskOkuma { ham: number | null; sureMs: number; hata: 'zaman-asimi' | 'surec' | 'cikti' | 'surucu' | null }
export function surucuHarfi(veriKoku: string): string | null; // 'C:\\ProgramData\\IlkAdim' → 'C'; ağ yolu → null
export function diskOkuyucu(girdi: { veriKoku: string; sistemKoku: string; zamanAsimiMs?: number }): () => Promise<DiskOkuma>; // G1

// test-kipi.ts
export type TestKipiDegeri = 'acik' | 'kapali' | 'okunamiyor';
export function testKipiDegeri(girdi: { paketli: boolean; ortam: NodeJS.ProcessEnv }): TestKipiDegeri | null; // G4
export function testKipiOkuyucu(deger: TestKipiDegeri): () => Promise<DiskOkuma>; // acik → ham 1, kapali → ham 2, okunamiyor → ham null

// izleyici.ts
export interface DiskIzleyici {
  durum(): DiskSifrelemeDurumu;                // son bilinen; ilk okumadan önce { kilitli, okunamadi }
  yenile(): Promise<DiskSifrelemeDurumu>;      // şimdi oku (tek uçuş)
  durdur(): void;                               // zamanlayıcıyı temizler
}
export function diskIzleyici(girdi: {
  oku: () => Promise<DiskOkuma>;
  kaynak: 'okuma' | 'test-kipi';
  gunluk: Gunluk;
  kilitliAralikMs?: number;  // varsayılan 60_000
  acikAralikMs?: number;     // varsayılan 600_000
}): DiskIzleyici; // G3, G11
```

### A2 — Ağ geçidi (P1)

```ts
// cekirdek/gecit/saglik-kapisi.ts — saf işlev, Electron ve ağ ithali yok
export const SAGLIK_TABLOLARI: readonly string[];  // iki tablo
export const SAGLIK_ISLEVLERI: readonly string[];  // beş salt sağlık işlevi
export function saglikIstegiMi(girdi: { yol: string; sorgu: string; govde: Buffer | null }): boolean; // G5; yol '/rest/v1' sonrası

// gecit.ts — gecidiBaslat girdisine ZORUNLU alan eklenir:
//   saglikKilitliMi: () => boolean
// HataKodu birleşimine 'gecit-saglik-kilitli' eklenir (HTTP 403).
```

### A3 — Arka uç (P3)

```ts
// arkaUcuBaslat girdisine ZORUNLU alan: diskOkuyucu: { oku: () => Promise<DiskOkuma>; kaynak: 'okuma' | 'test-kipi' }
// ArkaUc'a eklenenler:
//   diskSifreleme(): DiskSifrelemeDurumu
//   diskSifrelemeYenile(): Promise<DiskSifrelemeDurumu>
// İlk okuma arkaUcuBaslat dönmeden tamamlanır (G3); durdur() izleyiciyi de durdurur.
```

### A4 — Köprü sözleşmesi `packages/shared/src/masaustu-kopru.d.ts` (P2 yazar, P3 uygular)

```ts
export type DiskSifrelemeDurumu =
  | { durum: 'acik' }
  | { durum: 'kilitli'; neden: 'kapali' | 'sifreleniyor' | 'cozuluyor' | 'askida' | 'etkin-degil' | 'okunamadi' };
// IlkadimKoprusu'na iki ZORUNLU üye:
//   diskSifreleme(): Promise<DiskSifrelemeDurumu>;
//   diskSifrelemeYenile(): Promise<DiskSifrelemeDurumu>;
```

Kanallar (P3): `ilkadim:disk-sifreleme`, `ilkadim:disk-sifreleme-yenile`; ikisi de `gonderenUygunMu` denetiminden
geçer. Kilit açık değilken (uygulama kilidi) ya da arka uç yokken ikisi de `{ durum: 'kilitli', neden: 'okunamadi' }`
döner.

### A5 — Arayüz kancası ve bileşenler (P2)

```ts
// features/masaustu/saglik-kilidi.ts
export function useSaglikKilidi(): {
  yukleniyor: boolean;                    // köprü varken ilk yanıt gelene dek true; köprü yoksa hep false
  kilitli: boolean;                       // köprü yoksa false; yükleniyorken false
  neden: KilitNedeni | null;              // kilitli değilken null
  yenile: () => Promise<DiskSifrelemeDurumu | null>;
};
// Kullanım kuralı: sağlık sorgusu `enabled: !yukleniyor && !kilitli`; yükleniyorken ekran kendi yükleniyor
// iskeletini gösterir ("kilitli" durumu bir an görünüp kaybolmaz); şerit yükleniyorken çizilmez.
// features/masaustu/disk-sifreleme-bildirimi.tsx
export function DiskSifrelemeBildirimi(): JSX.Element | null;  // şerit; kilitli değilken null
export function SaglikKilitliDurum(props?: { className?: string }): JSX.Element; // UnauthorizedState + "Nasıl açılır?"
```

Rehber penceresi (`Dialog`) aynı dosyada ya da `disk-sifreleme-rehberi.tsx` içinde yaşar; şerit de kilitli durum da
aynı rehberi açar.

---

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
- `supabase/` ve `spike/` ağaçları yalnız OKUNUR. Migration, pgTAP ve sunucu programı değişikliği yoktur.
- Önce test: her davranış için test önce KIRMIZI görülür, sonra geçirilir; raporda kırmızı çıktının özeti yer alır.
- Arayüzde ya da iletişim kutusunda görünen her metin `MASAUSTU_METIN`den (ana süreçte `ANA_MESAJLAR`dan) gelir.
  Yoruma ve test başlığına satır numarası yazılmaz; simge adı yazılır. Test kimlikleri `S-1` biçimindedir (harf,
  tire, sayı): `L` + iki rakam ve "satır N" biçimleri satır atıf bekçisine takılır.
- Tasarım sistemi: ham hex renk, rastgele ölçü, `dark:` öneki, ham `<button>` / `<input>` yok; yalnız
  `components/ui/` bileşenleri. Arayüzde rol ya da izin soran kod YAZILMAZ (kilit disk şifrelemesine bakar, role
  değil).
- Disk şifrelemesi durumunu DEĞİŞTİREN hiçbir komut koşulmaz (`manage-bde`, `Enable-BitLocker`, `Suspend-BitLocker`
  vb.); okuma dışında Windows ayarına dokunulmaz; yönetici yetkisi istenmez. Bilgisayarı kilitleme, uyutma, yeniden
  başlatma komutu KOŞMA.
- Kilidi atlatan başka bir ortam değişkeni, komut satırı argümanı ya da gizli köprü YAZILMAZ. İzinli tek test
  kapısı G4'teki değişkendir ve yalnız paketlenmemiş çalıştırmada okunur. Bekçi düşerse kuralı gevşetme; dur ve sor.
- Windows izinlerini yalnız kendi yarattığın geçici klasörlerde değiştir (`os.tmpdir()` altında); `C:\ProgramData`
  altına hiçbir şey yazma.
- Başlattığın her süreci kapat; koşu sonunda `tasklist` ile `electron.exe`, `postgres.exe`, `postgrest.exe` ve
  kendi başlattığın `powershell.exe` süreçlerinin kalmadığını göster (başka paketin o an koşan testine ait süreçleri
  öldürme; süreç numarasıyla ayırt et).
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve hedefli `npx vitest run <dosya>` koş
  (`apps/web` paketi: `npx tsc --noEmit`, `npm run lint`, hedefli vitest). `tsc` başka paketin yarım işinden hata
  verirse o dosyaya dokunma, raporla. Satır atıf aracını depo KÖKÜNDEN koş:
  `node .claude/araclar/satir-atif-tara.js --ozet` ve `--basliklar --ozet` → `"isaretsiz":0`.
- Rapor: değişen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti · kırmızı görülen
  testler · karttan sapma (varsa, gerekçesiyle) · kapsam dışı bulgular.

---

## P1 — Okuma çekirdeği ve ağ geçidi sağlık kapısı (Opus 5.5, efor `high`; Evre A)

**İş:** A1 ve A2'yi yazar; G1 – G6.

**Dosyalar (tam liste):**

- Yeni: `apps/desktop/src/cekirdek/disk-sifreleme/esle.ts`, `oku.ts`, `test-kipi.ts`, `izleyici.ts`
- Yeni: `apps/desktop/src/cekirdek/gecit/saglik-kapisi.ts`
- Değişir: `apps/desktop/src/cekirdek/gecit/gecit.ts` (yalnız `saglikKilitliMi` girdisi, hata kodu ve kapı)
- Yeni testler: `apps/desktop/tests/disk-sifreleme-esle.test.ts`, `disk-sifreleme-oku.test.ts`,
  `disk-sifreleme-test-kipi.test.ts`, `disk-sifreleme-izleyici.test.ts`, `gecit-saglik-kapisi.test.ts`,
  `saglik-katalog-bekcisi.test.ts`
- Değişen testler: `apps/desktop/tests/gecit.test.ts` (yeni girdi + kapı durumları), `gecit-istemci.test.ts` (yalnız
  `gecidiBaslat` çağrısına yeni zorunlu alan; ağ geçidini başlatan başka test dosyası yok), `ana-bekcisi.test.ts`
  (yalnız G4'teki izinli ad ve iki yeni iddia)

**Kabul (komutlar `apps/desktop` içinde):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P1-1 | Eşleme tablosu G2 ile birebir: 1, 2, 3, 4, 5, 8, 0, 7, -1, `null` | `npx vitest run tests/disk-sifreleme-esle.test.ts` → geçer; on girdinin her biri ayrı iddia |
| P1-2 | Okuyucu: sahte süreç çalıştırıcısıyla sayı, boş çıktı, sayı olmayan çıktı, çıkış kodu ≠ 0, zaman aşımı (süreç öldürülür), ağ yolu (süreç HİÇ başlamaz) | `npx vitest run tests/disk-sifreleme-oku.test.ts` → geçer |
| P1-3 | Gerçek okuma bu bilgisayarda bir kez koşar: `ham` bir tam sayıdır (beklenen 2), `sureMs` < 10 000, geride `powershell.exe` kalmaz | aynı dosyada tek test; raporda `ham` ve `sureMs` yazılır |
| P1-4 | Test kipi: paketli değilken üç değer ve tanınmayan değer (`okunamiyor`); değişken yokken `null`; paketliyken her girdide `null` | `npx vitest run tests/disk-sifreleme-test-kipi.test.ts` → geçer |
| P1-5 | İzleyici (sahte saat): ilk durum kilitli / `okunamadi`; kilitliyken 60 sn, açıkken 10 dk aralık; `yenile` tek uçuş; durum değişince TEK günlük satırı (G11 alanları), değişmeyince satır yok; `durdur` sonrası okuma yok; okuyucu hata fırlatırsa durum `okunamadi` | `npx vitest run tests/disk-sifreleme-izleyici.test.ts` → geçer |
| P1-6 | Kapı (saf işlev): iki tablo × `GET` / `POST` / `PATCH` / `DELETE`; beş işlev; `select=*,child_health_profiles(*)`; `select` içinde boşluk ve büyük harf; form verisi gövdede `ogrenci-bilgi-formu` → kilitli, `acil-durum-formu` → serbest, bozuk gövde → kilitli; `children`, `rpc/upsert_child` → serbest; `child_health_profiles_x` gibi benzer ad → serbest | `npx vitest run tests/gecit-saglik-kapisi.test.ts` → geçer |
| P1-7 | Ağ geçidi: `saglikKilitliMi` true iken P1-6'daki kilitli istekler 403 `gecit-saglik-kilitli` alır ve sahte üst akışa İSTEK GİTMEZ; false iken aynı istekler üst akışa gider; servis yetkili istek de 403 alır; uygulama kilidi kapalıyken yanıt yine 401 `gecit-kilitli`dir (sıra korunur) | `npx vitest run tests/gecit.test.ts` → geçer; yeni testler önce kırmızı görülür |
| P1-8 | Katalog bekçisi (G6): gömülü veritabanında gövdesi iki tablodan birini anan her `public` işlevi kapı listesinde ya da gerekçeli istisna listesinde; raporda katalogdan çıkan tam liste yazılır | `npx vitest run tests/saglik-katalog-bekcisi.test.ts` → geçer |
| P1-9 | Bekçi: `ILKADIM_DISK_SIFRELEME` yalnız `test-kipi.ts` içinde; `src/cekirdek/disk-sifreleme` ve `saglik-kapisi.ts` Electron ithal etmez | `npx vitest run tests/ana-bekcisi.test.ts` → geçer |
| P1-10 | Öbür ağ geçidi testleri bozulmadı | `npx vitest run tests/gecit*.test.ts` → hepsi geçer |
| P1-11 | Lint | `npm run lint` → 0 hata |

`npm run typecheck` Evre A'da `arka-uc.ts` içinde (zorunlu `saglikKilitliMi` alanı) ve P2'nin köprü tipine eklediği
iki üye yüzünden `onyukleme.cts` içinde hata verir; ikisini P3 kapatır. Başka dosyada hata varsa raporlanır.
`tests/arka-uc.test.ts` aynı nedenle Evre A'da kırmızıdır.

---

## P2 — Arayüz: bildirim, rehber, kilitli durumlar (Opus 5.5, efor `high`; Evre A; `frontend-design` becerisi devrede)

**İş:** A4 ve A5'i yazar; K-Y6-20 envanterinin on satırını (K-Y6-21 ve K-Y6-23'ün onaylanan seçenekleriyle) bağlar;
G7, G8, G12, G13.

**Dosyalar (tam liste):**

- `packages/shared/src/masaustu-kopru.d.ts`
- Yeni: `apps/web/src/features/masaustu/saglik-kilidi.ts`, `disk-sifreleme-bildirimi.tsx` (gerekirse
  `disk-sifreleme-rehberi.tsx`)
- `apps/web/src/features/masaustu/messages.ts`
- `apps/web/src/components/layout/app-shell.tsx` (yalnız şeridin yerleşimi: içerik alanının üstü)
- `apps/web/src/routes/health/index.tsx` (envanter 1, 2)
- `apps/web/src/routes/children/detail.tsx` (envanter 3, 4)
- `apps/web/src/features/children/components/health-card.tsx` (envanter 5; `HealthConsentCheckbox` değişmez)
- `apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx` (envanter 6)
- `apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx`, `toplu-baski.tsx` (envanter 7)
- `apps/web/src/features/data-export/components/okul-veri-paketi-bolumu.tsx`, `use-okul-paketi.ts` (envanter 8)
- `apps/web/src/features/data-export/api.ts` (yalnız `okuCocukVerisi`ne "sağlığı atla" seçeneği),
  `use-cocuk-paketi.ts`, `components/cocuk-veri-paketi-eylemi.tsx` (envanter 9)
- `apps/web/src/routes/dev/showcase/acilis-section.tsx` (vitrin: şeridin altı durumu, rehber, kilitli durum; sahte
  köprüye iki üye)
- Yeni testler: `apps/web/tests/features/masaustu/saglik-kilidi.test.tsx`, `disk-sifreleme-bildirimi.test.tsx`
- Değişen testler (yalnız sahte köprüye iki üye): `apps/web/tests/features/masaustu/acilis-kapisi.test.tsx`,
  `kilit-ayarlari-bolumu.test.tsx`, `apps/web/tests/lib/masaustu.test.ts`,
  `apps/web/tests/routes/giris-sonrasi-kapi.test.tsx`, `apps/web/tests/ui/topbar-kilit.test.tsx`
- Değişen testler (kilitli durum iddiası eklenir; var olan iddia silinmez): dokunulan her ekranın var olan test
  dosyası — `health`, `children-detail`, `kayit-formu-modal`, `toplu-baski`, `resmi-yazi`, `app-shell`,
  `okul-veri-paketi-bolumu`, `use-okul-paketi`, `use-cocuk-paketi`, `cocuk-veri-paketi-eylemi` adlı test dosyaları
  (`apps/web/tests` altında; tam yollar raporda yazılır). `health-card` için test dosyası yoksa
  `apps/web/tests/features/children/health-card-kilit.test.tsx` yeni yazılır.

Menü, hızlı eylem ve komut kutusu dosyaları DEĞİŞMEZ (envanter 10: hedefler kilitli ekrana varır).

**Kabul (komutlar `apps/web` içinde):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P2-1 | Kanca: köprü yok → `kilitli: false`, `yukleniyor: false`; köprü `acik` → false; köprü `kilitli` → true + neden; köprü yanıtı gelmeden → `yukleniyor: true`, `kilitli: false` ve sağlık sorgusu atılmaz; `yenile` köprünün `diskSifrelemeYenile` üyesini çağırır ve sonucu yansıtır; köprü hata fırlatırsa kilitli / `okunamadi` | `npx vitest run tests/features/masaustu/saglik-kilidi.test.tsx` → geçer |
| P2-2 | Şerit: altı nedenin her biri taslaktaki metni ve doğru düğmeyi gösterir; `acik` iken ve köprü yokken hiçbir şey çizmez; "Nasıl açılır?" rehberi açar; "Yeniden denetle" iki sonucu da doğru metinle bildirir | `npx vitest run tests/features/masaustu/disk-sifreleme-bildirimi.test.tsx` → geçer |
| P2-3 | Envanter 1 – 9'un her biri için: kilitliyken "kilitli" durumu çizilir, sağlık sorgusu / işlev çağrısı YAPILMAZ (sahte API çağrı sayısı 0), kilit kalkınca içerik çizilir | ilgili test dosyaları → geçer; raporda envanter numarası → test adı eşlemesi |
| P2-4 | Envanter 5: kilitliyken formun sağlık dışı alanları kaydedilir; envanter 6: öbür üç yazı türü seçilir; envanter 7: Acil Durum Formu ve Veli Sözleşmesi açılır; envanter 8: paket sağlık seçeneği olmadan iner; envanter 9: paket sağlık sayfaları olmadan iner ve bildirim görünür | aynı test dosyaları → geçer |
| P2-5 | Köprü yokken (tarayıcı) dokunulan ekranların var olan bütün testleri değişmeden geçer | `npx vitest run` (tam) → 0 kırmızı |
| P2-6 | Metinler `MASAUSTU_METIN.diskSifreleme` altında; dokunulan bileşenlerde tırnaklı görünür metin yok | `npx vitest run tests/design-guard.test.ts` ve i18n bekçileri → geçer |
| P2-7 | Giriş paketi büyümedi: rehber ve şerit ana pakete girer ama `acilis.html` paketine sağlık modülü girmez | lider `npm run build` + `check:bundle` ile ölçer (işçi `build` koşmaz) |
| P2-8 | Tür ve lint | `npx tsc --noEmit` → 0 · `npm run lint` → 0 |

---

## P3 — Arka uç, ana süreç, köprü, uçtan uca (Opus 5.5, efor `high`; Evre B)

**İş:** A3'ü ve köprünün ana süreç tarafını yazar; okuyucuyu kurar (G1, G4); uçtan uca testleri yazar (G10).

**Dosyalar (tam liste):**

- `apps/desktop/src/cekirdek/arka-uc.ts`, `apps/desktop/tests/arka-uc.test.ts`
- `apps/desktop/src/ana/giris.ts` (okuyucunun kurulması: test kipi değeri varsa `testKipiOkuyucu`, yoksa
  `diskOkuyucu`; `process.env` yine yalnız burada ve yalnız var olan `ortam` üzerinden)
- `apps/desktop/src/ana/kopru-kanallari.ts`, `apps/desktop/src/ana/kopruler/bagla.ts`
- Yeni: `apps/desktop/src/ana/kopruler/disk-sifreleme.ts`, `apps/desktop/tests/kopru-disk-sifreleme.test.ts`
- `apps/desktop/src/onyukleme/onyukleme.cts`
- `apps/desktop/tests/e2e/yardimci/uygulama.ts` (`diskSifreleme?: 'acik' | 'kapali' | 'okunamiyor'` seçeneği,
  varsayılan `acik`), `apps/desktop/tests/e2e/yardimci/sablon.ts` (gerekirse yalnız aynı varsayılan)
- Yeni: `apps/desktop/tests/e2e/saglik-kilidi.spec.ts`

**Uçtan uca senaryolar** (`saglik-kilidi.spec.ts`; aynı kipteki testler tek uygulama açılışını paylaşır):

| Kimlik | Kip | Senaryo ve beklenen |
|---|---|---|
| S-1 | `acik` | Şerit yok. Sağlık ekranı açılır; bir öğrenciye (gerekirse önce sağlık verisi rızası işaretlenerek) sağlık bilgisi ve bir ilaç kaydı arayüzden yazılır ve listede görünür (sonraki senaryoların verisi) |
| S-2 | `kapali` | Aynı kökle yeniden açılış: her ekranda şerit "…disk şifrelemesi kapalı…"; "Nasıl açılır?" rehberi açar; "Yeniden denetle" → "hâlâ açık görünmüyor" |
| S-3 | `kapali` | `/health` ve `/health?sekme=ilac` doğrudan adresle: "Bu bölüm kilitli"; S-1'de yazılan veri sayfada YOK; sayfanın attığı istekler arasında sağlık tablosu / işlevi yok |
| S-4 | `kapali` | Öğrenci dosyası: "Genel"deki sağlık kartı ve "Notlar" kilitli; "Veliler" ve "Devam" sekmeleri çalışır |
| S-5 | `kapali` | Öğrenci düzenleme formu: sağlık bölümü kilitli; ad değişikliği kaydedilir |
| S-6 | `kapali` | Resmi yazı: sağlık formu seçilemez, "Öğrenci kayıt" yazısı açılır. Kayıt belgeleri: Öğrenci Bilgi Formu kilitli, Acil Durum Formu açılır |
| S-7 | `kapali` | Okul veri paketinde sağlık seçeneği işaretlenemez. Öğrenci veri paketi iner; içinde sağlık ve ilaç sayfası yok; bildirim görünür |
| S-8 | `kapali` | Komut kutusunda "Sağlık" araması ve "İlaç kaydı" hızlı eylemi kilitli ekrana varır |
| S-9 | `kapali` | Pencerenin içinden, geçerli oturumla doğrudan istek: iki tablo, beş işlev, gömülü `select`, form verisi (`ogrenci-bilgi-formu`) → 403 `gecit-saglik-kilitli`; `document-pdf` Öğrenci Bilgi Formu isteği başarısız; `children` isteği 200 |
| S-10 | `kapali` | Ekran turu: `/health` dışındaki menü adreslerinde hata durumu ve "kilitli" durumu görünmez (var olan tur yardımcısıyla) |
| S-11 | `okunamiyor` | Şerit "…durumu doğrulanamadı…"; `/health` kilitli; S-9'un tablo isteği 403 |
| S-12 | `acik` | Aynı kökle yeniden açılış: S-1'de yazılan sağlık bilgisi ve ilaç kaydı yerinde (kilit veriyi silmedi); S-9'un istekleri 200 |

**Kabul (komutlar `apps/desktop` içinde):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P3-1 | Arka uç: ilk okuma dönmeden `arkaUcuBaslat` çözülmez; `diskSifreleme()` son durumu verir; ağ geçidine verilen `saglikKilitliMi` izleyiciyi izler (kilitli → açık geçişinde yeniden başlatma gerekmez); `durdur()` zamanlayıcıyı temizler | `npx vitest run tests/arka-uc.test.ts` → geçer |
| P3-2 | Köprü: iki kanal yabancı gönderenden reddedilir; uygulama kilidi kapalıyken ve arka uç yokken kilitli / `okunamadi`; preload kanalları `KANALLAR` ile birebir | `npx vitest run tests/kopru-disk-sifreleme.test.ts tests/ana-bekcisi.test.ts` → geçer |
| P3-3 | S-1 … S-12 | `npm run e2e -- tests/e2e/saglik-kilidi.spec.ts` → 12 senaryonun hepsi geçer |
| P3-4 | Var olan uçtan uca testler değişmeden geçer | `npm run e2e` → 71 eski test + yeni testler, 0 kırmızı |
| P3-5 | Günlük: bir kip değişiminde `disk-sifreleme` satırı G11 alanlarıyla yazılır; yol, okul bilgisi, belirteç yok | S-2'de günlük dosyası okunur |
| P3-6 | Derleme ve tür | `npm run typecheck` → 0 · `npm run lint` → 0 · `npm run derle` → 0 |
| P3-7 | Süreçler | `tasklist` → `electron.exe`, `postgres.exe`, `postgrest.exe` yok; `os.tmpdir()` altında `ilkadim-` önekli klasör yok |

P3, Evre A kabul edildikten ve lider `apps/web` içinde `npm run build` koştuktan sonra başlar (uçtan uca testler
derlenmiş arayüzü kullanır). P3 `apps/web` dosyalarına dokunmaz; arayüzde kusur bulursa DURUR ve lidere bildirir.

---

## Review Focus (bu koşunun en olası beş kırılma noktası; her birinin testi sahibi pakette)

1. **Yanlış "açık":** okuma hata verir, zaman aşımına uğrar ya da beklenmeyen değer döner ve kilit açılır. Beklenen:
   yalnız tam olarak 1 açar. Test: P1-1, P1-2, P1-5.
2. **Atlanmış giriş yolu:** bir ekran kilitlenir ama aynı veri başka yoldan (doğrudan adres, gömülü `select`, PDF
   programı, veri paketi) gelir. Beklenen: ağ geçidi veriyi vermez. Test: P1-6, P1-7, S-3, S-9.
3. **Kilit kalkmaz ya da geç kalkar:** kullanıcı şifrelemeyi açar, uygulama kilitli kalır. Beklenen: en geç 60 sn
   içinde ya da "Yeniden denetle" ile hemen açılır; sayfa yenilemesi gerekmez. Test: P1-5, P2-1, P2-3, P3-1.
4. **Kilit fazla kilitler:** sağlık dışı ekran, form ya da çıktı çalışmaz olur. Beklenen: öbür her şey çalışır.
   Test: P2-4, S-4, S-5, S-6, S-10.
5. **Test kapısı ürüne sızar:** paketli programda ortam değişkeni kilidi açar. Beklenen: paketliyken değişken hiç
   okunmaz. Test: P1-4, P1-9; paketli programda doğrulama Y6-8 sanal makine turunda.

---

## Lider adımları

1. **Evre A:** P1 ve P2 oturumları açılır (model ve efor `get_session` ile doğrulanır). Bitince lider: `git diff
   --name-only` ile sahiplik (iki dosya listesi çakışmıyor) · iki kabul tablosunu tek tek koşar · `apps/desktop`:
   `npm run lint`, `npx vitest run` (beklenen kırmızı: yalnız `tests/arka-uc.test.ts`), `npm run typecheck`
   (beklenen: yalnız `arka-uc.ts` ve `onyukleme.cts` dosyalarında hata) · `apps/web`: `npx tsc --noEmit`,
   `npm run lint`, `npx vitest run`, `npm run build`, `npm run check:bundle` · `git status --short supabase spike`
   boş · satır atıf aracı depo kökünden, üç modda işaretsiz 0.
2. **Tarayıcı turu (lider):** `/dev/showcase` bölümü iki temada: şeridin altı durumu, rehber, kilitli durum (ekran
   görüntüsü kayda).
3. **Evre B:** P3 oturumu açılır. Bitince lider P3 kabul tablosunu koşar; S-2, S-3 ve S-12'yi gerçek pencerede kendisi
   izler (ekran görüntüsü: şerit, rehber, kilitli sağlık ekranı, kilitli sağlık kartı).
4. **Kapanış kapıları (lider koşar):** `apps/desktop`: `npm run typecheck` · `npm run lint` · `npx vitest run` ·
   `npm run e2e` · duman (`ILKADIM_VERI=<geçici kök> node arac/electron-kos.ts . --duman`). Sigortalar:
   `npx --no-install electron-builder --dir -c electron-builder.yml` → `electron-fuses read`; yedi değer Y6-3'tekiyle
   aynı; program ÇALIŞTIRILMAZ, çıktı silinir. `apps/web`: `npx tsc --noEmit` · `npx vitest run` · `npm run build` ·
   `npm run lint` · `npm run check:bundle` · `npm run check:headers` · tam e2e 30 spec (sıra `db reset` → `test db` →
   e2e; Docker Desktop kullanıcı tarafından açılmış olmalı). Depo: satır atıf aracı kökten üç modda işaretsiz 0 ·
   `git status` yalnız bu kartın dosyaları · `tasklist` temiz · `C:\ProgramData\IlkAdim` YOK · `graphify update .`.
5. **CLAUDE.md (lider yazar, aynı commit):** "Tasarım sistemi" bölümündeki "ekranlara Y6'da bağlanır" cümlesi
   "ekranlara bağlandı (Y6-7); kilit `useSaglikKilidi` ile sorulur" olur; GEÇİŞ bloğunun kural takvimine Y6-7 satırı
   eklenir.
6. **Kayıt:** kartın "Koşu kaydı" · aşama planı Y6-7 satırı ✅ + "Y6-7'de ölçülenler" · K-Y6-20 … K-Y6-23 aşama
   planının karar bölümüne · hafıza. Sonra 5 satırlık özet; commit yalnız kullanıcının açık onayıyla.

Aynı paket iki geri gönderimde kabul ölçütünü karşılamazsa lider durur ve durumu kanıtıyla kullanıcıya taşır.
Her evrenin oturumları kullanıcının mesajıyla başlayan turda açılır (otomatik olay turunda `start_session` reddedilir).

---

## Koşu sonunda bilinçli olarak açık kalanlar

- Kilit bir erişim engeli değil, bir önkoşul denetimidir: sağlık verisi veritabanında durmaya devam eder; diski
  korumayan bir bilgisayarda dosyalara doğrudan erişen biri veriyi okuyabilir. Kilidin işi yöneticiyi şifrelemeyi
  açmaya yöneltmek ve şifresiz diske yeni sağlık verisi yazılmasını durdurmaktır.
- Şifreleme çalışırken kapatılırsa kilit en geç 10 dk sonra devreye girer (G3).
- Windows Home "Cihaz şifrelemesi", `C:` dışındaki veri sürücüsü, gerçek donanım ve okul bilgisayarının kendi durumu
  ölçülmedi (Y6-0 "Ölçülemeyenler"); paketli programda okuma ve test kapısının yokluğu — Y6-8 sanal makine turu.
- Evrak taramaları (aşı kartı, RAM raporu) — Y7 dosya saklama kartı (G9).
- K-Y6-22 (a) seçilirse kura başvurusundaki "özel eğitim önceliği" kilit dışındadır.
- Yardım Merkezi'ne disk şifrelemesi konusu, Hesabım'da "disk şifrelemesi: açık" göstergesi, Windows ayarlarını
  uygulamadan açma — yok.

## YAPILMAYANLAR

- `supabase/`, `spike/` ve `.claude/` değişmez; migration, pgTAP, sunucu programı yok.
- Disk şifrelemesini açan, kapatan ya da askıya alan kod; yönetici yetkisi isteyen okuma; WMI yolu.
- Sağlık verisinin silinmesi, taşınması, alan düzeyinde şifrelenmesi (K-YW-48: yalnız kullanıcı ileride isterse).
- Menü öğelerinin gizlenmesi; rol ya da izin soran kod; ana süreçten sayfaya olay iten kanal.
- `apps/web` içinde `components/ui/`, `features/health/`, `features/medication/`, `features/auth/`,
  `lib/supabase.ts`, `lib/masaustu.ts`, menü / hızlı eylem / komut kutusu dosyaları, hukuki metinler.
- Kurucu, imzalama, güncelleme, yedek (Y6-8 / Y8) · dosya saklama, zamanlayıcı, kura, giriş ekranının sökümü (Y7).
- Yeni npm paketi, `package-lock.json` değişikliği, CI değişikliği; `teknik-mimari.md` ve `README.md` (Y10).
- `tests/ana-bekcisi.test.ts` kurallarının G4'teki tek ad dışında gevşetilmesi; `tests/sigorta-bekcisi.test.ts`
  değişikliği; var olan e2e ve vitest iddialarının silinmesi.

## Koşu kaydı

### Onaydan sonraki değişiklikler (kullanıcı onayı 2026-12-11, "ikisini de onayla")

1. **P2 dosya listesine iki dosya eklendi:** `apps/web/src/features/data-export/uret.ts` ve
   `apps/web/tests/features/data-export-uret.test.ts`. Neden: `cocukPaketiUret` Sağlık ve İlaç Kayıtları sayfalarını
   koşulsuz yazıyor; envanter 9 ("paket sağlık ve ilaç sayfaları olmadan iner") bu dosya olmadan sağlanamıyordu.
   İşleve isteğe bağlı `{ saglikAtla?: boolean }` argümanı gelir; verilmediğinde davranış değişmez. Kartı yazarken
   liderin gözden kaçırdığı nokta; P2 işçisi durup sordu.
2. **P1-6 ölçütü tersine döndü (G5 sıkılaştı):** "`child_health_profiles_x` gibi benzer ad → serbest" yerine "iki
   sağlık tablosundan birinin adını İÇEREN her ad → kilitli". Neden: PostgREST gömülü kaynağı yabancı anahtar
   kısıtının adıyla da hedefleyebilir (`select=*,child_health_profiles_child_id_fkey(*)`); tam ad eşleşmesi bu adı
   serbest bırakıyordu (lider, P1 kodunu okurken buldu). Katalog bekçisine (G6) üç iddia eklendi: sağlık tablolarına
   bağlı yabancı anahtar kısıt adları tablo adını içerir · bu tablolara bağlı görünüm yoktur · beş sağlık işlevinden
   birini çağıran her işlev de kapı ya da istisna listesindedir. P1'e geri gönderim (1).

### Evre A (P1 ∥ P2) — 2026-12-11

- **Oturumlar:** P1 `y67-p1-cekirdek`, P2 `y67-p2-arayuz`; ikisi de `claude-opus-5-5`, efor `high` (`get_session` ile
  doğrulandı).
- **Geri gönderim:** P1'e bir kez (yukarıdaki G5 sıkılaştırması); ilk seferde kapandı. P2'ye geri gönderim yok (iki
  dosya izni soru-yanıtla verildi).
- **Lider kararı (kabul ölçütünün netleşmesi, yeniden onay gerekmedi):** katalog bekçisinin "sağlık işlevini çağıran
  işlev" iddiasında işlev gövdesinin yorumları (`--`, `/* */`) ayıklanır ve yalnız "ad + `(`" çağrı kalıbı aranır. Dört
  işlev (`add_child_contact`, `create_absence_notice`, `create_staff_leave`, `get_org_route_child_counts`) sağlık
  işlevinin adını yalnız yorumda anıyordu. Tablo adı iddiası sıkı kalır (yorum ayıklanmaz), istisna listesi büyümedi.
- **Katalog (gömülü veritabanı):** iki sağlık tablosunu anan 7 işlev — 5'i kapıda, 2'si gerekçeli istisna
  (`set_location_id_default()` tetikleyici; `upgrade_legal_texts_v2(uuid,uuid)` `authenticated` çalıştıramaz). İki
  tablodaki 7 yabancı anahtar kısıtının adı tablo adını içeriyor; bu tablolara başvuran kısıt, bağlı görünüm ve sağlık
  işlevlerini çağıran başka işlev yok.
- **Gerçek okuma (bu bilgisayar):** `ham = 2`, 0,86 sn (Y6-0 ölçümüyle aynı sonuç).
- **İşçi kural ihlalleri (kendileri bildirdi; lider diff'e baktı, zarar yok):** P2 `tests/routes/health.test.tsx` içinde
  import satırlarını Bash'ten betikle değiştirdi; P1 `tests/gecit.test.ts` içinde bir sayıyı `sed -i` ile değiştirdi.
  "Depo dosyası yalnız Edit ile" kuralı P3 brief'ine yeniden yazıldı; P3'te ihlal yok.
- **P2 sapmaları (kabul edildi):** iki ek metin anahtarı (`secenekKilitli`, `saglikEklenmedi`) · kilitli ekranın
  başlığı ve açıklaması `UI_METIN.kilitli` varsayılanından · `UseOkulPaketiSonuc.saglikKilitli` isteğe bağlı (listede
  olmayan `veri-paketi-section.tsx` değişmeden derlensin diye) · vitrin için `DiskSifrelemeSeridi({ neden })` ayrı
  bileşen · kanca react-query yerine modül deposu + `useSyncExternalStore` · "Yeniden denetle" açık bulursa bildirim
  gösterir ve pencereyi kapatır · `rol-kalinti-bekcisi` `<UnauthorizedState` ile `tur="kilitli"`yi aynı satırda aradığı
  için JSX tek satırda (bekçiye dokunulmadı).
- **Lider ölçümleri:** masaüstü `lint` 0 · `typecheck` yalnız P3'ü bekleyen iki hata (`arka-uc.ts`, `onyukleme.cts`) ·
  masaüstü `vitest` 55 dosyanın 54'ü, 821 geçen / 4 kalan (dördü de P3'ü bekleyen `arka-uc.test.ts`) · web `tsc` 0,
  `lint` 0, `vitest` 409 dosya / 7 373 test, `build` 0, `check:bundle` 247,78 KB / 296 KB (Y6-6: 247,71) · `supabase/`
  ve `spike/` değişmedi · artık süreç yok.
- **Vitrin turu (`/dev/showcase`, koyu ve açık tema):** şeridin altı durumu (dördü düğmeli; `sifreleniyor` ve `askida`
  düğmesiz), `SaglikKilitliDurum`, rehber penceresi; "Yeniden denetle" → "Disk şifrelemesi hâlâ açık görünmüyor.";
  konsol hatası yok.

### Evre B (P3) — 2026-12-11

- **Oturum:** `y67-p3-ana-surec`, `claude-opus-5-5`, efor `high`. Geri gönderim yok.
- **Sahiplik:** P3 yalnız kendi listesindeki on dosyaya dokundu (`sablon.ts` değişmedi).
- **Lider ölçümleri (işçi raporundan bağımsız koşuldu):** `typecheck` 0 · `lint` 0 · `npx vitest run` 56 dosya / 839
  test · `npm run e2e` 83 / 83 (15,5 dk; 71 eski + `saglik-kilidi.spec.ts` 12 senaryo) · duman `DUMAN_OK` (çıkış 0) ·
  sigortalar yedi değerde Y6-3'tekiyle aynı (program ÇALIŞTIRILMADI, `.bin/paket` silindi) · artık `electron` /
  `postgres` / `postgrest` süreci ve `ilkadim-` geçici klasörü yok · `C:\ProgramData\IlkAdim` yok.
- **Diff okuması:** izleyici arka ucun ilk adımında kurulur, ilk okuma veritabanı açılışıyla paralel yürür ve
  `arka-uc-hazir`dan önce beklenir; `saglikKilitliMi` her istekte izleyicinin son durumunu sorar (ilk okumadan önce de
  kilitli); izleyici durdurucular listesinin ilk öğesi. Köprü kapalı devre: arka uç yokken, uygulama kilidi `acik`
  değilken, gönderen uygun değilken ya da hata olursa `{ durum: 'kilitli', neden: 'okunamadi' }`. Test kipi
  değişkeninin adı `giris.ts`te geçmez (ortam nesnesi `testKipiDegeri`ne verilir).
- **P3 sapmaları (kabul edildi):** `SystemRoot` tanımsız ya da mutlak yol değilse okuyucu PowerShell'i başlatmaz, sonuç
  "okunamadı" (kilitli) · S-12'de yazma işlevleri için iddia "200" yerine "yanıtta kapının kodu yok" (boş gövdeyle 200
  alınamaz); okuma istekleri 200 ile ölçülür · S-10, S-9'dan önce koşar (S-9'un `document-pdf` isteği günlüğe
  `gecit-hata` düşürür, tur bunu hata sayardı) · köprünün günlük olay adları izleyicininkinden ayrı
  (`disk-sifreleme-kopru`, `disk-sifreleme-yenile`).
- **İzleme turu (lider, gerçek pencere, tohumlu geçici kök, test kipi `kapali`):** panelde şerit ("Bu bilgisayarda disk
  şifrelemesi kapalı. Sağlık bilgileri kilitli." + "Nasıl açılır?") · rehber penceresi ve "Yeniden denetle" → "hâlâ açık
  görünmüyor" · `/health` "Bu bölüm kilitli" · öğrenci dosyasında Sağlık Bilgileri kartı kilitli, öbür kartlar açık.
  Kök silindi, artık süreç yok.

### Kapanış kapıları — 2026-12-11

Web (Evre B'den sonra yeniden): `npx tsc --noEmit` 0 · `npm run lint` 0 · `npx vitest run` 409 dosya / 7 373 test ·
`npm run build` 0 · `check:bundle` 247,78 KB / 296 KB · `check:headers` BAŞARILI. Yerel yığın (Supabase CLI 2.122.0;
Docker Desktop Terminal panelinden başlatıldı, `stop` + `start`): `db reset` 0 · `test db` 116 dosya / 4 952 test,
`Result: PASS` · tam web uçtan uca 57 / 57 (3,3 dk). `graphify update .` koşuldu. Satır atıf aracı depo kökünden
üç modda `isaretsiz: 0` (`--ozet` toplam 218 · `--basliklar` 5 · `--belgeler` 8 921). Çalışma ağacı: 62 satır; hepsi
`apps/desktop`, `apps/web`, `packages/shared/src/masaustu-kopru.d.ts`, `CLAUDE.md`, aşama planı ve bu kart.

### Devirler

- **`document-pdf` kilitliyken 500 dönüyor (P3 bulgusu, kapsam dışı):** disk şifrelemesi kilitliyken Öğrenci Bilgi
  Formu PDF isteği reddediliyor ama sunucu programı ağ geçidinin 403'ünü yakalamadığı için yanıt 500 ve günlüğe
  `gecit-hata` düşüyor. Arayüz bu isteği kilitliyken hiç atmaz (K-Y6-21); etki günlükte sahte hata satırıdır. Temiz
  4xx'e çevirmek Y6-8 kartına (paket, sanal makine kabul turu, kapanış) aday olarak devredildi; karta girip girmeyeceği
  o kartın onayında kararlaştırılır.
- **Evrak taramaları (G9):** aşı kartı ve RAM raporu taramalarının kilidi Y7 dosya saklama kartına.
- **Ölçülmeyenler:** paketli programda okuma ve test kapısının yokluğu, Windows Home "Cihaz şifrelemesi", `C:` dışı
  sürücü, gerçek donanım — Y6-8 sanal makine turu.

### Dersler

- Kart yazarken ekran envanterinin her satırı için ÜRETİCİ işlev de grep'lenir (veri paketi sayfalarını ekran değil
  `cocukPaketiUret` yazıyordu; P2 listesinde yoktu).
- PostgREST gömülü kaynağı yabancı anahtar kısıtının adıyla da hedefler; tablo adına göre süzen her kapı "adı içerir"
  kuralıyla yazılır ve kısıt adları katalogdan bekçiyle ölçülür.
- Katalogda "X'i çağıran işlev" araması yorumları ayıklayıp çağrı kalıbıyla yapılır; düz metin araması yorumdaki anmayı
  çağrı sayar.
