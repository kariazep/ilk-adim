# Y7-1 — Dosya saklama (paket kartı)

> **DURUM:** ONAYLI 2026-12-11 — kullanıcı "Onaylıyorum, başla": kartın tamamı + K-Y7-14 (a) mazeret belgesi yolu
> Y7-5 "küçük işler" koşusunda sökülür (Y7-1'de veritabanına dokunulmaz) + G1 … G18 itirazsız. **KAPANDI 2026-12-14,
> commit `0bb91f60`:** Evre A (P1 ∥ P2 ∥ P3) kabul edildi (2026-12-12); Evre B (P4) bir geri gönderimle kabul
> edildi (2026-12-14); kapanış kapıları yeşil ("Koşu kaydı").
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-11-y7-yerel-karsiliklar-plani.md` (Y7-1 satırı, K-Y7-5, Review
> Focus 1 ve 2, güvenlik girdisi 1). **Tasarım:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md`
> (§6 madde 7). **Devirler:** Y6-3 K2 (resim, video, indirme) · Y6-4 G16 (ekran turunda dosya istisnaları) · Y6-7 G9
> (evrak taramalarının sağlık kilidi) · K-Y5-20 (mazeret belgesi yolu).

**Hedef:** Bu koşunun sonunda uygulamada dosya yüklenir, görüntülenir, indirilir ve silinir: çocuk fotoğrafı, okul
logosu, evrak taraması, galeri görseli ve videosu, bülten fotoğrafı, dekont ve gelir-gider belgesi. Dosyalar okul
bilgisayarında veri kökünün altındaki `dosyalar` klasöründe durur; kimin hangi dosyaya erişebileceğine bugün olduğu
gibi veritabanı karar verir. Uygulama kilitliyken hiçbir dosya, disk şifrelemesi kapalıyken aşı kartı ve RAM raporu
taramaları verilmez.

**Yaklaşım:**

1. **Arayüz ve sunucu programları DEĞİŞMEZ.** İkisi de bugünkü `supabase-js` dosya çağrılarını yapmaya devam eder;
   yerel ağ geçidi `/storage/v1` altında o çağrıların beklediği uçları sunar (bugün 404).
2. **Kayıt veritabanında, bayt diskte.** Her dosyanın kaydı `storage.objects` satırıdır; yetkiye o tablonun 13
   politikası karar verir (ağ geçidi kaydı ÇAĞIRANIN belirteciyle yazar ve okur). Dosyanın kendisi diskte kaydın
   kimliğiyle adlandırılır; diskteki yol kullanıcı girdisinden türetilmez.
3. **Belge tıklanınca bilgisayarın kendi programı açılır** (tasarım §6 madde 7). Ekranlardaki "Görüntüle" düğmeleri
   bugün yeni sekme açar; uygulama penceresi bu isteği yakalar, dosyanın geçici bir kopyasını çıkarır ve Windows'un
   o tür için ayarlı programıyla (PDF okuyucu, resim görüntüleyici) açar.
4. **Veritabanı değişmez:** migration, pgTAP ve sunucu programı değişikliği yoktur.

---

## Kanıt (lider ölçtü, 2026-12-11, HEAD `fe582268`)

| Olgu | Değer | Nasıl ölçüldü |
|---|---|---|
| Ağ geçidi | `/storage/v1/*` → 404 `gecit-desteklenmiyor` + günlükte `depolama-desteklenmiyor`; her istekte `apikey` zorunlu (adım 4) | `gecit.ts` okundu |
| Kovalar | 8: `bulletin-photos`, `child-photos`, `class-media`, `documents`, `finance-documents`, `org-logos` (herkese açık), `payment-receipts`, `report-photos`. HEPSİNDE boyut sınırı ve tür listesi dolu: `child-photos` ve `org-logos` 2 MB, öbürleri 10 MB | gömülü veritabanında `storage.buckets` |
| Politikalar | 13: `child_photos_*` 4, `report_photos_*` 4, `org_logos_*` 4, `documents_select` 1 | gömülü veritabanında `pg_policies` |
| Arayüzün doğrudan çağrıları | `upload` 3 (`child-photos`, `report-photos`, `org-logos`) · `createSignedUrl` 3 (`child-photos`, `report-photos`, `documents`) · `uploadToSignedUrl` 8 · `getPublicUrl` 1 (`org-logos`) · `remove` 0 · `download` 0 · `list` 0 | `grep` `apps/web/src/features/*/api.ts` |
| Programların çağrıları (hepsi servis istemcisiyle) | `createSignedUploadUrl` 7 · `list(klasör, { search })` 7 · `remove` 30 · `createSignedUrl` · `upload` · `download` (`org-logos`) · `_shared/magic-bytes.ts`: imzalı adrese başlıksız `fetch` + `Range: bytes=0-31` | `grep` `supabase/functions` |
| İstemcinin gövdesi | tarayıcıda `File` / `Blob` → çok parçalı gövde (`cacheControl` alanı + adsız dosya parçası); programda bayt dizisi → ham gövde + `content-type` | `@supabase/storage-js` 2.118.0 `uploadOrUpdate` |
| Çok parçalı gövdeyi okumak | Node'un yerleşik `Response.formData()` işlevi dosya parçasını tür ve boyutuyla veriyor (v24.18.0); paket gerekmez | tek satırlık deneme |
| "Görüntüle" düğmeleri | 16 yerde `window.open(url, '_blank', 'noopener,noreferrer')`; pencere kuralı bugün `http://127.0.0.1` adresini ENGELLER (`baglantiKarari`: uygulama kökeni değil, dış şema değil) | `grep` + `kurallar/erisim.ts` |
| Resim ve video kuralı | içerik güvenlik kuralında `img-src`, `media-src`, `connect-src` ağ geçidinin kökenini zaten içeriyor (`KOKEN_ALAN_YONERGELER`); oturum süzgeci ağ geçidi kökenine izin veriyor | `kurallar/icerik-guvenligi.ts`, `oturum-kurallari.ts` |
| İndirme köprüsü | yalnız uygulama kökeninden ve `blob:` adresinden gelen indirmeyi kabul ediyor (`indirmeKaynagiUygunMu`) | `kopruler/indirme.ts` |
| Sağlık taramaları | `documents` kovasında yol `<okul>/children/<çocuk>/<tür>/<kimlik>.<uzantı>`; rıza isteyen iki tür: `asi-karti`, `ram-heyet-raporu` (`RIZA_GEREKEN_TURLER`; arayüzde `SAGLIK_RIZASI_TURLERI`) | `manage-child-documents`, `evrak-katalog-listesi.tsx` |
| Mazeret belgesi (K-Y5-20) | yönetici formu belge YÜKLEMEZ (`mazeret-kaydi-dialog.tsx`: "belge yükleme YOK"); `absence_notices.document_path` yeni kayıtta hep boş; ekranda yalnız "belgeyi gör" bağlantısı kaldı | `features/absence`, `bekleyen-mazeretler.tsx` |
| Docker | plan yazılırken kapalıydı; kapanış kapılarından önce açılır (parite ve web kapıları) | `docker ps` |

### Yetki yolu ölçümü (K-Y7-5'in ilk adımı; ürün kodu değişmedi, ölçüm betiği depoya girmedi)

Gömülü veritabanı geçici bir kökte tohumla kuruldu; PostgREST `PGRST_DB_SCHEMAS: 'public, storage'` ile başlatıldı;
istekler `Accept-Profile: storage` / `Content-Profile: storage` başlığıyla `storage.objects` tablosuna gönderildi.

| No | Deneme | Sonuç |
|---|---|---|
| M0 | profil başlığı olmadan `/objects` | 404 (`public.objects` yok) — varsayılan şema `public` kalıyor |
| M1 – M3 | yönetici belirteciyle kayıt: `child-photos`, `report-photos`, `org-logos` | 201 (3 – 17 ms) |
| M4 – M6 | yönetici belirteciyle: başka okulun yolu · `documents` · `payment-receipts` | 403 `42501` (politika reddi) |
| M7, M11 | oturumsuz (anon) kayıt ve okuma | 401 `42501` |
| M8, M9 | aynı ada ikinci kayıt · ardından güncelleme | 409 `23505` · 200 — "üstüne yaz" = çakışmada güncelle |
| M10, M13 | yönetici kendi nesnesini ve `documents` nesnesini okur | 200, satır döner |
| M12, M14, M16 | servis belirteciyle kayıt ve önekle listeleme | 201 · 200 |
| M15 | yönetici `payment-receipts` nesnesini okur | 200, BOŞ (politika yok → görünmez) |
| M17, M18 | servis ve yönetici belirteciyle silme | 403 `42501` "Direct deletion from storage tables is not allowed" (`protect_objects_delete` tetikleyicisi) |
| M19 | `psql` ile silme: aynı işlemde `set_config('storage.allow_delete_query', 'true', true)` + `delete … returning`, değerler onaltılık kodla | 5 / 5 silindi; 68 – 129 ms |
| M21 | yönetici belirteciyle `storage.buckets` | 200, BOŞ — kova ayarı yalnız servis belirteciyle okunur |
| M22 | yönetici belirteciyle `storage.migrations` | 403 |

**Sonuç:** politikalar yerelde PostgREST üzerinden aynen uygulanıyor; yeni paket ve yeni SQL nesnesi gerekmiyor.
İki sonuç tasarımı belirler: silme PostgREST'ten yapılamaz (G3) ve `storage` şeması açılınca pencerenin o şemaya
doğrudan erişmesi ağ geçidinde kapatılmalıdır (G2).

---

## Kullanıcı kararı (ilk seçenek öneridir)

### K-Y7-14 — Mazeret belgesi yolu (K-Y5-20'nin devri)

Veli portalı kalktığından beri mazerete belge ekleyen ekran yok; veritabanındaki kolon hep boş kalıyor, ekranda
işlevsiz bir "belgeyi gör" bağlantısı duruyor.

- **(a) Sökülür, ama Y7-5 "küçük işler" koşusunda** (kolon, işlev parametresi, bağlantı; migration orada yazılır).
  Y7-1'de veritabanına dokunulmaz; aşama planındaki "gömülü pgTAP ve parite değişmedi" ölçütü korunur.
- (b) Olduğu gibi kalır (bağlantı hiçbir kayıtta görünmez; ölü kod durur).
- (c) Y7-1'de sökülür (bu koşuya migration ve pgTAP işi eklenir; beşinci iş kalemi).

---

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **G1 — Yetki yolu:** `surec/postgrest.ts` `PGRST_DB_SCHEMAS` değerini `'public, storage'` yapar. Ağ geçidi kayıt
  işlemlerini PostgREST'e `storage` profiliyle ve ÇAĞIRANIN belirteciyle gönderir (kullanıcı belirteci → politikalar
  karar verir; servis anahtarı → politikaları aşar). Node tarafında yetki kuralı yazılmaz.
- **G2 — Pencere `storage` şemasına ulaşamaz:** `/rest/v1` altında `accept-profile` ya da `content-profile` başlığı
  taşıyan ve değeri `public` olmayan her istek 403 `gecit-yasak` alır (servis yetkili istek dahil; programlarda
  `.schema(` kullanımı 0).
- **G3 — Silme:** yalnız servis yetkili istekten kabul edilir (arayüzde `remove` çağrısı yok); kullanıcı belirteciyle
  silme 403. Kayıt `psql` ile silinir (M19 kalıbı: tek işlem, `set_config` + `delete … returning`); SQL metnine giren
  her değer onaltılık kodlanır (`convert_from(decode('<onaltılık>', 'hex'), 'utf8')`) — dize birleştirmeyle SQL
  kurulmaz. Önce kayıt silinir, sonra dosya; dosya silinemezse yetim kalır ve temizlik alır (G6).
- **G4 — Disk yerleşimi:** `<veri kökü>\dosyalar\<kova>\<kimliğin ilk iki hanesi>\<kimlik>`; kimlik `storage.objects.id`
  (uuid), uzantı yok. Kova adı sekiz sabit değerden biridir; kimlik uuid kalıbına uymuyorsa işlem reddedilir. Nesne
  adı diskte HİÇBİR yolda kullanılmaz. Geçici dosyalar `<veri kökü>\dosyalar\.gecici\` altındadır (aynı sürücü →
  yeniden adlandırma atomik).
- **G5 — Yükleme sırası:** (1) gövde okunur, kova sınırı ve tür listesi denetlenir (G11) · (2) baytlar geçici dosyaya
  yazılır ve diske boşaltılır (`fsync`) · (3) kayıt yazılır (çakışma ve "üstüne yaz" ise güncellenir) — yetki burada
  belli olur; ret → geçici dosya silinir, 403 · (4) geçici dosya kalıcı adına taşınır · (5) yanıt. (4) başarısızsa
  yeni yazılmış kayıt geri silinir ve 500 döner. Yanıt ancak dosya kalıcı adındayken verilir.
- **G6 — Yetim temizliği:** arka uç hazır olduktan sonra arka planda bir kez koşar; açılışı bekletmez, hata
  fırlatmaz. Dosyası olmayan kayıt silinir · kaydı olmayan dosya silinir · `.gecici` boşaltılır. Günlüğe yalnız üç
  sayı yazılır (`dosya-temizlik`). Boyutu kayıttakiyle uyuşmayan dosya düzeltilmez, sayısı günlüğe yazılır.
- **G7 — İmzalı adres:** belirteç HMAC-SHA256 imzalıdır ve şu alanları taşır: tür (okuma / yükleme), kova, nesne adı,
  son geçerlilik anı. İmza sırrı her açılışta rastgele üretilir (32 bayt), yalnız bellekte durur, JWT gizlisinden
  AYRIDIR → uygulama yeniden açılınca eski adresler geçersizdir; bir dosya belirteci PostgREST'te oturum belirteci
  yerine geçemez. Okuma süresi çağıranın istediği kadardır, en çok 3 600 sn; yükleme 7 200 sn. Belirteç başka nesnede,
  başka türde ya da süresi dolmuşken 401 alır. İmzalı okuma adresi üretilirken kayıt çağıranın belirteciyle aranır;
  görünmüyorsa adres üretilmez (400, "Object not found").
- **G8 — Anahtarsız uçlar:** `<img>`, `<video>`, yeni pencere ve programların başlıksız `fetch`'i `apikey`
  gönderemez. Yalnız iki kalıp anahtar adımından muaftır: `GET|HEAD /storage/v1/object/sign/<kova>/<ad>?token=…` ve
  `GET|HEAD /storage/v1/object/public/org-logos/<ad>`. Öbür kurallar bu uçlarda da geçerlidir: Host (1), yabancı
  köken (2), kilit (4b — anahtarsız istek servis sayılmaz, kilitliyken 401 `gecit-kilitli`). Herkese açık okuma
  yalnız `org-logos` içindir; başka kova 404.
- **G9 — Sunulan uçlar kapalı listedir** (A4 tablosu). Listede olmayan her `/storage/v1` yolu 404
  `gecit-desteklenmiyor` alır: resim dönüştürme, taşıma, kopyalama, kova yönetimi, sürümleme, parçalı yükleme yok.
  `depolama-desteklenmiyor` günlük olayı kalkar.
- **G10 — Aralık isteği:** bayt döndüren üç uç tek aralığı destekler (`bytes=a-b`, `a-`, `-n`) → 206 +
  `Content-Range`; karşılanamayan aralık 416; her yanıtta `Accept-Ranges: bytes`. Çoklu aralık desteklenmez (tam
  içerik, 200). Video oynatma ve `magic-bytes` (`bytes=0-31`) buna dayanır.
- **G11 — Boyut ve tür:** kovanın `file_size_limit` ve `allowed_mime_types` değerleri ağ geçidinde uygulanır (bulutta
  dosya servisi yapıyordu): aşan dosya 413, liste dışı tür 415. Tür, isteğin beyanıdır (çok parçalı gövdede dosya
  parçasının türü, ham gövdede `content-type`); içerik imzası denetimi programlarda kalır (`magic-bytes`). Kova ayarı
  servis anahtarıyla bir kez okunur ve o açılış boyunca bellekte tutulur.
- **G12 — Yanıt başlıkları:** `Content-Type` kayıttaki türdür, yalnız kovanın tür listesindeyse; değilse
  `application/octet-stream`. Her bayt yanıtında `X-Content-Type-Options: nosniff` ve `Cache-Control: no-store`
  (belge Chromium'un disk önbelleğine yazılmasın). `download` sorgu parametresi varsa `Content-Disposition:
  attachment` (ad `filename*=UTF-8''…` ile, denetim karakterleri ayıklanmış), yoksa `inline`.
- **G13 — Nesne adı kuralları:** boş ad, boş / `.` / `..` bölümü, ters bölü, denetim karakteri, bozuk yüzde kodu ya da
  1 024 bayttan uzun ad → 400. (Ad yalnız veritabanı anahtarıdır; kural, kayıtlara anlamsız ad girmesini önler.)
- **G14 — Sağlık kilidi (Y6-7 G9):** `documents` kovasında adı `<bölüm>/children/<bölüm>/(asi-karti|ram-heyet-raporu)/…`
  kalıbına uyan nesne sağlık taramasıdır. `saglikKilitliMi()` doğruyken bu nesneler için imzalı adres üretimi,
  imzalı okuma, indirme, imzalı yükleme adresi üretimi ve yükleme 403 `gecit-saglik-kilitli` alır (servis yetkili
  istek dahil). Silme ve listeleme serbesttir (veri açığa çıkarmaz; imha engellenmez). "Teslim alındı" işareti
  kilide girmez (Y6-7'de de girmedi). Arayüz bu iki türde kilitliyken yükleme ve görüntüleme denetimi yerine kilit
  durumunu çizer.
- **G15 — Belgenin açılması:** pencere, ağ geçidi kökenindeki dosya adresine açılan yeni pencere isteğini yakalar
  (ekranlardaki 16 çağrı DEĞİŞMEZ). Adreste `download` parametresi varsa kayıt penceresi açılır (mevcut indirme
  köprüsü; kaynak kuralı ağ geçidinin dosya adreslerini de kabul eder). Yoksa ana süreç dosyayı ağ geçidinden okur,
  `<veri kökü>\calisma\goruntule\<rastgele>\belge-<rastgele>.<uzantı>` olarak yazar ve `shell.openPath` ile açar.
  Uzantı YALNIZ yanıtın içerik türünden sabit eşlemeyle gelir: `application/pdf` → `pdf`, `image/jpeg` → `jpg`,
  `image/png` → `png`, `image/webp` → `webp`, `video/mp4` → `mp4`, `video/webm` → `webm`; eşlemede olmayan tür
  AÇILMAZ, Türkçe hata kutusu çıkar. Nesne adı dosya adına girmez. `goruntule` klasörü açılışta ve kapanışta
  boşaltılır. Köprü sözleşmesi (`packages/shared/src/masaustu-kopru.d.ts`) bu koşuda değişmez; Y7-2 ve Y7-4 aynı
  ana süreç işlevini kullanır.
- **G16 — Günlük:** dosya uçlarında nesne adı, yol, belirteç, imzalı adres ve dosya adı günlüğe YAZILMAZ; yalnız olay
  adı, kova, durum, bayt ve süre. Hata yanıtı gövdesi `{ statusCode, error, message }` biçimindedir (istemcinin
  beklediği); ağ geçidinin kendi kapıları (`gecit-kilitli`, `gecit-saglik-kilitli`, `gecit-yasak`) bugünkü
  `{ code, message }` biçimini korur.
- **G17 — Bilinen sınır:** geçerli bir imzalı adres, süresi boyunca aynı bilgisayardan başlıksız okunabilir (bulutta
  da böyleydi). Adres yalnız uygulama penceresine ve ana sürece verilir, günlüğe yazılmaz, sırrı açılış başınadır,
  kilitliyken çalışmaz. Kullanıcı kilit süresi dolduğu sırada bir yükleme sonlandırılıyorsa program dosya türünü
  okuyamaz ve yükleme hata verir; kullanıcı kilidi açıp yeniden yükler.
- **G18 — Bu koşuda YAPILMAYANLAR:** migration, pgTAP, sunucu programı değişikliği · köprü sözleşmesi değişikliği ·
  yeni npm paketi · PDF programlarının davranışı ve "PDF'i aç" akışı (Y7-2) · kura tutanağı (Y7-4) · tarayıcı
  kipinin sökümü (Y7-7) · yedek (Y8).

---

## Arayüzler (paketler arası sözleşme; imzalar bağlayıcı)

### A1 — `src/cekirdek/yollar.ts` (P2 değiştirir; P3 ve P4 kullanır)

`Yollar` arayüzüne iki alan eklenir, başka alan değişmez:
`dosyalarDizini: string` (`<veriKoku>\dosyalar`) · `goruntuleDizini: string` (`<veriKoku>\calisma\goruntule`).

### A2 — `src/cekirdek/dosyalar/depo.ts` (P2 yazar; P1 ve P4 kullanır)

```ts
export const KOVALAR = ['bulletin-photos', 'child-photos', 'class-media', 'documents',
  'finance-documents', 'org-logos', 'payment-receipts', 'report-photos'] as const;
export type Kova = (typeof KOVALAR)[number];
export function kovaMi(deger: string): deger is Kova;

export interface GeciciDosya {
  tasi(kova: Kova, kimlik: string): Promise<void>; // kalıcı ada atomik taşır (varsa üstüne); bir kez çağrılır
  vazgec(): Promise<void>;                         // geçici dosyayı siler; hata fırlatmaz
}
export interface DosyaDeposu {
  geciciYaz(icerik: Uint8Array): Promise<GeciciDosya>;  // yazar + fsync
  boyut(kova: Kova, kimlik: string): Promise<number | null>;
  ac(kova: Kova, kimlik: string, aralik?: { bas: number; son: number }): NodeJS.ReadableStream; // son DAHİL
  sil(kova: Kova, kimlik: string): Promise<boolean>;    // dosya yoksa false; hata fırlatmaz
  kimlikler(kova: Kova): Promise<string[]>;
  geciciyiBosalt(): Promise<number>;
}
export function dosyaDeposu(girdi: { dosyalarDizini: string }): DosyaDeposu;
```

Kimlik uuid kalıbına (`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`) uymuyorsa `tasi`, `boyut`, `ac`, `sil` hata
fırlatır. Modül Electron ithal etmez.

### A3 — `src/cekirdek/dosyalar/temizlik.ts` (P2 yazar; P4 bağlar)

```ts
export function yetimleriTemizle(girdi: {
  depo: DosyaDeposu;
  kayitlar: () => Promise<Array<{ kova: string; kimlik: string; boyut: number | null }>>;
  kayitSil: (kova: string, kimlikler: readonly string[]) => Promise<number>;
  gunluk: Gunluk;
}): Promise<{ dosyasizKayit: number; kayitsizDosya: number; gecici: number; boyutFarki: number }>;
```

### A4 — Ağ geçidi (P1)

`gecidiBaslat` girdisine zorunlu alan eklenir: `dosyalar: { depo: DosyaDeposu; psql: PostgresDenetcisi['psql'] }`.
P1 ayrıca temizliğin kullanacağı iki işlevi dışa açar (`src/cekirdek/gecit/dosya-kayit.ts`):

```ts
export function dosyaKayitlari(girdi: {
  postgrestPortu: number; servisAnahtari: string; psql: PostgresDenetcisi['psql'];
}): {
  tumu(): Promise<Array<{ kova: string; kimlik: string; boyut: number | null }>>; // 1 000 satır sınırı sayfalanır
  kimlikleSil(kova: string, kimlikler: readonly string[]): Promise<number>;       // G3 kalıbı
  // uçların kullandığı öbür işlemler P1'in iç işidir
};
```

Sunulan uçlar (hepsi `/storage/v1` altında; kapalı liste):

| Uç | İstemci çağrısı | Yetki | Başarılı yanıt |
|---|---|---|---|
| `POST /object/<kova>/<ad>` (`x-upsert`) | `upload` | çağıranın belirteci (G1) | 200 `{ Id, Key: '<kova>/<ad>' }` |
| `POST /object/upload/sign/<kova>/<ad>` | `createSignedUploadUrl` | yalnız servis | 200 `{ url: '/object/upload/sign/<kova>/<ad>?token=…', token }` |
| `PUT /object/upload/sign/<kova>/<ad>?token=` | `uploadToSignedUrl` | belirteç (G7); kayıt servis yetkisiyle yazılır | 200 `{ Key }` |
| `POST /object/sign/<kova>/<ad>` `{ expiresIn }` | `createSignedUrl` | çağıranın belirteci | 200 `{ signedURL: '/object/sign/<kova>/<ad>?token=…' }` |
| `GET\|HEAD /object/sign/<kova>/<ad>?token=[&download=]` | `<img>`, `<video>`, yeni pencere, program `fetch`'i | belirteç; anahtarsız (G8) | 200 / 206 bayt |
| `GET\|HEAD /object/public/org-logos/<ad>` | `getPublicUrl` | anahtarsız (G8) | 200 / 206 bayt |
| `GET\|HEAD /object/<kova>/<ad>` | `download` | çağıranın belirteci | 200 / 206 bayt |
| `POST /object/list/<kova>` `{ prefix, search, limit, offset }` | `list` | çağıranın belirteci | 200 dizi: `{ name, id, created_at, updated_at, metadata }` — `name` önekten sonraki TEK bölümdür; alt klasör girdisi dönmez |
| `DELETE /object/<kova>` `{ prefixes }` | `remove` | yalnız servis (G3) | 200 dizi: gerçekten silinen her nesne için `{ name, bucket_id, id }` |

Kayıt alanları: `owner` ve `owner_id` kullanıcı yüklemesinde oturum kullanıcısının kimliği, servis ve imzalı
yüklemede boş. `metadata` en az `size`, `mimetype`, `contentLength`, `lastModified`, `cacheControl` taşır; P1 ilk
adımda programların `metadata` içinden okuduğu alanları `grep` ile çıkarır ve eksik varsa ekler (raporda liste).

`saglik-kapisi.ts`e saf işlev eklenir: `saglikDosyasiMi(girdi: { kova: string; ad: string }): boolean` (G14).
Hata kodlarına ek gerekmez (`gecit-saglik-kilitli`, `gecit-yasak`, `gecit-kilitli` mevcut).

### A5 — Pencere (P3)

```ts
// src/ana/kurallar/erisim.ts
export function dosyaAdresiKarari(girdi: { url: string; apiKokenleri: readonly string[] }): 'ac' | 'indir' | null;
// null: dosya adresi değil → mevcut baglantiKarari akışı. Yalnız /storage/v1/object/sign/ ve
// /storage/v1/object/public/ yolları dosya adresidir; 'indir' = `download` parametresi var.
export function indirmeKaynagiUygunMu(url: string, apiKokenleri?: readonly string[]): boolean; // dosya adresi de uygun

// src/ana/kopruler/dosya-ac.ts
export const TUR_UZANTILARI: Readonly<Record<string, string>>; // G15'teki altı satır
export function dosyaAcici(girdi: { goruntuleDizini: string; gunluk: Gunluk }): {
  ac(url: string, pencere: BrowserWindow | null): Promise<void>; // hata fırlatmaz; başarısızlıkta hata kutusu
  bosalt(): void;                                                // goruntule klasörünü siler; hata fırlatmaz
};
```

`PencereAyari`ne iki zorunlu alan eklenir: `apiKokenleri: () => readonly string[]` ve
`dosyaAc: (url: string, pencere: BrowserWindow | null) => void`. `indirmeyiBagla`
`apiKokenleri` okuyucusunu girdi olarak alır. `shell` ve `dialog` çağrı anında modül nesnesi üstünden okunur
(mevcut kalıp; uçtan uca testin taklit kaydı buna dayanır).

### A6 — Bağlama (P4)

`arka-uc.ts`: depoyu kurar, `gecidiBaslat`e `dosyalar` alanını verir, arka uç hazır olduktan sonra
`yetimleriTemizle`yi beklemeden başlatır, kapanışta sürüyorsa bitmesini bekler. `giris.ts`: `dosyaAcici`yi kurar,
`PencereAyari`ne ve indirme köprüsüne `apiKokenleri` verir, açılışta ve kapanışta `bosalt()` çağırır.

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
- `supabase/` ağacı yalnız OKUNUR: migration, pgTAP ve sunucu programı değişikliği yoktur. `apps/desktop/taklit/`
  değişmez.
- Önce test: her davranış için test önce KIRMIZI görülür, sonra geçirilir; raporda kırmızı çıktının özeti yer alır.
- Diskteki hiçbir yol nesne adından, kova içi yoldan ya da istekten gelen başka bir metinden kurulmaz; yalnız sabit
  kova adı ve uuid kalıbına uyan kimlik. SQL metni dize birleştirmeyle kurulmaz (G3 kalıbı).
- Nesne adı, yol, belirteç, imzalı adres, dosya adı ve gizli değerler günlüğe, test çıktısına ve rapora YAZILMAZ.
- Arayüzde ya da iletişim kutusunda görünen her metin `MASAUSTU_METIN`den (ana süreçte `ANA_MESAJLAR`dan) gelir.
  Yoruma ve test başlığına satır numarası yazılmaz; simge adı yazılır. Test kimlikleri `D-1` biçimindedir (harf,
  tire, sayı).
- Tasarım sistemi: ham hex renk, rastgele ölçü, `dark:` öneki, ham `<button>` / `<input>` yok; yalnız
  `components/ui/` bileşenleri. Arayüzde rol ya da izin soran kod YAZILMAZ.
- Windows izinlerini ve dosyalarını yalnız kendi yarattığın geçici klasörlerde değiştir (`os.tmpdir()` altında);
  `C:\ProgramData` altına hiçbir şey yazma. Disk şifrelemesi durumunu değiştiren komut KOŞMA.
- Başlattığın her süreci kapat; koşu sonunda `tasklist` ile `electron.exe`, `postgres.exe`, `postgrest.exe`
  süreçlerinin kalmadığını göster (başka paketin o an koşan testine ait süreçleri öldürme; süreç numarasıyla ayır).
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve hedefli `npx vitest run <dosya>` koş
  (`apps/web` paketi: `npx tsc --noEmit`, `npm run lint`, hedefli vitest). `tsc` başka paketin yarım işinden hata
  verirse o dosyaya dokunma, raporla. Satır atıf aracını depo KÖKÜNDEN koş:
  `node .claude/araclar/satir-atif-tara.js --ozet` ve `--basliklar --ozet` → `"isaretsiz":0`.
- Rapor: değişen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti · kırmızı görülen
  testler · karttan sapma (varsa, gerekçesiyle) · kapsam dışı bulgular.

---

## P1 — Ağ geçidi dosya uçları ve yetki (Opus 5.5, efor `high`; Evre A)

**İş:** A4'ü yazar; G1 – G3, G5, G7 – G14, G16. Depoyu yalnız A2 arayüzünden kullanır (testlerde gerçek depo geçici
klasörde ya da arayüzü uygulayan sahte).

**Dosyalar (tam liste):**

- Yeni: `apps/desktop/src/cekirdek/gecit/dosya-uclari.ts` (yol çözümleme + uç işleyicileri), `dosya-imza.ts`
  (belirteç), `dosya-kayit.ts` (PostgREST ve `psql` kayıt işlemleri), `dosya-aralik.ts` (aralık çözümleme, saf)
- Değişir: `apps/desktop/src/cekirdek/gecit/gecit.ts` (yeni girdi, anahtarsız iki kalıp, profil başlığı reddi,
  `/storage/v1` yönlendirmesi, `depolama-desteklenmiyor` olayının kalkması, başlık yorumu),
  `saglik-kapisi.ts` (`saglikDosyasiMi`), `apps/desktop/src/cekirdek/surec/postgrest.ts` (yalnız `PGRST_DB_SCHEMAS`)
- Yeni testler: `apps/desktop/tests/gecit-dosya-uclari.test.ts`, `gecit-dosya-imza.test.ts`,
  `gecit-dosya-kayit.test.ts`, `gecit-dosya-aralik.test.ts`
- Değişen testler: `apps/desktop/tests/gecit.test.ts`, `gecit-istemci.test.ts` (yeni zorunlu girdi + dosya çağrıları),
  `gecit-saglik-kapisi.test.ts`, `saglik-katalog-bekcisi.test.ts` (tür listesi bekçisi), `surec-postgrest.test.ts`
- Yeni test yardımcısı: `apps/desktop/tests/yardimci/sahte-depolama.ts` (sahte PostgREST `storage` taklidi, sahte
  `psql`, A2'yi uygulayan sahte depo; yalnız testler ithal eder)

> **Dosya listesi eki (kullanıcı onayı 2026-12-12, "Evet, eklensin"):** üç test dosyası aynı taklide ihtiyaç duyduğu
> için yardımcı tek dosyada yazılır (kopya yerine). Kova adı denetimi tek yerde `kovaMi` ile yapılır (lider yanıtı;
> veritabanı listesine karşı ikinci ad denetimi yazılmaz).

**Kabul (komutlar `apps/desktop` içinde):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P1-1 | Aralık çözümleme: `bytes=0-31`, `5-`, `-5`, boyuttan büyük son (kırpılır), `bas > son`, boyut dışı baş (416), çoklu aralık (yok sayılır), bozuk metin | `npx vitest run tests/gecit-dosya-aralik.test.ts` → geçer |
| P1-2 | Belirteç: üret + doğrula; süresi dolmuş, başka kova, başka ad, başka tür, bir baytı değişmiş, başka sırla imzalı, JWT gizlisiyle imzalı oturum belirteci → hepsi geçersiz; süre üst sınırları (3 600 / 7 200 sn) | `npx vitest run tests/gecit-dosya-imza.test.ts` → geçer |
| P1-3 | Kayıt işlemleri gerçek gömülü veritabanında (geçici kök, tohum): ölçüm tablosundaki M1 – M19'un her satırı test olarak; silme SQL'inde tek tırnak, ters bölü, `$$`, satır sonu ve Türkçe harf içeren ad doğru silinir ve başka satır silinmez; 1 000'den fazla kayıt sayfalanır | `npx vitest run tests/gecit-dosya-kayit.test.ts` → geçer; raporda süre |
| P1-4 | Uçlar (sahte kayıt + geçici klasörde depo): A4 tablosundaki dokuz ucun her biri için başarılı yanıt biçimi; listede olmayan yol (`/object/move`, `/render/image/…`, `/bucket`) 404 `gecit-desteklenmiyor` | `npx vitest run tests/gecit-dosya-uclari.test.ts` → geçer |
| P1-5 | Yükleme sırası (G5): kayıt reddedilince geçici dosya kalmaz ve kalıcı dosya OLUŞMAZ; taşıma başarısız olunca yeni kayıt geri silinir ve yanıt 500; "üstüne yaz" kapalıyken aynı ada ikinci yükleme 409 ve ilk dosyanın baytları değişmez; açıkken baytlar yenisiyle değişir | aynı dosya → geçer |
| P1-6 | Boyut ve tür (G11): 2 MB + 1 bayt `child-photos` → 413; `image/gif` `org-logos` → 415; çok parçalı ve ham gövdenin ikisi de; dosya parçası olmayan çok parçalı gövde → 400 | aynı dosya → geçer |
| P1-7 | Nesne adı (G13): `..`, `.`, boş bölüm, ters bölü, `%00`, bozuk yüzde kodu, 1 025 baytlık ad → 400; Türkçe harfli ve boşluklu ad kabul edilir ve aynı adla okunur | aynı dosya → geçer |
| P1-8 | Anahtarsız uçlar (G8): `apikey` olmadan imzalı okuma ve `org-logos` herkese açık okuma 200; `apikey` olmadan başka her `/storage/v1` ucu 401; `public` yolunda başka kova 404; yabancı `Origin` 403; yanlış `Host` 403 | `npx vitest run tests/gecit.test.ts` → geçer; yeni testler önce kırmızı |
| P1-9 | Kilit: `acikMi()` yanlışken dokuz ucun hepsi (anahtarsız ikisi dahil) 401 `gecit-kilitli`; servis yetkili istek serbest (mevcut kural) | aynı dosya → geçer |
| P1-10 | Sağlık kilidi (G14): `saglikDosyasiMi` — iki tür kilitli; `kimlik-fotokopisi` gibi başka tür, başka kova, `children` bölümü olmayan yol serbest. `saglikKilitliMi()` doğruyken beş işlem 403 `gecit-saglik-kilitli` ve depoya / kayda İSTEK GİTMEZ; silme ve listeleme çalışır | `npx vitest run tests/gecit-saglik-kapisi.test.ts tests/gecit.test.ts` → geçer |
| P1-11 | Profil başlığı (G2): `/rest/v1` isteğinde `accept-profile: storage` ya da `content-profile: storage` → 403 `gecit-yasak`, üst akışa istek gitmez; başlıksız ve `public` değerli istek geçer | `npx vitest run tests/gecit.test.ts` → geçer |
| P1-12 | Yanıt başlıkları (G12) ve aralık (G10): `nosniff`, `no-store`, `Accept-Ranges`; `download=Türkçe ad.pdf` → `attachment` + `filename*`; `Range: bytes=0-31` → 206, 32 bayt, doğru `Content-Range`; tür listesinde olmayan kayıt türü → `application/octet-stream` | `npx vitest run tests/gecit-dosya-uclari.test.ts` → geçer |
| P1-13 | Gerçek istemciyle (`@supabase/supabase-js`): `upload`, `createSignedUploadUrl` + `uploadToSignedUrl`, `createSignedUrl` + `fetch`, `getPublicUrl` + `fetch`, `download`, `list(klasör, { search })`, `remove` — her çağrının `error` alanı boş, `data` biçimi istemcinin belgelediği gibi | `npx vitest run tests/gecit-istemci.test.ts` → geçer |
| P1-14 | Tür listesi bekçisi: kapıdaki iki tür = `manage-child-documents` içindeki `RIZA_GEREKEN_TURLER` = arayüzdeki `SAGLIK_RIZASI_TURLERI` (üç yer aynı küme) | `npx vitest run tests/saglik-katalog-bekcisi.test.ts` → geçer |
| P1-15 | PostgREST `storage` şemasıyla açılır; `public` isteği etkilenmez | `npx vitest run tests/surec-postgrest.test.ts` → geçer |
| P1-16 | Günlük (G16): yukarıdaki testlerin günlük kayıtlarında nesne adı, belirteç ve `token=` geçmez | ilgili testlerde iddia |
| P1-17 | Öbür ağ geçidi testleri ve lint | `npx vitest run tests/gecit*.test.ts` → hepsi geçer; `npm run lint` → 0 hata |

`npm run typecheck` Evre A'da `arka-uc.ts` içinde (zorunlu `dosyalar` alanı) hata verir; P4 kapatır.
`tests/arka-uc.test.ts` aynı nedenle Evre A'da kırmızıdır.

---

## P2 — Disk yerleşimi çekirdeği (Opus 5.5, efor `high`; Evre A)

**İş:** A1, A2, A3'ü yazar; G4, G6.

**Dosyalar (tam liste):**

- Yeni: `apps/desktop/src/cekirdek/dosyalar/depo.ts`, `temizlik.ts`
- Değişir: `apps/desktop/src/cekirdek/yollar.ts` (iki alan + başlık yorumu)
- Yeni testler: `apps/desktop/tests/dosyalar-depo.test.ts`, `dosyalar-temizlik.test.ts`
- Değişen testler: `apps/desktop/tests/yollar.test.ts`, `ana-bekcisi.test.ts` (yalnız yeni iddia: `src/cekirdek/dosyalar`
  Electron ithal etmez)

`Yollar` nesnesini elle kuran başka test dosyası varsa (`grep` ile bulunur) P2 dokunmaz; adını lidere bildirir.

**Kabul (komutlar `apps/desktop` içinde):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P2-1 | Yollar: iki yeni alan paketli ve paketsiz kipte beklenen değerde; öbür alanlar değişmedi | `npx vitest run tests/yollar.test.ts` → geçer |
| P2-2 | Yerleşim (G4): `tasi` sonrası dosya tam olarak `<kök>\<kova>\<ilk iki hane>\<kimlik>` yolundadır; kimlik kalıba uymuyorsa (`..\x`, mutlak yol, büyük harf, uzantılı, boş) dört işlev de hata fırlatır ve kökün dışında hiçbir dosya oluşmaz; `kovaMi` sekiz ad dışında yanlış | `npx vitest run tests/dosyalar-depo.test.ts` → geçer |
| P2-3 | Atomik yazma: `geciciYaz` sonrası kalıcı yol YOK; `tasi` sonrası geçici yok, kalıcı var ve baytlar eşit; var olan dosyanın üstüne `tasi` eski içeriği tümüyle değiştirir; `vazgec` geçiciyi siler ve iki kez çağrılabilir; `tasi` başarısız olursa (hedef klasör yerine dosya konarak üretilir) geçici silinir | aynı dosya → geçer |
| P2-4 | Okuma: tam içerik; `{ bas: 0, son: 31 }` tam 32 bayt; son bayt; olmayan dosyada `boyut` `null`; 10 MB dosya akışla okunur | aynı dosya → geçer |
| P2-5 | Silme: var olan → `true` ve dosya yok; olmayan → `false`; boşalan iki haneli klasör silinir ya da kalır (hangisi seçildiyse test sabitler) | aynı dosya → geçer |
| P2-6 | `kimlikler` yalnız kalıba uyan adları döner; `.gecici`, yabancı dosya ve alt klasör sayılmaz; `geciciyiBosalt` sayıyı döner | aynı dosya → geçer |
| P2-7 | Temizlik (G6): dosyasız kayıt → `kayitSil` o kimlikle çağrılır; kayıtsız dosya → silinir; kayıtlı ve dosyalı çift DOKUNULMAZ; boyut farkı sayılır, dosya ve kayıt durur; `kayitlar` ya da `kayitSil` hata fırlatırsa işlev fırlatmaz, HİÇBİR dosya silinmez ve günlüğe uyarı yazılır; günlük satırında yalnız sayılar | `npx vitest run tests/dosyalar-temizlik.test.ts` → geçer |
| P2-8 | Bekçi ve lint | `npx vitest run tests/ana-bekcisi.test.ts` → geçer; `npm run lint` → 0 hata |

P2-7'deki "kayıt listesi okunamadıysa hiçbir dosya silinmez" kuralı bağlayıcıdır: veritabanı o an yanıt vermiyor
diye sağlam dosyalar yetim sayılmamalıdır.

---

## P3 — Pencere kuralları ve dosya açıcı (Opus 5.5, efor `high`; Evre A)

**İş:** A5'i yazar; G15. Y6-3 K2 devrinin olumlu yarısını (resim ve video kökeni) testle sabitler.

**Dosyalar (tam liste):**

- Yeni: `apps/desktop/src/ana/kopruler/dosya-ac.ts`
- Değişir: `apps/desktop/src/ana/kurallar/erisim.ts`, `apps/desktop/src/ana/pencere.ts`,
  `apps/desktop/src/ana/kopruler/indirme.ts`, `apps/desktop/src/mesajlar/ana.ts` (yeni hata kutusu metinleri),
  `apps/desktop/src/ana/kopruler/bagla.ts` (yalnız `kopruleriBagla` girdi tipine `apiKokenleri` alanı)
- Yeni test: `apps/desktop/tests/kopru-dosya-ac.test.ts`
- Değişen testler: `apps/desktop/tests/kural-erisim.test.ts`, `kural-pencere.test.ts`, `kural-icerik-guvenligi.test.ts`
  (yalnız yeni iddia), `apps/desktop/tests/mesajlar.test.ts` (yalnız yeni metinler ve yaprak sayımı)

> **Dosya listesi eki (kullanıcı onayı 2026-12-12, "Evet, eklensin"):** `bagla.ts` ve `mesajlar.test.ts` kart
> yazılırken atlanmıştı; P3 işçisi durup sordu, lider iki iddiayı kodda doğruladı (`kopruleriBagla` →
> `indirmeyiBagla(baglam)`; `ANA_MESAJLAR` birebir eşitlik ve yaprak sayımıyla denetleniyor). P3 kabulüne ek:
> `npx vitest run tests/mesajlar.test.ts` → geçer.

**Kabul (komutlar `apps/desktop` içinde):**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P3-1 | `dosyaAdresiKarari`: ağ geçidi kökeninde `/storage/v1/object/sign/…?token=x` → `ac`; `&download=ad` ile → `indir`; `/object/public/org-logos/…` → `ac`; aynı kökende `/rest/v1/…`, `/storage/v1/object/list/…` → `null`; başka port, başka ana makine, `https` aynı port, kullanıcı bilgili adres, API kökeni listesi boşken → `null` | `npx vitest run tests/kural-erisim.test.ts` → geçer |
| P3-2 | `indirmeKaynagiUygunMu`: dosya adresi artık uygun; ağ geçidinin dosya dışı adresi ve yabancı adres uygun değil; uygulama kökeni ve `blob:` davranışı değişmedi | aynı dosya → geçer |
| P3-3 | Dosya açıcı (sahte `fetch`, sahte `shell`, geçici klasör): altı türün her biri doğru uzantıyla yazılır ve `openPath` o yolla çağrılır; `text/html`, `application/x-msdownload`, tür başlığı olmayan yanıt → dosya YAZILMAZ, `openPath` çağrılmaz, hata kutusu çıkar; 401 / 403 / 404 yanıtı → aynı; `openPath` hata metni dönerse hata kutusu; dosya adı `belge-` ile başlar ve adreste geçen hiçbir bölümü içermez; yazılan yol `goruntuleDizini` altındadır | `npx vitest run tests/kopru-dosya-ac.test.ts` → geçer |
| P3-4 | `bosalt`: klasör içeriği silinir; klasör yokken ve dosya kilitliyken hata fırlatmaz | aynı dosya → geçer |
| P3-5 | Pencere: yeni pencere isteğinde karar `ac` → `dosyaAc` çağrılır ve pencere AÇILMAZ; `indir` → içeriğin indirme çağrısı yapılır ve pencere açılmaz; `null` → bugünkü davranış (uygulama adresi pencere açar, dış adres tarayıcıya gider, öbürü engellenir) | `npx vitest run tests/kural-pencere.test.ts` → geçer |
| P3-6 | İçerik güvenlik kuralı: API kökeni verildiğinde `img-src` ve `media-src` o kökeni içerir, `script-src` ve `frame-src` içermez | `npx vitest run tests/kural-icerik-guvenligi.test.ts` → geçer |
| P3-7 | Günlük: açma ve indirme olaylarında adres, belirteç ve dosya adı yok; yalnız tür / uzantı, bayt, durum | P3-3 içinde iddia |
| P3-8 | Lint | `npm run lint` → 0 hata |

`npm run typecheck` Evre A'da `giris.ts` içinde (`PencereAyari`nin iki yeni zorunlu alanı, indirme köprüsünün yeni
girdisi) hata verir; P4 kapatır.

---

## P4 — Bağlama, arayüzde evrak kilidi, uçtan uca (Opus 5.5, efor `high`; Evre B; `frontend-design` becerisi devrede)

**İş:** A6'yı yazar; G14'ün arayüz yarısını bağlar; uçtan uca testleri yazar. Evre A'nın üç paketi kabul edildikten
sonra başlar.

**Dosyalar (tam liste):**

- Değişir (masaüstü): `apps/desktop/src/cekirdek/arka-uc.ts`, `apps/desktop/src/ana/giris.ts`
- Değişir (arayüz): `apps/web/src/features/documents/components/evrak-satir-detay.tsx`,
  `evrak-hucre-menu.tsx`, `cocuk-evrak-karti.tsx`; `apps/web/src/features/masaustu/messages.ts` (yalnız yeni metin
  gerekiyorsa)
- Yeni testler: `apps/desktop/tests/e2e/dosyalar.spec.ts`; `apps/web/tests/evrak-saglik-kilidi.test.tsx`
- Değişen testler: `apps/desktop/tests/arka-uc.test.ts`, `apps/desktop/tests/e2e/yardimci/uygulama.ts` (yalnız yeni
  yardımcı: dosya seçme, taklit kaydına `openPath`), `apps/desktop/tests/e2e/saglik-kilidi.spec.ts` (evrak senaryosu),
  `apps/desktop/tests/e2e/yardimci/tur.ts` (yalnız kalkan `depolama-desteklenmiyor` olayının iddiası ve yorumu çıkar),
  `apps/desktop/tests/e2e/altyapi.spec.ts` (yalnız `taklitKur` testinin beklenen kaydına `acilanYollar` alanı)

**Onay notu (2026-12-14, kullanıcı "Evet, eklensin"):** `altyapi.spec.ts` listeye koşu sırasında eklendi. Kart
yazılırken atlanmıştı: `taklitKur` testi taklit kaydının tamamını birebir karşılaştırır; P4'ün kayda eklediği
`acilanYollar` alanı liderin tam uçtan uca koşusunda bu testi düşürdü (92 geçti, 1 kaldı).

Arayüz kuralı: `asi-karti` ve `ram-heyet-raporu` satırlarında kilit `useSaglikKilidi` ile sorulur; kilitliyken
yükleme denetimi ve "Görüntüle" çizilmez, yerine `SaglikKilitliDurum` (dar yerde aynı metnin tek satırlık hâli)
çizilir; "Teslim alındı" işareti çalışmaya devam eder. Öbür evrak türleri değişmez. Tarayıcı kipinde kilit yoktur
(kanca öyle döner) — davranış değişmez.

**Kabul:**

| No | Ölçüt | Komut ve beklenen |
|---|---|---|
| P4-1 | Tip denetimi iki pakette temiz | `apps/desktop`: `npm run typecheck` → 0 hata · `apps/web`: `npx tsc --noEmit` → 0 hata |
| P4-2 | Arka uç (gerçek yığın, tohumlu geçici kök): yönetici oturumuyla `child-photos`, `report-photos`, `org-logos` yükleme + imzalı okuma; servis istemcisiyle sekiz kovanın her birinde imzalı yükleme → listeleme → imzalı okuma (`Range: bytes=0-31`) → silme; her adımdan sonra `storage.objects` satır sayısı = `dosyalar` altındaki dosya sayısı | `apps/desktop`: `npx vitest run tests/arka-uc.test.ts` → geçer |
| P4-3 | Yeniden başlatma: arka uç kapatılıp aynı kökle açılınca dosyalar okunur; önceki açılışın imzalı adresi 401 | aynı dosya → geçer |
| P4-4 | Temizlik bağlı: kök kapalıyken `dosyalar` altına kayıtsız bir dosya ve `.gecici` altına bir dosya konur, bir kaydın dosyası silinir → açılıştan sonra üçü de giderilmiş, günlükte tek `dosya-temizlik` satırı (üç sayı) | aynı dosya → geçer |
| P4-5 | D-1 logo: Ayarlar'da logo yüklenir, `<img>` gerçekten çizilir (`naturalWidth > 0`); uygulama yeniden açılınca yine çizilir | `apps/desktop`: `npm run e2e -- tests/e2e/dosyalar.spec.ts` → geçer |
| P4-6 | D-2 çocuk fotoğrafı: yüklenir ve imzalı adresle çizilir | aynı |
| P4-7 | D-3 evrak: taranmış kopya yüklenir (program yolu, `magic-bytes` dahil) → "Görüntüle" → taklit kaydında `openPath` çağrısı, yol `calisma\goruntule` altında ve uzantı `.pdf` → silinir → kayıt ve dosya yok | aynı |
| P4-8 | D-4 galeri: görsel ve video yüklenir; video oynatılabilir duruma gelir (`readyState >= 2`) | aynı |
| P4-9 | D-5 dekont ya da gelir-gider belgesi: yüklenir, görüntülenir, silinir | aynı |
| P4-10 | D-6 indirme: `download` parametreli bir adres (bülten fotoğrafı ya da tutanak) kayıt penceresinden geçer (taklit kaydı) ve seçilen yola baytları eşit yazılır | aynı |
| P4-11 | D-7 kilit: uygulama kilitlenince az önce çizilen imzalı adres 401 `gecit-kilitli` döner; kilit açılınca ekran yeniden çizer | aynı |
| P4-12 | D-8 sağlık kilidi: disk şifrelemesi "kapalı" kipinde aşı kartı satırında yükleme ve "Görüntüle" yok, kilit durumu var; aynı nesnenin imzalı adres isteği 403 `gecit-saglik-kilitli`; `kimlik` türü evrak etkilenmez; kip "açık" olunca denetimler geri gelir | `npm run e2e -- tests/e2e/saglik-kilidi.spec.ts` → geçer |
| P4-13 | D-9 uygulama kapanınca `calisma\goruntule` boş; `dosyalar\.gecici` boş | `dosyalar.spec.ts` içinde |
| P4-14 | K-Y6-10 turu dosyalı veriyle: D senaryolarından sonra ekran turu hata durumu çizmez, konsolda hata yok, günlükte `gecit-hata` 0 | `npm run e2e -- tests/e2e/panel.spec.ts` → geçer |
| P4-15 | Arayüz birim testi: iki sağlık türünde kilitliyken denetimler yok + kilit durumu var; kilitsizken var; başka türde her iki durumda var | `apps/web`: `npx vitest run tests/evrak-saglik-kilidi.test.tsx` → geçer |
| P4-16 | Lint, bekçiler | iki pakette `npm run lint` → 0 hata; `apps/web`: `npx vitest run tests/design-guard.test.ts tests/rol-kalinti-bekcisi.test.ts` → geçer |
| P4-17 | Geride süreç yok | `tasklist` çıktısında `electron.exe`, `postgres.exe`, `postgrest.exe` yok |

P4 uçtan uca testleri tek tek koşar (`npm run e2e -- <dosya>`); tam e2e ve tam `vitest` liderin adımıdır. Günlük
rapor fotoğrafı (`report-photos`) için ekran bulunamazsa P4 düzeltmez, raporlar: o kova P4-2'de ağ geçidi düzeyinde
ölçülmüştür.

---

## Review Focus (bu koşunun en olası beş kırılma noktası; her birinin testi sahibi pakette)

1. **Dosya ile kayıt ayrışır** — yükleme reddedilir, taşıma başarısız olur, uygulama iki adım arasında kapanır,
   veritabanı temizlik anında yanıt vermez → P1-5, P2-3, P2-7, P4-4.
2. **Yol kaçışı ve kilit delinmesi** — nesne adında `..`, kimlik yerine yol, başka nesnenin ya da önceki açılışın
   belirteci, kilitliyken başlıksız istek, sağlık taraması → P1-2, P1-7, P1-9, P1-10, P2-2, P4-3, P4-11, P4-12.
3. **Pencere `storage` şemasına doğrudan yazar** (dosyasız kayıt üretir, politikaları yoklar) → P1-11.
4. **Tehlikeli dosya varsayılan programla açılır** — içerik türü uydurulur, uzantı addan alınır → P3-3 (uzantı yalnız
   sabit eşlemeden; eşlemede olmayan tür açılmaz).
5. **İstemci yanıt biçimini tanımaz** — `supabase-js` hata sanır ya da `data` boş gelir; program `metadata.size`
   okuyamaz → P1-13, P4-2 (gerçek istemci, gerçek programlar).

---

## Lider adımları

1. Onaydan sonra kartın DURUM satırı güncellenir; Evre A'nın üç oturumu açılır (P1, P2, P3; `get_session` ile model
   ve efor doğrulanır). Dosya listeleri çakışmaz (ölçüldü: `gecit/` ve `surec/postgrest.ts` P1 · `dosyalar/` ve
   `yollar.ts` P2 · `ana/` ve `mesajlar/` P3).
2. Evre A denetimi: `git diff --name-only` paket listelerine karşı; her kabul satırı lider tarafından yeniden
   koşulur (işçiler boştayken). Hatalı iş aynı oturuma geri gider; iki geri gönderimde kapanmayan paket kullanıcıya
   taşınır.
3. Evre B: P4 açılır; bitince aynı denetim.
4. Kapanış kapıları (lider; Docker Desktop önce açılır): `apps/desktop` — `npm run typecheck`, `npm run lint`,
   `npx vitest run`, `npm run e2e`, `npm run duman`, `node arac/pgtap-kos.ts` (Y6 kapanışındaki dosya ve iddia
   sayısıyla — değişmemeli), `node arac/parite.ts` (fark değişmemeli) · `apps/web` — `npx tsc --noEmit`,
   `npm run lint`, `npx vitest run`, `npm run build` · depo kökü — satır atıf aracı üç modda `"isaretsiz":0` ·
   `graphify update .`.
5. Koşu kaydı karta, ölçümler aşama planının "ölçülenler" satırına, özet hafızaya yazılır; 5 satırlık özet ve commit
   önerisi kullanıcıya sunulur (tek commit: `feat(masaustu): Y7-1 — dosya saklama …`). Push yok (aşama kapanışında).

Sanal makine koşusu bu kartta YOK: paketli programda dosya senaryoları Y7-10 kabul turundadır.

---

## Koşu sonunda bilinçli olarak açık kalanlar

- Paketli programda dosya senaryoları (Y7-10).
- Üretilen PDF'lerin açılması ve PDF programlarının davranışı (Y7-2; G15'teki açıcıyı kullanır).
- Kura tutanağının indirilmesi (Y7-4; D-6 yalnız indirme yolunu ölçer).
- Mazeret belgesi yolu (K-Y7-14'e göre).
- Dosyaların yedeğe girmesi (Y8-4: `dosyalar` klasörü yedeğin parçasıdır — Y8 planına girdi).
- Tanılama paketinin dosya klasörü özeti (Y7-5: yalnız sayı ve toplam boyut).

---

## Koşu kaydı

### Evre A (2026-12-12) — P1, P2, P3 KABUL

- Oturumlar: üçü de `claude-opus-5-5`, efor `high` (`get_session` ile okundu). Geri gönderim yok.
- İşçi soruları (ikisi dosya listesi eki, kullanıcı onaylı): P3 `bagla.ts` + `mesajlar.test.ts`; P1
  `tests/yardimci/sahte-depolama.ts`. Lider yanıtı: kova adı tek yerde `kovaMi` ile denetlenir.
- Sahiplik: `git status` 20 değişen + 15 yeni dosya; hepsi paket listelerinde (ekler dahil), liste dışı dosya yok.
- Lider okudu: `dosya-imza.ts`, `dosya-aralik.ts`, `dosya-kayit.ts`, `dosya-uclari.ts`, `depo.ts`, `temizlik.ts`,
  `dosya-ac.ts` (tamamı) ve `gecit.ts`, `saglik-kapisi.ts`, `postgrest.ts`, `yollar.ts`, `erisim.ts`, `pencere.ts`,
  `indirme.ts`, `bagla.ts`, `mesajlar/ana.ts` farkları.
- Lider koştu (`apps/desktop`): Evre A'nın 18 test dosyası → 18 dosya / 369 test geçti (39,7 sn; gerçek gömülü
  veritabanı dahil) · `npm run lint` → 0 hata · `npm run typecheck` → yalnız beklenen 4 hata (`giris.ts` üç,
  `arka-uc.ts` bir; P4 kapatır) · geride `postgres` / `postgrest` / `electron` süreci yok.
- İşçi yorumu, kabul edildi: `kovaMi`den geçen ama ayar satırı okunamayan kova 502 `gecit-ust-akis` (ad reddi değil,
  eksik kurulum).
- Bilinen dar sınırlar (düzeltilmedi; kayıt için):
  1. Açılış temizliği ile aynı anda süren bir yüklemede kayıt yazılmış, dosya henüz taşınmamışken temizlik o kaydı
     "dosyasız" görebilir. Pencere, kayıt ile yeniden adlandırma arasındaki milisaniyelerdir ve temizlik açılışta bir
     kez, uygulama kilitliyken koşar; pratikte gerçekleşmez.
  2. "Üstüne yaz" yüklemesinde kayıt güncellendikten sonra taşıma düşerse kayıt geri alınamaz; eski dosya kalır,
     temizlik `boyutFarki` olarak sayar.

### Evre B (2026-12-12 → 2026-12-14) — P4 KABUL

- Oturum: `claude-opus-5-5`, efor `high` (`get_session` ile okundu). Bir geri gönderim (aşağıda), ilk seferde kapandı.
- Sahiplik: P4 on iki dosyaya dokundu (iki bağlama dosyası, üç arayüz bileşeni, yedi test dosyası; ikisi yeni);
  hepsi paket listesinde (ek dahil), liste dışı dosya yok. `features/masaustu/messages.ts` değişmedi (yeni metin
  gerekmedi: `MASAUSTU_METIN.diskSifreleme.secenekKilitli` zaten vardı).
- Lider okudu: `arka-uc.ts` ve `giris.ts` farkları (A6'ya uygun: depo ağ geçidine verilir; temizlik `arka-uc-hazir`
  satırından sonra beklenmeden başlar, `durdur()` içinde beklenir; dosya açıcı pencere ayarına bağlıdır, `goruntule`
  klasörü açılışta ve kapanışta boşaltılır), üç arayüz bileşeninin farkı (kilit `useSaglikKilidi` ile sorulur,
  tür listesi `SAGLIK_RIZASI_TURLERI`; kilit yanıtı gelene dek ne yükleme ne "Görüntüle" çizilir; öbür türler
  değişmez; rol / izin kodu yok), `yardimci/tur.ts`, `yardimci/uygulama.ts`, `arka-uc.test.ts` farkları ve yeni
  testlerin başlıkları. "Önce kırmızı" için yapılan geçici değişiklikler geri alınmış (`git diff` ile ölçüldü).
- Karttan sapmalar (kabul edildi):
  - D-3 silme: evrak ekranında dosyayı silen düğme yok; silme sunucu programının `delete` eylemiyle yapıldı.
  - D-6 indirme: bülten yerine çocuk fotoğrafının imzalı adresi + `download` parametresi (ölçülen yol aynı: kayıt
    penceresi → seçilen yola eşit baytlar).
  - D-8: ön koşul olarak `save_document_catalog` ile aşı kartına dosya izni açılır; test `saglik-kilidi.spec.ts`
    sonuna kondu.
  - D-4 videosu: pencerede tuvalden kaydedilen kısa WebM (depoya ikili fikstür girmez).
  - `arka-uc.test.ts`: servis anahtarı testte `iat` değeri anon anahtardan okunarak yeniden üretilir (saniye sınırı
    yarışı olmasın); anahtar çıktıya yazılmaz.
- İşçinin kendi beyanı (kayıt için): "önce kırmızı" uçtan uca testlerde yalnız D-3 için uygulandı; D-8'in arayüz
  yarısı web testinde, temizlik ve bağlama `arka-uc.test.ts`te kırmızı görüldü. D-1, D-2, D-4 … D-7 ve D-9 için ürün
  davranışı bozukken testin kaldığı gösterilmedi.
- Geri gönderim (2026-12-14): liderin tam uçtan uca koşusunda `altyapi.spec.ts` içindeki `taklitKur` testi kaldı
  (92 geçti, 1 kaldı): test taklit kaydının tamamını birebir karşılaştırıyor, P4'ün kayda eklediği `acilanYollar`
  alanını beklemiyordu. Dosya kart yazılırken listede atlanmıştı; kullanıcı onayıyla P4 listesine eklendi, işçi
  beklenen kayda tek satır ekledi. Kaydın tamamını karşılaştıran başka test yok (işçi taradı).

### Kapanış kapıları (lider koştu; 2026-12-12 … 2026-12-14)

| Kapı | Sonuç |
|---|---|
| `apps/desktop` `npm run typecheck` | 0 hata |
| `apps/desktop` `npm run lint` | 0 hata |
| `apps/desktop` `npx vitest run` (tam) | 67 dosya / 1 072 test geçti (197,9 sn) |
| `apps/desktop` `npm run e2e` (tam) | 92 geçti, 1 kaldı (18,5 dk) → geri gönderimden sonra `altyapi.spec.ts` ayrıca koşuldu (alt satır) |
| geri gönderimden sonra `apps/desktop` `npm run typecheck` + `npm run e2e -- tests/e2e/altyapi.spec.ts` | 0 hata · 5 geçti, 0 kaldı (2,5 dk) |
| `apps/desktop` `npm run duman` | `DUMAN_OK` |
| `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4952` | 116 dosya / 4 952 iddia, kırılan 0, `veriDegisti=0` (Y6 kapanışıyla aynı) |
| `node arac/parite.ts` | `PARITE_OK kume=0 govde=0 bilinenDisi=0` |
| `apps/web` `npx tsc --noEmit`, `npm run lint`, `npm run build` | üçü de çıkış 0 |
| `apps/web` `npx vitest run` (tam) | 410 dosya / 7 384 test geçti |
| satır atıf aracı (depo kökü; `--ozet`, `--basliklar --ozet`, `--belgeler --ozet`) | üçünde `"isaretsiz":0` |
| `graphify update .` | 13 355 düğüm, 46 390 kenar |
| geride süreç | `postgres` / `postgrest` / `electron` yok |

Tam uçtan uca koşu geri gönderimden sonra yeniden koşulmadı: değişiklik yalnız `altyapi.spec.ts` içindeki bir
beklenen değerdir, öbür 92 test aynı ürün koduyla geçmişti. Sanal makine koşusu bu kartta yoktur (Y7-10).
