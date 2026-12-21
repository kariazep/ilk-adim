# Y8-3 — Yedeğin günlük kullanımı

> **DURUM:** ONAYLI 2026-12-17 (üç sapma dahil; K-Y8-20 = (b) 30 günde bir). KAPANDI 2026-12-17 (commit onayı: kullanıcı
> "commit at"); dört paket kabul, kapılar yeşil.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.

**Goal:** Y8-2'nin çekirdeği her gün kendiliğinden çalışır: program kapanırken ve gerektiğinde gün içinde yedek alır, bir kopyasını
kullanıcının seçtiği klasöre (Google Drive) koyar, eskileri siler, geri alınamaz işlerden önce yedeği zorunlu tutar ve bir şey
ters giderse bunu ekranda söyler.

**Architecture:** Karar veren tek yer çekirdekteki yedek yöneticisidir (`yedek/yonetici.ts`): ne zaman yedek gerektiğini, kopyayı,
saklamayı ve uyarıyı o bilir. Ana süreç yalnız kapanış sırasını ve köprüyü kurar; arayüz yalnız gösterir ve ister. Yedeğin ayarı ve
son durumu veri kökündeki `yedek.json` dosyasındadır; yedeğin içine girmez.

**Spec:** tasarım `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §6 madde 11, K-YW-9 · aşama planı
`docs/superpowers/plans/2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md` (K-Y8-2, K-Y8-6, K-Y8-9, K-Y8-12, Review Focus 1) ·
önceki kart `y8-2-yedek-cekirdegi.md`.

## Kanıt (lider ölçümü, 2026-12-17, HEAD `34c24526`)

Ölçüm gerçek Electron 45 ve gömülü PostgreSQL ile, tohumlu kökte koşuldu; betik depoya girmedi.

| Soru | Sonuç |
|---|---|
| "Veri değişti mi?" nasıl anlaşılır | Veritabanının işlem numarası (`pg_snapshot_xmax(pg_current_snapshot())`) yalnız YAZMADA artar. Üç turda ölçüldü: yeniden başlatma, üç REST okuması ve tam yedek sonrası aynı (1067, 1069); her yazma ve geri alınan yazma hemen +1. Okuması yaklaşık 60 ms |
| Yanlış alarm var mı | İlk kurulumdan sonraki dakikada PostgreSQL'in kendi bakımı numarayı 1041'den 1065'e taşıdı. Sonucu yalnız fazladan bir yedektir; kaçırılan değişiklik yoktur |
| Gece işleri | Günün ilk açılışında `cron.job_run_details` satırı yazar, yani numarayı artırır. Yedek kararı onlardan ÖNCE verilmelidir |
| **Y8-2'de kalan kusur** | `yedek/al.ts` başlığın `goc` alanına programın son migration'ını yazar (`sonGocSurumu`). Migration'dan ÖNCE alınan yedekte veritabanı daha eskidir; K-Y8-12'nin "önceki sürümü kur, yedekten dön" yolunda eski program bu yedeği `surum-yeni` diye REDDEDER. Bu koşuda düzelir (G9) |
| Süren yedek ve kapanış | `arka-uc.ts` `durdur()` süren yedeği sonuna dek bekler; yedeği bırakma yolu yok. "Yedeklemeden kapat" için gerekli (G6) |
| Kapanış yolu | `giris.ts`: son pencere kapanır → `app.quit()` → `before-quit` arka ucu durdurur. Testlerin `kapat()` yardımcısı doğrudan `app.quit()` kullanır, pencerenin `close` olayını tetiklemez |
| Kaydedilmemiş değişiklik | `will-prevent-unload` kutusu sayfa bırakılırken sorar (`kopruler/kapatma-onayi.ts`); kullanıcı "Sayfada kal" derse gezinti iptal olur |
| Hazır kalıp | `kilitle()` ikincil pencereleri kapatıp ana pencereyi kapı sayfasına getirir; imha şeridi ve kartı (`imha-bildirimi.tsx`, `imha-karti.tsx`) uyarı, erteleme ve köprü düzenini verir |
| Parola yokken | `yedekVerisi()` `null` döner; parola belirlenmeden yedek alınamaz |
| Tabanlar (Y8-2) | Masaüstü vitest 85 dosya / 1 473 · e2e 171 · web vitest 396 / 7 262 · gömülü pgTAP 116 / 4 957 · migration 293 · köprü kanalı 21 · Yardım konusu 52 · ayar sayfası 8 |

## Kullanıcı kararı

- **K-Y8-20 = (b), 30 günde bir (2026-12-17).** Yedek klasörü seçilmezse ne sıklıkla hatırlatılsın? Klasör seçimi ilk kurulumun son adımıdır ve "Şimdilik geç"
  denebilir; o zaman yedekler yalnız okul bilgisayarında kalır, disk bozulursa veriyle birlikte gider.
  (a) **7 günde bir** (önerilen): Genel üst şeritte uyarı, "Klasör seç" ve "7 gün sonra hatırlat". (b) 30 günde bir: imha
  hatırlatmasıyla aynı aralık; bir ay boyunca tek kopyayla çalışma riski.

Onay ayrıca kartın tamamını, aşağıdaki lider kararlarını ve plandan üç sapmayı kapsar:

- **Sapma 1 — Günlük yedek yalnız veri değiştiyse alınır.** Plan "açıkken günde bir" der. Aynı veriyi yeniden yedeklemek yalnız
  Drive'a boşuna yükleme yapar. Uyarı bu yüzden "kaç gündür yedek yok"a değil, başarısız denemeye bakar.
- **Sapma 2 — Dört paket.** Plan üç yazıyordu; pencere testleri ve belge ayrı pakettir, çünkü öbür üçünün bitmesini bekler.
- **Sapma 3 — Dosya adları.** Plandaki `yedek/zamanlama.ts` yerine `yedek/yonetici.ts` ve `yedek/ayar.ts`.

## Lider kararları

**Ne zaman**

- **G1 — Değişiklik izi.** Her günlük havuz yedeği (G7) iki değer saklar: yedekten hemen önceki işlem numarası ve yedek anahtarının iki
  sarımının SHA-256 özeti. Bugünkü değerlerden biri farklıysa "değişti" sayılır. İkincisi sayesinde parola ya da kurtarma anahtarı
  değişince de yeni yedek alınır. O anda bitmemiş işlem varsa (`xmin` ≠ `xmax`) iz boş yazılır; boş iz her zaman "değişti"dir.
- **G2 — Yedeğin kendi işlem kaydı izi bozmaz.** Kayıt satırı yazılırken kullandığı işlem numarası okunur; yedek öncesi numarayla aynıysa
  iz bir artırılır, değilse (yedek sürerken başkası yazmıştır) olduğu gibi kalır ve sonraki denetim "değişti" der.
- **G3 — Denetim turu** arka uç hazır olunca (yetim temizliğinden sonra, gece işlerinin ilk turundan ÖNCE) ve sonra 15 dakikada bir koşar.
  İlk turda değişiklik varsa yedek alınır (kaçırılan kapanış yedeğinin telafisi budur). Sonraki turlarda değişiklik varsa ve o İstanbul
  gününde günlük havuz yedeği yoksa alınır. Program kilitliyken de çalışır. Parola belirlenmemiş ya da kilit dosyası bozuksa tur hiçbir
  şey yapmaz.
- **G4 — Kapanış.** Ana pencere kapatılınca: yedek gerekmiyorsa program bugünkü gibi kapanır, ekran çıkmaz. Gerekiyorsa ana pencere kapı
  sayfasına gider (kaydedilmemiş değişiklik sorusu önce çıkar; "Sayfada kal" kapanışı iptal eder), program kilitlenir, "Yedek
  alınıyor" ekranı adımı gösterir ve bitince program kapanır. Yedek alınamazsa ekran nedeni söyler: "Yeniden dene" ya da
  "Yedeklemeden kapat". Yalnız klasör kopyası tutmadıysa program kapanır; uyarı sonraki açılışın işidir.
- **G5 — Yedek alınmayan kapanışlar:** Windows oturumu kapanırken, beklenmeyen hatada, `--duman` koşusunda ve `app.quit()` ile gelen
  kapanışta. Kaçan yedeği G3'ün ilk turu tamamlar.
- **G6 — Süren yedek bırakılabilir** (`AbortSignal`): parça, dosya, doğrulama ve kopya döngülerinde bakılır; yarım `.yazim` silinir, sonuç
  `iptal` olur. `durdur()` artık süren yedeği beklemez, bırakır ve bıraktığının bitmesini bekler (Y8-2 YY-6'nın beklentisi değişir).

**Ne saklanır**

- **G7 — İki havuz.** Günlük havuz: `gunluk`, `kapanis`, `elle`, `kopya-kapat`. İşlem öncesi havuz: `guncelleme`, `goc`, `imha`,
  `geri-yukleme`. İşlem öncesi yedek yalnız bilgisayarda durur, klasöre kopyalanmaz, G1'in izini ve "bugün yedek var" bilgisini
  DEĞİŞTİRMEZ (işlem yarım kalırsa kapanış yedeği yine alınır).
- **G8 — Saklama (K-Y8-2).** Bilgisayar: son 7 farklı günün son yedeği + son 3 işlem öncesi yedek. Klasör: son 3 farklı günün son
  yedeği + bu haftadan (pazartesi başlar) önceki 4 haftanın her birinin son yedeği; en çok 7 dosya. 35 günden eski yedek iki yerde
  de silinir. En yeni yedek hiçbir durumda silinmez. Silme yalnız yeni bir yedek doğrulandıktan sonra ve yalnız programın adlandırma
  kalıbına uyan, başlığındaki kurulum kimliği bu kopyaya ait dosyada yapılır. Başka kurulumun yedeği, okunamayan dosya, yabancı dosya
  ve bugünden ileri tarihli yedek olduğu gibi kalır: yanlışlıkla aynı klasörü seçen boş bir kurulum okulun yedeklerini silemez.
- **G9 — Migration öncesi yedek.** Kurulu kümede bekleyen migration varsa uygulanmadan önce `goc` yedeği alınır; başlığına VERİTABANININ son
  migration'ı yazılır. Alınamazsa hiçbir migration koşmaz, açılış hata ekranı `yedek` nedeniyle çıkar. Parola belirlenmemişse yedek
  atlanır (anahtar yoktur). Migration hata verip program yeniden açılırsa yeni yedek ALINMAZ: ilk yedek `yedek.json`da durur ve
  program başarıyla açılınca kayıttan düşer. Yoksa üç deneme en değerli ilk yedeği saklama dışına iterdi.
- **G10 — İmha öncesi yedek (K-Y7-8).** `imha.onayla` önce `imha` yedeği alır; alınamazsa `{ tamam: false, hata: 'yedek-alinamadi' }`
  döner ve tek kayıt silinmez.
- **G11 — Yer.** Yerel yedekler `<veri kökü>\yedekler`, ayar `<veri kökü>\yedek.json`. Geri yükleme ikisine dokunmaz. Yeni bilgisayarda
  `yedek.json` olmadığı için klasör yeniden sorulur: geri yüklenen kopya klasör açıkça seçilmeden kendiliğinden klasöre yazmaz.

**Klasör**

- **G12 — Seçim** Windows'un klasör penceresiyle ana süreçte yapılır; yol arayüzden gelmez. Var olan, veri kökünün içinde ya da üstünde
  olmayan, deneme dosyası yazılıp silinebilen klasör kabul edilir. Seçilince son yerel yedek hemen kopyalanır. Klasör değişirse eski
  klasördeki dosyalara dokunulmaz.
- **G13 — Kopya tutmazsa** her turda yeniden denenir (Google Drive sürücüsü açılıştan birkaç dakika sonra gelebilir); yeni yedek alınmaz,
  son yerel yedek kopyalanır. Kopya da geri okunup doğrulanır.
- **G14 — Uyarılar** (öncelik sırasıyla tek şerit): `yedek-alinamadi` (son deneme başarısız) · `klasore-yazilamiyor` (son kopya
  başarısız ve son başarılı kopya, yoksa seçim, 3 günden eski) · `klasor-yok` (klasör seçilmemiş ve son ertelemeden
  30 gün geçmiş, K-Y8-20 (b); düğme "30 gün sonra hatırlat").
- **G15 — Program Google Drive'ın yüklemesini göremez.** Hiçbir metin "Drive'a yüklendi" demez; "klasöre kopyalandı" denir. Yedekleme
  sayfası ve kapanış ekranı, yüklemenin sürdüğünü ve bilgisayarın bir süre açık kalması gerektiğini söyler.

**Arayüz ve kayıt**

- **G16 — Ayarlar → Okul → Yedekleme** (`/settings/okul/yedekleme`): son yedek, klasör, "Şimdi yedekle", "Klasör seç" / "Klasörü
  değiştir", kaç yedek saklandığı. Yeni grup açılmaz; eski adresi olmayan ilk sayfadır, `eskiRota` isteğe bağlı olur. Yardım
  Merkezi'ne bir konu eklenir.
- **G17 — "Kurtarma anahtarını yenile"** Hesabım → "Uygulama kilidi" kartındadır: parola sorulur, yeni anahtar bir kez gösterilir, yazıldığı
  onaylanınca geçerli olur. Ekran, eski yedeklerin eski anahtarla açılacağını söyler. Parola değiştirme alanı, parola başkasının
  eline geçtiyse kurtarma anahtarını da yenilemeyi önerir (K-Y8-6).
- **G18 — İşlem kaydı:** `backup.created` (fark: neden, bayt, kopya durumu), `backup.folder_changed` (yol YAZILMAZ),
  `backup.recovery_key_renewed`. Kendiliğinden alınan yedekte aktör boştur ("Sistem"), elle ve imha yedeğinde sahibidir. `goc` yedeğinin
  kaydı program açıldıktan sonra yazılır. Kayıt yazılamazsa yedek yine başarılıdır.

## Arayüzler (önceden sabit)

### A1 — Köprü sözleşmesi (P2'nin İLK adımı; `packages/shared/src/masaustu-kopru.d.ts`)

```ts
export type YedekAdimi = 'dokum' | 'dosyalar' | 'dogrulama' | 'kopya';
export type YedekAlmaHatasi = 'yer-yok' | 'klasor-yok' | 'dogrulama' | 'iptal' | 'bilinmeyen';
export type YedekUyarisi = 'yedek-alinamadi' | 'klasore-yazilamiyor' | 'klasor-yok';
export interface YedekDurumu {
  hedef: string | null;                              // seçilen klasörün yolu
  sonYedek: { tarih: string; bayt: number } | null;  // günlük havuz; ISO tarih
  sonKopya: string | null;                           // klasöre son başarılı kopyanın tarihi
  kopyaBekliyor: boolean;                            // klasör seçili, son yedek orada değil
  suren: YedekAdimi | null;
  uyari: YedekUyarisi | null;
  sonHata: YedekAlmaHatasi | null;
}
export type YedekAlmaSonucu =
  | { tamam: true; kopya: 'tamam' | 'olmadi' | 'klasor-secilmedi' }
  | { tamam: false; hata: YedekAlmaHatasi };
export type YedekKlasoruSonucu =
  | { durum: 'secildi' }
  | { durum: 'vazgecildi' }
  | { durum: 'hata'; neden: 'yazilamiyor' | 'uygun-degil' | 'bilinmeyen' };   // uygun-degil: veri kökünün içi ya da üstü

// AcilisDurumu'na iki aşama:
  | { asama: 'yedek-klasoru' }                                               // parola var, klasör kararı verilmemiş
  | { asama: 'kapaniyor'; adim: YedekAdimi | null; hata: YedekAlmaHatasi | null }  // hata doluysa yedek durmuştur
// AcilisHataNedeni'ne: 'yedek'      ImhaOnaySonucu'nun hata alanına: 'yedek-alinamadi'

// IlkadimKoprusu'na sekiz üye (kanal 21 → 29):
  yedekDurumu(): Promise<YedekDurumu | null>;        // kilit açık değilken null
  yedekAl(): Promise<YedekAlmaSonucu>;               // "Şimdi yedekle" (neden: elle)
  yedekKlasoruSec(): Promise<YedekKlasoruSonucu>;
  yedekKlasorunuErtele(): Promise<boolean>;          // "Şimdilik geç" ve "30 gün sonra hatırlat"
  yedeklemedenKapat(): Promise<void>;                // yalnız `kapaniyor` aşamasında
  kapanisYedeginiYenile(): Promise<void>;            // yalnız `kapaniyor` aşamasında, hata varken
  kurtarmaYenilemeHazirla(parola: string): Promise<ParolaHazirlamaSonucu>;
  kurtarmaYenilemeOnayla(): Promise<boolean>;
```

### A2 — Çekirdek (P1 yazar; P2 kullanır)

```ts
// yollar.ts: yedeklerDizini = <veriKoku>\yedekler · yedekAyari = <veriKoku>\yedek.json
// yedek/saklama.ts — saf
export function silinecekler(g: {
  dosyalar: ReadonlyArray<{ ad: string; neden: YedekNedeni; an: Date }>;
  yer: 'bilgisayar' | 'klasor';
  simdi: Date;
}): string[];
// yedek/yonetici.ts — hiçbir işlevi hata fırlatmaz
export interface YedekYoneticisi {
  durum(): YedekDurumu;
  klasorSorulacakMi(): boolean;                      // klasör de erteleme de yok
  al(neden: YedekNedeni): Promise<YedekAlmaSonucu>;  // sürenin bitmesini bekler, sonra alır
  kapanistaGerekliMi(): Promise<boolean>;
  kapanis(): Promise<YedekAlmaSonucu>;               // yedek ya da yalnız eksik kopya
  iptalEt(): void;
  klasorSec(yol: string): Promise<YedekKlasoruSonucu>;
  ertele(): boolean;
  kurtarmaYenilendi(): Promise<void>;                // işlem kaydı + beklenmeden yeni yedek
  durdur(): Promise<void>;
}
// arka-uc.ts: ArkaUc.yedekAl KALKAR; yerine `readonly yedek: YedekYoneticisi`
// al.ts: yedekAl girdisine `goc?: string` ve `iptal?: AbortSignal`; YedekHatasi'na 'iptal'; tek kopyayı yazıp doğrulayan işlev dışa açılır
// goc.ts: veritabaniniHazirla girdisine `gocOncesi?: (b: { postgres: PostgresDenetcisi; surum: string }) => Promise<void>`
```

`YedekHatasi` → `YedekAlmaHatasi`: `hedef-yok` → `klasor-yok`; `parola-yok`, `mesgul`, `dokum` → `bilinmeyen`; öbürleri aynı ad.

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
  Test yalnız kendi geçici klasörünü yedek klasörü seçer; gerçek Google Drive klasörüne yazılmaz.
- Önce test: her davranış önce KIRMIZI görülür, sonra geçirilir; rapor kırmızı çıktıyı senaryo başına özetler. Testi geçirmek için
  beklenti gevşetme, test atlama, zaman aşımı büyütme YOK.
- Anahtar, parola, sır, kurtarma anahtarı, kişi ve okul adı, dosya ve klasör yolu günlüğe, hata iletisine, test çıktısına ve rapora
  YAZILMAZ. Seçilen klasörün yolu yalnız `yedek.json`da ve Yedekleme sayfasında görünür.
- Arayüz metni koda gömülmez (`messages.ts`), sade ve jargonsuz Türkçedir; ekranda ham `<button>` / `<input>` yoktur; ham renk ve
  rastgele ölçü yoktur. Ana süreç metinleri `src/mesajlar/ana.ts`dedir.
- Yoruma ve test başlığına satır numarası yazılmaz. Depo kökünden `node .claude/araclar/satir-atif-tara.js --ozet`,
  `--basliklar --ozet`, `--belgeler --ozet` → `"isaretsiz":0`. Test kimlikleri `YG-1` biçimindedir.
- Yalnız kendi başlattığın süreçleri kapat; sonda sana ait `electron.exe`, `postgres.exe`, `postgrest.exe`, `pg_dump.exe` kalmadığını
  ve geçici klasörlerinin silindiğini göster.
- Bitince ilgili klasörde tür denetimi (`apps/desktop`: `npm run typecheck`; `apps/web`: `npx tsc --noEmit`), `npm run lint`, hedefli
  `npx vitest run <dosya>`. Tür denetimi başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Rapor: değişen dosyaların tam listesi · kabul tablosunun her satırı için komut + çıktı özeti · kırmızı kanıtı · karttan sapma ·
  kapsam dışı bulgular.

## Sıra

1. Dört oturum birlikte açılır. P2 önce A1'i yazar ve lidere "A1 hazır" der; lider P1 ve P3'e iletir. P1 o ana dek `saklama.ts`,
   `ayar.ts` ve `al.ts` işini, P3 metinleri ve ekran taslağını yapar.
2. P1 önce A2'nin tiplerini yazar ve "A2 hazır" der; P2 köprüyü ve kapanışı ona bağlar.
3. **P4 okur, "okudum" der ve DURUR.** P1 – P3 lider denetiminden geçip lider `apps/web` içinde `npm run build` koşunca `SendMessage`
   ile başlatılır.
4. Pencere testi (e2e) yalnız P4'tedir; P2 kendi denemesini tek dosyayla (`kilit.spec.ts`) yapabilir.
5. `teknik-mimari.md` sırayla iki pakete girer: önce P1 (yalnız §7.2c'nin "Katalog:" satırı), P1 kabul edildikten sonra P4 (§21). Aynı
   anda iki oturum dokunmaz.

---

## P1 — Yedek yöneticisi, saklama, zorunlu yedek (Opus 5.5, efor `high`)

**Dosyalar.** Yeni: `apps/desktop/src/cekirdek/yedek/{ayar,saklama,yonetici}.ts` ·
`apps/desktop/tests/{yedek-ayar,yedek-saklama,yedek-yonetici}.test.ts`. Değişen: `apps/desktop/src/cekirdek/`
`{arka-uc,goc,yollar}.ts`, `yedek/al.ts` · `apps/desktop/tests/{arka-uc,yedek-al,goc-kurtarma,yollar,zamanlayici-bekcisi}.test.ts` ·
`packages/shared/src/audit-actions.ts` · `apps/web/src/features/audit/etiketler.ts` ·
`apps/web/tests/shared/audit-actions.test.ts`, `apps/web/tests/features/audit-etiketleri.test.ts` · `teknik-mimari.md` (yalnız §7.2c
"Katalog:" satırı).

**İş.**

- [ ] 1. A2 tipleri ve `saklama.ts` (G8) tablo testiyle. Tarih ve neden dosya adından okunur (`yedekDosyaAdi`nın tersi).
- [ ] 2. `ayar.ts`: `yedek.json` (`s: 1`) — hedef, seçim tarihi, erteleme, bu kopyanın kurulum kimlikleri, son günlük havuz yedeği ve izi,
      son başarılı kopya, kopyanın son denemesi, son hata, `goc` yedeği. Yazım geçici ad + diske indirme + yeniden adlandırma. Bozuk
      ya da okunamayan dosya boş ayar sayılır, günlüğe `yedek-ayari-bozuk` düşer. Açılışta güncel kurulum kimliği listeye eklenir.
- [ ] 3. `al.ts`: `iptal` (G6), `goc` (G9), tek kopya işlevi (G13).
- [ ] 4. `yonetici.ts`: G1 – G4, G7, G8, G10 – G14, G18. Veritabanına `psql` ile gider; SQL'e yalnız sabitler, doğrulanmış sayı ve uuid girer.
- [ ] 5. `goc.ts` `gocOncesi`; `arka-uc.ts`: yönetici, tur sırası (temizlik → yedek turu → gece işleri), imha sarmalayıcısı, `goc`
      yedeği, `durdur()`. Migration öncesi yedek düşerse `name`i `GocYedegiHatasi`, `tur`u `YedekHatasi` olan bir hata fırlar.
- [ ] 6. İşlem kaydının üç adı, Türkçe etiketleri, belge satırı.

**Kabul.**

| Kimlik | Ölçüt | Kanıt |
|---|---|---|
| YG-1 | Saklama tablosu: 60 günlük geçmişte bilgisayarda 7 gün + 3 işlem öncesi, klasörde en çok 7 dosya; bir gün içinde üç yedekten yalnız sonuncu; hafta ve yıl geçişi; 35 gün kuralı; iki aylık tatilden sonra en yeni dosya kalır; ileri tarihli dosya kalır; aynı gün iki kez koşunca ikinci koşu hiçbir şey silmez; 60 gün boyunca her gün koşulan benzetimde klasör 7 dosyayı aşmaz ve her haftanın son yedeği 4 hafta yaşar | `npx vitest run tests/yedek-saklama.test.ts` |
| YG-2 | Klasörde yabancı dosya, başka kurulumun yedeği, başlığı okunamayan `.ilkyedek` ve alt klasör: hiçbiri silinmez | `yedek-yonetici.test.ts` |
| YG-3 | Değişiklik: okuma ve yedek sonrası `kapanistaGerekliMi()` false; tek satır yazılınca true; yedek sürerken yazılan satırdan sonra true; parola ya da kurtarma anahtarı değişince true; durdur → aç sonrası false | gerçek kümeyle |
| YG-4 | İlk tur değişiklikte yedek alır, değişiklik yoksa almaz; sonraki tur aynı gün almaz, ertesi gün (saat girdisiyle) alır; kilitliyken alır; parola yokken ve kilit bozukken hiçbir şey yazmaz; ilk yedek turu gece işlerinin ilk kaydından öncedir | aynı dosya |
| YG-5 | Klasör yok → yerel yedek yine alınır, `kopyaBekliyor`; klasör geri gelince sonraki tur yalnız kopyalar (yeni yerel yedek yok), kopya kaynakla bayt bayt aynıdır; 3 gün dolunca uyarı `klasore-yazilamiyor`, kopya tutunca kalkar | aynı dosya |
| YG-6 | Yer yok ve doğrulama hatası: `yedek-alinamadi` uyarısı, eski yedeklerin hiçbiri silinmemiş, sonraki başarılı yedek uyarıyı kaldırır | aynı dosya |
| YG-7 | `iptalEt()` döküm, dosyalar, doğrulama ve kopya adımlarında: sonuç `iptal`, `.yazim` kalmaz, `pg_dump` süreci kalmaz, sonraki yedek çalışır; `durdur()` süren yedeği bırakır ve 3 saniyeden kısa sürer (200 MB uydurma dosyayla) | `yedek-al` ve `arka-uc` testleri |
| YG-8 | İmha: yedek alınamayınca `yedek-alinamadi`, üç tablonun satır sayısı ve `cron.job_run_details` aynı; alınınca önce yedek dosyası, sonra silme; `imha` yedeği klasöre gitmez ve izi değiştirmez | `arka-uc.test.ts` |
| YG-9 | Göç: bekleyen migration'lı kümede önce `goc` yedeği, başlığındaki `goc` veritabanının ESKİ son damgası; yalnız eski migration'ları bilen programla `geriYukle` bu yedeği KABUL eder; yedek alınamayınca hiçbir migration koşmaz; hatalı migration'la üç açılışta tek `goc` yedeği; parola yokken yedeksiz geçer | `goc-kurtarma` ve `arka-uc` testleri |
| YG-10 | `klasorSec`: veri kökünün içi, üstü, dosya yolu, olmayan yol ve yazılamayan klasör reddedilir; kabul edilende deneme dosyası kalmaz | `yedek-yonetici.test.ts` |
| YG-11 | Üç işlem kaydı adı katalogda, etiketli ve belgede; hiçbir kayıtta ve günlük satırında yol yok | `zamanlayici-bekcisi`, web `audit-*` testleri |

## P2 — Köprü, klasör penceresi ve kapanış (Opus 5.5, efor `high`)

**Dosyalar.** Yeni: `apps/desktop/src/ana/kopruler/yedek.ts` · `apps/desktop/src/ana/kurallar/kapanis.ts` ·
`apps/desktop/tests/{kopru-yedek,kural-kapanis}.test.ts`. Değişen: `packages/shared/src/masaustu-kopru.d.ts` ·
`apps/desktop/src/ana/{giris,kopru-kanallari}.ts`, `kopruler/{bagla,kilit,imha}.ts`, `kurallar/acilis-hatasi.ts` ·
`apps/desktop/src/onyukleme/onyukleme.cts` · `apps/desktop/src/mesajlar/ana.ts` ·
`apps/desktop/tests/{ana-bekcisi,kopru-imha,acilis-hatasi,mesajlar,tanilama-ayikla}.test.ts` ·
`apps/desktop/src/cekirdek/tanilama/ayikla.ts` (yalnız yeni günlük anahtarı gerekirse).

**İş.**

- [ ] 1. A1 sözleşmesi, sekiz kanal, ön yükleme; `ana-bekcisi` kanal sayısı 29. "A1 hazır".
- [ ] 2. `kopruler/yedek.ts`: gönderen denetimi ve kapalı devre `kopruler/imha.ts` ile aynı düzende. `yedekDurumu`, `yedekAl`,
      `yedekKlasoruSec`, `yedekKlasorunuErtele` yalnız kilit `acik`ken; kapanış çiftinin ikisi yalnız `kapaniyor` aşamasında. Klasör
      penceresi `dialog.showOpenDialog` (yalnız klasör, yeni klasör açılabilir); aynı anda tek pencere.
- [ ] 3. `kopruler/kilit.ts`: kurtarma anahtarını yenileme çifti; onay başarılıysa `yedek.kurtarmaYenilendi()`.
- [ ] 4. `giris.ts`: `yedek-klasoru` ve `kapaniyor` aşamaları; ana pencerenin `close` olayı (G4, G5). Karar saf işlevdedir
      (`kurallar/kapanis.ts`): arka uç yok, çıkış zaten sürüyor, `--duman` → bugünkü kapanış. Kapanış ekranındayken pencerenin çarpısı
      hiçbir şey yapmaz. Kapanış sürerken ikinci örnek pencereyi öne getirir.
- [ ] 5. `acilisHataNedeni`: `GocYedegiHatasi` → `yedek`.

**Kabul.**

| Kimlik | Ölçüt | Kanıt |
|---|---|---|
| YÇ-1 | 29 kanal ön yükleme ve ana süreçte birebir aynı; her kanalın tek işleyicisi var | `npx vitest run tests/ana-bekcisi.test.ts` |
| YÇ-2 | Yabancı köken, alt çerçeve, arka uç yok ve kilitliyken: yönetici HİÇ çağrılmaz, kapalı devre yanıt döner | `kopru-yedek.test.ts` |
| YÇ-3 | Klasör yolu yalnız `yedekDurumu().hedef`te sayfaya gider; günlüğe hiçbir durumda yazılmaz; köprü arayüzden yol KABUL ETMEZ (gelen yük yok sayılır) | `kopru-yedek.test.ts` |
| YÇ-4 | Kapanış kararı tablosu: on iki durum (arka uç yok, parola yok, kilitli, açık, değişmemiş, oturum sonu, duman, zaten kapanıyor …) | `kural-kapanis.test.ts` |
| YÇ-5 | `kapaniyor` dışında `yedeklemedenKapat` ve `kapanisYedeginiYenile` hiçbir şey yapmaz | `kopru-yedek.test.ts` |
| YÇ-6 | `npm run typecheck` ve `npm run lint` temiz; `node arac/electron-kos.ts . --duman` → `DUMAN_OK`, çıkış 0 | komut |

## P3 — Ekranlar (Opus 5.5, efor `medium`; `frontend-design` becerisi devrede)

**Dosyalar.** Yeni: `apps/web/src/features/masaustu/{yedek-durumu.ts,yedek-karti.tsx,yedek-bildirimi.tsx,yedek-klasoru-adimi.tsx,kapanis-ekrani.tsx,kurtarma-yenileme.tsx}` ·
`apps/web/src/routes/settings/okul/yedekleme.tsx` · aynı adlarla `apps/web/tests/features/masaustu/*.test.tsx` ve
`apps/web/tests/routes/settings-yedekleme.test.tsx`. Değişen: `apps/web/src/features/masaustu/{messages.ts,acilis-kapisi.tsx,acilis-hatasi.tsx,parola-belirleme.tsx,kilit-ayarlari-bolumu.tsx,imha-karti.tsx}` ·
`apps/web/src/components/layout/app-shell.tsx` · `apps/web/src/features/settings/{ayar-rotalari,ayar-dizini,messages}.ts` ·
`apps/web/src/routes/router.tsx` · `apps/web/src/routes/dev/showcase/acilis-section.tsx` ·
`apps/web/src/features/help/icerik/konular-yonetici.ts` · bunların var olan testleri: `acilis-kapisi`, `acilis-hatasi`, `imha-karti`,
`kilit-ayarlari-bolumu`, `ayar-gruplari`, `ayar-hub`, `ayar-rotalari-bekci`, `settings-shell`, `settings-profile`, `yardim-icerik`,
`komut-kutusu-mantik`, `app-shell`, `tests/lib/masaustu`, `topbar-kilit`, `imha-bildirimi`, `tanilama-karti`.

**İş.**

- [ ] 1. Kapı sayfası: "Yedek klasörü" adımı (nereye, neden, "Klasör seç", "Şimdilik geç"; seçilince klasör adı ve "Devam").
      Sıra: sihirbaz → parola → kurtarma anahtarı → yedek klasörü → "Okulunuz hazır." Aşamayı ana süreç verir.
- [ ] 2. Kapanış ekranı: adımın sade adı, "Yedeklemeden kapat"; hata olunca neden, "Yeniden dene", "Yedeklemeden kapat". Bu aşamada
      durum 250 ms aralıkla yoklanır.
- [ ] 3. Yedekleme sayfası (G16) ve şerit (G14). Yükleniyor / boş (hiç yedek yok) / hata; yedek sürerken durum saniyede bir, boşta
      5 dakikada bir sorulur. `networkMode: 'always'`.
- [ ] 4. "Kurtarma anahtarını yenile" (G17); anahtar gösterimi `parola-belirleme.tsx`teki bileşenin içeriğini paylaşır. Anahtar yalnız
      bileşen durumunda tutulur.
- [ ] 5. İmha kartı: `yedek-alinamadi` için ayrı metin ("Yedek alınamadığı için hiçbir kayıt silinmedi.") ve Yedekleme sayfasına bağlantı.
      Açılış hata ekranı: `yedek` nedeni ("Program güncellenirken yedek alınamadı. Verilerinize dokunulmadı.").
- [ ] 6. Ayar aramasına iki kayıt (yedek, yedek klasörü), Yardım konusu `yonetici-yedekleme`, vitrin örnekleri.

**Kabul.**

| Kimlik | Ölçüt | Kanıt |
|---|---|---|
| YE-1 | Üç uyarı ayrı metin ve ayrı eylemle çizilir; uyarı yokken şerit yok; "Hatırlat" başarısızsa şerit kalır | `yedek-bildirimi.test.tsx` |
| YE-2 | Sayfa: yükleniyor, hiç yedek yok, hazır, sürüyor, hata, klasör seçilmemiş, kopya bekliyor; "Şimdi yedekle" iki kez basılınca tek çağrı | `settings-yedekleme.test.tsx` |
| YE-3 | Kapı: aşama sırası; "Şimdilik geç" ve "Devam" sonrası durum bir kez yeniden okunur; kapanışta yoklama sürer, hata gelince iki düğme çizilir | `acilis-kapisi.test.tsx` |
| YE-4 | Kurtarma anahtarı onaylanmadan geçerli olmaz; pencere kapanınca bileşende kalmaz; yanlış parolada bekleme kuralı aynı | `kurtarma-yenileme.test.tsx` |
| YE-5 | Hiçbir metinde "Drive'a yüklendi", "bulut", "senkron" geçmez; "Google Drive" yalnız klasör önerisinde ve bekleme uyarısında | metin testi |
| YE-6 | Kapı sayfasının giriş paketine veritabanı istemcisi girmez (var olan bekçi); `npx tsc --noEmit`, `npm run lint`, ilgili testler ve bekçiler yeşil; ayar sayfası 9, Yardım konusu 53 | komut |

## P4 — Pencere testleri ve belge (Opus 5.5, efor `high`; liderin "başla" iletisinden sonra)

**Dosyalar.** Yeni: `apps/desktop/tests/e2e/yedek.spec.ts`. Değişen: `apps/desktop/tests/e2e/yardimci/{uygulama,sablon,tur}.ts` ·
`apps/desktop/tests/e2e/tarama/{dugme,ekran}.tarama.ts` · `apps/desktop/tests/e2e/{ilk-acilis,kilit,yasam-dongusu,zamanlayici,panel,kura,kopruler,acilis-hatasi,saglik-kilidi}.spec.ts`
(yalnız yeni adım ve yeni kapanışın gerektirdiği satırlar) · `apps/desktop/README.md` · `teknik-mimari.md` (§21.4, §21.8 ve §21.17'nin
ilgili cümleleri + yeni §21.18 "Yedeğin günlük kullanımı").

**İş.**

- [ ] 1. Şablon kökler: klasör adımı "Şimdilik geç" ile geçilir ve şablon kapatılmadan önce bir yedek alınır; böylece kopyalanan köklerde
      açılış yedeği koşmaz, öbür testlerin süresi ve işlem kaydı sayıları değişmez.
- [ ] 2. `yedek.spec.ts` (aşağıdaki tablo). Klasör penceresi test yardımcısında `dialog.showOpenDialog` yerine konarak yanıtlanır.
- [ ] 3. Belge.

**Kabul.**

| Kimlik | Ölçüt | Kanıt |
|---|---|---|
| YP-1 | İlk kurulum: klasör seç → "Okulunuz hazır." → bir kayıt ekle → pencereyi kapat → kapanış ekranı → çıkış 0; klasörde ve `yedekler` altında birer dosya; dosya kurtarma anahtarıyla açılır | `npx playwright test yedek` |
| YP-2 | Değişiklik yokken kapatınca kapanış ekranı çıkmaz | aynı |
| YP-3 | Kaydedilmemiş formda "Sayfada kal" kapanışı iptal eder, yedek alınmaz, form durur | aynı |
| YP-4 | "Yedeklemeden kapat" → program 5 saniyede kapanır, `.yazim` ve süreç kalmaz → yeniden açılışta kendiliğinden yedek alınır (telafi), kilit ekranı açıkken | aynı |
| YP-5 | Klasör silinince: yerel yedek alınır, sayfada "kopya bekliyor"; klasör geri gelince "Şimdi yedekle" ikisini de yazar | aynı |
| YP-6 | Yerel yedek alınamazken (yedekler klasörünün yerine dosya konarak) imha onayı hiçbir kaydı silmez ve doğru metni gösterir; kapanış ekranı hatayı ve iki düğmeyi gösterir | aynı |
| YP-7 | Bekleyen migration'lı kökte yedek alınamazsa açılış hata ekranı `yedek` metniyle çıkar; engel kalkınca program açılır, `goc` yedeği vardır | aynı |
| YP-8 | Kurtarma anahtarı yenilenir → yeni yedek yeni anahtarla açılır, eskisiyle açılmaz; eski yedek eski anahtarla açılır | aynı |
| YP-9 | Kapanış ekranındayken oturum sonu olayı: program bekletmeden kapanır, sonraki açılış temiz | aynı |
| YP-10 | Değişen öbür spec'ler tek tek yeşil; tam e2e sayısı 171 + yeni testler (tam koşuyu lider yapar) | `npx playwright test <dosya>` |

## Review Focus (gözden geçirme odağı)

1. **Yedek "alındı" görünür ama klasörde yoktur** (Drive kapalı, klasör taşınmış, disk dolu). Beklenen: yerel yedek yine alınır, ekran
   farkı söyler, 3 gün sonra uyarı çıkar, klasör gelince kendiliğinden tamamlanır. → YG-5, YG-6, YP-5
2. **Aynı klasörü iki kurulum seçer** (yeni bilgisayarda "Yedekten kur" yerine boş kurulum yapılmıştır). Beklenen: boş kurulum okulun eski
   yedeklerini silmez. → YG-2
3. **Kullanıcı programı kapatıp hemen bilgisayarı kapatır.** Beklenen: yarım dosya yedek gibi görünmez, sonraki açılış yedeği tamamlar;
   ekran Drive'ın yüklemesi için beklemeyi söyler. → YP-4, YP-9, G15
4. **Program günlerce açık kalır ya da aylarca açılmaz.** Beklenen: açıkken her değişen gün yedek alınır; tatilden dönüşte en yeni yedek
   kalır. → YG-1, YG-4
5. **Güncelleme migration'ı bozulur, kullanıcı programı üst üste açar.** Beklenen: ilk yedek kaybolmaz ve eski sürüm onu kabul eder. →
   YG-9, YP-7

## Lider adımları

1. Onaydan sonra karar karta ve plana yazılır; dört oturum açılır, `get_session` ile model ve efor doğrulanır; "A1 hazır" ve "A2 hazır"
   iletilir.
2. P1 – P3: `git diff` okuması, dosya listesi denetimi, kabul tablolarının liderce koşulması; `apps/web` `npm run build`; P4 "başla".
3. Liderin kendi denemeleri (işçi testinden ayrı): gerçek Electron'da kapanış yedeği sürerken süreci öldürme ve yeniden açma · 60 günlük
   benzetimin dosya listesini elle sayma · `goc` yedeğini eski migration kümesiyle geri yükleme · günlük ve işlem kaydında yol araması.
4. Ekranların açık ve koyu temada gözle denetimi (`npm run ui:tara`, `npm run ui:dugme`).
5. Tam kapılar (işçiler boştayken): web `tsc`, `lint`, `vitest`, `build` · masaüstü `typecheck`, `lint`, `vitest`, `e2e`, `duman` ·
   gömülü pgTAP 116 / 4 957 · `yedek-parite.ts` fark 0 · satır atıf üç kip 0.
6. `graphify update .` · "Koşu kaydı" · hafıza · 5 satırlık özet → kullanıcı onayıyla tek yerel commit (push Y8-7'ye dek yok).

## Kapsam dışı

- Geri yükleme ekranı, `geri-yukleniyor` aşaması, "bu kopyayı kapat", boş yer denetimi, okunamayan `hazir.json` için dönüş yolu (Y8-4).
- Güncelleme öncesi yedeğin çağrısı (Y8-5; `yedek.al('guncelleme')` hazırdır).
- Yedeğin yüzde göstergesi, fark yedeği, birden çok klasör, yedek saati ayarı.

**Öbür koşulara devir:** Y8-4 — başka bilgisayarda "Yedekten kur", yedeğin başlığındaki kurulum kimliğini `yedek.json`a ekler (yoksa
klasördeki eski yedekler saklamaya girmez) · Y8-6 — "Verileri de sil" `yedekler` klasörünü bırakır (K-Y8-14 "yedeklere hiç dokunmaz") ·
Y8-9 — Google Drive sildiği dosyayı kendi çöp kutusunda 30 gün daha tutar; saklama süresini anlatan belge bunu yazar.

---

## Koşu kaydı

- 2026-12-17: dört oturum açıldı (P1 `high`, P2 `high`, P3 `medium`, P4 `high`; model ve efor doğrulandı). A1 kartla birebir.
- 2026-12-17, **liste eki (kullanıcı onayı):** P1 `apps/desktop/tests/yedek-geri-yukle.test.ts` dosyasında kalkan
  `ArkaUc.yedekAl`in üç çağrısını `yedek.al('elle')`e çevirir ve dosyayı yedekler klasöründen bulan küçük bir yardımcı ekler;
  başka iddia değişmez. Eksik liderin kart yazımındaydı.
- 2026-12-17, **liste eki (kullanıcı onayı):** P3 `apps/web/tests/appshell-lazy-guard.test.ts` dosyasında yalnız sayımı günceller
  (yeni Yedekleme rotası: 50 → 51, 55 → 56; başlık ve tarih yorumu dahil).
- 2026-12-17, **P1 – P3 ara denetimi (lider):** masaüstü typecheck ve lint temiz; saklama kuralı bağımsız benzetimle 6 150 adımda
  fark 0 (klasör en çok 7, bilgisayar en çok 10 dosya); web `tsc`, lint ve `build` temiz; web vitest 7 340 testten 7 339 geçti. Düşen tek
  test `help-api.test.ts` konu sayısı (52 → 53): dosya kartta yoktu, kullanıcı izni bekleniyor. "Sayfada kal" gezintiyi gerçek
  Electron'da 3 ms'de reddediyor, kapanış askıda kalmıyor.
- 2026-12-17, **birinci geri gönderim:** P1 — kopya sürerken klasör değişirse eski klasörün sonucu yenisine yazılıyor; son yerel
  yedek dosyası diskte yokken yeni yedek gerekli sayılmıyor. P2 — klasör penceresi açıkken program kilitlenirse seçim uygulanıyor.
- 2026-12-17, **birinci geri gönderim kapandı:** P1'in iki, P2'nin bir düzeltmesi kodda okundu, kırmızı testleri var; typecheck ve lint
  temiz. P4'e "başla" iletildi.
- 2026-12-17, **liste eki isteği (kullanıcı izni bekleniyor):** P4 — kurulum sihirbazına klasör adımı, ekran turuna 30. adres girdiği için
  `apps/desktop/arac/vm/adim-uret.ts`, `arac/vm/tur-beklenen.json`, `tests/vm-adim-uret.test.ts`, `tests/e2e/surucu.spec.ts`,
  `tests/e2e/surucu-y7.spec.ts`. Ölçüm: `vm-adim-uret` iki iddiada 29 yerine 30 buluyor. Eksik liderin kart yazımındaydı.
- 2026-12-17, **liste eki (kullanıcı onayı, "Evet, ekle"):** P4 yukarıdaki beş dosya (yalnız klasör adımı, 29 → 30 ve bunların
  gerektirdiği satırlar); P3 `apps/web/tests/features/help-api.test.ts` (yalnız konu sayısı 52 → 53, başlık ve tarih yorumu).
- 2026-12-17, P1 ve P2 testleri liderce koşuldu: 10 dosya, 183 / 183 (403 sn). P1 ve P2 kabul.
- 2026-12-17, **P3 sayım düzeltmesi:** `help-api.test.ts` farkı liderce okundu (yalnız 52 → 53, başlık, tarih yorumu); iki dosya
  43 / 43. Tam web vitest'te düşen tek test buydu; tam koşu kapanış kapılarında yinelenir. Ekranların iki temada gözle denetimi açık.
- 2026-12-17, **P4 ara durumu (işçi beyanı, liderce henüz koşulmadı):** `yedek.spec.ts` YP-1, YP-2, YP-4 … YP-9 yeşil; YP-3 test
  iddiasının biçimi yüzünden düştü, düzeltildi, yeniden koşuyor. Süreç sapması: işçi yeni spec dosyasında bir düzeltmeyi Edit yerine
  betikle yazdı (bildirildi).
- 2026-12-17, **P4 raporu geldi; lider denetimi sürüyor:** farklar okundu, dosya listesi dışına çıkılmadı. İşçi beyanı: `yedek.spec`
  9 / 9, dokuz spec tek tek yeşil, `surucu` yeşil, `vm-adim-uret` + `vm-betik-bekcisi` 124 / 124. `tur-beklenen.json` tek yeni adres.
- 2026-12-17, **kart düzeltmesi (lider hatası):** yukarıdaki `hedef-yok` → `klasor-yok` eşlemesi yerel yedek için yanlıştı: yerel
  `yedekler` klasörü yazılamayınca ekran kullanıcının seçtiği klasörü suçluyordu. Yedek alma sonucunda `hedef-yok` → `bilinmeyen`;
  `klasor-yok` yalnız kopyanın günlük satırında kalır. P1'e iletildi, ardından P4 YP-6 iddiasını günceller.
- 2026-12-17, **açık ölçüm:** `surucu-y7` K-11 yedi koşunun dördünde düştü (`secenek-yok`, `saat-okunamadi`). Y8-2 kodu ile bugünkü
  kod ayrı kopyalarda sırayla koşularak karşılaştırılıyor.
- 2026-12-17, **Y8-10'a devir adayı:** sürücünün `kapat` adımı pencerenin kapanmasını en çok 60 sn bekler; kapanış yedeği bunu aşarsa
  sanal makine turu yanlışlıkla düşer.
- 2026-12-17, **K-11 karşılaştırması (18.28 – 19.10):** Y8-2 kodu ve bugünkü kod ayrı kopyalarda sırayla beşer kez. Kura formunun
  adımları Y8-2 kodunda 5 / 5, bugünkü kodda 4 / 5 geçti (Y8-2 kopyasının spec'i sonda yalnız kopyanın satır sonu farkından düştü;
  ürünle ilgisi yok). Tek düşüş (`secenek-yok`) açılır listenin açıldığı saniyede ön plana Opera'nın geçmesiyle çakıştı: bilgisayar
  koşu boyunca kullanılıyordu. Yerel açılır liste ve saat alanı pencere odağına bağlıdır. Ürün gerilemesi kanıtı yok; kesin karar
  bilgisayar boştayken koşulacak tam e2e ve ek K-11 koşularıyla.
- 2026-12-17, P1'in `hedef-yok` düzeltmesi (tek satır + YG-10 testi) ve P4'ün YP-6 / §21.17 değişikliği liderce okundu.
- 2026-12-17, **lider denemesi — göç yedeği eski programla geri yüklenir: geçti.** Eski program = Y8-2 kodunun kopyası, son migration'sız.
  Eski program kök kurdu (3 öğrenci, deneme değeri `ESKI`) → yeni program açtı: `goc` yedeği alındı (başlıkta `20261213100000`), son
  migration uygulandı, işlem kaydı 1, değer `YENI` yapıldı → eski program yeni sürümün `elle` yedeğini `surum-yeni` ile reddetti, `goc`
  yedeğini kabul etti → eski program açıldı: değer `ESKI`, 3 öğrenci, son migration `20261213100000`, parola aynı. Günlükte yol ve
  parola yok.
- 2026-12-17, **bilgisayar boştayken pencere koşuları:** K-11 üç koşuda üç kez geçti (4,5 – 4,9 dk) · tam masaüstü e2e 180 / 180 (35,7 dk; YP-6'nın
  yeni iddiası ve K-11 içinde) · `ui:tara` açık ve koyu temada 104'er ölçüm, 2 / 2 · `ui:dugme` 1 / 1 · `duman` `DUMAN_OK` (ilk deneme liderin
  `ILKADIM_VERI` vermeyi unutması yüzünden 3 ile çıktı). K-11'in önceki düşüşleri odak kaybına bağlandı; gerileme sayılmadı.
- 2026-12-17, **lider denemesi — kapanış yedeği sürerken ana süreç zorla sonlandırıldı: geçti.** "Belgeler ve fotoğraflar ekleniyor" adımında
  `taskkill /F`: geride bir `.yazim` artığı kaldı, önceki yedek duruyor ve parolayla açılıyor. Yeniden açılış 1,8 sn'de kilit ekranına geldi;
  ilk yedek turu artığı sildi, yeni `gunluk` yedeği aldı, yedek parolayla açıldı, ölmeden önce yazılan kayıt veritabanında duruyor.
- 2026-12-17, **masaüstü tam vitest, ilk koşu 1 560 / 1 562:** `kilit-yonetici.test.ts` YA-7 iki testi 5 sn sınırını aştı; aynı anda liderin
  göç yedeği denemesi ve K-11 koşuları sürüyordu. Dosya tek başına 50 / 50. Tam koşu boşta yinelenecek.
- 2026-12-17, **masaüstü tam vitest boşta yinelendi:** 90 dosya, 1 562 / 1 562.
- 2026-12-17, **ekranların gözle denetimi (liderin kendi pencere denemesi, 1024 × 640, açık ve koyu tema):** klasör adımı, seçilen klasör, "klasör
  seçilmedi" şeridi, Yedekleme sayfası ("kopya bekliyor"), kurtarma anahtarı parola penceresi, "Yedek alınıyor", "Yedek alınamadı", "Son yedek
  alınamadı" şeridi. Taşma ya da okunmayan metin yok. Lider betiğinin iki kusuru (kapanan pencereye erişim, eski sayfanın seçicisi) düzeltilip
  yeniden koşuldu: 2 / 2.
- 2026-12-17, **kapanış kapıları:** masaüstü typecheck ve lint 0, vitest 90 / 1 562, e2e 180 / 180, duman `DUMAN_OK` · web tsc, lint, build 0,
  vitest 401 / 7 340 · gömülü pgTAP 116 / 4 957 · `yedek-parite.ts` fark 0 · satır atıf üç kipte işaretsiz 0. Yeni npm paketi ve migration yok.
- **Devirler.** Y8-4: "Yedekten kur" yedeğin kurulum kimliğini `yedek.json`a ekler; boş yer denetimi; okunamayan `hazir.json`. Y8-10:
  `misafir-surucu.ps1` `kapat` adımı pencereyi en çok 60 sn bekler, kapanış yedeği uzarsa yetmeyebilir; `vm-kabul.ps1` yorumundaki "29-screen
  tour" 30 olmalı; paketli program ve sanal makine turu bu koşuda yapılmadı.
- **Dersler.** Yerel açılır liste ve saat alanı dolduran pencere testi (K-11) bilgisayar kullanılırken güvenilmez: tam e2e bilgisayar boşken
  koşulur. Lider, süre ölçen testlerle aynı anda kendi denemesini koşmaz (YA-7 iki testi 5 sn sınırını bu yüzden aştı).
