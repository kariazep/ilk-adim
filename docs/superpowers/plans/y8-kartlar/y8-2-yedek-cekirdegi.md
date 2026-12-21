# Y8-2 — Yedek çekirdeği

> **DURUM:** KAPANDI 2026-12-17 (commit onayı: kullanıcı "commit at"). Kart onayı 2026-12-17, "Onaylıyorum":
> kartın tamamını, lider kararlarını (G1 … G17) ve plandan iki
> sapmayı kapsar.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md` (Y8-2 satırı; ONAYLI
> 2026-12-16). **Bağlayıcı kararlar:** K-Y8-1 (a), K-Y8-6, K-Y8-7, K-Y8-8, güvenlik girdileri 1 ve 2, Review Focus 3 ve 4.

**Hedef:** Bu koşunun sonunda programın içinde iki iş çalışır: (1) okulun bütün verisini (veritabanı ve dosyalar) tek,
şifreli bir dosyaya yedeklemek; (2) o dosyadan, bu bilgisayarda ya da başka bir bilgisayarda, veriyi birebir geri kurmak.
Elektrik kesilse bile program ya eski ya yeni veriyle TAM açılır. Ekran, zamanlama ve saklama bu koşuda YOKTUR (Y8-3, Y8-4):
kullanıcı bu koşudan sonra ekranda bir fark görmez; yalnız parola belirlemek ve değiştirmek yaklaşık bir saniye uzar.

**Yaklaşım:** `pg_dump` (PostgreSQL'in kendi yedek aracı) çıktısı ve okulun dosyaları diske açık yazılmadan, parça parça
şifrelenip tek dosyaya akar. Geri yükleme bu dosyayı önce baştan sona doğrular, sonra yan klasörde yeni bir veritabanı
kurar, onu gerçekten açıp dener ve ancak ondan sonra klasör adlarını değiştirir. Yeni npm paketi ve migration yoktur.

---

## Kanıt (lider ölçümü, 2026-12-17, HEAD `533049ee`)

Ölçüm betikleri scratchpad'dedir, depoya girmez. Veri: geliştirme tohumu; büyük ölçümde 2 milyon satır (488 MB) eklendi.

| Konu | Ölçüm |
| --- | --- |
| **K-Y8-7 ölçümü GEÇTİ** | `pg_dump -Fc -C` → boş küme + `00-roller.sql` → `pg_restore -C` (standart girdiden). 20 katalog başlığı ve 113 tablonun satır sayısı + içerik özeti: **fark 0** (aşağıdaki pg_cron düzeltmesiyle). Geri yüklenen kümede gömülü pgTAP **116 dosya / 4 957 iddia, kırık 0**. Olağan açılış yolu kümeyi kabul etti: 293 migration kayıtlı, bekleyen 0 |
| Bulunan kusur: gece işleri kaybolur | `cron.job` (6 satır), `cron.job_run_details` ve sayaçları pg_cron taklidinin uzantı nesneleridir; `pg_dump` uzantı tablolarının VERİSİNİ taşımaz. Geri yüklenen kopyada gece işleri ve imha onay kayıtları yoktu. Tablolar uzantıda "yedeklenir" diye işaretlenince fark 0 |
| Görünürde fark | `lottery_secrets` ve `lottery_entry_secrets` hakları kaynakta açık yazılı, geride boş; ikisi de PostgreSQL'in aynı varsayılanıdır. Karşılaştırma boş hakkı `acldefault` ile açar |
| Roller ve parolalar | `pg_dump` rolleri taşımaz; küme kurulup `00-roller.sql` koşulunca roller, üyelikler ve rol ayarları birebir (16 / 4 / 7 satır) |
| Süre, 488 MB veritabanı | döküm 1,6 sn (`zstd:3`, 94 MB; varsayılan sıkıştırma 5,3 sn, 104 MB) · küme kurma 5,1 sn · geri yükleme 16,7 sn. Bugünkü veriyle döküm 0,2 sn, geri yükleme 1,6 sn |
| Süre, 2 GB dosya (1 000 adet) | okuma + şifreleme + yazma 5,6 sn, diske indirme 1,0 sn, baştan sona doğrulama 1,2 sn; 1 MB'lık tek parça olay döngüsünü en çok 1,2 ms (Electron'da 4,6 ms) tutar |
| Parola sarımının hızı | Electron'un kendi şifreleme kitaplığı Node'unkinden yavaştır. N 262 144, r 8, p 2: **Electron'da 1,1 sn**, Node'da 0,65 sn, bellek 256 MB. Bugünkü kilit özeti (N 65 536): Electron'da 0,15 sn |
| Kapalı kümenin taşınması | Küme klasörü 2 ms'de yeniden adlandırıldı, yeni yerinde 0,4 sn'de açıldı |
| Windows'ta açık dosya | Okunmakta olan dosyanın üstüne taşıma ve içinde açık dosya olan klasörü yeniden adlandırma `EPERM` verir |
| Yükleme ve silme sırası | `gecit/dosya-uclari.ts`: yüklemede önce kayıt yazılır, sonra dosya yerine taşınır; silmede önce kayıt, sonra dosya. `dosyalar/temizlik.ts` açılışta kayıtsız dosyayı ve dosyasız kaydı siler |
| Kilit dosyası | `kilit/depo.ts` `KilitKaydi` (`s: 1`): parola özeti, üç veritabanı sırrının kurtarma anahtarıyla şifrelenmiş emaneti, sayaç, boşta süresi. Yazım tek dosyada ve atomiktir |
| Paket | `pg_dump.exe`, `pg_restore.exe` ve kitaplıkları paketlenmiş programda zaten var (`paket-kurallari.ts` `CEKIRDEK_EXE`) |
| Tabanlar (Y8-1) | Masaüstü vitest 80 dosya / 1 300 · e2e 171 · web vitest 396 / 7 262 · gömülü pgTAP 116 / 4 957 · migration 293 · köprü kanalı 21 |

## Kullanıcı kararı

Yeni kullanıcı kararı yoktur. Onay şunları kapsar: kartın tamamı, aşağıdaki lider kararları ve plandan iki sapma.

- **Sapma 1 — Evre A'yı lider ölçtü.** Plan ölçümü ayrı bir işçi paketi sayıyordu. Sonuç elde olduğu için P1 ölçümü kalıcı
  bir araca çevirir ve bulunan kusuru düzeltir; P1, P2 ve P3 birlikte başlar, P4 üçü kabul edilince açılır.
- **Sapma 2 — iki dosya sırayla iki pakete girer.** `arka-uc.ts` ve `giris.ts` önce P2'nin, P2 kabul edildikten sonra P4'ündür.
  Aynı anda iki oturum dokunmaz.

## Lider kararları

**Anahtarlar**

- **G1 — Yedek anahtarının üç kopyası da `kilit.json` içindedir:** Windows korumasıyla (DPAPI) şifreli kopya, parolayla
  sarılı kopya, kurtarma anahtarıyla sarılı kopya. Tek dosya tek seferde yazıldığı için üçü hiçbir zaman birbirinden ayrı
  düşmez. `sirlar.bin` değişmez. Anahtar, parola belirlenirken üretilir (ilk kurulumun son adımı); parolası belirlenmemiş
  programda yedek alınamaz.
- **G2 — Parola sarımı N 262 144, r 8, p 2** (Electron'da 1,1 sn). Kurtarma anahtarı 120 bit rastgele olduğundan onun sarımı
  bugünkü hesapla kalır. Yedek başlığındaki hesap değerleri bu sabitlerle birebir aynı değilse dosya reddedilir: dosya,
  programa gigabaytlarca bellek ayırtamaz.
- **G3 — "Kurtarma anahtarını yenile"nin çekirdeği bu koşuda yazılır** (ekranı Y8-3). Yedek anahtarı da, emanet de yenilenir.
  Parola belirlemedeki gibi iki adımdır: hazırla (yeni anahtar gösterilir, diske bir şey yazılmaz) → onayla.
- **G4 — Yedeği hangi anahtar açtıysa geri yüklemeden sonra o geçerlidir.** Parola ya da kurtarma anahtarıyla açıldıysa
  kopyanın parolası ve kurtarma anahtarı yedeğin alındığı günküdür. "Bu bilgisayarın anahtarı" ile açıldıysa bugünkü parola
  ve kurtarma anahtarı kalır; `kilit.json` ve `sirlar.bin` değişmez.
- **G5 — Yedek, üç veritabanı sırrını ve kilit kaydını da taşır, ama yalnız şifreli bölümde.** Yoksa yeni bilgisayarda kurtarma
  anahtarının emaneti açılmazdı. Bu sırlar yalnız o bilgisayarın içinden erişilen veritabanını korur.

**Dosya biçimi**

- **G6 — Yerleşim:** 8 bayt imza `ILKYEDEK` · 4 bayt başlık uzunluğu · başlık (JSON) · başlığın SHA-256 özeti · şifreli parçalar.
  Her parça 1 MB açık metin + 16 bayt etikettir; yalnız son parça kısa olabilir. Parça numarası ve "son parça" işareti şifreye
  katılır, başlığın özeti her parçanın ek doğrulama verisidir. Böylece değişen, eksilen, yer değiştiren, eklenen her bayt
  yakalanır. Her yedek kendi rastgele veri anahtarını taşır.
- **G7 — Başlıkta** biçim sürümü, program sürümü, son migration, tarih (UTC), kurulum kimliği, `neden` ve üç anahtar sarımı
  bulunur. Okul adı, kişi bilgisi, parola özeti ve açık anahtar YOKTUR. Kurulum kimliği kurulum işaretine yazılan rastgele
  bir numaradır; geri yüklenen kopya yeni numara alır.
- **G8 — Dosya adı** `ILKADIM-<yyyy-aa-gg>-<ssddss>-<neden>.ilkyedek` (bilgisayarın yerel saati). Yazılırken adın sonuna `.yazim`
  eklenir. Aynı ad varsa yedek hata verir, üstüne yazılmaz.

**Yedek alma**

- **G9 — Sıra:** silme bekletmeye alınır → döküm → diskteki dosyaların listesi → dosyalar → kapat ve diske indir → baştan sona geri
  oku → kalıcı ad → bekleyen silmeler yapılır. Dosyalar dökümden SONRA listelendiği ve silme bekletildiği için dökümdeki her
  kaydın dosyası yedekte bulunur; fazladan giren yeni dosyayı geri yüklemeden sonraki açılış temizler.
- **G10 — Dosyalar tek tek belleğe okunur** (kovaların sınırı en çok 10 MB'tır). Okuma sürerken aynı dosyanın üstüne yazma
  birkaç milisaniye bekler; kullanıcının yüklemesi `EPERM` ile düşmez.
- **G11 — İlk hedef asıldır.** Öbür hedeflere, doğrulanmış dosya kopyalanır ve orada yeniden doğrulanır. Asıl yedek alındıysa
  sonuç `tamam: true`dur; kopyalanamayan hedefler `kopyaHatalari` listesinde döner. Aynı anda ikinci yedek `mesgul` alır.
- **G12 — Araç çıktısı günlüğe ve hata nesnesine GİRMEZ.** `pg_dump` ve `pg_restore` hata iletisi veritabanı satırı taşıyabilir;
  yalnız çıkış kodu yazılır. Günlük olayları `yedek-alindi`, `yedek-alinamadi`, `geri-yukleme-…`; alanlar `neden`, `hata`,
  `asama`, sayı ve süre. Yol ve dosya adı yazılmaz.

**Geri yükleme**

- **G13 — İki geçiş:** ilk geçiş bütün dosyayı çözer, yapısını ve her girdi adını denetler, diske hiçbir şey yazmaz. Ancak o
  geçerse ikinci geçiş `<veri kökü>\geri-yukleme\yeni` altına kurar. Girdi adı yalnız `bilgi`, `dokum` ya da
  `dosya/<kova>/<kimlik>` olabilir; tek bir uymayan ad dosyanın tamamını reddettirir.
- **G14 — Yeni küme yer değiştirmeden önce gerçekten açılır:** kurulur, yüklenir, durur; sonra olağan açılış yoluyla
  (`veritabaniniHazirla`) açılır, bekleyen migration'lar uygulanır ve durur. Yedeğin son migration'ı programınkinden yeniyse
  ilk geçişten hemen sonra `surum-yeni` ile reddedilir.
- **G15 — Yer değiştirme tek bir işaret dosyasına bağlıdır:** her şey hazır olunca `geri-yukleme\hazir.json` yazılır. İşaret yoksa
  `geri-yukleme` klasörü çöptür ve sonraki açılışta silinir (eski veri durur). İşaret varsa açılış yer değiştirmeyi kaldığı
  yerden tamamlar. Her öğe için kural: `yeni\X` varsa, `<kök>\X` varsa `eski\X`e taşı (`eski\X` zaten varsa `<kök>\X` silinir),
  sonra `yeni\X`i `<kök>\X`e taşı. Öğeler: `pg`, `dosyalar`; parola ya da kurtarma anahtarıyla açıldıysa ayrıca `sirlar.bin`,
  `kilit.json`.
- **G16 — Eski veri ilk başarılı açılışa dek `geri-yukleme\eski` altında durur.** Arka uç hazır olunca önce işaret, sonra klasör
  silinir. Açılış düşerse eski veri durur; ona dönme düğmesi Y8-4'ün işidir.
- **G17 — Sayımlar:** masaüstü vitest 80 → 85 dosya. Web vitest, e2e 171, köprü kanalı 21, migration 293 ve pgTAP 4 957 değişmez.

---

## Arayüzler (önceden sabit)

### A1 — Döküm ve kurulum (P1 yazar, P4 kullanır)

```ts
// src/cekirdek/surec/postgres.ts — PostgresDenetcisi'ne eklenir
dokumAl(yaz: (parca: Buffer) => Promise<void>): Promise<void>;
// pg_dump -d postgres -Fc -C -Z zstd:3; ikili akış, `yaz` beklenir (geri basınç). `yaz` hata verirse ya da çıkış 0
// değilse süreç sonlandırılır ve hata fırlar; `SurecHatasi` yalnız adım ve çıkış kodu taşır (G12).
dokumYukle(kaynak: AsyncIterable<Uint8Array>): Promise<void>;
// pg_restore -d template1 -C --clean --if-exists --exit-on-error; standart girdiden. İkisinin süre sınırı 30 dk.

// src/cekirdek/goc.ts
export async function dokumdenKur(girdi: { yollar: Yollar; sirlar: VeritabaniSirlari; dokum: AsyncIterable<Uint8Array> }): Promise<void>;
// Boş köke: kumeKur → baslat → uzantı dosyaları → 00-roller.sql → dokumYukle → kurulum işareti → durdur.
// Hata: sunucu durur, işaret YAZILMAZ.
export function kurulumKimligi(yollar: Yollar): string | null; // işaretteki `kimlik` (rastgele uuid); yoksa null
export function sonGocSurumu(yollar: Yollar): string;          // programın taşıdığı en yeni migration damgası
```

### A2 — Dosya deposu (P1 yazar, P4 kullanır; `src/cekirdek/dosyalar/depo.ts` `DosyaDeposu`)

```ts
silmeyiBeklet(): () => Promise<void>; // `sil` dosyayı silmez, kuyruğa alır (dosya varsa true döner). Dönen işlev
                                      // bekletmeyi bitirir ve kuyruktakileri siler. Zaten bekletiliyorsa hata fırlatır.
oku(kova: Kova, kimlik: string): Promise<Buffer | null>; // tamamı; dosya yoksa null. Sürerken aynı dosyaya `tasi` bekler.
```

### A3 — Yedek anahtarı (P2 yazar; `src/cekirdek/yedek/anahtar.ts`)

```ts
export type SarimKaydi = EmanetKaydi;  // scrypt + AES-256-GCM, kilit/depo.ts
export interface YedekAnahtariKaydi { bilgisayar: string; parola: SarimKaydi; kurtarma: SarimKaydi } // `bilgisayar`: DPAPI, base64
export const YEDEK_SCRYPT = { N: 262_144, r: 8, p: 2 } as const;
export type AnahtarDeposu = Pick<GuvenliDepo, 'sifrele' | 'coz'>;

export function yedekAnahtariUret(rastgele?: Rastgele): Buffer;                                                  // 32 bayt
export function yedekAnahtariniSar(g: { anahtar: Buffer; tur: 'parola' | 'kurtarma'; sir: string; rastgele?: Rastgele }): Promise<SarimKaydi>;
export function yedekSariminiAc(g: { kayit: SarimKaydi; tur: 'parola' | 'kurtarma'; sir: string }): Promise<Buffer | null>;
// Tür şifreye katılır (AAD): bir sarım öbürünün yerine konamaz. Her başarısızlıkta null; hata fırlatmaz.
export function sarimGecerliMi(kayit: unknown, tur: 'parola' | 'kurtarma'): kayit is SarimKaydi; // G2: hesap değerleri birebir
export function bilgisayaraSar(depo: AnahtarDeposu, anahtar: Buffer): Promise<string>;
export function bilgisayardanAc(depo: AnahtarDeposu, sarili: string): Promise<Buffer | null>;
export function buBilgisayarinAnahtari(g: { kilitDosyasi: string; depo: AnahtarDeposu }): Promise<Buffer | null>; // arka uç kapalıyken
```

`KilitKaydi`: `s: 2` ve `yedek: YedekAnahtariKaydi` eklenir; `s: 1` dosya "okunamıyor" sayılır (geçiş kodu yok).
`kilitYoneticisi` girdisine `depo: AnahtarDeposu`, `emanettenKurtar` girdisine `depo` eklenir. `KilitYoneticisi`ne:

```ts
yedekVerisi(): Promise<{
  anahtar: Buffer;
  sarimlar: { parola: SarimKaydi; kurtarma: SarimKaydi };
  kilit: { parola: ParolaKaydi; emanet: EmanetKaydi; bostaDakika: BostaDakika };
} | null>; // kilitliyken de çalışır; 'parola-yok', 'bozuk' ya da çözülemeyen kopyada null. Hepsi aynı kayıttan okunur
kurtarmaYenilemeHazirla(parola: unknown): Promise<{ tamam: true; kurtarmaAnahtari: string } | KilitRet>; // yalnız 'acik'
kurtarmaYenilemeOnayla(): Promise<boolean>; // tek yazımda emanet + üç kopya; kilitlenince hazırlık düşer
```

### A4 — Kapsayıcı (P3 yazar; `src/cekirdek/yedek/kapsayici.ts`)

```ts
export type YedekNedeni = 'gunluk' | 'kapanis' | 'elle' | 'guncelleme' | 'goc' | 'imha' | 'geri-yukleme' | 'kopya-kapat';
export interface YedekBasligi { program: string; goc: string; tarih: string; kurulum: string; neden: YedekNedeni }
export interface Sarimlar { parola: SarimKaydi; kurtarma: SarimKaydi }
export class YedekDosyasiHatasi extends Error { readonly tur: 'bozuk' | 'bicim-yeni' | 'okunamadi' } // ileti yol ve içerik taşımaz

export interface IcerikYazici { basla(ad: string): Promise<void>; parca(veri: Uint8Array): Promise<void>; bitir(): Promise<void> }
export function kapsayiciYaz(g: {
  yol: string; baslik: YedekBasligi; sarimlar: Sarimlar; yedekAnahtari: Buffer; rastgele?: Rastgele;
  icerik: (yaz: IcerikYazici) => Promise<void>;
}): Promise<{ bayt: number }>; // dosya varsa hata ('wx'); diske indirir; hatada kendi dosyasını siler, hatayı yayar

export function yedekBasligiOku(yol: string): Promise<YedekBasligi & { bicim: 1; bayt: number }>; // anahtarsız
export type YedekAcma = { tur: 'parola' | 'kurtarma'; sir: string } | { tur: 'bu-bilgisayar'; anahtar: Buffer };
export function yedegiAc(yol: string, acma: YedekAcma): Promise<YedekOkuyucu | null>; // null: anahtar yanlış
export interface YedekOkuyucu {
  readonly baslik: YedekBasligi; readonly sarimlar: Sarimlar; readonly yedekAnahtari: Buffer;
  oku(): AsyncGenerator<{ tur: 'basla'; ad: string } | { tur: 'parca'; veri: Buffer } | { tur: 'bitir' }>; // yinelenebilir
}
```

`oku()` yalnız doğrulanmış parçanın içeriğini verir; herhangi bir bozuklukta `YedekDosyasiHatasi('bozuk')` fırlatır. Başlığın
düz özeti (G6) rastgele bozulmayı "bozuk" diye ayırır; özet tutar ama parola sarımı açılmazsa sonuç "anahtar yanlış"tır.
Sarım açılıp veri anahtarı açılmazsa: parola ve kurtarma anahtarında "bozuk", `bu-bilgisayar`da "anahtar yanlış".

### A5 — Yedek alma ve geri yükleme (P4; Y8-3 ve Y8-4 bunları çağırır)

```ts
// src/cekirdek/yedek/al.ts
export type YedekHatasi = 'parola-yok' | 'mesgul' | 'hedef-yok' | 'yer-yok' | 'dokum' | 'dogrulama' | 'bilinmeyen';
export type YedekSonucu =
  | { tamam: true; dosya: string; bayt: number; kopyaHatalari: Array<{ hedef: string; hata: YedekHatasi }> }
  | { tamam: false; hata: YedekHatasi };
// ArkaUc'a eklenir: yedekAl(g: { neden: YedekNedeni; hedefler: readonly string[]; ilerleme?: (o: { asama: string; bayt: number }) => void })
//   : Promise<YedekSonucu>; hata fırlatmaz. durdur() başladıysa 'mesgul'; durdur() süren yedeği bekler.

// src/cekirdek/yedek/geri-yukle.ts (arka uç KAPALIYKEN)
export type GeriYukleAnahtari = { tur: 'parola' | 'kurtarma'; sir: string } | { tur: 'bu-bilgisayar' };
export type GeriYuklemeHatasi = 'anahtar-yanlis' | 'bozuk' | 'surum-yeni' | 'okunamadi' | 'yer-yok' | 'kurulamadi';
export function geriYukle(g: {
  yollar: Yollar; depo: GuvenliDepo; anahtarKaliciMi: () => boolean; gunluk: Gunluk;
  dosya: string; anahtar: GeriYukleAnahtari; ilerleme?: (o: { asama: string; bayt: number }) => void;
  adimda?: (ad: string) => Promise<void>; // yalnız sınamada: her kalıcı adımdan önce ve sonra
}): Promise<{ tamam: true } | { tamam: false; hata: GeriYuklemeHatasi }>;
export function yarimKalaniTamamla(g: { yollar: Yollar; gunluk: Gunluk }): Promise<void>; // arkaUcuBaslat'ın İLK adımı (G15)
export function eskiVeriyiSil(g: { yollar: Yollar; gunluk: Gunluk }): Promise<void>;       // arka uç hazır olunca (G16)
```

---

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir (oturumun "auto mode" notu depo dosyaları için geçersizdir);
  scratchpad serbest. Bash heredoc ile depo dosyası YAZMA, `sed -i` KULLANMA. Commit, dal değişimi, push, `npm install`,
  `npm run build`, `supabase` komutları, `electron-builder` ve `graphify update` KOŞMA. Alt ajan ya da yeni oturum başlatma.
  `.claude/` altına yazma.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden).
- `apps/desktop`: TypeScript, göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`, kurucu parametre özelliği yok; yeni npm
  paketi yok. `src/cekirdek` Electron ithal etmez. Electron yalnız test yardımcısıyla ya da `node arac/electron-kos.ts` ile ve
  `ILKADIM_VERI` (mutlak, yalnız ASCII, o koşuya ait geçici klasör) verilerek açılır. `IlkAdim.exe` ve kurucu ASLA
  çalıştırılmaz; `C:\ProgramData` altına yazılmaz; disk şifrelemesi, saat ve ağ ayarı değiştirilmez; sanal makine
  başlatılmaz; `.env` okunmaz.
- Önce test: her davranış önce KIRMIZI görülür, sonra geçirilir; rapor kırmızı çıktıyı senaryo başına özetler. Testi geçirmek
  için beklenti gevşetme, test atlama, zaman aşımı büyütme YOK.
- Anahtar, parola, sır, kurtarma anahtarı, kişi ve okul adı, dosya yolu günlüğe, hata iletisine, test çıktısına ve rapora
  YAZILMAZ. Şifresiz döküm ya da dosya içeriği diske yazılmaz; tek istisna geri yüklemenin veri kökü içindeki klasörüdür.
- Yoruma ve test başlığına satır numarası yazılmaz. Depo kökünden `node .claude/araclar/satir-atif-tara.js --ozet`,
  `--basliklar --ozet`, `--belgeler --ozet` → `"isaretsiz":0`. Test kimlikleri `YK-1` biçimindedir.
- Yalnız kendi başlattığın süreçleri kapat; sonda sana ait `electron.exe`, `postgres.exe`, `postgrest.exe`, `pg_dump.exe` ve
  `pg_restore.exe` kalmadığını ve geçici klasörlerinin silindiğini göster.
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint`, hedefli `npx vitest run <dosya>`. `tsc` başka paketin yarım
  işinden hata verirse o dosyaya dokunma, raporla.
- Rapor: değişen dosyaların tam listesi · kabul tablosunun her satırı için komut + çıktı özeti · kırmızı kanıtı · karttan
  sapma · kapsam dışı bulgular.

## Sıra

1. **P1, P2 ve P3** birlikte açılır. P3, `SarimKaydi` ile sarım işlevlerini P2'den ithal eder; P2 önce `yedek/anahtar.ts` ve testini
   yazıp lidere "A3 hazır" der, lider P3'e iletir. P3 o ana dek biçim, parça ve akış kısmını yazar.
2. Pencere testi (e2e) yalnız P2'dedir.
3. **P4**, üçü lider denetiminden geçince açılır.

---

## P1 — Döküm, kurulum ve silme bekletme (Opus 5.5, efor `high`)

**Dosyalar:** `apps/desktop/taklit/02-pg_cron/pg_cron--1.6.4.sql` · `apps/desktop/src/cekirdek/surec/postgres.ts` ·
`apps/desktop/src/cekirdek/surec/ortak.ts` · `apps/desktop/src/cekirdek/goc.ts` ·
`apps/desktop/src/cekirdek/dosyalar/depo.ts` · `apps/desktop/arac/yedek-parite.ts` (yeni) ·
`apps/desktop/tests/yedek-dokum.test.ts` (yeni) · `apps/desktop/tests/dosyalar-depo.test.ts` ·
`apps/desktop/tests/goc-kurtarma.test.ts`

**Adımlar**

- [ ] 1. `yedek-dokum.test.ts`: YD-1 … YD-5, küçük migration fikstürü değil gerçek migration'lar ve tohumla (tek küme, dosya başına
  bir kurulum). YD-2 KIRMIZI görülür.
- [ ] 2. pg_cron taklidine dört `pg_catalog.pg_extension_config_dump` çağrısı: `cron.job`, `cron.job_run_details`, `cron.jobid_seq`,
  `cron.runid_seq`. Dosya başındaki yorum gerekçeyi taşır.
- [ ] 3. `ortak.ts`: ikili akışla çalışan çocuk süreç yardımcısı. `postgres.ts`: A1. `goc.ts`: `dokumdenKur`, `kurulumKimligi`,
  `sonGocSurumu`; kurulum işaretine `kimlik`.
- [ ] 4. `depo.ts`: A2; testler YD-6, YD-7.
- [ ] 5. `arac/yedek-parite.ts` (`ILKADIM_VERI` + `--beklenen-dosya` + `--beklenen-iddia`; sahte yeşile karşı ikisi zorunlu): tohumlu
  küme → döküm → `dokumdenKur` → katalog ve satır karşılaştırması → geri yüklenen kümede bütün pgTAP dosyaları. Katalog
  başlıkları kartın Kanıt tablosundaki yirmisidir: şema, ilişki, kolon, kısıt, dizin, tetikleyici, politika, işlev, tür, sayaç,
  varsayılan hak, uzantı, yayın, olay tetikleyicisi, veritabanı, ayar, rol, üyelik, açıklama, büyük nesne. `pgtap-kos.ts`in dışa
  aktardığı işlevler kullanılır, o dosya değişmez. Son satır:
  `YEDEK_PARITE fark=<n> dosya=<n> kirilan=<n> toplam=<n>`; fark ya da kırık varsa çıkış 1.

**Kabul ölçütü**

| No | Ölçüt | Komut → beklenen |
| --- | --- | --- |
| YD-1 | Döküm → `dokumdenKur` → `veritabaniniHazirla`: `kurulum: 'mevcut'`, `uygulanan: 0`; Türkçe metin ve bytea birebir | `npx vitest run tests/yedek-dokum.test.ts` → geçti |
| YD-2 | `cron.job` 6 satır ve eklenen bir `cron.job_run_details` satırı geri gelir; yeni satır çakışmayan numara alır | aynı; önce kırmızı |
| YD-3 | İkinci nesil: geri yüklenen kümenin dökümünden kurulan üçüncü kümede de YD-2 geçer | aynı |
| YD-4 | `yaz` hata verince, döküm yarıda kesilince ve `pg_restore` düşünce hata gelir; süreç kalmaz, işaret yazılmaz; hata nesnesinin hiçbir alanında tablo satırı ya da sır yok | aynı |
| YD-5 | Kurulum işaretinde `kimlik`; geri yüklenen kümeninki farklı | aynı |
| YD-6 | Bekletme açıkken `sil` true döner ve dosya DURUR; bitince silinir; ikinci `silmeyiBeklet` hata | `npx vitest run tests/dosyalar-depo.test.ts` → geçti; önce kırmızı |
| YD-7 | 10 MB dosya `oku` ile okunurken aynı kimliğe 50 kez `tasi`: hata 0, okunan içerik her seferinde tek sürüm | aynı |
| YD-8 | Kalıcı ölçüm | `node arac/yedek-parite.ts --beklenen-dosya 116 --beklenen-iddia 4957` → `fark=0 dosya=116 kirilan=0 toplam=4957`, çıkış 0 |
| P1-k | Mevcut testler beklenti değişmeden geçer | `npx vitest run tests/goc-kurtarma.test.ts tests/goc-tam.test.ts tests/surec-postgres.test.ts tests/taklit.test.ts tests/sir-taramasi.test.ts` → geçti |

## P2 — Yedek anahtarı ve kilit dosyası sürüm 2 (Opus 5.5, efor `high`)

**Dosyalar:** `apps/desktop/src/cekirdek/yedek/anahtar.ts` (yeni) · `apps/desktop/src/cekirdek/kilit/depo.ts` ·
`apps/desktop/src/cekirdek/kilit/yonetici.ts` · `apps/desktop/src/cekirdek/kilit/sir-kurtarma.ts` ·
`apps/desktop/src/cekirdek/arka-uc.ts` · `apps/desktop/src/ana/giris.ts` · `apps/desktop/tests/yedek-anahtar.test.ts` (yeni) ·
`apps/desktop/tests/kilit-depo.test.ts` · `apps/desktop/tests/kilit-yonetici.test.ts` ·
`apps/desktop/tests/kilit-sir-kurtarma.test.ts`

**Adımlar**

- [ ] 1. `anahtar.ts` ve testi (A3; YA-1 … YA-4). Bitince lidere "A3 hazır".
- [ ] 2. `depo.ts` sürüm 2; `yonetici.ts`: `parolaHazirla` anahtarı üretir ve üç kopyayı hazırlar; `parolaDegistir` ve
  `kurtarmaIleYenile` yedek anahtarını DEĞİŞTİRMEZ, yalnız parola kopyasını yeni parolayla sarar. Anahtar önce Windows
  kopyasından alınır; o çözülemezse az önce doğrulanan parolanın ya da kurtarma anahtarının kopyasından alınır ve Windows
  kopyası da yenilenir.
- [ ] 3. `yedekVerisi`, `kurtarmaYenilemeHazirla`, `kurtarmaYenilemeOnayla` (G3; parola denemesi ortak sayaçtan geçer).
- [ ] 4. `sir-kurtarma.ts`: kurtarma anahtarı doğruysa Windows kopyası yeni depoyla yeniden yazılır. `arka-uc.ts` ve `giris.ts`
  yalnız `depo`yu geçirir; başka değişiklik yok.
- [ ] 5. `npm run derle && npx playwright test kilit ilk-acilis`.

**Kabul ölçütü**

| No | Ölçüt | Komut → beklenen |
| --- | --- | --- |
| YA-1 | Sar → aç birebir; yanlış sır, değişmiş her alan ve yanlış tür `null`; aynı anahtar iki kez sarılınca iki farklı kayıt | `npx vitest run tests/yedek-anahtar.test.ts` → geçti |
| YA-2 | `sarimGecerliMi`: N, r, p sabitten farklıysa (büyük ya da küçük) false; scrypt hiç çağrılmaz | aynı |
| YA-3 | Kurtarma anahtarında küçük harf, boşluk ve tire farkı sonucu değiştirmez | aynı |
| YA-4 | Parola sarımı bu bilgisayarda en az 500 ms (üç ölçümün ortancası); Electron içindeki süre de rapora yazılır | aynı |
| YA-5 | Parola belirlenince `s: 2` ve üç kopya; üçü aynı anahtarı açar; `s: 1` ya da `yedek` alanı eksik dosya → `bozuk` | `npx vitest run tests/kilit-depo.test.ts tests/kilit-yonetici.test.ts` → geçti; önce kırmızı |
| YA-6 | Parola değişince ve kurtarma anahtarıyla parola yenilenince: yedek anahtarı AYNI; yeni parola açar, eski açmaz; kurtarma kopyası aynı | aynı |
| YA-7 | Kurtarma anahtarı yenilenince: yedek anahtarı FARKLI; yeni kâğıt emaneti ve kopyayı açar, eski kâğıt ikisini de AÇMAZ; parola çalışır. Onaydan önce dosya değişmez; yazım düşerse eski kayıt bütün kalır; kilitlenince hazırlık düşer | aynı; önce kırmızı |
| YA-8 | `yedekVerisi` kilitliyken çalışır; `parola-yok`, `bozuk` ve çözülemeyen kopyada `null` | aynı |
| YA-9 | Windows koruması değişmiş kökte sırları kurtarınca `yedekVerisi` yeniden çalışır ve anahtar aynıdır | `npx vitest run tests/kilit-sir-kurtarma.test.ts` → geçti; önce kırmızı |
| YA-10 | Kilit dosyasında ve veri kökünde parola, kurtarma anahtarı ve yedek anahtarı (utf8, utf16, base64, hex) geçmez | vitest + e2e L-1 |
| YA-11 | Gerçek pencerede kilit ve ilk açılış akışları beklenti değişmeden geçer | `npx playwright test kilit ilk-acilis` → geçti |

## P3 — Şifreli tek dosya biçimi (Opus 5.5, efor `high`)

**Dosyalar:** `apps/desktop/src/cekirdek/yedek/kapsayici.ts` (yeni) · `apps/desktop/tests/yedek-kapsayici.test.ts` (yeni)

**Adımlar**

- [ ] 1. Yazıcı ve okuyucu, G6 ve A4'e göre. AES-256-GCM sıra değeri (12 bayt): 8 bayt parça numarası, 3 bayt sıfır, 1 bayt
  "son parça" işareti; ek doğrulama verisi başlık özetidir. Girdiler açık metnin içinde tür (1 bayt) + uzunluk (4 bayt) +
  içerik çerçeveleriyle taşınır; tek çerçeve en çok 1 MB, ad en çok 200 ASCII karakter, sonda "bitti" çerçevesi zorunlu.
- [ ] 2. Başlık okuması katıdır: en çok 64 KB, alanların türü ve biçimi denetlenir, `sarimGecerliMi` iki sarım için de aranır.
  Biçim sürümü 1'den büyükse `bicim-yeni`.
- [ ] 3. Bozma testleri ve bellek ölçümü.

**Kabul ölçütü**

| No | Ölçüt | Komut → beklenen |
| --- | --- | --- |
| YK-1 | Gidiş-dönüş: 0, 1, 1 MB − 1, 1 MB, 1 MB + 1 ve 5 MB girdiler; boş içerik; üç anahtar türüyle de birebir | `npx vitest run tests/yedek-kapsayici.test.ts` → geçti |
| YK-2 | Küçük bir yedeğin HER baytı tek tek değiştirilir (`bu-bilgisayar` anahtarıyla; parola hesabı her denemede 0,65 sn sürerdi): her durumda ret (`null` ya da `YedekDosyasiHatasi`), hiçbir durumda doğru görünen içerik | aynı |
| YK-3 | Her uzunlukta kesilmiş dosya, parça sınırında kesilmiş dosya, iki parçası yer değiştirmiş, bir parçası yinelenmiş, sonuna bayt eklenmiş, başka yedeğin parçası konmuş, başlığı değiştirilip özeti yeniden hesaplanmış dosya → `bozuk` | aynı |
| YK-4 | Sağlam dosya + yanlış parola / yanlış kurtarma anahtarı / başka bilgisayarın anahtarı → `null`; bozuk dosya + doğru anahtar → `bozuk` (iki ayrı sonuç) | aynı |
| YK-5 | Aynı içerik iki kez yazılınca dosyaların başlıktan sonraki baytları farklı; iki dosyada ortak 32 baytlık dizi yok | aynı |
| YK-6 | Başlık anahtarsız okunur; içinde yalnız G7'nin alanları vardır (kapalı alan listesi); bilinmeyen ek alan → `bozuk` | aynı |
| YK-7 | Başlıkta 2 GB bellek isteyen scrypt değeri, 4 GB başlık uzunluğu, 4 GB çerçeve uzunluğu → ayırma yapılmadan ret | aynı |
| YK-8 | 512 MB içerik yazma ve okumada süreç belleği (RSS) artışı 150 MB'ın altında; yazma sırasında olay döngüsü 50 ms'den uzun tutulmaz | aynı |
| YK-9 | Hedefte dosya varsa üstüne yazılmaz; `icerik` hata verirse yarım dosya kalmaz | aynı |

## P4 — Yedek alma ve geri yükleme (Opus 5.5, efor `high`; P1 – P3 kabulünden sonra)

**Dosyalar:** `apps/desktop/src/cekirdek/yedek/al.ts` (yeni) · `apps/desktop/src/cekirdek/yedek/geri-yukle.ts` (yeni) ·
`apps/desktop/src/cekirdek/arka-uc.ts` · `apps/desktop/src/ana/giris.ts` (yalnız program sürümünün geçirilmesi) ·
`apps/desktop/tests/yedek-al.test.ts` (yeni) · `apps/desktop/tests/yedek-geri-yukle.test.ts` (yeni) ·
`apps/desktop/tests/fikstur/yedek/kesilen-geri-yukleme.ts` (yeni) · `apps/desktop/tests/arka-uc.test.ts` · `teknik-mimari.md`

**Adımlar**

- [ ] 1. `al.ts` ve testi: G8 – G12. `bilgi` girdisi `{ s: 1, sirlar, kilit }` taşır (G5). Hedefteki kendi bayat `.yazim` dosyaları
  yedek başlarken silinir; başka dosyaya dokunulmaz.
- [ ] 2. `arka-uc.ts`: `yedekAl`; `durdur()` zamanlayıcıdan sonra süren yedeği bekler.
- [ ] 3. `geri-yukle.ts`: G13 – G16. İlk geçiş bitince çalışan ya da yetim kalmış küme durdurulur, sonra kurulum başlar. Yeni `kilit.json` Windows kopyasını bu
  bilgisayarın deposuyla taşır, sayaç sıfırdır. `EPERM` ve `EBUSY` 10 sn boyunca yeniden denenir.
- [ ] 4. `arkaUcuBaslat`: ilk adım `yarimKalaniTamamla` (nöbetçi ve sırlardan ÖNCE; yan klasörde yetim kalmış kümeyi durdurup öyle
  siler), `arka-uc-hazir`dan sonra `eskiVeriyiSil`;
  `durdur()` silmenin bitmesini bekler.
- [ ] 5. Öldürme testi: çocuk süreç geri yüklemeyi koşar, `adimda` ile her adımın önünde ve arkasında öldürülür. Sonra gerçek
  `arkaUcuBaslat` açılır.
- [ ] 6. `teknik-mimari.md`: §21.4'e kilit dosyası sürüm 2 ve üç kopya; yeni §21.17 "Yedek çekirdeği" (biçim, sıra, yer değiştirme,
  hata adları, bilinen sınırlar); §21.2'ye `geri-yukleme` klasörü; §21.3'e açılışın yeni ilk adımı.

**Kabul ölçütü**

| No | Ölçüt | Komut → beklenen |
| --- | --- | --- |
| YY-1 | Tohumlu arka uçta sekiz kovaya dosya yüklenir, yedek alınır, boş bir köke geri yüklenir: kopya açılmadan önce bütün tabloların satır sayısı ve içerik özeti ile her dosyanın baytı birebir; kopyada `arkaUcuBaslat` olağan açılır | `npx vitest run tests/yedek-al.test.ts tests/yedek-geri-yukle.test.ts` → geçti |
| YY-2 | Yedek sürerken bir evrak silinir, biri yenilenir, yeni biri yüklenir: kullanıcı işlemlerinde hata 0; geri yüklenen kopyada dökümdeki her kaydın dosyası var; asıl kökte silinen dosya yedekten sonra diskte yok | aynı; bekletme kapalıyken kırmızı |
| YY-3 | Yedek sırasında ve sonrasında veri kökünde, hedefte ve sistemin geçici klasöründe `PGDMP` imzası ve örnek öğrenci adı taşıyan yeni dosya 0 (`pg` ve `dosyalar` hariç) | aynı |
| YY-4 | Hedef yok → `hedef-yok`; asıl hedef sağlam, ikinci hedef yok → `tamam: true` + bir `kopyaHatalari`; hedef klasörü Türkçe karakterli ve boşluklu → çalışır; aynı anda ikinci çağrı `mesgul`; parolası belirlenmemiş program `parola-yok`; döküm aracı düşer → `dokum`; `ENOSPC` → `yer-yok` (hata eşlemesi birim testiyle). Hata verenlerin hiçbirinde hedefte dosya ya da `.yazim` kalmaz | aynı |
| YY-5 | Yazılan dosya kalıcı ad almadan önce bozulursa → `dogrulama`, kalıcı adlı dosya yok | aynı |
| YY-6 | Program kilitliyken yedek alınır; `durdur()` süren yedeği bekler, sonra süreç kalmaz | `npx vitest run tests/arka-uc.test.ts` → geçti |
| GY-1 | Parolayla geri yüklenen kopyada yedeğin parolası ve kurtarma anahtarı çalışır (kilit açılır, sırlar emanetten kurtarılır) ve yeni yedek alınabilir; kurtarma anahtarıyla açınca da aynı | `npx vitest run tests/yedek-geri-yukle.test.ts` → geçti |
| GY-2 | Yedekten sonra parola değişmiş kökte `bu-bilgisayar` anahtarıyla geri yükleme: veri eskiye döner, BUGÜNKÜ parola geçerli, `kilit.json` ve `sirlar.bin` baytı baytına aynı | aynı |
| GY-3 | Kurtarma anahtarı yenilendikten sonra alınan yedeği eski kurtarma anahtarı açmaz (`anahtar-yanlis`), yenisi açar | aynı |
| GY-4 | Bozuk, kesik, yanlış anahtarlı, uygunsuz girdi adlı (`dosya/../pg`, bilinmeyen kova, büyük harfli kimlik), eksik dökümlü dosya: doğru hata adı ve veri kökünün dosya listesi, boyutları ve değişme zamanları AYNI (`gunluk` hariç) | aynı |
| GY-5 | Son migration'ı programınkinden yeni yedek → `surum-yeni`, kök değişmez; son iki migration'ı eksik programla alınmış yedek → yüklenir, 2 migration uygulanır | aynı |
| GY-6 | **Öldürme:** her adımın önünde ve arkasında öldürülen süreçten sonra `arkaUcuBaslat` açılır; veri ya bütünüyle eski ya bütünüyle yeni (veritabanı, dosyalar, sırlar ve kilit birlikte); açılıştan sonra `geri-yukleme` klasörü ve yetim süreç yok. Denenen adım sayısı rapora yazılır | aynı |
| GY-7 | Yeni veriyle açılış düşerse `geri-yukleme\eski` durur; ikinci bir geri yükleme onu yine korur ve tamamlanır | aynı |
| GY-8 | `pg_control` dosyası bozulmuş (açılmayan) kökte geri yükleme çalışır | aynı |
| GY-9 | Günlükte yol, parola, anahtar, sır, kişi ve okul adı yok; günlük satırları tanılama ayıklamasından anlamlı geçer (`neden`, `hata`, `asama` okunur) | aynı |
| GY-10 | Ölçüm: bugünkü veri + 2 GB uydurma dosyayla yedek ve geri yükleme süresi ve dosya boyutu rapora yazılır; yedek en çok 60 sn, geri yükleme en çok 120 sn. Dosyalar koşu sonunda silinir | scratchpad betiği → iki süre sınırın altında |

---

## Review Focus (gözden geçirme odağı)

1. **Yedek alınırken okul çalışmaya devam eder** (evrak yenilenir, silinir). Beklenen: kimse hata görmez, yedek kendi içinde
   tutarlıdır. → YY-2, YD-7
2. **Yedek diski ortada dolar ya da USB bellek çekilir.** Beklenen: yarım dosya "yedek" gibi görünmez, anlaşılır hata döner, sonraki
   yedek çalışır. → YY-4, YY-5, YK-9
3. **Geri yüklenen kopya bir kez daha yedeklenir ve ondan da geri dönülür.** Beklenen: ikinci nesilde hiçbir şey eksilmez. → YD-3,
   GY-1
4. **Geri yükleme yarıda kesilir, kullanıcı hemen yeniden dener.** Beklenen: ilk denemenin artığı ikinciyi bozmaz, ilk eski veri
   kaybolmaz. → GY-6, GY-7
5. **Dosya kötü niyetle hazırlanmıştır.** Beklenen: anahtar doğrulanmadan içerik işlenmez, bellek şişmez, veri kökü dışına hiçbir
   şey yazılmaz. → YK-7, GY-4. Bilinen sınır: kullanıcıyı, parolasını da verdiği sahte bir yedeği yüklemeye ikna eden kişi o
   dosyaya istediği veriyi koyabilir; buna karşı önlem Y8-4 ekranındaki uyarıdır.

## Lider adımları

1. Onaydan sonra karar karta ve plana yazılır; P1, P2, P3 açılır, `get_session` ile model ve efor doğrulanır.
2. Her paket: `git diff` okuması, dosya listesi denetimi, kabul tablosunun liderce yeniden koşulması. Kapsayıcının şifreleme
   kısmını lider satır satır okur. P4, P1 – P3 kabulünden sonra açılır.
3. Liderin kendi denemeleri (işçi testinden ayrı): elle bozulmuş beş yedek dosyası; yer değiştirmenin ortasında gerçek
   Electron sürecinin öldürülmesi; alınan yedeğin içinde tohumdaki ad, telefon ve parola için bayt araması.
4. Tam kapılar (işçiler boştayken): masaüstü `typecheck`, `lint`, `vitest`, `e2e`, `duman` · gömülü pgTAP 116 / 4 957 ·
   `node arac/yedek-parite.ts` fark 0 · satır atıf üç kip 0. Web ağacı değişmediği için web kapılarından yalnız bekçiler koşar.
5. `graphify update .` · "Koşu kaydı" · Y8-1 kartının DURUM satırı · hafıza · 5 satırlık özet → kullanıcı onayıyla tek yerel
   commit (push Y8-7'ye dek yok).

Sanal makine turu bu koşuda yoktur; paketli programda yedek ve geri yükleme Y8-6 ve Y8-10 turlarında ölçülür.

## Kapsam dışı

- Ekran, köprü kanalı, zamanlama, saklama, hedef klasör seçimi, işlem kaydı, zorunlu yedek (Y8-3).
- Geri yükleme sihirbazı, "bu kopyayı kapat", eski veriye dönme düğmesi, `geri-yukleniyor` aşaması (Y8-4).
- Parola ve kurtarma anahtarı birlikte kaybolursa kurtarma yolu YOKTUR; bu, şifrelemenin amacıdır ve ekranda söylenecektir (Y8-4).

---

## Koşu kaydı

- **2026-12-17 — Onay ve açılış.** Üç işçi oturumu açıldı; modelleri `claude-opus-5-5`, eforları `high` (`get_session` ile
  doğrulandı): P1 `local_b17cfee5-4ca5-4304-aa34-9283933afdd2` · P2 `local_444d402e-96e2-4ad3-b24f-f8006bfdc27d` ·
  P3 `local_a354a7cf-135b-499a-9e65-18e912c9c61c`. P4 üçünün kabulünden sonra açılır.
- **P1 ve P3 KABUL (2026-12-17, geri gönderim 0).** Lider iki paketin kodunu ve testlerini okudu, ölçütleri kendisi koştu:
  P1 + P3 + P2'nin anahtar testi birlikte 10 dosya / 172 test geçti; `yedek-parite.ts` → `fark=0 dosya=116 kirilan=0
  toplam=4957`, çıkış 0 (64 sn); satır atıf üç kipte 0. Bekletilen silmenin araya giren yeni dosyayı silemeyeceği koddan
  doğrulandı: silinen kaydın numarası bir daha kullanılmaz. P3'ün okuyucusu doğrulanmamış hiçbir baytı dışarı vermiyor.
  P4'e not: `pg_restore` akışı sonuna dek okumadan bitebilir; `dokum` girdisinin kalanı geri yükleyicide tüketilmelidir.
- **P2 geri gönderim 1 (2026-12-17).** Lider okumasında bulundu: parola değişimi sürerken kurtarma anahtarı yenilemesi
  onaylanırsa eski yedek sarımları geri yazılıyor; yeni kurtarma anahtarı sonraki yedekleri açamaz. Aynı oturuma kırmızı
  test şartıyla geri gönderildi.
- **P2 KABUL (2026-12-17, geri gönderim 1).** Çakışma düzeltildi: uzun sarım bitince kayıttaki yedek kopyaları değiştiyse
  yazılmaz, işlem `durum` döner; kırmızı test "sarım sürerken" anını yakaladı. Lider koşusu: `typecheck` ve `lint` temiz,
  13 dosya / 278 test geçti, `npx playwright test kilit ilk-acilis` 25 / 25 (6,9 dk), kalan süreç 0. Parola sarımı
  Electron'da ortanca 1 138 ms.
- **P4 brief'ine lider notları:** `surum` girdisi isteğe bağlıdır (`pdf-programlari.test.ts` de `arkaUcuBaslat` çağırır,
  listede değildir); `giris.ts` gerçek sürümü geçirir · `pg_restore` erken biterse okuyucu `dokum` girdisinin sonuna dek
  ilerler · `parca.veri` okuyucunun tamponuna bakan dilimdir · `yedekAl` ağ geçidinin dosya deposu nesnesini kullanır ·
  `hazir.json`dan önce `yeni` altındaki her dosya diske indirilir; işaret katı okunur · yan klasörde yetim kalan küme
  klasör silinmeden durdurulur · `yedekVerisi()` `null` ve durum `parola-yok` değilse sonuç `bilinmeyen`.
- **P4 açıldı (2026-12-17):** `local_17bb602a-ba76-451f-aca8-0bec61cfec79`.
- **P4 geri gönderim 1 (2026-12-17).** Lider kodu ve testleri okudu; işçi raporu: YY-1 … YY-6 ve GY-1 … GY-10 geçti, kesilme
  denemesi 30 adım, yedek 5,4 sn, geri yükleme 19,3 sn (2 GB). İki kusur: (1) hazır işareti yazıldıktan sonra takas düşerse
  sonuç "olmadı" dönüyor, oysa sonraki açılış geri yüklemeyi tamamlıyor; (2) doğrulanmış yedeğin son ada taşınması Windows'un
  kısa süreli dosya kilidinde yinelenmiyor, yedek siliniyor. Kabul edilen sapmalar: YY-3 kalıbı "Ad Soyad" (kısa ad şifreli
  baytlarda rastlantıyla geçebiliyor; lider bayt araması ayrıca koşar) · `yedekAl`a isteğe bağlı `simdi` · `bicim-yeni` →
  `surum-yeni` · aynı adlı dosya → `bilinmeyen`.
- **Y8-4'e devir:** geri yüklemeden önce boş yer denetimi (küme kurulurken disk dolarsa hata adı `kurulamadi`dir) ·
  `hazir.json` okunamazsa hem açılış hem geri yükleme durur; "eskiye dön" yolu bu durumu da kapsamalı.
- **Lider denemeleri (2026-12-17; gerçek Electron 45.7.0 ve Windows koruma deposu, scratchpad betiği):** elle bozulmuş altı dosya
  (imza, başlık, son bayt, bir bayt kısa, yeri değişmiş parça, sona ek) → altısı da `bozuk`, kök değişmedi · Electron süreci
  `once:hazir`, `takas:pg:yeni` (kökte `pg` yokken) ve `takas:kilit.json:yeni` anlarında öldürüldü, ardından gerçek program
  açıldı: üçünde `DUMAN_OK`; birincisinde veri bütünüyle eski, öbür ikisinde bütünüyle yeni, kilit açıldı, `geri-yukleme`
  klasörü kalmadı, kalan süreç 0 · bayt araması (6 ad-soyad kalıbı, 31 telefon, 4 e-posta, 4 sabit, parola, kurtarma
  anahtarı) → yedekte 0 eşleşme.
- **P4 KABUL (2026-12-17, geri gönderim 1).** Hazır işaretinden sonraki hata artık `tamam: true` ve `geri-yukleme-ertelendi`
  uyarısı verir; son ada taşıma 10 saniye yinelenir (`al.ts` `yinele`, tek yerde). Her iki düzeltmenin kırmızı testi görüldü.
- **Tam kapılar (lider, 2026-12-17):** masaüstü `typecheck` ve `lint` temiz · vitest 85 dosya / 1 473 test (13,9 dk) · e2e
  171 / 171 (32,6 dk) · `DUMAN_OK` · gömülü pgTAP 116 / 4 957, başarısız 0 · `yedek-parite.ts` fark 0, 116 / 4 957 · web
  bekçileri 30 dosya / 616 test · satır atıf üç kip 0 · kalan süreç 0. Eşlik aracı da `ILKADIM_VERI` ister.
- **Liderin yeniden ölçmediği tek madde GY-10'dur** (2 GB süresi; işçi ölçümü: yedek 5,4 sn, geri yükleme 19,3 sn).
