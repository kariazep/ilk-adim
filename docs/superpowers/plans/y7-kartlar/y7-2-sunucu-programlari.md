# Y7-2 — Sunucu programları: oturum, PDF, uzun iş (paket kartı)

> **DURUM:** ONAYLI 2026-12-14 — kullanıcı "Onaylıyorum, başla": kartın tamamı + K-Y7-15 (a) yalnız "Dışa aktar →
> PDF raporu" doğrudan kaydeder + K-Y7-16 (a) dört program gerçek arka uçta, pencere testi kayıt belgesi, makbuz ve
> PDF raporu için (devamsızlık yazısı Y7-3'e, kura raporu Y7-4'e devredilir) + G1 … G13 itirazsız; K-Y7-17 (b)
> "Evet, P3'e ekle". **KAPANDI 2026-12-14 — kullanıcı "Evet, commit at"; yerel commit bu kartı taşıyan commit'tir
> (`git log --oneline -- docs/superpowers/plans/y7-kartlar/y7-2-sunucu-programlari.md`), push Y7 kapanışında:** dört paket, iki evre, geri gönderim yok;
> kapılar yeşil (tek istisna: katalog parite aracı koşulamadı — Docker kapalı; ayrıntı "Koşu kaydı").
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-11-y7-yerel-karsiliklar-plani.md` (Y7-2 satırı, K-Y7-6, Review
> Focus 5, güvenlik girdisi 2, "program çağrı kabuğundaki oturum bağlamı" sözleşmesi). **Tasarım:**
> `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md`. **Devirler:** Y6-3 G3 (`pdfKaydet` köprüsünün
> ekranlara bağlanması) · Y7-1 "açık kalanlar" (üretilen PDF'lerin açılması) · yol haritası §5 (satır atıf bekçisinin
> kapsamı).

**Hedef:** Bu koşunun sonunda (1) oturum açmamış hiçbir çağrı hiçbir sunucu programına ulaşamaz; (2) kayıt belgesi,
makbuz, devamsızlık yazısı ve kura raporu PDF'lerinin okul bilgisayarında üretildiği, Türkçe harfleri doğru taşıdığı
ve açıldığı testle sabitlenir; (3) liste ekranlarındaki "PDF raporu" yazıcı penceresi yerine doğrudan dosyaya kaydeder;
(4) uzun süren bir programın uygulamayı dondurmadığı ve 60 saniyeyi aşan programın düzgün bir hatayla kesildiği testle
sabitlenir; (5) satır numaralı atıf bekçisi sunucu programlarını ve web betiklerini de tarar.

**Yaklaşım:** Ölçüm, aşama planının varsaydığından daha az iş çıkardı: dört PDF programı yerel dosya saklamayla
(Y7-1) bugün zaten çalışıyor ve en ağır çağrı ana süreci 31 ms tıkıyor. Bu yüzden program kaynağına davranış
değişikliği YAZILMAZ. Oturum kuralı tek yere, ağ geçidine konur (her program için ayrı ayrı değil); PDF ve uzun iş
tarafında iş testtir. Ürün kodu değişen yalnız iki yer vardır: ağ geçidi (P1) ve "Dışa aktar" menüsü (P3).

---

## Kanıt (lider ölçtü, 2026-12-14, HEAD `0bb91f60`)

Ölçümler gerçek gömülü yığında (PostgreSQL + PostgREST + ağ geçidi + 16 program), geçici ASCII kökte, tohumlu veriyle
koşuldu. Ölçüm betikleri scratchpad'de kaldı, depoya girmedi; geride süreç ve klasör kalmadığı doğrulandı.

### Oturum ölçümü (güvenlik girdisi 2)

Ağ geçidi bugün `Authorization` başlığı olmayan ya da `Bearer <anon anahtar>` taşıyan isteği programa İLETİR (uydurma,
süresi geçmiş ya da eski oturum dönemine ait belirteci ise kendisi 401 ile keser). 16 programın gövdesi okundu:
`auth.getUser()` çağrısı 10 programda her yolda var; `create-organization`, `manage-child`, `manage-fees`,
`lottery-report` programlarında HİÇ yok; `manage-lottery` yalnız `set_stage` ve `draw` eylemlerinde doğruluyor (öbür
12 eylemde yok); `lottery-verify` bilinçli olarak oturumsuz (halka açık doğrulama; kaderi Y7-4'te).

| Program | Gövde | Başlık yok | `Bearer <anon>` | Geçerli oturum |
|---|---|---|---|---|
| `create-organization` | `{}` | 401 | **500** | 409 `zaten_uye` |
| `manage-child` | `{}` | 401 | **400** | 400 |
| `manage-child` | `upsert`, boş veri | 401 | **500** | 401 (iş kuralı) |
| `manage-child` | `import`, deneme kipi | 401 | **500** | 400 |
| `manage-fees` | `{}` | 401 | **400** | 400 |
| `manage-fees` | `save-plan`, boş veri | 401 | **500** | 400 |
| `lottery-report` | `{}` | 401 | **400** | 400 |
| `lottery-report` | olmayan kura | 401 | **500** | 404 |
| `manage-lottery` | `{}` | 401 | **400** | 400 |
| `manage-lottery` | `validate`, olmayan kura | 401 | **500** | 404 |
| `manage-lottery` | `entry_card` | 401 | **500** | 404 |
| `manage-media` (doğrulayan, karşılaştırma) | `sign-view` | 401 | 401 | 200 |
| `document-pdf` (doğrulayan, karşılaştırma) | `{}` | 401 | **400** | 400 |

Tekrar koruması yolu (`_shared/idempotency.ts` `withIdempotency`): saklı yanıt, çağıran doğrulanmadan döner.
`idempotency_keys` tablosuna servis anahtarıyla üç kayıt yazılıp aynı anahtarla `Bearer <anon>` çağrısı yapıldı:
`create-organization` → **200 saklı yanıt**, `manage-child` (`import`, yazma kipi) → **200 saklı yanıt**,
`manage-lottery` (`unlock`) → **200 saklı yanıt**.

Sonuç: oturumsuz çağrı bugün veri SIZDIRMIYOR (anahtar rastgele uuid; öbür yollar veritabanı izniyle 500'e düşüyor),
ama (a) sonuç "401" değil, (b) gövde biçimi denetimi oturumdan önce koşuyor — doğrulayan `document-pdf`te bile,
(c) saklı yanıt yolu oturumsuz 200 verebilen tek yol. Aşama planındaki "5 program" sayımı `manage-lottery`'yi
kaçırmış, `lottery-verify`'ı saymıştı.

### PDF ölçümü

Tohuma ek deneme verisi: 300 başvurulu ve 300 sonuçlu, durumu `drawn` olan bir kura; beş devamsızlık günü ve
`resmi_yazi` kanallı, `bekliyor` durumunda bir uyarı satırı. Ad ve başlıklarda Türkçe harf var.

| Çağrı | Durum | Süre | Ana süreçte en uzun tıkanma |
|---|---|---|---|
| Kayıt belgesi üret (`document-pdf` `generate`, üç form) | 200 | 100 – 161 ms | 31 ms |
| Kayıt belgesi imzalı adres (`sign-view`) → dosya okuma | 200, `application/pdf`, `%PDF-` | 26 ms | 2 ms |
| Makbuz (`document-pdf` `receipt`) | 200 | 72 – 108 ms | 9 ms |
| Kura raporu, 300 sonuç (`lottery-report`) | 200 | 128 – 169 ms | 27 ms |
| Kura raporu imzalı adres (kullanıcı oturumuyla `documents` kovası) → dosya okuma | 200, `application/pdf`, 8 sayfa | — | — |
| Devamsızlık yazısı üret (`manage-attendance-alerts` `generate-letter`) | 200 | 126 ms | 13 ms |
| Devamsızlık yazısı imzalı adres (`sign-letter-url`) → dosya okuma | 200, `attachment` başlıklı | 53 ms | 9 ms |

Türkçe harf denetimi: üretilen PDF `pdf-lib` ile açılıp yazı tipinin karakter eşlemesi (ToUnicode) okundu; kayıt
belgesinde, kura raporunda ve devamsızlık yazısında `ğ ş ı İ ö ü ç` yedisi de eşlemede var ve hiçbiri "eksik glif"
(0 numara) değil.
Yöntem çalışıyor; testlerde aynı yöntem kullanılır (G8).

Sonuç: dört PDF programı yerel dosya saklamayla bugün çalışıyor; program kaynağında değişiklik gerekmiyor. En uzun
tıkanma 31 ms — "uzun iş pencereyi dondurur" riski bu ölçekte gerçekleşmiyor; çözüm (ayrı iş parçacığı) GEREKMİYOR.

### Arayüz, zaman aşımı, bekçi

| Konu | Ölçüm | Nasıl |
|---|---|---|
| Yazdırma | Tek çağrı noktası `lib/print.ts` `belgeAdiylaYazdir` → `window.print()`; 18 kullanım. Çağıranlar yazdırma alanını çağrıdan HEMEN sonra kaldırır (çağrı engelleyici olduğu için çalışır) | `grep -rn belgeAdiylaYazdir` |
| `pdfKaydet` köprüsü | Yazılı ve sınanmış (`kopruler/pdf.ts`, `printToPDF` A4); hiçbir ekrandan çağrılmıyor. Eşzamansız olduğu için 18 kullanımın "çiz → yazdır → kaldır" kalıbına doğrudan takılamaz | `grep -rn pdfKaydet` |
| "PDF" yazan düğmeler | "Dışa aktar" menüsünde `PDF raporu (yazdır)` (tek bileşen, tüm liste ekranları) + sekiz ekranda `Yazdır / PDF` düğmesi | `grep` mesaj dosyaları |
| Üretilen PDF'in açılması | Kayıt belgesi ve makbuzun imzalı adresi `download` taşımaz → Y7-1'in dosya açıcısı (varsayılan program). Devamsızlık yazısı ve kura tutanağı `download` adıyla gelir → Y7-1'in kayıt penceresi | program gövdeleri, `lottery/api.ts` `getLotteryMinutesUrl` |
| Zaman aşımı | `gecit.ts` `ZAMAN_ASIMI_MS = 60_000` iki yerde kullanılıyor (PostgREST yolu, program yolu); testi YOK | `grep -n` `tests/gecit.test.ts` |
| Electron'da deneme verisi | Devamsızlık uyarısını yalnız `scan_attendance_alerts` üretir (kullanıcıya izni yok; zamanlayıcı Y7-3); tamamlanmış kurayı yalnız çekim üretir (drand; Y7-4). Pencereden bu iki satır YAZILAMAZ | göç dosyalarında izin ve politika araması |
| Satır atıf, `supabase/functions` | 27 işaretsiz atıf, 10 dosyada (hepsi yorum): çözülen 11, belirsiz 4, dosyasız 3, kısmi göç adı 9 | aracın kopyası yeni dizinle koşuldu |
| Satır atıf, `apps/web/scripts` | 6 `.mjs` dosyası; araç bugün yalnız `.ts` / `.tsx` tarıyor. `.mjs` eklenince işaretsiz 0 | aracın kopyası |
| Etkilenen mevcut testler | `tests/gecit.test.ts`te `/functions/v1` çağrılarının beşi yalnız anon başlıkla; `tests/arka-uc.test.ts`te "Authorization yok 401, olmayan program 404" (ikincisi oturumsuz çağrılıyor); `tests/e2e/panel.spec.ts`te "köprü — yazdırma" testi ve `DISA_AKTAR.pdf` sabiti | `grep -n` |

---

## Kullanıcı kararları (ilk seçenek öneridir)

### K-Y7-15 — "PDF" çıktısı masaüstünde nasıl alınır

- **(a) Yalnız "Dışa aktar → PDF raporu" doğrudan kaydeder (öneri).** Liste ekranlarındaki menü öğesi masaüstünde
  `PDF raporu (kaydet)` adını alır: tıklanınca Türkçe kayıt penceresi açılır, PDF seçilen yere yazılır, "PDF
  kaydedildi" bildirimi çıkar. Sekiz ekrandaki `Yazdır / PDF` düğmesi bugünkü gibi Windows yazdırma penceresini açar
  (oradan "Microsoft Print to PDF" seçilerek de PDF alınabilir). Değişen: bir bileşen, bir yardımcı.
- (b) Yazdırma yapan 18 yerin hepsi iki seçenekli olur ("Yazdır" ve "PDF kaydet"). 18 dosya ve testleri değişir; bu
  koşuya sığmaz, Y7-5 "küçük işler" koşusuna ayrı paket olarak eklenir.

### K-Y7-16 — Devamsızlık yazısı ve kura raporunun pencere düzeyindeki testi

Aşama planı dört PDF'in de Electron testini bu koşuda istiyor. İkisi için pencerede veri kurulamıyor: uyarı satırını
zamanlayıcı (Y7-3), tamamlanmış kurayı çekim (Y7-4) üretir.

- **(a) Dördü gerçek arka uçta, ikisi pencerede (öneri).** Dört programın hepsi gerçek gömülü yığında, SQL ile kurulan
  deneme verisiyle sınanır (üretim, dosyanın diske yazılması, imzalı adres, Türkçe harf). Pencere testi kayıt belgesi,
  makbuz ve "PDF raporu" için yazılır. Devamsızlık yazısının pencere testi Y7-3'e, kura raporununki Y7-4'e devredilir
  (aşama planının iki satırına yazılır).
- (b) Yalnız test için uygulamaya "ek tohum dosyası" seçeneği eklenir, dördü de pencerede sınanır. Ürün koduna test
  amaçlı yüzey ekler; önerilmez.

---

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **G1 — Oturum kuralı ağ geçidinde, tek yerde.** `/functions/v1/<ad>` yoluna gelen istek, doğrulanmış kullanıcı
  belirteci ya da (pencere dışından) servis anahtarı taşımıyorsa programa ULAŞMADAN 401 alır. Seçilmeyen yol: beş
  programa `auth.getUser()` eklemek — beş kaynak dosyası değişir, doğrulayan programlardaki "gövde denetimi oturumdan
  önce" sırasını ve saklı yanıt yolunu ayrıca düzeltmek gerekir, sonradan eklenen program yine açık doğar. Ağ geçidi
  kuralı 16 programı birden kapsar ve yeni program varsayılan olarak kapalı doğar. Programların kendi `getUser`
  çağrıları yerinde kalır (ikinci kat).
- **G2 — İstisna listesi YOK.** `lottery-verify` dahil hiçbir program oturumsuz çağrılamaz: masaüstünde oturumsuz
  ziyaretçi yoktur; doğrulama sayfasını açan yönetici oturumludur ve isteği oturum belirteciyle gider. Halka açık
  kura dallarının kaderi Y7-4'tedir.
- **G3 — Kuralın yeri:** bugünkü belirteç doğrulamasının hemen ardında; program adı çözülmeden ve gövde okunmadan
  ÖNCE. Sonuç: oturumsuz çağrı olmayan programda da 401 alır (program adının var olup olmadığı sızmaz); 404 yalnız
  oturumlu çağrıya döner.
- **G4 — Yanıt:** 401, gövde bugünkü `gecit-yetkisiz` kodu. Yeni hata kodu yok. Kilit kapalıyken öncelik bugünkü gibi
  `gecit-kilitli`dedir.
- **G5 — Zaman aşımı testi için kanca:** `gecidiBaslat` girdisine isteğe bağlı `zamanAsimiMs` alanı (verilmezse
  60 000; `arka-uc.ts` VERMEZ — ürün davranışı değişmez). Depodaki kalıp budur (`diskOkuyucu`, `calistir`,
  `psql` aynı adlı isteğe bağlı alanı taşır). Zaman aşımında program iptal EDİLMEZ (bugünkü davranış); test bunu
  sabitler, değiştirmez.
- **G6 — Tıkama için çözüm yazılmaz, eşik testle sabitlenir.** Eşikler ölçümün yaklaşık sekiz katı: 300 sonuçlu kura
  raporu sırasında ana süreçte en uzun tıkanma **250 ms'yi**, aynı anda atılan bir `/rest/v1` okumasının yanıtı
  **1 000 ms'yi** aşmaz. Pencere tıklaması ayrı süreçtedir (renderer); ana sürecin tıkanması pencereyi ağ geçidi
  yanıtları ve köprü çağrıları üzerinden etkiler — test bu ikisinden ağ geçidi yanıtını ölçer. Eşik aşılırsa işçi
  durur ve ölçümüyle lidere döner; çözüm yeni onay ister.
- **G7 — Program kaynağına davranış değişikliği yok.** `supabase/functions` altında bu koşuda yalnız G10'daki 10
  dosyanın YORUM satırları değişir.
- **G8 — Türkçe harf denetimi:** PDF `pdf-lib` ile açılır, akışlar çözülür, karakter eşlemesindeki (`beginbfchar`)
  çiftlerden `ğ ş ı İ ö ü ç` kod noktaları aranır; glif numarası 0 ise "eksik glif" sayılır. Yardımcı testlerin
  ortak dosyasıdır (A2). Yalnız sunucu programlarının ürettiği PDF'ler için kullanılır; `printToPDF` çıktısında
  (Chromium, sistem yazı tipi) boyut ve sayfa sayısı denetlenir.
- **G9 — Açma davranışı değişmez.** Kayıt belgesi ve makbuz varsayılan programla açılır (Y7-1 G15); devamsızlık
  yazısı ve kura tutanağı anlamlı dosya adıyla kayıt penceresinden geçer (Y7-1 D-6). Programlardaki `download`
  parametresine dokunulmaz.
- **G10 — Bekçi kapsamı:** taranan dizinlere `supabase/functions` ve `apps/web/scripts` eklenir; taranan uzantılara
  `.mjs` eklenir. Araç (`.claude/araclar/satir-atif-tara.js`) ve bekçi (`apps/web/tests/satir-atif-bekcisi.test.ts`)
  AYNI pakette, birebir aynı kümeyle değişir. 27 atıf simge adına çevrilir (CLAUDE.md G107 kuralı; göç dosyasına
  atıf TAM adla kalabilir).
- **G11 — K-Y7-15 (a) metinleri:** menü öğesi `PDF raporu (kaydet)`, başarı bildirimi `PDF kaydedildi.`; hata için
  bugünkü `UI_METIN.disaAktar.hata`. Vazgeçildiğinde bildirim çıkmaz. Tarayıcı kipinde (köprü yokken) bugünkü
  davranış ve bugünkü etiket AYNEN kalır — web testleri değişmez.
- **G12 — Evreler:** Evre A: P1 ∥ P2 ∥ P4 (dosyaları çakışmaz) → Evre B: P3 (P2'nin denetim yardımcısını kullanır;
  uçtan uca koşusu öbür işçiler boştayken yapılır).
- **G13 — Koşular arası sözleşme (Y7-3, Y7-4'e):** bu koşudan sonra ağ geçidinden geçen her program çağrısı ya
  doğrulanmış kullanıcı belirteci ya da pencere dışından servis anahtarı taşır. Zamanlayıcının (Y7-3) programı nasıl
  çağıracağı (ağ geçidinden servis anahtarıyla mı, kabuğu doğrudan mı) Y7-3 kartının kararıdır; bu kart ikisini de
  engellemez.

---

## Arayüzler (paketler arası sözleşme; imzalar bağlayıcı)

### A1 — Ağ geçidi (P1)

```ts
// src/cekirdek/gecit/gecit.ts — gecidiBaslat girdisine eklenen tek alan
zamanAsimiMs?: number; // verilmezse ZAMAN_ASIMI_MS (60_000); PostgREST yolu ve program yolu aynı değeri kullanır
```

Kural (G1 – G4): yol `/functions/v1` ile başlıyorsa ve taşıyıcı belirteç yoksa ya da anon anahtara eşitse → 401
`gecit-yetkisiz`. Servis anahtarının pencereden reddi, uydurma belirtecin reddi ve kilit önceliği bugünkü gibidir.
`/rest/v1`, `/storage/v1` ve `/auth/v1` yollarında davranış DEĞİŞMEZ.

### A2 — PDF denetim yardımcısı (P2 yazar; P3 kullanır)

```ts
// apps/desktop/tests/yardimci/pdf-denetim.ts
export const TURKCE_HARFLER = ['ğ', 'ş', 'ı', 'İ', 'ö', 'ü', 'ç'] as const;
export type HarfDurumu = 'var' | 'yok' | 'eksik-glif';
export interface PdfOzeti {
  sayfa: number;
  genislik: number; // ilk sayfa, punto
  yukseklik: number;
  turkce: Record<(typeof TURKCE_HARFLER)[number], HarfDurumu>;
}
export async function pdfOzetle(bayt: Uint8Array): Promise<PdfOzeti>; // %PDF- ile başlamayan girdide hata fırlatır
```

### A3 — Deneme verisi (P2 yazar; yalnız P2 kullanır)

```ts
// apps/desktop/tests/yardimci/pdf-fikstur.ts
export const FIKSTUR = { okul: string, kura: string, kuraSonucSayisi: 300 } as const; // sabit uuid'ler
export function pdfFiksturSql(): string; // tohumun ARDINA eklenecek SQL metni (kura + başvurular + sonuçlar + devamsızlık + uyarı)
```

Test, `supabase/seed.sql` ile bu metni geçici bir dosyada birleştirir ve `arkaUcuBaslat`a `tohumDosyasi` olarak verir.
Metin yalnız sabitlerden kurulur (istekten gelen değer yok).

### A4 — Yazdırma yardımcısı (P3)

```ts
// apps/web/src/lib/print.ts — yeni dışa açılan işlev; belgeAdiylaYazdir DEĞİŞMEZ
export async function belgeyiPdfKaydet(belgeAdi: string): Promise<KaydetSonucu>;
// Köprü yoksa { durum: 'hata' }. Önerilen ad: `${belgeAdi} — gg.aa.yyyy` (belgeAdiylaYazdir ile aynı biçim).
```

---

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir; scratchpad serbest. Depo dosyası için Bash heredoc ile
  taslak YAZMA, `sed -i` KULLANMA. Commit, dal değişimi, push, `npm install`, `supabase db reset`,
  `electron-builder` ve `graphify update` KOŞMA. `apps/web` içinde `npm run build` yalnız brief açıkça izin
  veriyorsa koşulur. Alt ajan ya da yeni oturum başlatma.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden); ham dosyayı yalnız grafiğin ya da
  kartın işaret ettiği yer için oku.
- `apps/desktop` kuralları: TypeScript, göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`, kurucu parametre
  özelliği yok; yeni npm paketi yok. Electron yalnız `node arac/electron-kos.ts` ya da test yardımcısıyla ve
  `ILKADIM_VERI` (mutlak, yalnız ASCII, boş ya da o koşuya ait geçici klasör) verilerek açılır; paketlenmiş
  `IlkAdim.exe` ASLA çalıştırılmaz.
- `supabase/` ağacı yalnız OKUNUR (tek istisna: P4'ün 10 dosyasında YORUM satırları). Migration, pgTAP ve sunucu
  programı davranışı değişmez. `apps/desktop/taklit/` değişmez.
- Önce test: her davranış için test önce KIRMIZI görülür, sonra geçirilir. Kabul tablosunda "önce kırmızı" yazan her
  satır için raporda o senaryonun kırmızı çıktısının özeti AYRI AYRI yer alır (tek senaryoda görmek yetmez).
- Belirteç, anahtar, imzalı adres, nesne yolu, öğrenci ve veli adı günlüğe, test çıktısına ve rapora YAZILMAZ; yalnız
  durum kodu, hata kodu, bayt ve süre yazılır.
- Arayüzde ya da iletişim kutusunda görünen her metin i18n nesnesinden gelir (`UI_METIN`, `MASAUSTU_METIN`, ana
  süreçte `ANA_MESAJLAR`). Yoruma ve test başlığına satır numarası yazılmaz; simge adı yazılır. Test kimlikleri
  `S-1` biçimindedir (harf, tire, sayı).
- Tasarım sistemi: ham hex renk, rastgele ölçü, `dark:` öneki, ham `<button>` / `<input>` yok; yalnız
  `components/ui/` bileşenleri. Arayüzde rol ya da izin soran kod YAZILMAZ.
- Windows dosyalarını yalnız kendi yarattığın geçici klasörlerde değiştir (`os.tmpdir()` altında); `C:\ProgramData`
  altına hiçbir şey yazma. Disk şifrelemesi durumunu değiştiren komut KOŞMA.
- Başlattığın her süreci kapat; koşu sonunda `tasklist` ile `electron.exe`, `postgres.exe`, `postgrest.exe`
  süreçlerinin kalmadığını göster (başka paketin o an koşan testine ait süreçleri öldürme; süreç numarasıyla ayır).
  Evre A'da başka işçi de gömülü veritabanı başlatan test koşuyor olabilir: bir test yalnız zaman aşımıyla düşerse
  bir kez yeniden koş ve rapora yaz.
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve hedefli `npx vitest run <dosya>` koş
  (`apps/web` paketi: `npx tsc --noEmit`, `npm run lint`, hedefli vitest). `tsc` başka paketin yarım işinden hata
  verirse o dosyaya dokunma, raporla. Satır atıf aracını depo KÖKÜNDEN koş:
  `node .claude/araclar/satir-atif-tara.js --ozet` ve `--basliklar --ozet` → `"isaretsiz":0`.
- Rapor: değişen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti · kırmızı görülen
  testler (senaryo başına) · karttan sapma (varsa, gerekçesiyle) · kapsam dışı bulgular.

---

## P1 — Ağ geçidi: program çağrısında oturum zorunluluğu ve zaman aşımı (Opus 5.5, efor `high`; Evre A)

**İş:** A1'i yazar (G1 – G5). Önce kırmızı: aşağıdaki S senaryoları bugünkü kodla yazılır ve kırmızı görülür; sonra
kural eklenir.

**Dosyalar (tam liste):**

- Değişir: `apps/desktop/src/cekirdek/gecit/gecit.ts` (kural, `zamanAsimiMs` alanı, başlık yorumundaki istek sırası)
- Değişen testler: `apps/desktop/tests/gecit.test.ts`, `apps/desktop/tests/arka-uc.test.ts`

`apps/desktop/src/cekirdek/arka-uc.ts` DEĞİŞMEZ. `supabase/functions` DEĞİŞMEZ.

**Senaryolar (gerçek arka uç, `tests/arka-uc.test.ts`; hepsi `Bearer <anon anahtar>` ile; beklenen 401):**

| No | Çağrı | Bugün |
|---|---|---|
| S-1 | `create-organization`, gövde `{}` | 500 |
| S-2 | `manage-child`, gövde `{}` | 400 |
| S-3 | `manage-fees`, gövde `{}` | 400 |
| S-4 | `lottery-report`, gövde `{}` | 400 |
| S-5 | `manage-lottery`, gövde `{}` | 400 |
| S-6 | `document-pdf`, gövde `{}` | 400 |
| S-7 | `create-organization` + saklı tekrar anahtarı | 200 saklı yanıt |
| S-8 | `manage-child` `import` (yazma kipi) + saklı tekrar anahtarı | 200 saklı yanıt |
| S-9 | `manage-lottery` `unlock` + saklı tekrar anahtarı | 200 saklı yanıt |

S-7 – S-9 için saklı kayıt, testte yeniden üretilen servis anahtarıyla PostgREST'e yazılır (dosyadaki mevcut kalıp:
`sirlariYukleVeyaUret` + `anahtarlariUret`); anahtar çıktıya yazılmaz.

**Kabul (komutlar `apps/desktop` içinde):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P1-1 | S-1 … S-9: her biri önce KIRMIZI görüldü (raporda dokuz ayrı kırmızı özet), sonra 401 `gecit-yetkisiz` | `npx vitest run tests/arka-uc.test.ts` → geçer |
| P1-2 | 16 programın her biri için `Bearer <anon>` ve başlıksız çağrı 401; program klasör listesi testte `kabuk` adlarından ya da dizinden okunur, elle yazılmaz | aynı dosya → geçer |
| P1-3 | Geçerli oturum bozulmadı: `manage-child` `{}` → 400 `gecersiz_girdi`; `create-organization` `{}` → 409; `lottery-report` olmayan kura → 404; olmayan program → 404 (oturumlu); oturumsuz olmayan program → 401 | aynı dosya → geçer |
| P1-4 | Birim (sahte kabuk): kural yalnız `/functions/v1` yolunda; `/rest/v1` anon okuma, `/storage/v1/object/public/…` ve `/auth/v1/token` davranışı değişmedi; kural gövde okunmadan önce (10 MB üstü oturumsuz gövde 401, 413 değil); servis anahtarı pencere dışından geçer, pencereden 401; kilit kapalıyken `gecit-kilitli` | `npx vitest run tests/gecit.test.ts` → geçer |
| P1-5 | Zaman aşımı, program yolu: `zamanAsimiMs: 200`, hiç çözülmeyen sahte kabuk → 504 `gecit-zaman-asimi`, günlükte `gecit-hata` (önek `/functions/v1`, durum 504); hemen ardından ikinci istek 200 | aynı dosya → geçer |
| P1-6 | Zaman aşımı, PostgREST yolu: yanıt vermeyen sahte üst akış → 504 `gecit-zaman-asimi`; zaman aşımına uğrayan istek yeniden DENENMEZ (üst akış tek istek görür) | aynı dosya → geçer |
| P1-7 | Geç gelen sonuç zararsız: zaman aşımından sonra kabuk çözülürse ya da reddederse süreçte yakalanmamış hata oluşmaz, ağ geçidi yanıt vermeyi sürdürür | aynı dosya → geçer |
| P1-8 | `zamanAsimiMs` verilmezse değer 60 000 (sabit üzerinden iddia); `arka-uc.ts` farkı boş | `git diff --stat -- src/cekirdek/arka-uc.ts` → çıktı yok |
| P1-9 | Tür ve lint | `npm run typecheck` → 0 hata · `npm run lint` → 0 hata |

`tests/gecit.test.ts`teki mevcut beş `/functions/v1` iddiası (404, 413, 502, 500) yalnız anon başlıkla çağırıyor;
kuraldan sonra oturum belirteciyle çağıracak biçimde güncellenir — iddianın kendisi (durum kodu) değişmez.
`tests/arka-uc.test.ts`teki "manage-child oturumu doğrulamaz" yorumu güncellenir.

---

## P2 — PDF programları ve uzun iş: gerçek arka uç testleri (Opus 5.5, efor `high`; Evre A)

**İş:** A2 ve A3'ü yazar; dört PDF programını gerçek gömülü yığında sınar (K-Y7-16 (a)); tıkama eşiğini sabitler
(G6). ÜRÜN KODU DEĞİŞMEZ: bir test kırmızı kalıyorsa program ya da ağ geçidi düzeltilmez — işçi durur ve lidere
ölçümüyle döner.

**Dosyalar (tam liste):**

- Yeni: `apps/desktop/tests/yardimci/pdf-denetim.ts`, `apps/desktop/tests/yardimci/pdf-fikstur.ts`,
  `apps/desktop/tests/pdf-programlari.test.ts`

Arka ucu başlatma kalıbı `tests/arka-uc.test.ts`ten OKUNARAK alınır (o dosya P1'indir, dokunulmaz); yeni test kendi
kurulumunu taşır. Çağrılar geçerli oturum belirteciyle yapılır.

**Kabul (komutlar `apps/desktop` içinde):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P2-1 | Denetim yardımcısı: `pdf-lib` + gömülü yazı tipiyle üretilmiş, Türkçe harfli metin taşıyan PDF'te yedi harf `var`; yalnız `abc` yazan PDF'te yedisi `yok` (olumsuz denetim); `%PDF-` ile başlamayan girdide hata | `npx vitest run tests/pdf-programlari.test.ts` → geçer |
| P2-2 | Kayıt belgesi: üç formun her biri için `generate` 200; `sign-view` adresi 200, `application/pdf`; özet: sayfa ≥ 1, yedi harf `var`; her üretimde veri kökündeki `dosyalar` klasöründe `documents` kovasının dosya sayısı 1 artar | aynı dosya → geçer |
| P2-3 | Makbuz: tohumdaki ödeme için `receipt` 200 ve `mevcut` `false`; ikinci çağrıda `mevcut` `true` ve aynı `id` (yeniden üretmez); imzalı adresten okunan PDF'te sayfa ≥ 1 | aynı dosya → geçer |
| P2-4 | Kura raporu (300 sonuç): 200 ve `path`; kullanıcı oturumlu istemcinin `documents` kovasından aldığı imzalı adres 200; özet: sayfa ≥ 2, yedi harf `var` | aynı dosya → geçer |
| P2-5 | Devamsızlık yazısı: `generate-letter` 200, uyarı satırı `gonderildi` ve `belge_path` dolu; `sign-letter-url` adresi 200 ve `content-disposition` `attachment`; özet: yedi harf `var`; ikinci `generate-letter` 409 `gecersiz_durum` | aynı dosya → geçer |
| P2-6 | Uzun iş (G6): 300 sonuçlu kura raporu çağrısı sürerken test sürecindeki 10 ms'lik sayaçla ölçülen en uzun tıkanma ≤ 250 ms; aynı anda atılan `/rest/v1/organizations` okuması ≤ 1 000 ms içinde 200. Ölçülen iki değer rapora yazılır | aynı dosya → geçer |
| P2-7 | Günlük: koşu sonunda günlük dosyasında `eyJ`, deneme verisindeki ad ve soyadlar ve imzalı adres belirteci geçmez | aynı dosya → geçer |
| P2-8 | Sahiplik ve tür | `git status --short -- tests/pdf-programlari.test.ts tests/yardimci` → yalnız üç yeni dosya · `npm run typecheck` → 0 hata · `npm run lint` → 0 hata |

---

## P3 — "PDF raporu" kaydetme ve pencere testleri (Opus 5.5, efor `medium`; Evre B; `frontend-design` becerisi devrede)

**İş:** K-Y7-15 (a) ve A4: "Dışa aktar" menüsünün PDF öğesi masaüstünde `belgeyiPdfKaydet` ile kaydeder (G11).
Pencere testleri: kayıt belgesi, makbuz, PDF raporu (K-Y7-16 (a)). Yazdırma alanı kayıt bitene dek ekranda
(yazdırma ortamında) kalmalıdır: bugünkü etki alanı çağrıdan hemen sonra kaldırıyor; masaüstü dalında kaldırma
`belgeyiPdfKaydet` çözüldükten sonra yapılır. Çift tıklama kilidi (`kilit`, `calisan`) kayıt boyunca tutulur.

**Ek iş — K-Y7-17 (b), kullanıcı onayı 2026-12-14 "Evet, P3'e ekle":** kura sayfasının veri katmanı (`kuraFetch`)
masaüstünde ağ geçidine oturumla gider. **A5:** `apps/web/src/features/kura-public/api.ts` içinde köprü VARKEN
(`masaustuKoprusu()` null değil) adres ve anon anahtar `kopru.baglanti`'dan alınır (`baglanti` null ise hata
fırlatılır), isteğe `apikey` yanında `Authorization: Bearer <oturum belirteci>` eklenir; belirteç paylaşılan
istemcinin `supabase.auth.getSession()` sonucundan okunur, oturum yoksa istek ATILMAZ ve hata fırlatılır. Köprü
YOKKEN (tarayıcı kipi) davranış harfiyen bugünkü gibidir: adres ve anahtar ortam değişkeninden, yalnız `apikey`
başlığı, `Authorization` YOK. Dışa açılan işlevlerin imzası (`fetchKuraStatus`, `fetchKuraPublicPayload`,
`KuraSuresiDolduError`) ve yanıt eşlemesi değişmez; dosyanın başlık yorumu iki kipi anlatacak biçimde güncellenir.
Kapsam dışı (Y7-4): tören sahnesinin yeni pencerede açılması, sayfanın masaüstü akışı, gerçek kurayla pencere testi.

**Dosyalar (tam liste):**

- Değişir: `apps/web/src/lib/print.ts`, `apps/web/src/components/ui/disa-aktar-menusu.tsx`,
  `apps/web/src/components/ui/messages.ts` (iki yeni metin: `disaAktar.pdfKaydet`, `disaAktar.pdfKaydedildi`),
  `apps/web/src/features/kura-public/api.ts` (K-Y7-17)
- Değişen testler: `apps/web/tests/ui/disa-aktar-menusu.test.tsx`, `apps/web/tests/print-baslik.test.ts`,
  `apps/desktop/tests/e2e/panel.spec.ts` (yalnız `DISA_AKTAR` sabiti, "köprü — yazdırma" testi — artık kayıt
  penceresi taklidiyle PDF'in yazıldığını ölçer — ve bayat "manage-child oturumu doğrulamaz" yorumu)
- Yeni test: `apps/desktop/tests/e2e/pdf.spec.ts`, `apps/web/tests/features/kura-public/api.test.ts` (K-Y7-17)

**Kabul:**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P3-1 | `belgeyiPdfKaydet`: köprü varken `pdfKaydet` bir kez ve `<belge adı> — gg.aa.yyyy` önerisiyle çağrılır, sonucu aynen döner; köprü yokken `{ durum: 'hata' }`; `belgeAdiylaYazdir` testleri değişmeden geçer | `apps/web`: `npx vitest run tests/print-baslik.test.ts` → geçer |
| P3-2 | Menü, köprü YOK (tarayıcı kipi): etiket `PDF raporu (yazdır)`, `window.print` bir kez — mevcut iddialar değişmeden geçer | `apps/web`: `npx vitest run tests/ui/disa-aktar-menusu.test.tsx` → geçer |
| P3-3 | Menü, köprü VAR (önce kırmızı): etiket `PDF raporu (kaydet)`; tıklanınca `window.print` ÇAĞRILMAZ, `pdfKaydet` bir kez çağrılır; köprü çözülene dek yazdırma alanı belgede durur ve tetik kilitlidir; `kaydedildi` → başarı bildirimi, `hata` → hata bildirimi, `vazgecildi` → bildirim yok; üçünde de alan kaldırılır ve tetik açılır | aynı dosya → geçer |
| P3-4 | Dışa aktarma kullanan ekran testleri bozulmadı | `apps/web`: `npx vitest run tests/routes tests/ui` → geçer |
| P3-5 | Web kapıları | `apps/web`: `npx tsc --noEmit` → 0 hata · `npm run lint` → 0 hata (tasarım bekçisi dahil) |
| P3-6 | E-1 (pencere, kayıt belgesi): öğrenci için kayıt belgesi ekrandan üretilir ve açılır (üretimin ardından kendiliğinden ya da üretilen belgeler listesindeki görüntüleme eylemiyle — ekranın bugünkü akışı neyse); taklit kaydında açılan yol sayısı 1 artar, uzantı `.pdf`; o dosyanın özeti (A2): sayfa ≥ 1, yedi harf `var` | `apps/desktop`: `npm run e2e -- tests/e2e/pdf.spec.ts` → geçer |
| P3-7 | E-2 (pencere, makbuz): bir ödemenin "Makbuz PDF" düğmesi PDF'i üretir ve açar; açılan dosya `%PDF-` ile başlar; başarı bildirimi görünür. Tohumdaki ödeme ekranda yoksa ödeme ekrandan kaydedilir | aynı komut → geçer |
| P3-8 | E-3 (pencere, PDF raporu): Öğrenciler ekranında "Dışa aktar → PDF raporu (kaydet)" kayıt penceresi taklidindeki yola PDF yazar; özet: sayfa ≥ 1, ilk sayfa 595 × 842 punto (± 1); bildirim görünür; `window.print` çağrılmadı | aynı komut → geçer |
| P3-9 | E-4 (pencere, vazgeçme): kayıt penceresi taklidi yol vermezse dosya yazılmaz, bildirim çıkmaz, menü yeniden kullanılabilir | aynı komut → geçer |
| P3-10 | Güncellenen panel testi | `apps/desktop`: `npm run e2e -- tests/e2e/panel.spec.ts` → geçer |
| P3-11 | Masaüstü tür ve lint | `apps/desktop`: `npm run typecheck` → 0 hata · `npm run lint` → 0 hata |
| P3-12 | K-Y7-17, köprü VAR (önce kırmızı): `fetchKuraStatus` isteği köprünün adresine gider; başlıklarda köprünün anon anahtarı `apikey` olarak ve `Authorization: Bearer <oturum belirteci>` var; oturum yokken `fetch` ÇAĞRILMAZ ve hata fırlar; `baglanti` null iken hata fırlar | `apps/web`: `npx vitest run tests/features/kura-public/api.test.ts` → geçer |
| P3-13 | K-Y7-17, köprü YOK (tarayıcı kipi): istek ortam değişkenindeki adrese gider, `apikey` var, `Authorization` başlığı YOK; 410 yanıtı `KuraSuresiDolduError`, 404 yanıtı `kod_bulunamadi` hatası (bugünkü davranış) | aynı dosya → geçer |
| P3-14 | Kura sayfası testleri bozulmadı | `apps/web`: `npx vitest run tests/routes/kura.test.tsx tests/features/kura-public` → geçer |
| P3-15 | E-5 (pencere, önce kırmızı): oturum açık pencerede `/kura/<uydurma 16 haneli onaltılık kod>` açılınca `lottery-verify` isteği ağ geçidinden 404 alır (401 değil) ve sayfa "bulunamadı" durumunu çizer (`NotFoundBlock`: `KURA_PUBLIC_METIN.bulunamadi.baslik`); genel hata durumu (`KURA_PUBLIC_METIN.hata.baslik`) çizilmez — anahtar adı 2026-12-14'te P3 işçisinin bulgusuyla düzeltildi, ölçülen durum aynı. Rota pencerede uygulama içi gezinmeyle açılamıyorsa yönlendirici DEĞİŞTİRİLMEZ: işçi durur ve lidere döner | `apps/desktop`: `npm run e2e -- tests/e2e/pdf.spec.ts` → geçer |

Pencere testleri derlenmiş web paketini (`apps/web/dist`) okur: bu pakette `apps/web` içinde `npm run build` koşmak
İZİNLİDİR (Evre B'de tek işçi bu pakettir); web kaynağı değiştikten sonra uçtan uca koşudan önce yeniden derlenir.
Uçtan uca komutları koşmadan önce liderden "öbür işçiler boşta" teyidi alınır (Evre B'de tek işçi bu pakettir).
E-1 ya da E-2 ürün kodunda bir kusur gösterirse (ör. üretilen belge açılmıyor) düzeltme bu paketin dosya listesinde
değildir: işçi durur ve lidere döner.

---

## P4 — Satır atıf bekçisinin kapsamı (Opus 5.5, efor `medium`; Evre A)

**İş:** G10. Araç ve bekçi `supabase/functions` (`.ts`) ve `apps/web/scripts` (`.mjs`) dizinlerini de tarar; 10
program dosyasındaki 27 işaretsiz atıf simge adına çevrilir. Yalnız YORUM satırları değişir; kod satırına
dokunulmaz.

**Dosyalar (tam liste):**

- Değişir: `.claude/araclar/satir-atif-tara.js`, `apps/web/tests/satir-atif-bekcisi.test.ts`
- Değişir (yalnız yorum): `supabase/functions/_shared/rol-mantik.ts`, `document-pdf/belgeler.ts`,
  `document-pdf/sozlesme-metin.ts`, `lottery-report/index.ts`, `manage-attendance-alerts/index.ts`,
  `manage-bulletin-photos/index.ts`, `manage-driver-documents/index.ts`, `manage-guardian-documents/index.ts`,
  `manage-lottery/index.ts`, `purge-storage/index.ts` (hepsi `supabase/functions` altında)

`.mjs` eklenince `apps/web/scripts` altında işaretsiz atıf çıkarsa (lider ölçümü: 0) o dosyalar listede DEĞİLDİR:
işçi durur ve sayıyla lidere döner.

**Kabul (komutlar depo kökünde, aksi yazılmadıkça):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P4-1 | Önce kırmızı: kapsam genişletilip atıflar düzeltilmeden araç 27 işaretsiz sayar (raporda özet satırı) | `node .claude/araclar/satir-atif-tara.js --ozet` → `"isaretsiz":27` |
| P4-2 | Düzeltmeden sonra üç mod | `--ozet`, `--basliklar --ozet`, `--belgeler --ozet` → üçünde `"isaretsiz":0` |
| P4-3 | Bekçi araçla aynı sayar; taranan dosya sayısı arttı (önceki ve yeni sayı raporda); bekçinin öz-testlerine yeni dizinler ve `.mjs` için en az birer olumlu ve olumsuz örnek eklendi | `apps/web`: `npx vitest run tests/satir-atif-bekcisi.test.ts` → geçer |
| P4-4 | Program dosyalarında yalnız yorum değişti | `git diff -U0 -- supabase/functions \| grep -E "^[+-]" \| grep -vE "^(\+\+\+\|---)" \| grep -vE "^[+-]\s*(//\|/\*\|\*)"` → çıktı yok (satır sonu yorumu değiştiyse o satırlar raporda tek tek, kod kısmının aynı kaldığı gösterilerek) |
| P4-5 | Programlar hâlâ derleniyor ve yükleniyor | `apps/desktop`: `npx vitest run tests/ef-derle.test.ts tests/ef-kabuk.test.ts` → geçer |
| P4-6 | Program kaynağını okuyan web testleri bozulmadı | `apps/web`: `npx vitest run tests/features tests/ef-supabase-js-surum-paritesi.test.ts` → geçer |
| P4-7 | Sahiplik | `git diff --name-only -- supabase .claude apps/web/tests/satir-atif-bekcisi.test.ts` → yalnız listedeki 12 dosya |
| P4-8 | Web tür ve lint | `apps/web`: `npx tsc --noEmit` → 0 hata · `npm run lint` → 0 hata |

Atıf çevirirken kural: hedef dosyadaki simge adı (işlev, sabit, anahtar, test başlığı) yazılır; hedef bulunamıyorsa
(dosyasız ya da belirsiz) atıf uydurulmaz — numara silinir ve cümle hedefi adıyla anlatır; göç dosyası atıfı TAM dosya
adıyla yazılırsa numara kalabilir (aralık dosyanın satır sayısını aşmamalı).

---

## Review Focus (bu koşunun en olası beş kırılma noktası; her birinin testi sahibi pakette)

1. **Oturum kuralı meşru bir çağrıyı keser ya da bir yolu açık bırakır** — oturum yenilenirken giden istek, servis
   anahtarıyla gelen pencere dışı çağrı, kilitliyken gelen istek, büyük gövdeli oturumsuz istek, sonradan eklenen
   program → P1-2, P1-3, P1-4.
2. **Saklı yanıt oturumsuz döner** (tekrar koruması yolu) → P1-1 (S-7 – S-9).
3. **PDF üretilir ama Türkçe harf kutu çıkar ya da dosya diske yazılmaz** — yazı tipi gömülmez, yol yerel saklamada
   çözülmez, ikinci üretim eskisini ezmez → P2-2 – P2-5 (olumsuz denetim P2-1), P3-6.
4. **Uzun program uygulamayı dondurur ya da zaman aşımı ağ geçidini kilitler** — 300 sonuçlu rapor, hiç dönmeyen
   program, geç gelen sonuç → P2-6, P1-5, P1-6, P1-7.
5. **"PDF raporu" boş ya da yarım kaydeder** — yazdırma alanı kayıt bitmeden kaldırılır, çift tıklama iki pencere
   açar, vazgeçince menü kilitli kalır → P3-3, P3-8, P3-9.

---

## Lider adımları

1. Onaydan sonra kartın DURUM satırı güncellenir (Y7-1 kartının bayat DURUM satırı da "KAPANDI 2026-12-14, commit
   `0bb91f60`" olarak düzeltilir); Evre A'nın üç oturumu açılır (P1 `high`, P2 `high`, P4 `medium`; `get_session` ile
   model ve efor doğrulanır). Dosya listeleri çakışmaz (ölçüldü: `gecit.ts` ve iki testi P1 · üç yeni test dosyası
   P2 · araç, bekçi ve 10 program dosyası P4).
2. Evre A denetimi: `git diff --name-only` paket listelerine karşı; her kabul satırı lider tarafından yeniden koşulur
   (işçiler boştayken). Hatalı iş aynı oturuma geri gider; iki geri gönderimde kapanmayan paket kullanıcıya taşınır.
3. Evre B: P3 açılır (`medium`, `frontend-design`); bitince aynı denetim.
4. Kapanış kapıları (lider; Docker Desktop önce Terminal panelinden açılır): `apps/desktop` — `npm run typecheck`,
   `npm run lint`, `npx vitest run`, `npm run e2e`, `npm run duman`, `node arac/pgtap-kos.ts` (116 dosya, 4 952
   iddia — değişmemeli), `node arac/parite.ts` (fark değişmemeli) · `apps/web` — `npx tsc --noEmit`, `npm run lint`,
   `npx vitest run`, `npm run build` · depo kökü — satır atıf aracı üç modda `"isaretsiz":0` · `graphify update .`.
5. Koşu kaydı karta, ölçümler aşama planının "ölçülenler" satırına, devirler Y7-3 ve Y7-4 satırlarına, özet hafızaya
   yazılır; CLAUDE.md'de bekçinin taradığı dizinler anılıyorsa güncellenir; 5 satırlık özet ve commit önerisi
   kullanıcıya sunulur (tek commit: `feat(masaustu): Y7-2 — …`). Push yok (aşama kapanışında).

Sanal makine koşusu bu kartta YOK.

---

## Koşu sonunda bilinçli olarak açık kalanlar

- Devamsızlık yazısının pencere düzeyinde testi (Y7-3: zamanlayıcı uyarıyı ürettikten sonra) — K-Y7-16 (a).
- Kura raporunun pencere düzeyinde testi ve `lottery-verify`ın kaderi (Y7-4).
- Sekiz ekrandaki `Yazdır / PDF` düğmesinin doğrudan PDF kaydetmesi (K-Y7-15 (b) seçilirse Y7-5).
- Zamanlayıcının programları hangi kimlikle çağıracağı (Y7-3; G13).
- Beş programın kendi içinde `getUser` çağırmaması: ağ geçidi kuralıyla kapatıldı, program kaynağı değişmedi. Tam
  yeniden yazımda (Y10) ya da programlar ağ geçidi dışından çağrılır olursa yeniden ele alınır.
- Zaman aşımına uğrayan programın iptal edilmemesi (bugünkü davranış; ölçülen en uzun program 169 ms).
- Paketli programda PDF senaryoları (Y7-10).

---

## Koşu kaydı

- **2026-12-14 — G2 dayanak düzeltmesi (P1 işçisinin bulgusu, lider kodda doğruladı).** G2'deki "isteği oturum
  belirteciyle gider" cümlesi yalnız `fetchLotteryPublicStatus` için doğrudur (`supabase.functions.invoke`).
  `apps/web/src/features/kura-public/api.ts` içindeki `kuraFetch`, `lottery-verify` programını çıplak `fetch` ile ve
  yalnız `apikey` başlığıyla çağırır; adresi de köprüden değil derleme zamanı değişkeninden (`VITE_SUPABASE_URL`)
  alır. Sonuç: G1 kuralından sonra `/kura/<kod>` sayfası (tören sahnesi ve doğrulama) masaüstünde 401 alır. Kural
  değişmez (istisna listesi yok); P1-2'ye `lottery-verify` için oturumsuz 401 / oturumlu 401-değil iddiası eklendi
  (kabul komutundaki aynı test dosyası). Sayfanın düzeltileceği koşu **kullanıcı kararı bekliyor (K-Y7-17)**.
- **2026-12-14 — Evre A lider denetimi (P1, P2, P4; geri gönderim yok).** Sahiplik: `git status` → P1 üç dosya, P2 üç
  yeni dosya, P4 on program dosyası + bekçi; liste dışı dosya yok. Lider ölçümleri: masaüstü `npm run typecheck` 0,
  `npm run lint` 0; `npx vitest run tests/gecit.test.ts tests/arka-uc.test.ts tests/gecit-istemci.test.ts
  tests/pdf-programlari.test.ts tests/ef-derle.test.ts tests/ef-kabuk.test.ts` → 6 dosya, 164 test geçti; süreç ve
  `.bin` artığı yok. Web: `npx vitest run tests/satir-atif-bekcisi.test.ts` → 121 geçti, `npx tsc --noEmit` 0,
  `npm run lint` 0. Satır atıf aracı üç modda `"isaretsiz":0` (yorum modu toplam 218 → 227).
  - **P1:** kural `gecit.ts` içinde (4d) adımı olarak, belirteç doğrulamasının ardında ve yönlendirmeden önce; S-1 …
    S-9, 16 programın dizinden okunan listesi, gövdeden önce 401, kilit önceliği, üç zaman aşımı testi yerinde.
    `ZAMAN_ASIMI_MS` test iddiası için dışa açıldı. `lottery-verify`: yalnız `apikey` 401, oturumla 404
    `kod_bulunamadi`. İşçi kırmızıları `gecit.ts`in HEAD sürümüne karşı scratchpad ayarıyla gördüğünü bildirdi.
  - **P2:** 13 test; işçinin son ölçümü tıkanma 40 ms, en yavaş okuma 65 ms (eşikler 250 ms / 1 000 ms). **Bilinen
    sınır (işçi bulgusu):** programlar yazı tipini bütünüyle gömer; "yedi harf `var`" yazı tipinin o harfleri
    taşıdığını kanıtlar, harfin sayfadaki metinde doğru yazıldığını kanıtlamaz (bir program `ğ` yerine `?` yazsa
    yakalanmaz). G8 yöntemi değişmedi; metin düzeyinde denetim Y7-10 turunda gözle yapılır. Olumsuz denetimlerin
    "yardımcı bozulunca düşer" kanıtı alınamadı (işçinin geçici bozma düzenlemesi reddedildi); olumsuz örnekler
    (yalnız `ğ`, `abc`, glif 0) testte duruyor.
  - **P4:** işçi oturumu `.claude` altına yazamadı ("yalnız klasörü paylaşıyor"); beş satırlık araç yamasını lider
    okuyup uyguladı (`.claude/araclar` liderin yazdığı alan; CLAUDE.md "Çalışma düzeni"). `git diff --name-only --
    supabase .claude apps/web/tests/satir-atif-bekcisi.test.ts` → 12 dosya. Yorum dışı değişen iki satır satır sonu
    yorumudur (`MAX_UPLOAD_BYTES`, `MAX_PHOTO_BYTES`); kod kısmı aynı. Taranan dosya 1 235 → 1 278; bekçinin taban
    eşiği 1 278. Kapsam dışı: programlarda uzantısız atıflar (`manage-media:…` biçimi) araç ve bekçinin tanımadığı
    biçimde duruyor.
  - **Masaüstü uçtan uca (lider, Evre A sonunda, işçiler boştayken):** `npm run e2e` → 93 geçti, 0 kaldı (18,0 dk);
    oturum kuralı mevcut pencere akışlarından hiçbirini bozmadı.
  - **K-Y7-17 kararı (kullanıcı, 2026-12-14 "Evet, P3'e ekle"):** kura sayfasının oturumlu çağrısı bu koşuda, P3'ün
    dosya listesine eklenerek yapılır (P3 bölümündeki ek iş, A5, P3-12 … P3-15); paket sayısı 4 kalır. Tören
    sahnesinin yeni pencerede açılması ve gerçek kurayla pencere testi Y7-4'tedir.
  - **Kapsam dışı bulgular:** `tests/arka-uc.test.ts` geçici klasörlerini `describe` gövdesinde açıyor; süzgeçli
    koşuda boş `ilkadim-arka-uc-*` klasörleri geçici dizinde kalıyor · `tests/e2e/panel.spec.ts` içindeki
    "manage-child oturumu doğrulamaz" yorumu bayat (dosya P3'ün listesinde; P3 brief'ine eklenir).
- **2026-12-14 — Evre B lider denetimi (P3; geri gönderim yok).** Sahiplik: dört kaynak dosya (`lib/print.ts`,
  `components/ui/disa-aktar-menusu.tsx`, `components/ui/messages.ts`, `features/kura-public/api.ts`), üç değişen
  test, iki yeni test; liste dışı dosya yok; değişen testlerde silinen iddia yok. `belgeyiPdfKaydet` ve yazdırma
  başlığı aynı yardımcıdan (`tarihliBelgeAdi`) ad üretir. Menü masaüstünde `PDF raporu (kaydet)` gösterir, kayıt
  çözülene dek alanı ve kilidi tutar; belge adı tıklama anında saklanır. `kuraFetch` iki kipli (`kuraBaglantisi`).
  - **P3-15 metin düzeltmesi:** kartta yanlış anahtar yazılmıştı; sayfa `kod_bulunamadi` hatasında `NotFoundBlock`
    çizer. E-5 `KURA_PUBLIC_METIN.bulunamadi.baslik` metnini ve genel hata başlığının çizilmediğini ölçer.
  - **Bilinen sınır:** `tests/e2e/pdf.spec.ts` kura metinlerini web'in metin nesnesinden ithal edemedi (masaüstü
    tür denetimi `nodenext`; `features/kura-public/messages.ts` uzantısız iki ithal taşıyor, `TS2835`). Metinler
    dosyanın başındaki `M` sabitinde, yanlarında anahtar adıyla durur; web metni değişirse elle güncellenir.
- **2026-12-14 — Kapanış kapıları (lider, işçiler boştayken).**
  - `apps/web`: `npx tsc --noEmit` 0 · `npm run lint` 0 · `npx vitest run` 411 dosya / 7 404 test geçti ·
    `npm run build` 0 · `npm run check:bundle` 0 · `npm run check:headers` 0.
  - `apps/desktop`: `npm run typecheck` 0 · `npm run lint` 0 · `npx vitest run` 68 dosya / 1 106 test geçti ·
    `npm run e2e` 98 geçti, 0 kaldı (18,5 dk; E-1 … E-5 dahil) · `npm run duman` `DUMAN_OK` ·
    `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4952` → 116 dosya, 4 952 geçti, 0 başarısız.
  - Depo kökü: satır atıf aracı üç modda `"isaretsiz":0` (yorum 227, başlık 5, belge 8 921) · `graphify update .`
    koşuldu · koşu sonunda `electron.exe`, `postgres.exe`, `postgrest.exe` süreci yok.
  - **Koşulamayan kapı:** `node arac/parite.ts` → `PARITE_KOSULAMADI` (Docker kapalı; araç Docker'daki yerel
    yığını okur). Bu koşuda veritabanı ağacı değişmedi: `git diff --stat -- supabase/migrations supabase/tests
    supabase/seed.sql supabase/config.toml` boş; `supabase/functions` altında yalnız yorum değişti. Parite Y7-3
    kapanışında (ya da kullanıcı isterse commit'ten önce) koşulur.
- **Dersler:** (1) kart dayanak cümlesi yazarken aynı programı çağıran BÜTÜN istemci yolları aranır (`invoke` ve
  çıplak `fetch`); G2 tek yola bakılarak yazılmıştı. (2) İşçi oturumu `.claude` altına yazamaz: araç dosyası
  içeren paket ya lidere bırakılır ya da yaması işçiden alınır. (3) Pencere testleri derlenmiş web paketini okur:
  web kaynağı değişen pakette `npm run build` izni brief'e yazılır. (4) `pgtap-kos.ts` ve `parite.ts`
  `ILKADIM_VERI` ister; pgTAP tam koşuda iki `--beklenen` bayrağı zorunludur.
