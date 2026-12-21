# Y7-3 — Zamanlayıcı ve bekleyen imha (paket kartı)

> **DURUM:** ONAYLI 2026-12-14 — kullanıcı "Evet, onaylıyorum": kartın tamamı + K-Y7-18 (a) üç silme işi tek ekranda,
> tek onayla + K-Y7-19 (a) 30 gün sonra hatırlatma + A5 metinleri + G1 … G17 itirazsız. Kartı Opus 5.5 oturumu
> yazdı; kullanıcı modeli Fable 5.2'ye çevirdi, dağıtımı lider (Fable 5.2, efor `high`) yaptı. **Evre A KABUL
> 2026-12-14** (P1 ∥ P2 ∥ P3; bir geri gönderim: P1 test verisi). **Evre B KABUL 2026-12-14** (P4; geri
> gönderimler: P3 liste tazeleme, P4 test). **Koşu bitti 2026-12-14**; kapanış kapılarının tamamı yeşil (parite dahil).
> **KAPANDI 2026-12-14, commit `95f342a5`.**
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-11-y7-yerel-karsiliklar-plani.md` (Y7-3 satırı, "Yaşayan altı gece
> işi" tablosu, K-Y7-7, K-Y7-8, Review Focus 3, güvenlik girdisi 4). **Tasarım:**
> `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md`. **Devirler (Y7-2):** devamsızlık yazısının
> pencere testi · zamanlayıcının programları hangi kimlikle çağıracağı (Y7-2 G13).

**Hedef:** Bu koşunun sonunda (1) üç bakım işi (geciken aidatı işaretleme, geçici anahtarları temizleme, devamsızlık
uyarısı üretme) program açılınca ve açık kaldığı her yeni günde kendiliğinden, günde bir kez koşar; (2) kalıcı silme
yapan üç iş kullanıcı onayı olmadan HİÇ koşmaz; (3) süresi dolan kayıt varsa yönetici kaç kaydın silineceğini görür,
onaylar ya da erteler ve kararı işlem kaydına yazılır; (4) onaylanan öğrencinin dosyaları diskten de silinir;
(5) devamsızlık yazısı gerçek pencerede, zamanlayıcının ürettiği uyarıdan üretilir ve kaydedilir.

**Yaklaşım:** İş kuralları veritabanı işlevlerinde durur ve değişmez; migration YOKTUR. Ana süreç işlevleri `psql` ile
çağırır. Son koşu kaydı, veritabanında zaten var olan `cron.job_run_details` tablosuna işin kendisiyle AYNI işlemde
(transaction: ya hepsi yazılır ya hiçbiri) yazılır; yarıda kalan işin kaydı da oluşmaz, sonraki açılışta iş yeniden
koşar. Silinecek sayı, kuralı kopyalamadan bulunur: silme işlevi bir işlem içinde çağrılır, döndürdüğü sayı okunur ve
işlem geri alınır ("kuru koşu").

---

## Kanıt (2026-12-14, HEAD `a39e11ef`)

Ölçümler gerçek gömülü yığında, geçici ASCII kökte, `supabase/seed.sql` (ve gerektiğinde `pdfFiksturSql()`) ile
koşuldu. Betikler scratchpad'de kaldı; geride `postgres` süreci ve klasör kalmadığı doğrulandı.

| Konu | Ölçüm |
|---|---|
| İş listesi | `cron.job` altı satır: aşama planındaki altı ad, hepsi etkin; komutların hepsi `select public.<işlev>()` |
| Çağrı süresi | Altı işlevin her biri `psql` ile 60 – 85 ms (süreç açılışı dahil) |
| Tekrar | `mark_overdue_invoices` ve `scan_attendance_alerts` ikinci koşuda 0 döner, veri değişmez |
| Saat dilimi | Sunucu UTC; işlevler günü kendileri `Europe/Istanbul` ile hesaplar (katalog gövdeleri okundu) |
| Yalnız tohumla etki | Üç sessiz iş tohumlu kökte 0 satır değiştirir → mevcut testlerin verisi bozulmaz |
| Devamsızlık | "Can"a geçmiş 12 gün devamsızlık eklenince tarama 1 uyarı üretir: `resmi_yazi`, `bekliyor` (tohumdaki kuralın eşiği 10 gün) |
| Kuru koşu | Süresi dolmuş 1 öğrenci, 40 işlem kaydı, 100 kura başvurusuyla `begin; select …; rollback;` → 1 / 40 / 100; üçü tek `psql` çağrısında 102 – 115 ms; ardından öğrenci, işlem kaydı, kuyruk, başvuru sayıları DEĞİŞMEDİ |
| Özet işlevi | `get_retention_summary` öğrenci (1) ve işlem kaydı (40) için aynı sayıyı verir; kura başvurusu sayısı vermez ve kullanıcı oturumu ister |
| Aynı işlemde kayıt | `--single-transaction` içinde iş + `cron.job_run_details` satırı yazılır; ikinci ifade hata verince iş de geri alınır (öğrenci silinmedi) |
| Sayı denetimi | Beklenen sayı tutmayınca `raise exception 'sayi_degisti'` → çıkış kodu 3, stderr'de `sayi_degisti`, hiçbir satır yazılmadı |
| Dosya imhası | Onaydan sonra kuyrukta 1 `documents` satırı; `purge-storage` 154 ms'de `{"secilen":1,"silinen":1,"kalan":0}` döndü, dosya diskten silindi. Disk şifrelemesi KAPALIYKEN ve dosya aşı kartı (sağlık taraması) iken de silme çalışıyor |
| İşlem kaydı | `purge_departed_children` ve `purge_audit_log` kendi `data.deleted` satırını aktörsüz yazar; `anonimize_lottery_applications` HİÇ yazmaz |
| Arayüz metni | KVKK ayarlarındaki "Saklama ve İmha" bölümü bugün "süresi dolan kayıtlar otomatik olarak imha edilir" diyor; masaüstünde yanlış olacak |

Süre ayarı boşken (varsayılan) öğrenci ve işlem kaydı imhası kapalıdır. Kura başvurusunun süresi sabittir (dönem
sonu + 6 ay) ve kapatılamaz.

---

## Kullanıcı kararları (ilk seçenek öneridir)

### K-Y7-18 — Üç silme işi nasıl onaylanır

- **(a) Tek ekranda, tek onayla (öneri).** Pencere üç satırı sayılarıyla gösterir (ayrılan öğrenci, işlem kaydı, kura
  başvurusu); "Onayla ve sil" üçünü birlikte yapar. Biri istenmiyorsa ilgili saklama süresi uzatılır ya da boşaltılır
  (kura başvurusu hariç: süresi sabit).
- (b) Her satırın kendi kutusu olur, yalnız işaretlenenler silinir. Daha esnek; onay başına bir seçim daha, testleri
  yaklaşık iki kat.

### K-Y7-19 — Onaydan ya da ertelemeden sonra ne zaman yeniden hatırlatılsın

İşlem kaydına süre girilince her gün birkaç eski satır daha dolar; aralık olmazsa uyarı hiç kaybolmaz.

- **(a) 30 gün sonra (öneri).** Üstteki uyarı şeridi 30 gün görünmez. KVKK ayarlarındaki sayılar ve düğme her zaman
  durur; isteyen beklemeden onaylar.
- (b) 7 gün sonra. Seçilirse `HATIRLATMA_GUN` 7 olur ve karttaki "30 gün" geçen metin ve ölçütler 7'ye çevrilir.

---

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **G1 — Çağrı yolu `psql`.** Zamanlayıcı ağ geçidinden geçmez ve hiçbir sunucu PROGRAMI çağırmaz; Y7-2 G13'ün
  "hangi kimlikle" sorusu böylece kapanır (servis anahtarı zamanlayıcıya verilmez). Uygulama kilitliyken ve disk
  şifrelemesi kapalıyken de sessiz işler koşar: pencereye veri döndürmezler.
- **G2 — Son koşu kaydı `cron.job_run_details`.** Yeni tablo ve migration yok; kayıt yedekle birlikte taşınır. Başarılı
  koşu `status = 'succeeded'`, erteleme `status = 'ertelendi'`. Yılda yaklaşık 1 100 satır; temizlik yazılmaz.
  `apps/desktop/taklit/` DEĞİŞMEZ ("taklit kendiliğinden iş koşmaz" cümlesi doğru kalır; koşturan ana süreçtir).
- **G3 — "Bugün koştu mu" kuralı:** işin İstanbul gününe ait başarılı kaydı yoksa koşar. Kaçırılan gün sayısı önemsizdir:
  üç gün kapalı kalan program açılışta BİR kez koşar. Saat geri alınıp aynı güne dönülürse kayıt bulunur, koşmaz;
  gelecek tarihli kayıt bugünü engellemez.
- **G4 — Kayıttaki zaman `simdi()` değeridir**, veritabanının `now()`u değil: karar ve kayıt aynı saati kullanır, sahte
  saatli test gerçek veritabanıyla yazılabilir.
- **G5 — Ne zaman bakılır:** arka uç hazır olup yetim dosya temizliği bitince ilk tur (açılışı bekletmez), sonra 15
  dakikada bir. Gün değişmediyse ve bugünün üç işi bittiyse veritabanına gidilmez. Uykudan dönüş için ayrı olay
  bağlanmaz: 15 dakikalık denetim yeter.
- **G6 — Hata:** bir işin hatası öbürlerini engellemez; sonraki denetimde yeniden denenir; günlüğe aynı iş için günde
  yalnız bir `zamanlayici-hata` satırı düşer (iş adı; hata metni yazılmaz).
- **G7 — Kapanış:** `durdur()` süren işi bekler, yenisini başlatmaz (bugünkü yetim temizliği kalıbı). Kapanış sınırı
  (20 sn) aşılıp süreç ölürse işlem geri alınır; iş sonraki açılışta tamamlanır.
- **G8 — İmha sessiz yoldan ERİŞİLEMEZ.** Sessiz iş listesi ile imha listesi ayrı dosyadadır; `cron.job.command` metni
  hiçbir yerde çalıştırılmaz. Bekçi testi iki listenin birleşiminin `cron.job` ile birebir olduğunu ve üç imha
  işlevinin adının `src` ağacında yalnız `imha.ts`te geçtiğini ölçer. Yeni bir gece işi eklenirse test kırılır.
- **G9 — Onay, ekranda görülen sayıya verilir.** Onay isteği gösterilen üç sayıyı taşır. Öğrenci ya da kura sayısı o
  sırada değiştiyse hiçbir şey silinmez, ekran yeni sayıyla yeniden sorar. İşlem kaydı sayısı yalnız AZALDIYSA
  reddedilir: satırlar dakika dakika dolduğu için artış olağandır.
- **G10 — Onay tek işlemdir:** üç silme + üç koşu kaydı + işlem kaydı satırı birlikte yazılır ya da hiçbiri yazılmaz.
- **G11 — İşlem kaydı:** iki yeni eylem adı: `retention.purge_approved`, `retention.purge_postponed`; aktör oturum
  sahibi, `entity_type = 'retention_policy'`, `diff` yalnız üç sayı. Silme işlevlerinin kendi satırları değişmez.
- **G12 — Dosyalar aynı onayın parçasıdır:** pencere, onay başarılı olunca var olan `processPurgeQueue` işlevini
  (`purge-storage`, kullanıcı oturumuyla) `kalan` 0 ya da `secilen` 0 olana dek, en çok 50 tur çağırır. Bu adım
  düşerse kayıtlar silinmiş kalır, uyarı gösterilir ve bugünkü "Bekleyen dosyaları sil" düğmesi işi tamamlar.
- **G13 — Yer:** üst uyarı şeridi (disk şifrelemesi şeridinin altında, her ekranda; yalnız G14 koşulunda) + KVKK
  ayarlarındaki "Saklama ve İmha" bölümünde kart. Kendiliğinden açılan pencere YOK.
- **G14 — Şerit koşulu:** üç sayının toplamı > 0 VE son K-Y7-19 süresi içinde onay / erteleme yok. Gelecek tarihli karar
  (saat geri alınmış) yok sayılır, şerit görünür.
- **G15 — Evreler:** Evre A: P1 ∥ P2 ∥ P3 (dosyaları çakışmaz) → Evre B: P4. Köprü sözleşmesi dosyasını P2 İLK adımda
  yazar; P3 arayüz imzalarını bu karttan (A3) alır.
- **G16 — Pencere testinde saat:** aşama planındaki "saat ileri alınmış kök" yerine veri geriye alınır (kayıt ve silinme
  tarihleri). İşlevler veritabanının gerçek saatini okur; yalnız programın saatini ileri almak onları etkilemez,
  bilgisayarın saati de değiştirilmez. Gün dönmesi ve saat geri alma sahte saatle P1'de ölçülür.
- **G17 — Yedek:** "imhadan önce kendiliğinden yedek" bu koşuda YOK (K-Y7-8; Y8-4'ün zorunlu ölçütü). Ekranda yedek sözü
  verilmez.

---

## Arayüzler (paketler arası sözleşme; imzalar bağlayıcı)

### A1 — Zamanlayıcı (P1 yazar; P4 bağlar) — `apps/desktop/src/cekirdek/zamanlayici/`

```ts
// isler.ts — sıra bağlayıcı; imha adı İÇERMEZ
export const SESSIZ_ISLER = [
  { ad: 'mark-overdue-invoices', islev: 'mark_overdue_invoices' },
  { ad: 'cleanup-idempotency-keys', islev: 'cleanup_idempotency_keys' },
  { ad: 'scan-attendance-alerts', islev: 'scan_attendance_alerts' },
] as const;
export type SessizIs = (typeof SESSIZ_ISLER)[number]['ad'];
export function istanbulGunu(an: number): string; // 'YYYY-MM-DD'

// kosu-kaydi.ts
export interface KosuKaydi {
  kosanlar(gun: string): Promise<ReadonlySet<string>>; // o İstanbul gününde 'succeeded' kaydı olan iş adları
  kos(ad: SessizIs, an: number): Promise<number>; // iş + kayıt tek işlemde; işlevin dönüşü; hata fırlatabilir
}
export function kosuKaydi(girdi: { psql: PostgresDenetcisi['psql'] }): KosuKaydi;

// zamanlayici.ts
export interface Zamanlayici {
  durdur(): Promise<void>; // yinelenebilir; süren işi bekler; hata fırlatmaz
}
export function zamanlayiciKur(girdi: {
  kayit: KosuKaydi;
  gunluk: Gunluk;
  once?: Promise<unknown>; // ilk tur bundan sonra (yetim temizliği)
  simdi?: () => number; // varsayılan () => Date.now()
  aralikMs?: number; // varsayılan 900_000
}): Zamanlayici;
```

Günlük olayları: `zamanlayici` `{ is, sonuc, sureMs }` · `zamanlayici-hata` `{ is }` (kayıt okunamazsa
`{ is: 'kayit-okuma' }`).

### A2 — İmha yöneticisi (P2 yazar; P4 bağlar) — `apps/desktop/src/cekirdek/zamanlayici/imha.ts`

```ts
export const IMHA_ISLERI = [
  { ad: 'purge-departed-children', islev: 'purge_departed_children', alan: 'ayrilanCocuk' },
  { ad: 'purge-audit-log', islev: 'purge_audit_log', alan: 'islemKaydi' },
  { ad: 'anonimize-lottery-applications', islev: 'anonimize_lottery_applications', alan: 'kuraBasvurusu' },
] as const;
export const HATIRLATMA_GUN = 30; // K-Y7-19 (a)
export interface ImhaYoneticisi {
  durum(): Promise<ImhaDurumu>; // kuru koşu + son karar; hata fırlatmaz
  onayla(beklenen: unknown): Promise<ImhaOnaySonucu>; // G9, G10; hata fırlatmaz
  ertele(): Promise<boolean>; // üç 'ertelendi' kaydı + işlem kaydı, tek işlem
  bekle(): Promise<void>; // süren çağrı varsa bitmesini bekler (arka uç durdururken)
}
export function imhaYoneticisi(girdi: {
  psql: PostgresDenetcisi['psql'];
  aktor: () => string | null; // sahibin kimliği; null ya da uuid değilse onayla / ertele başarısız
  gunluk: Gunluk;
  simdi?: () => number;
}): ImhaYoneticisi;
```

Üç çağrı birbirini bekler (aynı anda tek `psql`). `beklenen` yalnız üç alanı da 0 ya da büyük güvenli tam sayı olan
nesneyse kabul edilir; toplamı 0 ise sonuç `degisti`. SQL metnine yalnız doğrulanmış tam sayı, doğrulanmış uuid ve
koddaki sabitler girer. Günlük: `imha-onay` ve `imha-erteleme` (üç sayı), `imha-hata` `{ adim }`.

### A3 — Köprü (P2 yazar; P3 kullanır) — `packages/shared/src/masaustu-kopru.d.ts`

```ts
export interface ImhaSayilari {
  ayrilanCocuk: number;
  islemKaydi: number;
  kuraBasvurusu: number;
}
export type ImhaDurumu = { tamam: true; sayilar: ImhaSayilari; hatirlat: boolean } | { tamam: false };
export type ImhaOnaySonucu =
  | { tamam: true; silinen: ImhaSayilari }
  | { tamam: false; hata: 'degisti' | 'bilinmeyen' };
// IlkadimKoprusu'na eklenen üç üye
imhaDurumu(): Promise<ImhaDurumu>;
imhaOnayla(beklenen: ImhaSayilari): Promise<ImhaOnaySonucu>;
imhaErtele(): Promise<boolean>;
```

Kanallar (`KANALLAR` ve preload): `imhaDurumu: 'ilkadim:imha-durumu'`, `imhaOnayla: 'ilkadim:imha-onayla'`,
`imhaErtele: 'ilkadim:imha-ertele'`. Köprü `src/ana/kopruler/imha.ts`:

```ts
export interface ImhaKaynagi {
  readonly kilit: Pick<KilitYoneticisi, 'durum'>;
  readonly imha: Pick<ImhaYoneticisi, 'durum' | 'onayla' | 'ertele'>;
}
export function imhaKoprusunuBagla(baglam: { gunluk: Gunluk; arkaUcAl: () => ImhaKaynagi | null }): void;
```

Kapalı devre (emsal `kopruler/disk-sifreleme.ts`): gönderen uygun değilse, arka uç yoksa, kilit `acik` değilse ya da
kaynak hata verirse `{ tamam: false }` / `{ tamam: false, hata: 'bilinmeyen' }` / `false`; kaynak çağrılmaz.

### A4 — Arka uç (P4) — `ArkaUc` arayüzüne tek alan: `readonly imha: ImhaYoneticisi`

### A5 — Metinler (P3; BİREBİR, kart onayıyla onaylanmış sayılır)

`MASAUSTU_METIN.imha`:

| Anahtar | Metin |
|---|---|
| `seritEtiketi` | Bekleyen imha uyarısı |
| `serit(n)` | Saklama süresi dolan `n` kayıt var. Silinmeleri için onayınız gerekiyor. |
| `incele` | İncele |
| `ertele` | 30 gün sonra hatırlat |
| `ertelendi` | 30 gün sonra yeniden hatırlatılacak. |
| `kartBaslik` | Bekleyen imha |
| `kartAciklama` | Süresi dolan kayıtlar kendiliğinden silinmez; siz onayladığınızda silinir. |
| `bos` | Süresi dolan kayıt yok. |
| `ayrilanCocuk` | Ayrılan öğrenci kaydı |
| `islemKaydi` | İşlem kaydı satırı |
| `kuraBasvurusu` | Kura başvurusu (kişisel bilgileri silinir) |
| `onayaGec` | Gözden geçir ve onayla |
| `pencereBaslik` | Bekleyen imha — onaylıyor musunuz? |
| `pencereAciklama` | Aşağıdaki kayıtlar kalıcı olarak silinecek. Bu işlem geri alınamaz. Öğrencilerin fotoğraf ve belgeleri de silinir; fatura ve ödeme tutarları muhasebe için saklanır. |
| `onayla` | Onayla ve sil |
| `vazgec` | Vazgeç |
| `basari(n)` | `n` kayıt silindi. |
| `degisti` | Siz incelerken sayılar değişti. Hiçbir kayıt silinmedi; yeni sayıları kontrol edip yeniden onaylayın. |
| `dosyaKaldi` | Kayıtlar silindi ama bazı dosyalar silinemedi. "Bekleyen dosyaları sil" düğmesini kullanın. |
| `hata` | İşlem tamamlanamadı. Lütfen tekrar deneyin. |
| `okunamadi` | Bekleyen kayıtlar okunamadı. |
| `tekrarDene` | Tekrar dene |

`PRIVACY_METIN.saklama` (değişen dört metin; öbürleri aynı kalır):

| Anahtar | Yeni metin |
|---|---|
| `aciklama` | Ayrılan bir öğrencinin kaydının ne kadar süre tutulacağını belirleyin. Süresi dolan kayıtlar siz onayladığınızda silinir. |
| `sureYardim`, `islemSureYardim` | 1 ile 120 ay arasında bir değer girin. Alanı boş bırakıp kaydederseniz imha kapanır. |
| `onayDialog` / `islemOnayDialog` `aciklamaAc(ay)` | Süre `ay` ay olarak kaydedilecek ve imha AÇILACAK. Bu süreyi dolduran kayıtlar, siz onayladığınızda geri alınamaz biçimde silinir. (işlem kaydında "işlem kayıtları") |
| aynı iki `aciklamaKapat` | "otomatik imha KAPATILACAK" → "imha KAPATILACAK"; cümlenin kalanı aynı |

`audit` etiketleri: `retention.purge_approved` → "İmha onaylandı" · `retention.purge_postponed` → "İmha ertelendi".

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
- `supabase/` ağacı ve `apps/desktop/taklit/` yalnız OKUNUR; migration, pgTAP ve sunucu programı değişmez. Hangi
  kaydın silineceği kuralı Node ya da arayüz tarafında YENİDEN YAZILMAZ; sayı yalnız işlevin dönüşünden gelir.
- Önce test: her davranış için test önce KIRMIZI görülür, sonra geçirilir. Kabul tablosunda "önce kırmızı" yazan her
  satır için raporda o senaryonun kırmızı çıktısının özeti AYRI AYRI yer alır.
- Belirteç, anahtar, parola, imzalı adres, nesne yolu, öğrenci ve veli adı günlüğe, test çıktısına ve rapora
  YAZILMAZ; yalnız sayı, iş adı, durum kodu ve süre yazılır.
- Arayüzde ya da iletişim kutusunda görünen her metin i18n nesnesinden gelir (`MASAUSTU_METIN`, `PRIVACY_METIN`).
  Yoruma ve test başlığına satır numarası yazılmaz; simge adı yazılır. Test kimlikleri `Z-1` biçimindedir.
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
- Rapor: değişen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti · kırmızı görülen
  testler (senaryo başına) · karttan sapma (varsa, gerekçesiyle) · kapsam dışı bulgular.

---

## P1 — Zamanlayıcı çekirdeği ve son koşu kaydı (Opus 5.5, efor `high`; Evre A)

**İş:** A1 (G1 – G7). Emsal: tek uçuşlu, `unref` zamanlayıcılı, durdurulabilir izleyici
`src/cekirdek/disk-sifreleme/izleyici.ts`; `psql` kullanımı `src/cekirdek/gecit/dosya-kayit.ts`.

**Dosyalar (tam liste):**

- Yeni: `apps/desktop/src/cekirdek/zamanlayici/isler.ts`, `…/zamanlayici/kosu-kaydi.ts`, `…/zamanlayici/zamanlayici.ts`
- Yeni test: `apps/desktop/tests/zamanlayici.test.ts` (sahte saat + sahte `KosuKaydi`),
  `apps/desktop/tests/zamanlayici-kayit.test.ts` (gerçek gömülü PostgreSQL; kurulum kalıbı `tests/goc-tam.test.ts`)

**Kabul (komutlar `apps/desktop` içinde; P1-1 … P1-8 önce kırmızı):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P1-1 | Üç gün kapalı: son kayıt üç gün öncesine ait → açılışta her iş tam BİR kez, `SESSIZ_ISLER` sırasıyla koşar | `npx vitest run tests/zamanlayici.test.ts` → geçer |
| P1-2 | Aynı gün: ikinci kurulum (yeniden açılış) ve aynı gün içindeki sonraki denetimler hiçbir işi koşmaz; üç iş bittikten sonra aynı gün `kosanlar` da çağrılmaz | aynı dosya → geçer |
| P1-3 | İki gün açık: sahte saat 15 dakikalık adımlarla iki İstanbul gece yarısını geçer → iş başına toplam 3 koşu; gün sınırı UTC 21:00'dir (20:59'da koşmaz) | aynı dosya → geçer |
| P1-4 | Saat geri: bugünün kaydı varken saat aynı gün içinde geri alınır → koşmaz; saat bir gün geri alınır → o günün kaydı varsa koşmaz; yalnız GELECEK tarihli kayıt varsa bugünün işi koşar | aynı dosya → geçer |
| P1-5 | Bir iş hata verir: öbür ikisi koşar; sonraki denetimde yalnız hatalı iş yeniden denenir; aynı gün tek `zamanlayici-hata` satırı; satırda hata metni yok | aynı dosya → geçer |
| P1-6 | `durdur()`: süren işi bekler, sıradakini başlatmaz, zamanlayıcı bırakmaz (`vi.getTimerCount()` 0), ikinci çağrı zararsız; `once` çözülmeden durdurulursa hiçbir iş koşmaz ve `durdur` takılmaz | aynı dosya → geçer |
| P1-7 | Gerçek veritabanı: geciken aidat + 12 günlük devamsızlık varken üç `kos` → aidat `overdue`, 1 uyarı, üç `succeeded` satırı; `jobid`, `command`, dönüş sayısı ve verilen `an` değeri satırda doğru; `kosanlar` yalnız o gün üç adı verir | `npx vitest run tests/zamanlayici-kayit.test.ts` → geçer |
| P1-8 | Yarıda kalma: koşu kaydı yazımı testte engellenince (geçici kısıt) `kos` hata fırlatır, aidat durumu DEĞİŞMEZ, kayıt yok; engel kalkınca aynı çağrı ikisini de yazar | aynı dosya → geçer |
| P1-9 | Tür ve lint | `npm run typecheck` → 0 hata · `npm run lint` → 0 hata |

---

## P2 — İmha yöneticisi ve köprü (Opus 5.5, efor `high`; Evre A)

**İş:** A2 ve A3 (G8 – G11, G14). İlk adım sözleşme dosyasıdır (`masaustu-kopru.d.ts`); ardından lidere tek satır
"sözleşme yazıldı" bildirilir. Köprü bu pakette yazılır ama bağlanmaz (bağlayan P4).

**Dosyalar (tam liste):**

- Yeni: `apps/desktop/src/cekirdek/zamanlayici/imha.ts`, `apps/desktop/src/ana/kopruler/imha.ts`
- Değişir: `packages/shared/src/masaustu-kopru.d.ts`, `apps/desktop/src/ana/kopru-kanallari.ts`,
  `apps/desktop/src/onyukleme/onyukleme.cts`
- Yeni test: `apps/desktop/tests/zamanlayici-imha.test.ts` (gerçek gömülü PostgreSQL),
  `apps/desktop/tests/kopru-imha.test.ts` (kalıp `tests/kopru-disk-sifreleme.test.ts`)

**Kabul (komutlar `apps/desktop` içinde; P2-1 … P2-7 önce kırmızı). Deneme verisi: süresi dolmuş 1 öğrenci (belgesi
ve faturası var), 40 eski işlem kaydı, 100 kura başvurusu:**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P2-1 | `durum()` 1 / 40 / 100 ve `hatirlat: true` döner; art arda üç çağrıdan sonra `children`, `audit_log`, `purge_queue`, `invoices.restricted_at`, `applications`, `cron.job_run_details` sayıları önceki değerde (kuru koşu iz bırakmaz) | `npx vitest run tests/zamanlayici-imha.test.ts` → geçer |
| P2-2 | `onayla` doğru sayıyla: öğrenci silindi, fatura satırı duruyor ve `restricted_at` dolu, kuyrukta belge yolu var, eski işlem kayıtları silindi, başvurular anonim; `retention.purge_approved` satırı aktörlü ve `diff` yalnız üç sayı; üç `succeeded` satırı; ardından `durum()` 0 / 0 / 0, `hatirlat: false` | aynı dosya → geçer |
| P2-3 | Sayı uyuşmazlığı: öğrenci ya da kura sayısı farklı, işlem kaydı beklenenden az → `degisti`, P2-1'deki sayaçların hiçbiri değişmedi; işlem kaydı beklenenden çok → onay geçer | aynı dosya → geçer |
| P2-4 | `ertele()`: hiçbir kayıt silinmez; üç `ertelendi` satırı ve `retention.purge_postponed` satırı; `hatirlat` 29. günde `false`, 30. gün dolunca `true` (sahte saat) | aynı dosya → geçer |
| P2-5 | Gelecek tarihli karar yok sayılır (`hatirlat: true`); süre ayarları boşken yalnız kura sayısı dolu olabilir | aynı dosya → geçer |
| P2-6 | Kötü girdi: `beklenen` eksik alan, negatif, kesirli, metin, `null`, toplam 0; `aktor` null ya da uuid değil → başarısız sonuç (toplam 0'da `degisti`, öbürlerinde `bilinmeyen`; `ertele` `false`), silme yok, `psql` HİÇ çağrılmaz | aynı dosya → geçer |
| P2-7 | Köprü: uygun olmayan gönderen, arka uç yok, kilit `kilitli` / `parola-yok` / `bozuk`, kaynak hata fırlatır → kapalı devre yanıtı, kaynak çağrılmaz (son durum hariç); açıkken yalnız sözleşmedeki alanlar kopyalanır | `npx vitest run tests/kopru-imha.test.ts` → geçer |
| P2-8 | Kanal kümesi: preload ile `KANALLAR` birebir (20 kanal) | `npx vitest run tests/ana-bekcisi.test.ts` → geçer |
| P2-9 | Tür ve lint | `npm run typecheck` → 0 hata · `npm run lint` → 0 hata |

---

## P3 — Onay ekranı, uyarı şeridi ve metinler (Opus 5.5, efor `high`; Evre A; `frontend-design` becerisi devrede)

**İş:** A5 metinleri; `useImhaDurumu` kancası; şerit; "Saklama ve İmha" bölümünde kart ve onay penceresi (G9, G12 –
G14); işlem kaydı kataloğu (G11). Köprü yoksa (tarayıcı kipi) şerit ve kart hiç çizilmez, köprü çağrılmaz.

```ts
// features/masaustu/imha-durumu.ts
export function useImhaDurumu(): { durum: ImhaDurumu | null; yukleniyor: boolean; yenile(): Promise<void> };
// React Query; anahtar ['masaustu', 'imha-durumu'], staleTime 10 dk, 60 dk'da bir yenilenir; saklama süresi
// kaydedilince, onaydan ve ertelemeden sonra geçersiz kılınır. Şerit ve kart aynı sorguyu paylaşır.
```

Şerit kalıbı `DiskSifrelemeSeridi` (aynı dosya düzeni: kancaya bağlı bileşen + verilen değeri çizen görünüş bileşeni;
vitrin görünüş bileşenini kullanır). "İncele" bağlantısı `/settings/kayit/kvkk#ayar-saklama` (bölümü hash açar). Kart
durumları: yükleniyor (iskelet) · boş (`bos`) · dolu · hata (`okunamadi` + `tekrarDene`). Onay sürerken pencere
kapatılamaz ve düğme kilitlidir. `kvkk.tsx` ve `privacy/messages.ts` içinde "imha yalnız gece işinden koşar" diyen
yorumlar yeni düzeni anlatacak biçimde güncellenir.

**Dosyalar (tam liste):**

- Yeni: `apps/web/src/features/masaustu/imha-durumu.ts`, `…/masaustu/imha-bildirimi.tsx`, `…/masaustu/imha-karti.tsx`
- Değişir: `apps/web/src/features/masaustu/messages.ts`, `apps/web/src/features/privacy/messages.ts`,
  `apps/web/src/features/audit/etiketler.ts`, `apps/web/src/components/layout/app-shell.tsx`,
  `apps/web/src/routes/settings/kayit/kvkk.tsx`, `apps/web/src/routes/dev/showcase/acilis-section.tsx`,
  `packages/shared/src/audit-actions.ts`, `teknik-mimari.md` (yalnız §7.2c "Katalog:" satırı: iki ad)
- Yeni test: `apps/web/tests/features/masaustu/imha-bildirimi.test.tsx`, `…/masaustu/imha-karti.test.tsx`
- Değişen testler: `apps/web/tests/components/app-shell.test.tsx`, `apps/web/tests/routes/settings-privacy.test.tsx`;
  tam köprü nesnesi kuran dört test (yalnız üç yeni üye eklenir):
  `apps/web/tests/features/masaustu/acilis-kapisi.test.tsx`, `apps/web/tests/lib/masaustu.test.ts`,
  `apps/web/tests/routes/giris-sonrasi-kapi.test.tsx`, `apps/web/tests/ui/topbar-kilit.test.tsx`

**Kabul (komutlar `apps/web` içinde; P3-1 … P3-5 önce kırmızı):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P3-1 | Şerit: `hatirlat: true` ve toplam 141 → metin `serit(141)`; `hatirlat: false`, `{ tamam: false }`, toplam 0, köprü yok → hiçbir şey çizilmez; "30 gün sonra hatırlat" `imhaErtele`'yi bir kez çağırır, `true` → bildirim ve şerit kalkar, `false` → hata bildirimi ve şerit durur | `npx vitest run tests/features/masaustu/imha-bildirimi.test.tsx` → geçer |
| P3-2 | Kart dört durumu çizer; "Gözden geçir ve onayla" TEK BAŞINA hiçbir şey silmez (`imhaOnayla` 0 çağrı); pencere üç sayıyı ve geri alınamaz uyarısını gösterir; "Vazgeç" ve Esc → 0 çağrı | `npx vitest run tests/features/masaustu/imha-karti.test.tsx` → geçer |
| P3-3 | Onay: `imhaOnayla` bir kez ve ekrandaki üç sayıyla çağrılır (çift tıklamada da bir kez); başarıdan sonra `purge-storage` `kalan` 0 olana dek çağrılır (iki turluk örnek) ve 50 turda durur; başarı bildirimi | aynı dosya → geçer |
| P3-4 | `degisti` → uyarı metni, yeni sayılar çizilir, `purge-storage` çağrılmaz, pencere açık kalır; `bilinmeyen` → hata metni; dosya adımı düşerse `dosyaKaldi` | aynı dosya → geçer |
| P3-5 | KVKK sayfası: köprü varken kart bölümde, köprü yokken yok; değişen metinler; saklama süresi kaydedilince imha durumu yeniden sorulur; mevcut iddialar silinmedi | `npx vitest run tests/routes/settings-privacy.test.tsx tests/components/app-shell.test.tsx` → geçer |
| P3-6 | Katalog: iki yeni ad kod, etiket ve belgede | `npx vitest run tests/shared tests/features/audit-etiketleri.test.ts` → geçer |
| P3-7 | Kalan etkilenen testler, bekçiler | `npx vitest run tests/features tests/routes tests/ui tests/lib tests/components tests/rol-kalinti-bekcisi.test.ts` → geçer |
| P3-8 | "otomatik imha" / "otomatik olarak imha" kullanıcı metinlerinde kalmadı | `git grep -n -i "otomatik imha\|otomatik olarak imha" -- src/features/privacy/messages.ts` → çıktı yok |
| P3-9 | Web kapıları (köprü tipi hatası varsa P2'nin sözleşme bildirimi beklenir) | `npx tsc --noEmit` → 0 hata · `npm run lint` → 0 hata |

---

## P4 — Arka uca bağlama ve pencere testleri (Opus 5.5, efor `high`; Evre B)

**İş:** A4: `arkaUcuBaslat` zamanlayıcıyı (yetim temizliğinden sonra) ve imha yöneticisini kurar; `durdur()` önce
ikisini bekler, sonra bugünkü sıra. `kopruleriBagla` imha köprüsünü bağlar. Pencere testleri ve bekçi.

Pencereden yazılamayan deneme verisi için test yardımcısı `sqlKos(uygulama, veriKoku, sql)`: testin kendi
`uygulama.evaluate` çağrısında, ana süreçte `sirlar.bin` çözülür (emsal `sablon.ts` `decryptStringAsync`) ve
`.bin/postgresql/bin/psql.exe` `postmaster.pid`teki kapıya bağlanır; parola yalnız çocuk sürecin ortamına verilir,
dönüşte yalnız SQL çıktısı vardır. Ürün koduna test yüzeyi EKLENMEZ.

**Dosyalar (tam liste):**

- Değişir: `apps/desktop/src/cekirdek/arka-uc.ts`, `apps/desktop/src/ana/kopruler/bagla.ts`,
  `apps/desktop/README.md` (kısa "Zamanlayıcı ve imha" bölümü)
- Değişen test: `apps/desktop/tests/arka-uc.test.ts`
- Yeni test: `apps/desktop/tests/zamanlayici-bekcisi.test.ts`, `apps/desktop/tests/e2e/zamanlayici.spec.ts`,
  `apps/desktop/tests/e2e/yardimci/sql.ts`

`giris.ts` listede DEĞİLDİR: `arkaUcAl` zaten arka ucu verir. Değişmesi gerekirse işçi durur.

**Kabul (komutlar `apps/desktop` içinde; P4-1 … P4-3 önce kırmızı):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P4-1 | Gerçek arka uç: açılışta günlükte sıra `arka-uc-hazir` → `dosya-temizlik` → üç `zamanlayici` satırı; aynı kökte ikinci açılışta `zamanlayici` satırı 0 | `npx vitest run tests/arka-uc.test.ts` → geçer |
| P4-2 | Onaysız imha 0: süresi dolmuş öğrenci, işlem kaydı ve kura başvurusu varken açılış + kapanış + yeniden açılış → üç sayı aynı, `data.deleted` satırı 0; `durdur()` süren işi bekler, süreç kalmaz | aynı dosya → geçer |
| P4-3 | Bekçi (G8): gerçek veritabanında `cron.job` ad ve komutları = `SESSIZ_ISLER` ∪ `IMHA_ISLERI`; üç imha işlevinin ve iş adının geçtiği `src` dosyası yalnız `imha.ts`; `imha.ts`in yazdığı iki eylem adı `AUDIT_ACTIONS` içinde; olumsuz örnek yakalanıyor | `npx vitest run tests/zamanlayici-bekcisi.test.ts` → geçer |
| P4-4 | Z-1 (telafi): tohumlu kökte devamsızlık ve geciken aidat eklenir, koşu kayıtları üç gün geri alınır, uygulama kapatılıp KİLİT EKRANINDA bırakılarak açılır → iş başına tam 1 yeni kayıt, aidat gecikmiş, 1 uyarı; yeniden açılışta yeni kayıt yok | `npm run e2e -- tests/e2e/zamanlayici.spec.ts` → geçer |
| P4-5 | Z-2 (onay): ekrandan belge yüklenmiş öğrenci süresi dolmuş duruma getirilir; yeniden açılınca öğrenci ve dosya DURUYOR, şerit görünür → "İncele" → kart → onay → öğrenci yok, dosya diskte yok, `retention.purge_approved` aktörlü, şerit yok, İşlem ve Erişim Kayıtları listesinde "İmha onaylandı" | aynı komut → geçer |
| P4-6 | Z-3 (erteleme): "30 gün sonra hatırlat" → öğrenci ve dosya duruyor, şerit yok; yeniden açılışta da yok; karar kaydı 31 gün geri alınıp açılınca şerit geri gelir | aynı komut → geçer |
| P4-7 | Z-4 (Y7-2 devri, K-Y7-16 (a)): Z-1'deki gibi üretilen uyarı ekrandan "devamsızlık yazısı" üretir; yazı kayıt penceresi taklidindeki yola PDF yazılır; `pdfOzetle`: sayfa ≥ 1, yedi harf `var` | aynı komut → geçer |
| P4-8 | Z-5 (kilit): uygulama kilitliyken ve disk şifrelemesi test kipi `kapali` iken onay akışı: kilitliyken köprü kapalı devre; kilit açılınca Z-2 akışı şifreleme kapalıyken de dosyayı siler (dosya türü aşı kartı, şifreleme kapatılmadan önce yüklenir) | aynı komut → geçer |
| P4-9 | Günlük: e2e köklerinde `zamanlayici*` ve `imha-*` satırlarında yalnız iş adı, sayı, süre; öğrenci adı, dosya yolu, parola yok | aynı komut → geçer |
| P4-10 | Tür, lint, README satır atıfı | `npm run typecheck` 0 · `npm run lint` 0 · depo kökünde araç üç modda `"isaretsiz":0` |

Evre B'de tek işçi bu pakettir; `apps/web` içinde `npm run build` koşmak İZİNLİDİR (e2e `apps/web/dist` okur). Web
kaynağında kusur çıkarsa işçi düzeltmez, lidere döner.

---

## Review Focus (bu koşunun en olası beş kırılma noktası; her birinin testi sahibi pakette)

1. **Onaysız silme** — sessiz listeye karışan imha işi, "İncele"nin ya da kart açılışının silmesi, kuru koşunun iz
   bırakması, başka pencerenin köprüyü çağırması → P2-1, P2-7, P3-2, P4-2, P4-3.
2. **Görülenden fazlası silinir** — ekran açıkken süre kısaltılır ya da gün döner, çift tıklama → P2-3, P3-3, P3-4.
3. **İş iki kez koşar ya da hiç koşmaz** — günlerce kapalı, saat geri, iki gün açık, gece yarısı saat dilimi → P1-1 …
   P1-4, P4-4.
4. **Yarıda kapanma** — iş sürerken pencere kapanır, süreç ölür, dosya adımı kalır → P1-6, P1-8, P3-4, P4-2.
5. **Uyarı yorgunluğu ya da sessizlik** — şerit her gün döner ya da gelecek tarihli kayıt yüzünden hiç dönmez → P2-4,
   P2-5, P4-6.

---

## Lider adımları

1. Lider oturumu Fable 5.2 ve efor `high` olmalıdır (`get_session`). Onaydan sonra DURUM satırı güncellenir; Evre A'nın
   üç oturumu açılır (üçü de `high`), model ve efor doğrulanır. P2'nin "sözleşme yazıldı" bildirimi P3'e iletilir.
2. Evre A denetimi: `git diff --name-only` ve `git status` paket listelerine karşı; kabul satırları lider tarafından
   yeniden koşulur (işçiler boştayken). Hatalı iş aynı oturuma döner; iki geri gönderimde kapanmayan paket
   kullanıcıya taşınır.
3. Evre B: P4 açılır; aynı denetim.
4. Ekran turu (lider): şerit, kart ve onay penceresi, kartın dört durumu, açık ve koyu temada gerçek pencerede.
5. Kapanış kapıları (Docker Desktop önce Terminal panelinden açılır): `apps/desktop` — `npm run typecheck`,
   `npm run lint`, `npx vitest run` (taban 68 dosya / 1 106), `npm run e2e` (taban 98), `npm run duman`,
   `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4952` (değişmemeli), `node arac/parite.ts` (Y7-2'den
   devreden ölçüm de bununla kapanır) · `apps/web` — `npx tsc --noEmit`, `npm run lint`, `npx vitest run` (taban 411
   / 7 404), `npm run build`, `npm run check:bundle`, `npm run check:headers` · depo kökü — satır atıf aracı üç modda
   `"isaretsiz":0` · `graphify update .`.
6. Koşu kaydı karta, ölçümler aşama planının Y7-3 satırına, özet hafızaya yazılır; 5 satırlık özet ve tek commit önerisi
   (`feat(masaustu): Y7-3 — …`) kullanıcıya sunulur. Push yok (aşama kapanışında).

Sanal makine koşusu bu kartta YOK.

---

## Koşu sonunda bilinçli olarak açık kalanlar

- İmhadan önce kendiliğinden yedek → Y8-4 (K-Y7-8, zorunlu ölçüt). Gerçek okul verisi o zamana dek açılmaz.
- Zamanlayıcı ve bekleyen imhanın kurulu programda, sanal makinedeki turu → Y7-10.
- `teknik-mimari.md`de saklama ve gece işleri bölümlerinin yerel düzene göre yeniden yazımı → Y7 kapanış belgeleri.

## Koşu kaydı

- **2026-12-14 — Evre A dağıtımı.** Lider `get_session`: `claude-fable-5-2`, efor `high`. Üç oturum açıldı ve
  doğrulandı (`claude-opus-5-5`, efor `high`): P1 `y73-p1-zamanlayici`, P2 `y73-p2-imha`, P3 `y73-p3-ekran`. Çalışma
  ağacı açılışta temizdi (yalnız bu kart izlenmiyordu), HEAD `a39e11ef`; `postgres` / `electron` süreci yoktu.
- **2026-12-14 — Evre A lider denetimi (P1, P2, P3; bir geri gönderim: P1, yalnız test verisi).** Sahiplik: `git status`
  → P1 beş yeni dosya, P2 dört yeni + üç değişen dosya, P3 beş yeni + on dört değişen dosya; liste dışı dosya yok;
  değişen web testlerinde silinen iddia yok (tek silinen satır bir ithal satırıdır). Lider üç paketin kaynak dosyalarını
  ve test başlıklarını okudu. Lider ölçümleri (işçiler boştayken): masaüstü `npm run typecheck` 0, `npm run lint` 0,
  `npx vitest run tests/zamanlayici.test.ts tests/zamanlayici-kayit.test.ts tests/zamanlayici-imha.test.ts
  tests/kopru-imha.test.ts tests/ana-bekcisi.test.ts` → 5 dosya, 61 test geçti; web `npx tsc --noEmit` 0,
  `npm run lint` 0, `npx vitest run tests/features tests/routes tests/ui tests/lib tests/components tests/shared
  tests/rol-kalinti-bekcisi.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts` → 368 dosya, 6 543 test
  geçti; P3-8 araması çıktısız; satır atıf aracı üç modda `"isaretsiz":0`; koşu sonunda süreç yok.
  - **P1:** iş ile koşu kaydı TEK SQL ifadesi (`with kayit as (insert … select … public.<işlev>() …)`), zaman `an`
    değerinden; `cron.job.command` yalnız kopyalanır, çalıştırılmaz. Kartın yazmadığı dört davranış kabul edildi: `once`
    reddedilse de ilk tur koşar · `kayit-okuma` hatası günde tek satır · `start_time` ve `end_time` ikisi de `an` ·
    `cron.job`da tanımı olmayan iş koşmaz, hata verir.
  - **P1 bulgusu ve geri gönderim (takvim kısıtı; lider katalogda doğruladı):** `devamsizlik_sayisi` günleri öğretim
    yılının 1 Eylül'ünden sayar, `egitim_yili` ağustosta yeni yıla geçer. "Geçmiş 12 gün, eşik 10" verisi 1 Ağustos –
    10 Eylül arasında uyarı üretmez; P1-7 o günlerde düşerdi. Karar: deneme verisi "kuralın eşiği 1 + BUGÜNÜN
    devamsızlığı" olur (1 Eylül – 31 Temmuz arası her gün 1 uyarı); ağustosta işlev tanımı gereği hiç uyarı üretmez,
    test o ay beklentiyi 0 alır (İstanbul ayı 8). Aynı veri P4'ün Z-1 ve Z-4 testlerinde kullanılır; ağustosta Z-4
    uyarıyı doğrudan `sqlKos` ile ekler. Ürün kodu ve kabul komutu değişmedi (CLAUDE.md "Böl ve onay al" istisnası:
    kabul komutunda adı geçen test dosyası); kullanıcıya adım özetinde bildirildi.
  - **P2:** kuru koşu `begin; … rollback;`, onay tek `do` bloğu (`--single-transaction`): üç işlev, sayı denetimi
    (`is not true` — okunamayan sayı da düşürür), üç koşu satırı, işlem kaydı satırı (tam 1 okul satırı şartı). Ek
    testler M-5 (karar yazılamazsa silme geri alınır), M-11 (sıra), M-12 (bozuk `psql` yanıtı). Kabul edilen yorumlar:
    erteleme iki `psql` çağrısı (kuru koşu + kararın tek işlemde yazımı; kalıcı işlemde silme işlevi çağrılmaz) ·
    `audit_log.created_at` veritabanı saatinde kalır (G4 yalnız koşu kaydı için) · köprü günlük adları
    `imha-durumu-kopru` / `imha-onayla-kopru` / `imha-ertele-kopru`, alan yalnız `durum`. **P4'e devir:** `bekle()`
    yalnız o ana dek verilmiş çağrıları bekler; kapanışta köprünün yeni çağrı almaması P4'te ölçülür.
  - **P3:** A5 metinleri birebir; şerit ve kart aynı sorguyu paylaşır (`networkMode: 'always'`); pencere açılınca
    sayılar sabitlenir; `degisti` sonrası yeni sayı okunamazsa pencere hata bildirimiyle kapanır; dosya adımı düşerse
    başarı bildirimi + `dosyaKaldi` hata bildirimi. Ekranlar gerçek pencerede GÖRÜLMEDİ (lider ekran turu, adım 4).
  - **Kapsam dışı bulgular:** (1) "İşlem kaydı satırı" etiketi aynı bölümde iki anlam taşıyor (özetteki toplam satır
    sayısı ve karttaki süresi dolan sayı); metin onaylı olduğu için değişmedi, kapanışta kullanıcıya sorulur. (2) Depoda
    genel `networkMode` ayarı yok; bilgisayar çevrimdışıyken yerel ağ geçidine giden sorguların duraklayıp
    duraklamadığı ölçülmedi → Y7-10 turunun "ağ kapalı" senaryosu. (3) `purge-storage` silemediği satırı da `kalan`
    içinde sayar; kalıcı hatalı dosyada 50 tur boşa döner (G12'nin kabul ettiği sınır).
- **2026-12-14 — P1 geri gönderimi döndü (lider farkı okudu).** Yalnız `apps/desktop/tests/zamanlayici-kayit.test.ts`
  değişti: kuralın eşiği 1 (kısıt `esik_gun_sayisi > 0`), "Can"a yalnız bugünün devamsızlığı; ay veritabanından
  okunur, ağustosta beklenti `[2, 0, 0]` ve 0 uyarı, öbür aylarda `[2, 0, 1]` ve `1/resmi_yazi/bekliyor`. Ağustos
  dalı koşulmadı (saat değiştirilmez); gerekçe katalog okumasıdır. İşçi ölçümü: dosya 5 / 5, typecheck 0, lint 0.
  Liderin kendi koşusu P4'ün arka plan testleri bitince yapılır (aynı klasörde eşzamanlı gömülü PostgreSQL koşusu
  testleri düşürebilir).
- **2026-12-14 — Evre B lider denetimi (P4; iki geri gönderim: P3 ürün düzeltmesi, P4 test sadeleştirmesi).**
  Sahiplik: P4 üç ürün dosyası (`arka-uc.ts`, `kopruler/bagla.ts`, `README.md`), bir değişen test, üç yeni test;
  liste dışı dosya yok, `giris.ts` değişmedi. Lider ölçümleri (işçiler boştayken): masaüstü `npm run typecheck` 0,
  `npm run lint` 0, `npx vitest run tests/arka-uc.test.ts tests/zamanlayici-bekcisi.test.ts
  tests/zamanlayici-kayit.test.ts` → 3 dosya, 59 test geçti (P1 geri gönderimi dahil); koşu sonunda süreç yok.
  - **P4 bağlama:** zamanlayıcı `once: temizlik` ile kurulur (açılışı bekletmez); `durdur()` önce zamanlayıcıyı, sonra
    verilmiş imha çağrılarını bekler. **P2 devri kapandı:** `giris.ts` `arkaUcAl` kapanışta da canlı arka ucu
    döndürüyor; koruma `arka-uc.ts` içinde — durdurma başladıktan sonra gelen `durum` / `onayla` / `ertele` kapalı
    devre yanıt alır, yöneticiye ulaşmaz. İşçi kırmızısı: koruma yokken kapanış sırasındaki onay gerçekten sildi.
  - **Bekçi:** `cron.job` ad ve komutları iki listeyle birebir; üç silme işlevinin ve işinin adı `src` ağacında yalnız
    `cekirdek/zamanlayici/imha.ts` içinde; iki eylem adı `AUDIT_ACTIONS` içinde; olumsuz örnekler dosyada.
  - **`sqlKos`:** sır ana süreçte çözülür, parola yalnız çocuk sürecin ortamında, hata mesajı yalnız adım, çıkış kodu
    ve SQLSTATE taşır; ürün kodunda test yüzeyi yok.
  - **Bulgu ve geri gönderim (P3; ürün kusuru, Evre A'da görülmedi):** onay ve erteleme işlem kaydına satır yazıyor,
    ama aynı sayfadaki "İşlem ve Erişim Kayıtları" listesi yenilenmeden göstermiyordu (P4'ün Z-2 testi 30 sn bekledi;
    işçi testi `sayfa.reload()` ile geçirmiş ve bildirmişti). P3 kendi dosyalarında düzeltti: `imha-durumu.ts`
    `islemKaydiListesiOneki` (önek `privacyKeys.auditEntries` anahtarından türetilir; `privacy/api.ts` DEĞİŞMEDİ —
    işçi oraya satır eklemek istedi, liste dışı olduğu için izin verilmedi), kart başarılı onayda, şerit başarılı
    ertelemede listeyi geçersiz kılar; `degisti` / `bilinmeyen` kılmaz. Altı yeni test; önce kırmızı görüldü. Lider
    ölçümü: web `npx tsc --noEmit` 0, `npm run lint` 0, hedefli koşu 16 dosya / 453 test, `npm run build` 0,
    `check:bundle` 248,04 KB / 296 KB (kabuk artık `privacy/api.ts` ithal eder; bütçe içinde), `check:headers` geçti.
  - **Geri gönderim (P4):** Z-2'deki sayfa yenilemesi kalkar; satır yenilemesiz beklenir.
  - **Kapsam dışı bulgular (ek):** (4) `erisim-kayitlari.tsx` "Daha eski kayıtlar" ile sayfa biriktirilmişken liste
    geçersiz kılınırsa bir satır atlanır (2 satırlık sayfalarla 5, 4, 3, 2 → 6, 5, 3, 2); kayıt veritabanında durur,
    sayfa yenilenince gelir. Bileşenin eski davranışıdır (imleç bileşen durumunda); bu koşuda değişmedi. (5)
    `tests/arka-uc.test.ts` `-t` süzgeciyle koşulunca atlanan bölümlerin boş geçici klasörleri kalır.
- **2026-12-14 — P4 geri gönderimi döndü; kapanış kapıları ve ekran turu (lider).** P4 yalnız
  `tests/e2e/zamanlayici.spec.ts` dosyasını değiştirdi: Z-2'de sayfa yenilemesi kalktı, "İmha onaylandı" satırı aynı
  sayfada beklenir; pencereye konan işaret sayfanın gizlice yeniden yüklenmediğini kanıtlar. Z-3'e iddia eklenmedi
  (erteleme, işlem kaydı listesinin olmadığı sayfadaki şeritten yapılır; yenilemesiz geliş web testinde ölçülü).
  Sahiplik: çalışma ağacında 36 yol (21 değişen, 15 yeni), hepsi paket listelerinde; `supabase/` ve
  `apps/desktop/taklit/` değişmedi.
  - **Masaüstü (işçiler boştayken, sırayla):** `npm run typecheck` 0 · `npm run lint` 0 · `npx vitest run` 73 dosya /
    1 160 test (taban 68 / 1 106) · `npm run e2e` 103 / 103 (taban 98; 19,4 dk) · `npm run duman` `DUMAN_OK` ·
    `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4952` → `PGTAP dosya=116 kirilan=0 toplam=4952
    gecen=4952 basarisiz=0 veriDegisti=0` · koşu sonunda `postgres` / `postgrest` / `electron` süreci 0.
  - **Web:** `npx tsc --noEmit` 0 · `npm run lint` 0 · `npx vitest run` 413 dosya / 7 445 test (taban 411 / 7 404) ·
    `npm run build` 0 · `check:bundle` 248,04 KB / 296 KB · `check:headers` geçti.
  - **Depo kökü:** satır atıf aracı üç modda `"isaretsiz":0` · `graphify update .` koşuldu.
  - **Parite (`node arac/parite.ts`) KOŞULMADI:** Docker Desktop kapalı; lider başlatamaz. Bu koşuda migration yok,
    `supabase/` ağacı değişmedi (Y7-2'deki gerekçenin aynısı). Atlanması ya da Docker açılıp koşulması kullanıcı
    kararına bırakıldı; Y7-2'den devreden ölçüm de bu kapıya bağlıdır.
  - **Ekran turu (gerçek pencere, tohumlu geçici kök, süresi dolmuş bir öğrenci):** şerit (Genel Durum), "İncele" →
    KVKK "Saklama ve İmha" bölümündeki kart, onay penceresi, onay sonrası bildirim ve boş kart — açık ve koyu temada;
    taşma, okunmayan metin ya da tema dışı renk görülmedi. Kartın "yükleniyor" ve "okunamadı" durumları gerçek
    pencerede üretilemediği için `/dev/showcase` sayfasında iki temada görüldü. Tur geçici bir uçtan uca dosyasıyla
    yapıldı; dosya koşudan sonra silindi. Not: Playwright ekran görüntüsü kaydırma sonrasında zaman aşımına düştü;
    görüntü ana süreçten `webContents.capturePage()` ile alındı (araç kusuru, ürün değil).
  - **Özet:** dört paket, iki evre; üç geri gönderim (P1 test verisi, P3 liste tazeleme, P4 test sadeleştirme),
    üçü de ilk dönüşte kapandı. Commit atılmadı; kullanıcı onayı bekleniyor.
  - **Kullanıcıya açık sorular:** "İşlem kaydı satırı" etiketinin iki anlamı (kapsam dışı bulgu 1) · eski sayfalar
    açıkken atlanan satır (bulgu 4) · parite kararı.
- **2026-12-14 — parite koşuldu (kullanıcı Docker Desktop'ı açtı).** Geliştirme veritabanı sağlıklı, son migration
  `20261212100000` (depodaki son dosyayla aynı). `node arac/parite.ts` → `PARITE_OK kume=0 govde=0 bilinenDisi=0`,
  çıkış 0; koşu sonunda süreç yok, geçici kök silindi. Y7-2'den devreden ölçüm de bununla kapandı. Kapanış
  kapılarının tamamı yeşil.

