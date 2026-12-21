# Y6-6 — Uygulama kilidi ve sırların kurtarılması (paket kartı)

> **DURUM:** ONAYLI 2026-12-10 — kullanıcı kartın tamamını ve K-Y6-16 … K-Y6-19'un dördünde de (a) seçeneğini
> onayladı ("Onaylıyorum, başla"). **Koşu bitti 2026-12-11:** dört paket, iki evre, iki geri gönderim (P2, P4; ikisi
> de ilk seferde kapandı); kapanış kapıları yeşil ("Koşu kaydı"). Commit kullanıcı onayını bekliyor.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md` (Y6-6 satırı, K-Y6-2, K-Y6-3,
> K-Y6-6, K-Y6-7, K-Y6-8, Review Focus 3, "Y6-4'te ölçülenler" G9). **Tasarım:**
> `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` (K-YW-3, K-YW-13, K-YW-54, §6 madde 9 ve 14, §8).

**Hedef:** Bu koşunun sonunda uygulama her açılışta parola sorar. İlk kurulum sihirbazının son adımında yönetici bir
parola belirler ve bir kez gösterilen kurtarma anahtarını not eder. Uygulama bir süre kullanılmayınca, Windows
kilitlenince ya da bilgisayar uykudan dönünce kendiliğinden kilitlenir; yönetici "Şimdi kilitle" ile de kilitleyebilir.
Kilitliyken yerel ağ geçidi (arayüzün veritabanıyla konuştuğu yerel sunucu) veri vermez. Parola Ayarlar'dan
değiştirilir; unutulursa kurtarma anahtarıyla yenilenir. Windows'un koruma deposu (DPAPI — Windows'un kullanıcıya
bağlı şifreleme hizmeti) okunamaz olursa veritabanı sırları kurtarma anahtarıyla geri alınır.

**Yaklaşım:**

1. **Kilit ana süreçte yaşar, kapı sayfasında görünür.** Kilit durumunun tek kaynağı ana süreçteki kilit yöneticisidir
   (`cekirdek/kilit`). Parola belirleme, kilit ve kurtarma ekranları Y6-5'in kapı sayfasına (`acilis.html`) eklenir
   (Y6-5 G1); ana uygulama (`index.html`) kilit ekranı taşımaz. Kilitlenince ana süreç pencereyi kapı sayfasına
   götürür: önceki ekranın verisi pencerede kalmaz (aşama planı Review Focus 3). `use-session.tsx`, `guards.tsx`,
   `use-organization.tsx`, `lib/supabase.ts` ve `lib/masaustu.ts` DEĞİŞMEZ.
2. **Kilit bir örtü değildir (K-Y6-7).** Kilit açık değilken ağ geçidi istekleri reddeder ve ana süreç oturum
   vermez. Kilitlenince oturum dönemi değişir: önceden verilmiş belirteçler ağ geçidinde geçmez.
3. **Parola ve kurtarma anahtarı diske düz metin yazılmaz.** Parolanın scrypt özeti ve veritabanı sırlarının
   kurtarma anahtarıyla şifrelenmiş emanet kopyası `<veriKoku>\kilit.json` dosyasında durur (DPAPI'ye bağlı DEĞİL —
   DPAPI kaybında gereken şey budur). "Parola kuruldu" işareti ayrıca DPAPI'li `sirlar.bin` içinde tutulur: kilit
   dosyasını silmek kilidi sıfırlamaz.
4. **Dört paket, iki evre.** Evre A: P1 (kilit çekirdeği ve emanet) ∥ P2 (ağ geçidi kapısı ve oturum dönemi) ∥ P3
   (ekranlar, Ayarlar, köprü sözleşmesi) — dosyaları çakışmaz. Lider denetimi ve taze derlemelerden sonra Evre B: P4
   (arka uç, ana süreç, köprüler, uçtan uca).

**Taban:** HEAD `b8d2183f` (`dev`, origin'in 7 commit önünde), çalışma ağacı temiz. `apps/desktop` vitest 39 dosya /
608 test, e2e 56 / 56; `apps/web` vitest 401 dosya / 7 241 test, e2e 30 spec 57 / 57; pgTAP 116 dosya / 4 952 iddia;
migration 291, son damga `20261212100000`; masaüstü paketi 12, sigortalar yedi değerde. Lider oturumu
`claude-fable-5-2`, efor `high` (`get_session`).

## Kanıt (lider ölçtü, 2026-12-10; ölçüm betikleri atılabilir, depoya girmedi, geçici kökler silindi)

| # | Ölçüm | Sonuç |
|---|---|---|
| K1 | scrypt süresi (Node 24, bu makine; `crypto.scryptSync`, r = 8, p = 1) | N = 32 768 (32 MB): 40 – 45 ms · N = 65 536 (64 MB): 82 – 100 ms · N = 131 072 (128 MB): 165 ms. Node'un varsayılan bellek sınırı 32 MB'tır; N = 65 536 için `maxmem` açıkça verilmelidir |
| K2 | Şifreleme anahtarı bozulunca `safeStorage` (Electron 45.6.1, `userData` geçici klasörde; `Local State` içindeki `os_crypt.encrypted_key` (i) rastgele veriyle değiştirildi, (ii) dosya silindi) | İki durumda da: `isAsyncEncryptionAvailable` `true` · eski veri ÇÖZÜLMEZ ("Error while decrypting the ciphertext…") · yeni veri şifrelenir · Electron `Local State`e YENİ anahtar yazar (özet değişti) · sonraki açılışta yeni veri çözülür. Yani DPAPI kaybından sonra `sirlar.bin` yeni anahtarla yeniden yazılabilir |
| K3 | Ağ geçidi istek sırası (`gecit/gecit.ts` `isle`) | Host → Origin → `OPTIONS` → apikey → yönlendirme. `/rest/v1` isteğinin `Authorization` başlığı DOĞRULANMADAN PostgREST'e geçer (imzayı PostgREST denetler); `/auth/v1/user` ve yenileme belirteci `OturumYoneticisi`nde doğrulanır. Kilit kavramı yok |
| K4 | Oturum (`gecit/oturum.ts`) | Erişim belirteci 3 600 sn ömürlü; yenileme belirteci ve `session_id` açılışta bir kez üretilir, değişmez. `kullaniciyiDogrula` imza + `role` + `aud` + `sub` denetler, `session_id` denetlemez. Geçersiz kılma yolu yok |
| K5 | Arka uç (`cekirdek/arka-uc.ts`) | `oturumAl` sahip varsa her çağrıda oturum verir. Sır hatası (`SirHatasi` `eksik` / `cozulemedi`) veritabanı başlamadan fırlar; `giris.ts` Türkçe kutu gösterip çıkış 5 verir (kurtarma yolu yok) |
| K6 | Kapı sayfası (`features/masaustu/acilis-kapisi.tsx`, `packages/shared/src/masaustu-kopru.d.ts`) | Üç aşama: `aciliyor`, `kurulum-gerekli`, `hazir`. Sihirbaz başarıda `SuccessStep` ("Okulunuz hazır." + "Genel Durum’a git") gösterir; düğme `window.location.replace('/')` çağırır. Köprüde altı üye, beş kanal |
| K7 | "Çıkış yap" ve parola değiştirme (`components/layout/topbar.tsx`, `features/auth/api.ts`, `features/auth/components/giris-yontemi-bolumu.tsx`) | Üst çubuk menüsü `signOut()` çağırıp `/login`e gider; ağ geçidi `/auth/v1/logout`a 204 döner ama oturum köprüden yeniden gelir. Hesabım → "Giriş yöntemi" kartı `supabase.auth.updateUser` çağırır; ağ geçidinde karşılığı yok (404). İkisi de masaüstünde çalışmıyor (Y6-4 G9) |
| K8 | Kapatma onayı (`ana/kopruler/kapatma-onayi.ts`) | Sayfada kaydedilmemiş değişiklik varken HER gezinti Türkçe onay kutusu açar; varsayılan "Sayfada kal". Kilitleme gezintisi bu kutuya takılır — sormadan bırakma yolu gerekir |
| K9 | Bekçi (`tests/ana-bekcisi.test.ts`) | B2: `src` ağacında `ILKADIM_VERI` dışında `ILKADIM_` önekli ad YASAK (test kapısı yok). B4: preload kanalları `KANALLAR` ile birebir. Boşta süresini kısaltan ortam değişkeni yazılamaz |
| K10 | e2e şablonları (`tests/e2e/yardimci/sablon.ts`, `uygulama.ts`) | `bos` (kurulu, sahipsiz → sihirbaz) ve `tohumlu` (`--tohum` → panel). 56 testin şablon kullananları ilk ekranı doğrudan bekler; `sihirbaziDoldur` "Okulu Kur" → "Genel Durum’a git" → panel sırasını izler. Bu kartla ikisi de değişir |
| K11 | Ad çakışması | `apps/desktop` ve `packages` içinde `KilitHatasi`, `kilitYoneticisi`, `KilitDurumu`, `kilitDosyasi`, `bostaKarari`, `emanet…`, `kurtarmaAnahtari…`, `sifirla` adı YOK. `apps/desktop/src/cekirdek/surec` içindeki `ornekKilidiAl` / `kilidiBirak` tek örnek kilididir, bu kartla ilgisizdir |
| K12 | Windows hesabı (tasarım K-YW-54) | Okul bilgisayarında TEK Windows hesabı, herkes onunla giriyor. Yani veri klasörünü Windows izinleri personeli ayırmaz; kilit dosyasının silinmesi sıradan bir personelin yapabileceği iştir |

## Kullanıcı kararları (onayda bağlanır; her birinde ilk seçenek öneridir)

**Karar (kullanıcı, 2026-12-10):** K-Y6-16, K-Y6-17, K-Y6-18 ve K-Y6-19'un dördünde de **(a)**. Aşağıdaki (b)
seçenekleri yalnız kayıt içindir; uygulanmaz.

**K-Y6-16 — Kilitlenince açık ekran ne olur?**

- **(a) — öneri:** pencere kilit ekranına geçer; o an ekranda olan sayfa bellekten atılır. Kilit açılınca aynı
  sayfaya dönülür ama **kaydedilmemiş form girdisi kaybolur** (otomatik taslağı olan formlar taslaktan döner). Aşama
  planının onaylı ölçütü budur ("kilit ekranı açıkken önceki ekranın verisi pencerede kalmaz").
- **(b):** sayfa açık kalır, üstüne kilit katmanı gelir; girdi kaybolmaz ama öğrenci verisi pencerenin belleğinde
  durur. Seçilirse aşama planındaki ölçüt de değişir ve P3 / P4 yeniden yazılır (yeniden onay).

**K-Y6-17 — Windows koruma deposu okunamazsa veritabanı sırları nasıl geri gelir?**

- **(a) — öneri: emanet kopyası.** Parola belirlenirken üç sırrın bir kopyası kurtarma anahtarıyla şifrelenip kilit
  dosyasına yazılır. Depo okunamazsa yönetici kurtarma anahtarını girer; sırlar emanetten çözülür ve yeni depoyla
  yeniden yazılır. Veritabanına dokunulmaz; "geçici güven" penceresi açılmaz. Kurtarma anahtarı 120 bit rastgele
  olduğundan emanet kopyası kaba kuvvetle açılamaz.
- **(b):** tasarım §6 madde 14'teki yöntem: veritabanı kısa süre parolasız yerel güvenle açılır, rol parolaları
  yenilenir. Daha çok hareketli parça, o sürede yerel bağlantı parolasız. Seçilirse P1 ve P4 yeniden yazılır.
- (a) tasarım belgesindeki yöntemi değiştirir; onayla birlikte tasarım §6 madde 14'e not düşülür (Y6-8 belge paketi).

**K-Y6-18 — Y5'ten kalan iki küçük iş bu karta alınsın mı?** ("Okul müdürü" alanının ayar aramasında çapası yok ·
resmî yazı önizlemesinde müdür adı boşken "Yetkili İmza" hizası.)

- **(a) — öneri:** alınmaz. P3 zaten bu koşunun en büyük paketi; iki iş kilitle ilgisiz. Y7'nin Ayarlar'a dokunan
  ilk kartına devreder.
- **(b):** P3'e eklenir; lider iki işi ölçüp kartı Rev. 2 olarak yeniden onaya sunar.

**K-Y6-19 — Ekranda "parola" mı "şifre" mi yazsın?**

- **(a) — öneri: "parola".** Y6-7'de ekrana "disk şifrelemesi" gelecek; "şifre" ile karışmasın. Bu kartın bütün
  metinleri "parola" ile yazıldı.
- **(b): "şifre".** Web dönemi giriş ekranındaki sözcük. Seçilirse yalnız A9 metinleri değişir (yeniden onay
  gerekmez).

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **G1 — Kilit ekranları kapı sayfasındadır.** `acilis.html` dört yeni aşama öğrenir (A6). Ana uygulamaya kilit
  ekranı, kilit kancası ya da kilit rotası YAZILMAZ.
- **G2 — Kilit durumu:** `parola-yok` · `kilitli` · `acik` · `bozuk`. Açılışta: geçerli kilit dosyası varsa
  `kilitli`; dosya yok ve "parola kuruldu" işareti yoksa `parola-yok`; öbür her durumda (`sirlar.bin` işaretli ama
  dosya yok, ya da dosya okunamıyor) `bozuk` — kapalı devre: uygulama açılmaz, yeni parola belirletmez (K12).
- **G3 — Kilit dosyası** `<veriKoku>\kilit.json`: düz JSON, atomik yazım (`.tmp` + `rename`), DPAPI ile
  şifrelenmez. İçinde parola, kurtarma anahtarı ve sırlar düz metin YOKTUR (A1).
- **G4 — Parola özeti:** scrypt, N = 65 536, r = 8, p = 1, tuz 16 bayt, özet 32 bayt, `maxmem` 128 MB (K1: ≈ 90 ms).
  Parametreler kayıtla saklanır; karşılaştırma `crypto.timingSafeEqual`.
- **G5 — Parola kuralı (K-Y6-2 (a)):** 8 – 128 karakter (JavaScript `length`), başka kural yok; boşluk kırpılmaz.
  Arayüz ve ana süreç ayrı ayrı doğrular (ana süreç arayüze güvenmez).
- **G6 — Kurtarma anahtarı:** 120 bit rastgele; 24 karakter, alfabe `0123456789ABCDEFGHJKMNPQRSTVWXYZ` (I, L, O, U
  yok); gösterim `XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`. Girişte boşluk ve tire atılır, büyük harfe çevrilir, `O` → `0`,
  `I` ve `L` → `1`. Yalnız `parolaHazirla` yanıtında döner; diske, günlüğe ve hata mesajına yazılmaz.
- **G7 — Parola iki adımda bağlanır:** "hazırla" (parola özeti ve anahtar bellekte) → yönetici anahtarı not ettiğini
  onaylar → "onayla" (diske yazılır, durum `acik`). Onaydan önce uygulama kapanırsa hiçbir şey yazılmamıştır;
  sonraki açılışta yeniden sorulur ve YENİ anahtar üretilir. Böylece görülmemiş bir anahtar bağlanmaz ve anahtar
  ikinci kez gösterilemez.
- **G8 — Yanlış sayacı (K-Y6-8):** sayım doğrulamadan ÖNCE diske yazılır (süreç öldürülerek deneme kaçırılamaz);
  doğru girişte sıfırlanır. Bekleme: 1 – 4. yanlış 0 · 5. → 1 dk · 6. → 2 dk · 7. → 4 dk · 8. → 8 dk · 9. ve
  sonrası → 15 dk. Bekleme sürerken deneme doğrulanmaz ve sayılmaz. Sistem saati geri alınmışsa bekleme o andan
  yeniden başlar. Kurtarma anahtarı denemeleri ve Ayarlar'daki "geçerli parola" denemeleri AYNI sayacı kullanır.
- **G9 — Ağ geçidi kapısı (K-Y6-7):** kilit `acik` değilken, servis anahtarıyla gelen kökensiz istek dışındaki her
  istek 401 `gecit-kilitli` alır (ön uçuş `OPTIONS` serbest; sıra A4). Servis istisnası: servis anahtarını yalnız
  ana süreçte çalışan sunucu programları bilir; yarıda kalmış bir toplu işlem (ör. tahakkuk üretimi) Windows
  kilitlendi diye ortasında kesilmesin.
- **G10 — Oturum dönemi:** kilitlenince oturum yöneticisi `sifirla()` edilir (yeni `session_id`, yeni yenileme
  belirteci). Ağ geçidi `/rest/v1` ve `/functions/v1` isteklerinde anon ve servis anahtarı dışındaki `Bearer`
  belirtecini KENDİSİ doğrular (imza + dönem); geçmeyen 401 `gecit-yetkisiz`. Bilinen sınır: PostgREST'in kendi
  portuna doğrudan giden eski belirteç süresi dolana dek (en çok 1 saat) geçer — o portu ve belirteci bilen yerel
  bir program tehdit modelinin dışındadır ("açık kalanlar").
- **G11 — Kilitleme anı:** dönüş yolu saklanır (ana pencerenin uygulama içi yolu; `/acilis.html` ve `/login` hariç)
  → kilit yöneticisi kilitlenir, oturum sıfırlanır → ikincil uygulama pencereleri sormadan kapatılır → ana pencere
  SORMADAN kapı sayfasına gider (K8: kapatma onayı kilitleme sırasında kutu açmaz). Kilit açılınca kapı sayfası
  dönüş yoluna gider.
- **G12 — Boşta kilit uygulamanın kullanımına bakar** (sistemin boşta süresine değil): başka bir programda çalışan
  biri sayacı sıfırlamaz. Etkinliği preload dinler (`keydown`, `pointerdown`, `pointermove`, `wheel`; en çok 5 sn'de
  bir ana sürece bildirir); ana süreç 5 sn'de bir karar verir. Arayüz kodu gerekmez. Süre 5 / 10 / 15 / 30 dk,
  varsayılan 10 (K-Y6-3 (a)); kilit dosyasında saklanır. Saat 1 dakikadan çok geri alınmışsa da kilitlenir. Süreyi
  kısaltan test kapısı YOKTUR (K9); uçtan uca test ana süreçte saati ileri alır (ürün kodunda iz bırakmaz).
- **G13 — Windows olayları:** `powerMonitor` `lock-screen`, `suspend` ve `resume` olaylarının üçü de kilitler.
  Gerçek Windows kilidi ve uyku bu makinede otomatik sınanamaz: olay yayımıyla sınanır, gerçeği Y6-8 sanal makine
  turunda ölçülür.
- **G14 — Kilit taslakları silmez.** Web dönemindeki "çıkışta taslakları sil" davranışı kilide taşınmaz (aynı
  yönetici geri döner; taslak (a) seçeneğinde girdi kaybını azaltır).
- **G15 — Masaüstünde "Çıkış yap" yerine "Şimdi kilitle"; "Giriş yöntemi" kartı yerine "Uygulama kilidi" kartı**
  (geçerli parola + yeni parola + boşta süresi). Tarayıcı kipi değişmez. Hesabım → Profil'deki boş e-posta alanı
  Y7'ye kalır (giriş ekranının sökümüyle birlikte).
- **G16 — Sır kurtarma akışı (K-Y6-17 (a)):** kurulu kökte `sirlar.bin` yok ya da çözülemiyorsa VE kilit dosyasında
  emanet varsa uygulama çıkış 5 vermek yerine kapı sayfasında kurtarma anahtarını sorar; doğruysa sırlar yeni
  depoyla yazılır ve arka uç baştan başlatılır; sonra olağan kilit ekranı gelir (parola ayrıca sorulur). Emanet
  yoksa bugünkü davranış sürer (Türkçe kutu, çıkış 5). `--duman` kipinde kurtarma sorulmaz (çıkış 5).
- **G17 — Parola değişince ve kurtarmayla yenilenince** kurtarma anahtarı ve emanet DEĞİŞMEZ; eski parola geçmez;
  sayaç sıfırlanır. "Yeni kurtarma anahtarı üret" bu kartta yoktur.
- **G18 — e2e şablonları:** `tohumlu` şablon parolası belirlenmiş olarak kurulur (parola yardımcıda sabit,
  atılabilir bir test değeridir). `uygulamayiAc` varsayılan olarak kilit ekranından GERÇEK arayüzle geçer; `kilit:
  'birak'` verilirse kilit ekranında bırakır. Ürün kodunda kilidi atlatan yol YOKTUR.
- **G19 — `--duman` anlamı değişmez:** `DUMAN_OK` arka uç hazır ve ilk sayfa yüklü olunca yazılır; kilit ekranı da
  "ilk sayfa"dır.
- **G20 — Aşama planından sapmalar:** (i) paketler yeniden bölündü — plan "P4 sırların kurtarılması" diyordu; emanet
  P1'e, akış P4'e girdi ve ana süreç + uçtan uca testler ayrı evreye alındı (Y6-4 ve Y6-5 düzeni); (ii) P3 `apps/web`
  içinde `npm run build` koşabilir (kapı sayfasının paket içeriği ancak derlemeyle ölçülür); (iii) Evre A sonunda
  `apps/desktop` `tsc` YALNIZ üç P4 dosyasında hata verir: `src/cekirdek/arka-uc.ts` (A4 ve A5'in zorunlu yeni
  alanları henüz bağlanmadı), `src/ana/giris.ts` ve `src/onyukleme/onyukleme.cts` (A6'nın yeni aşamaları ve dokuz yeni
  köprü üyesi henüz yok); `tests/arka-uc.test.ts` kırmızıdır. Hepsi Evre B'de kapanır; lider Evre A'da bunları
  "beklenen" sayar, başka dosyadaki hata bulgudur.

- **G21 — Koşu içi karar (2026-12-10, P3 sorusu üzerine):** kapı sayfası `features/auth` içinden `SifreAlani` İTHAL
  ETMEZ. Kanıt: `features/auth/messages.ts` `@supabase/supabase-js`ten ithal eder, `sifre-alani.tsx` de onu çeker;
  bu yol P3 kabul 8'i (kapı sayfası betiklerinde "supabase" 0 dosya) kırıyordu. Parola alanı `features/masaustu`
  içinde, P3'ün listesindeki bir dosyada yerel olarak yazılır (`components/ui` `Input` + düğme; etiketler A9'dan).
  Dosya listesi, kabul ölçütü ve paket sayısı değişmedi; P3 bölümündeki "yalnız İTHAL edilir: `SifreAlani`,
  `FormHata`" izni bu kararla düşer.

## Arayüzler (paketler arası sözleşme; imzalar bağlayıcı)

**A1 — Yol ve kilit dosyası (P1).** `Yollar.kilitDosyasi: string` = `<veriKoku>\kilit.json`. Dosya biçimi:

```ts
interface ScryptKaydi { tuz: string; N: number; r: number; p: number } // tuz base64
interface KilitKaydi {
  s: 1;
  parola: ScryptKaydi & { ozet: string };                               // ozet base64, 32 bayt
  emanet: ScryptKaydi & { iv: string; etiket: string; veri: string };    // AES-256-GCM; anahtar = scrypt(kurtarma anahtarı)
  sayac: { yanlis: number; beklemeMs: number; baslangic: number; sonGorulen: number };
  bostaDakika: 5 | 10 | 15 | 30;
}
```

Okurken biçim, tür ve sınırlar denetlenir (N ≤ 1 048 576, r ≤ 16, p ≤ 4; `bostaDakika` dört değerden biri); uymayan
dosya "okunamıyor" sayılır (G2 `bozuk`).

**A2 — Kilit çekirdeği (P1):** `apps/desktop/src/cekirdek/kilit/` (Electron ithal ETMEZ; saat ve rastgelelik
dışarıdan verilebilir).

```ts
// parola.ts
export const PAROLA_EN_AZ = 8;
export const PAROLA_EN_COK = 128;
export function parolaGecerliMi(parola: unknown): parola is string;
// kurtarma-anahtari.ts
export function kurtarmaAnahtariUret(rastgele?: (bayt: number) => Buffer): string;        // tireli 29 karakter
export function kurtarmaAnahtariniDuzle(girdi: unknown): string | null;                  // 24 karakter ya da null
// sayac.ts (saf)
export interface SayacKaydi { yanlis: number; beklemeMs: number; baslangic: number; sonGorulen: number }
export function kalanBekleme(kayit: SayacKaydi, simdi: number): { kalanMs: number; kayit: SayacKaydi };
export function yanlisIsle(kayit: SayacKaydi, simdi: number): SayacKaydi;                 // G8 tablosu
export function sayaciSifirla(simdi: number): SayacKaydi;
// bosta.ts (saf)
export const BOSTA_SECENEKLERI = [5, 10, 15, 30] as const;
export const VARSAYILAN_BOSTA = 10;
export type BostaDakika = (typeof BOSTA_SECENEKLERI)[number];
export function bostaKarari(g: { simdi: number; sonEtkinlik: number; bostaDakika: BostaDakika }): boolean;
// yonetici.ts
export type KilitDurumu = 'parola-yok' | 'kilitli' | 'acik' | 'bozuk';
export type KilitRet =
  | { tamam: false; hata: 'yanlis'; kalanDeneme: number; beklemeSn: number }  // kalanDeneme: beklemeye kaç yanlış kaldı (0 = bekleme başladı)
  | { tamam: false; hata: 'bekle'; beklemeSn: number }
  | { tamam: false; hata: 'gecersiz-parola' }
  | { tamam: false; hata: 'durum' };                                            // çağrı o durumda anlamsız
export interface KilitYoneticisi {
  durum(): KilitDurumu;
  beklemeSn(): number;
  bostaDakika(): BostaDakika;
  parolaHazirla(parola: unknown): Promise<{ tamam: true; kurtarmaAnahtari: string } | KilitRet>; // yalnız 'parola-yok'
  parolaOnayla(): Promise<boolean>;                                             // hazırlanan yoksa false; başarıda 'acik'
  ac(parola: unknown): Promise<{ tamam: true } | KilitRet>;                     // yalnız 'kilitli'
  kilitle(): boolean;                                                           // 'acik' → 'kilitli'; değiştiyse true
  parolaDegistir(eski: unknown, yeni: unknown): Promise<{ tamam: true } | KilitRet>;            // yalnız 'acik'
  kurtarmaIleYenile(anahtar: unknown, yeniParola: unknown): Promise<{ tamam: true } | KilitRet>; // yalnız 'kilitli'
  bostaDakikaYaz(dakika: unknown): Promise<boolean>;                            // yalnız 'acik'
}
export function kilitYoneticisi(girdi: {
  dosya: string;                           // yollar.kilitDosyasi
  sirlar: VeritabaniSirlari;               // emanete sarılacak sırlar
  kilitKuruldu: boolean;                   // sirlar.bin işareti (A3)
  isaretiYaz: () => Promise<void>;         // sirlar.bin'e "parola kuruldu" işaretini yazar
  simdi?: () => number;
  rastgele?: (bayt: number) => Buffer;
}): KilitYoneticisi;
// sir-kurtarma.ts (arka uç başlamadan, sırlar bilinmeden çalışır)
export function emanetVarMi(dosya: string): boolean;
export function emanetBeklemeSn(dosya: string, simdi?: () => number): number;
export function emanettenKurtar(g: { dosya: string; anahtar: unknown; simdi?: () => number }): Promise<
  | { tamam: true; sirlar: VeritabaniSirlari }
  | { tamam: false; hata: 'yanlis' | 'bekle' | 'emanet-yok'; beklemeSn: number }
>;
```

Kurallar: `parolaOnayla` önce kilit dosyasını, sonra işareti yazar; dosya yazıldı ama işaret yazılamadıysa durum yine
`acik` olur ve işaret sonraki başarılı `ac` çağrısında onarılır · `ac`, `parolaDegistir`, `kurtarmaIleYenile` ve
`emanettenKurtar` G8 sayacını kullanır (sayım doğrulamadan önce yazılır) · hata mesajı ve dönen nesne parola, anahtar,
özet ya da dosya yolu TAŞIMAZ · modül günlük yazmaz (günlüğü çağıran yazar).

**A3 — Sırlar (P1):** `apps/desktop/src/cekirdek/sirlar.ts`

```ts
export async function sirlariYukleVeyaUret(girdi: { /* bugünkü alanlar */ }): Promise<{
  sirlar: VeritabaniSirlari; yeniUretildi: boolean; kilitKuruldu: boolean;
}>;
export async function sirlariYaz(girdi: {
  dosya: string; depo: GuvenliDepo; sirlar: VeritabaniSirlari; kilitKuruldu: boolean;
  anahtarKaliciMi: () => boolean; bekle?: (ms: number) => Promise<void>;
}): Promise<void>; // atomik; şifreleme anahtarı 10 sn içinde kalıcılaşmazsa SirHatasi('kalici-degil')
```

Dosya içeriği `{ "s": 1, …üç sır, "kilit"?: true }` olur; sürüm 1 kalır, `kilit` alanı olmayan eski dosya
`kilitKuruldu: false` okunur. Bugünkü davranışların hiçbiri değişmez.

**A4 — Ağ geçidi kapısı (P2):** `gecidiBaslat` girdisine ZORUNLU `acikMi: () => boolean` eklenir. `isle` sırası:
(1) Host · (2) Origin · (3) `OPTIONS` → 204 · (4) apikey · **(4b) kilit:** `!acikMi()` ve istek servis yetkili
değilse (apikey servis anahtarı VE Origin yok) → 401 `{ code: 'gecit-kilitli' }` (CORS başlıklarıyla) ·
**(4c) belirteç:** yol `/rest/v1` ya da `/functions/v1` altındaysa ve `Bearer` belirteci var, anon ve servis
anahtarından farklıysa `oturum.kullaniciyiDogrula(belirtec)` `null` ise 401 `gecit-yetkisiz` · (5) yönlendirme.
Kilitliyken `/auth/v1/*` de (4b)'de reddedilir.

**A5 — Oturum dönemi (P2):** `OturumYoneticisi`ne `sifirla(): void` eklenir: yeni yenileme belirteci, yeni
`session_id`, saklanan erişim belirteci atılır. `kullaniciyiDogrula` ek olarak `yuk.session_id`in geçerli dönemle
eşit olmasını ister. Kullanıcısız yöneticide `sifirla` etkisizdir.

**A6 — Köprü sözleşmesi (P3):** `packages/shared/src/masaustu-kopru.d.ts`

```ts
export type AcilisDurumu =
  | { asama: 'aciliyor'; ilkKurulum: boolean; yuzde: number }
  | { asama: 'sir-kurtarma'; beklemeSn: number }
  | { asama: 'kurulum-gerekli' }
  | { asama: 'parola-belirle' }
  | { asama: 'kilitli'; beklemeSn: number }
  | { asama: 'kilit-bozuk' }
  | { asama: 'hazir'; donus: string | null };       // donus: kilit açılınca gidilecek uygulama içi yol
export type KilitHatasi =
  | { tamam: false; hata: 'yanlis'; kalanDeneme: number; beklemeSn: number }
  | { tamam: false; hata: 'bekle'; beklemeSn: number }
  | { tamam: false; hata: 'gecersiz-parola' }
  | { tamam: false; hata: 'bilinmeyen' };
export type KilitSonucu = { tamam: true } | KilitHatasi;
export type ParolaHazirlamaSonucu = { tamam: true; kurtarmaAnahtari: string } | KilitHatasi;
export interface KilitAyari { bostaDakika: 5 | 10 | 15 | 30 }
export interface IlkadimKoprusu {
  // … bugünkü altı üye değişmez …
  parolaHazirla(parola: string): Promise<ParolaHazirlamaSonucu>;
  parolaOnayla(): Promise<boolean>;
  kilidiAc(parola: string): Promise<KilitSonucu>;
  kurtarmaIleYenile(girdi: { anahtar: string; yeniParola: string }): Promise<KilitSonucu>;
  sirlariKurtar(anahtar: string): Promise<KilitSonucu>;
  kilitle(): Promise<void>;
  parolaDegistir(girdi: { eski: string; yeni: string }): Promise<KilitSonucu>;
  kilitAyari(): Promise<KilitAyari | null>;
  kilitAyariYaz(ayar: KilitAyari): Promise<boolean>;
}
```

**A7 — Kapı sayfası ve ekranlar (P3).** Aşama → ekran: `sir-kurtarma` → kurtarma formu (yalnız anahtar alanı) ·
`kurulum-gerekli` → sihirbaz · `parola-belirle` → parola belirleme → kurtarma anahtarı gösterimi → başarı ekranı ·
`kilitli` → kilit ekranı ("Parolamı unuttum" → kurtarma formu: anahtar + yeni parola) · `kilit-bozuk` → eylemsiz hata
ekranı · `hazir` → `donus ?? '/'` adresine geçiş (yalnız `/` ile başlayan, `//` ile başlamayan yol kabul edilir;
uymayan `/` sayılır).

- Yoklama: `aciliyor` sürerken 250 ms'de bir (bugünkü gibi); öbür aşamalarda durur. Bir köprü çağrısı `tamam` dönünce
  durum BİR kez yeniden okunur ve yeni aşamaya göre ekran değişir.
- Sihirbaz başarıda artık başarı ekranı göstermez; `onBitti` hemen çağrılır ve kapı durumu yeniden okur
  (`parola-belirle`). `SuccessStep` ("Okulunuz hazır." + "Genel Durum’a git") parola onayından SONRA kapı sayfasında
  gösterilir; düğmesi ana uygulamaya geçirir. Sihirbazsız `parola-belirle` (kurulu ama parolasız kök) onaydan sonra
  başarı ekranı göstermeden geçer.
- Parola belirleme: iki parola alanı (göster / gizle düğmeli) → `parolaHazirla`. Anahtar ekranı: anahtar büyük, eş
  aralıklı yazıyla, "Kopyala" düğmesi, onay kutusu işaretlenmeden "Devam" kapalı → `parolaOnayla`. Anahtar yalnız
  bileşen durumunda tutulur (depoya, adrese, günlüğe yazılmaz). `parolaOnayla` `false` dönerse hata gösterilir ve
  parola alanlarına dönülür.
- Kilit ekranı: tek parola alanı, odak alanda. `yanlis` → metin; `beklemeSn > 0` iken alan ve düğme kapalı, saniyede
  bir güncellenen geri sayım; sıfıra inince açılır. Aşama `kilitli` `beklemeSn` ile geldiyse ekran beklemeyle açılır.
- Her form: çift gönderim kilidi (istek sürerken düğme `loading`, ikinci çağrı yutulur); köprü hata fırlatırsa
  `bilinmeyen` gibi işlenir; hata metni `role="alert"`.
- Ekran durumları: yükleniyor = düğme `loading` · hata = yukarıdaki metinler · "boş" yoktur (liste ekranı değil).
- Kapı sayfası ağacına veritabanı istemcisi, yönlendirici, sorgu önbelleği ve oturum kancası GİRMEZ (Y6-5 A7).

**A8 — Ayarlar ve üst çubuk (P3).** Köprü varken (`masaustuMu()`): üst çubuk menüsündeki "Çıkış yap" öğesinin yerinde
"Şimdi kilitle" durur ve `kopru.kilitle()` çağırır (`signOut` ve `/login` gezintisi YOK) · Hesabım → Profil'deki
`#ayar-giris-yontemi` kartı "Uygulama kilidi" başlığıyla `KilitAyarlariBolumu`nu gösterir: geçerli parola + yeni
parola + tekrar → `parolaDegistir` (başarıda bildirim, form sıfırlanır; `yanlis` / `bekle` metinleri kilit ekranıyla
aynı kurallarla) ve "Kullanılmadığında kilitle" seçimi (5 / 10 / 15 / 30 dakika; seçilince `kilitAyariYaz`, başarıda
bildirim; `kilitAyari()` `null` ise bölüm hata durumunu gösterir) · ayar araması aynı çapayı "Uygulama kilidi" adıyla
bulur. Köprü yokken (tarayıcı) üç yer de bugünkü gibidir.

**A9 — Arayüz metinleri (P3; BİREBİR, `features/masaustu/messages.ts` `MASAUSTU_METIN`e eklenir):**

```ts
parola: {
  baslik: 'Uygulama parolası belirleyin',
  aciklama: 'İLK ADIM her açılışta bu parolayı sorar. Parolayı yalnız yetkili kişilerle paylaşın.',
  parola: 'Parola',
  parolaAciklama: (enAz: number) => `En az ${enAz} karakter.`,
  parolaTekrar: 'Parola (tekrar)',
  goster: 'Parolayı göster',
  gizle: 'Parolayı gizle',
  kaydet: 'Parolayı kaydet',
  kisa: (enAz: number) => `Parola en az ${enAz} karakter olmalı.`,
  uzun: (enCok: number) => `Parola en çok ${enCok} karakter olabilir.`,
  eslesmiyor: 'Parolalar aynı değil.',
  hata: 'Parola kaydedilemedi. Lütfen tekrar deneyin.',
},
kurtarmaAnahtari: {
  baslik: 'Kurtarma anahtarınız',
  aciklama: 'Parolanızı unutursanız uygulamayı yalnız bu anahtarla açabilirsiniz. Anahtarı kâğıda yazın ve okulda kilitli bir yerde saklayın.',
  uyari: 'Bu anahtar bir daha gösterilmez. Parola da anahtar da kaybolursa uygulama açılamaz.',
  kopyala: 'Kopyala',
  kopyalandi: 'Anahtar kopyalandı',
  onay: 'Kurtarma anahtarını yazdım ve güvenli bir yere koydum.',
  devam: 'Devam',
},
kilit: {
  baslik: 'İLK ADIM kilitli',
  aciklama: 'Devam etmek için uygulama parolasını girin.',
  ac: 'Kilidi aç',
  yanlis: (kalan: number) => `Parola yanlış. ${kalan} deneme hakkınız kaldı.`,
  yanlisBekle: 'Parola yanlış.',
  bekle: (sure: string) => `Çok fazla yanlış deneme yapıldı. ${sure} sonra yeniden deneyin.`,
  dakika: (n: number) => `${n} dakika`,
  saniye: (n: number) => `${n} saniye`,
  unuttum: 'Parolamı unuttum',
  hata: 'Kilit açılamadı. Lütfen tekrar deneyin.',
},
kurtarma: {
  baslik: 'Parolayı kurtarma anahtarıyla yenileyin',
  aciklama: 'İlk kurulumda size gösterilen kurtarma anahtarını ve yeni parolanızı girin.',
  anahtar: 'Kurtarma anahtarı',
  anahtarAciklama: '24 karakter. Tireleri yazmasanız da olur.',
  yeniParola: 'Yeni parola',
  yeniParolaTekrar: 'Yeni parola (tekrar)',
  kaydet: 'Parolayı yenile',
  geri: 'Parola girişine dön',
  yanlis: 'Kurtarma anahtarı yanlış.',
  yardim: 'Parola da kurtarma anahtarı da kaybolduysa uygulama açılamaz.',
},
sirKurtarma: {
  baslik: 'Güvenlik anahtarları okunamadı',
  aciklama: 'Windows parolası sıfırlanmış ya da kullanıcı hesabı değişmiş olabilir. Verileriniz yerinde duruyor. Devam etmek için kurtarma anahtarını girin.',
  kaydet: 'Devam',
},
kilitBozuk: {
  baslik: 'Uygulama kilidi okunamadı',
  aciklama: 'Kilit dosyası bulunamadı ya da bozulmuş. Verileriniz silinmedi. Uygulamayı kapatın ve destek alın.',
},
ayar: {
  baslik: 'Uygulama kilidi',
  aciklama: 'İLK ADIM açılışta ve bir süre kullanılmadığında parola sorar.',
  eskiParola: 'Geçerli parola',
  yeniParola: 'Yeni parola',
  yeniParolaTekrar: 'Yeni parola (tekrar)',
  parolaDegistir: 'Parolayı değiştir',
  parolaDegisti: 'Parola değiştirildi',
  eskiYanlis: 'Geçerli parola yanlış.',
  bostaEtiket: 'Kullanılmadığında kilitle',
  bostaAciklama: 'Uygulama bu süre boyunca kullanılmazsa kendiliğinden kilitlenir.',
  bostaSecenek: (dakika: number) => `${dakika} dakika`,
  bostaKaydedildi: 'Kilit süresi kaydedildi',
  simdiKilitle: 'Şimdi kilitle',
  hata: 'İşlem tamamlanamadı. Lütfen tekrar deneyin.',
},
```

Bekleme süresi metni: 60 sn ve üstü yukarı yuvarlanmış dakika (`dakika`), altı saniye (`saniye`). `kalanDeneme` 0 ise
`yanlisBekle` + `bekle` birlikte gösterilir.

**A10 — Arka uç (P4):** `arkaUcuBaslat` kilit yöneticisini kurar (`yollar.kilitDosyasi`, yüklenen sırlar,
`kilitKuruldu`, `isaretiYaz` = `sirlariYaz(… kilitKuruldu: true)`) ve ağ geçidine `acikMi: () => kilit.durum() ===
'acik'` verir. `ArkaUc` değişiklikleri:

```ts
export interface ArkaUc {
  // … bugünkü üyeler …
  readonly kilit: KilitYoneticisi;
  oturumAl(): Oturum | null;      // kilit 'acik' değilken null
  kilitle(): boolean;             // kilit.kilitle() + oturum.sifirla(); değiştiyse true
}
```

Oturum vekiline `sifirla` eklenir. İlk kurulum (`ilkKurulum`) kilit durumundan bağımsız çalışmayı sürdürür (ağ
geçidinden geçmez).

**A11 — Ana süreç (P4).**

- Aşama hesabı (`giris.ts`, tek kaynak): arka uç açılıyor → `aciliyor` · sır hatası + emanet var → `sir-kurtarma`
  (`beklemeSn` = `emanetBeklemeSn`) · sahip yok → `kurulum-gerekli` · kilit `parola-yok` → `parola-belirle` ·
  `kilitli` → `kilitli` (`beklemeSn`) · `bozuk` → `kilit-bozuk` · `acik` → `hazir` (`donus`).
- Yeni kanallar (`kopru-kanallari.ts` + preload, B4 eşitliği): `parolaHazirla`, `parolaOnayla`, `kilidiAc`,
  `kurtarmaIleYenile`, `sirlariKurtar`, `kilitle`, `parolaDegistir`, `kilitAyari`, `kilitAyariYaz` (`invoke`) ve
  `etkinlik` (`send`; köprü nesnesine üye olarak AÇILMAZ, preload kendi dinleyicisinden yollar). Hepsi yalnız
  uygulama kökeninin ana çerçevesinden kabul edilir (`gonderenUygunMu`); `etkinlik` uygulama kökenindeki HER
  pencerenin ana çerçevesinden kabul edilir. Köprü `KilitRet` `durum` hatasını `bilinmeyen` olarak döndürür; günlüğe
  yalnız kanal adı ve sonuç türü yazılır (parola, anahtar, kalan deneme yazılmaz).
- `ana/kurallar/kilit.ts` (saf): `donusYolu(url: string): string | null` — uygulama kökenindeki adresin
  `pathname + search + hash` değeri; `/acilis.html` ve `/login` için ya da köken dışı / bozuk adreste `null`.
- `ana/kilit-olaylari.ts`: `kilitOlaylariniBagla({ gucIzleyici, kilitle, acikMi, bostaDakika, simdi?, aralikMs? })
  : { etkinlik(): void; durdur(): void }` — `gucIzleyici` `on(olay, dinleyici)` taşıyan nesnedir (ürün:
  `powerMonitor`); `lock-screen`, `suspend`, `resume` → `kilitle`; 5 sn'de bir `acikMi()` ise `bostaKarari` → `kilitle`.
  Kilit açılınca çağıran `etkinlik()` çağırır (sayaç o andan başlar).
- Kilitleme (`giris.ts`): G11 sırası. `kapatmaOnayiniBagla` yeni isteğe bağlı `sormadanBirak?: () => boolean` alır;
  `true` iken kutu açmadan bırakır.
- Sır kurtarma (`giris.ts`): `arkaUcuBaslat` `SirHatasi` (`eksik` / `cozulemedi`) verirse, `--duman` değilse ve
  `emanetVarMi` ise aşama `sir-kurtarma` olur; `sirlariKurtar` köprüsü `emanettenKurtar` → `sirlariYaz` (`kilitKuruldu:
  true`) → arka ucu yeniden başlatır (aşama `aciliyor`). Yeniden başlatma da düşerse bugünkü hata yolu (kutu, çıkış 5).
- Yeni ana süreç metni YOKTUR (kurtarma ekranı kapı sayfasındadır); `ANA_MESAJLAR.hata.sirlar` değişmez.

**A12 — e2e yardımcıları (P4):** `uygulama.ts`: `TEST_PAROLASI` (atılabilir sabit) · `uygulamayiAc` seçeneğine
`kilit?: 'ac' | 'birak'` (varsayılan `'ac'`: ilk ekran kilit ekranıysa parolayı arayüzden girer ve ana uygulamanın
yüklenmesini bekler; kilit ekranı değilse dokunmaz) · `kilidiAc(sayfa, parola?)` · `sihirbaziDoldur` "Okulu Kur"dan
sonra parola belirleme ve kurtarma anahtarı adımlarını da geçer, okunan anahtarı sonuçla döndürür
(`{ …girdi, kurtarmaAnahtari }`). `sablon.ts`: `tohumlu` şablon parolası belirlenmiş olarak kurulur ve şablonun
`kilit.json` dosyası var, `sirlar.bin` işaretli olmalıdır (eksikse şablon kurulumu düşer).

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
- `supabase/` ve `spike/` ağaçları yalnız OKUNUR.
- Önce test: her davranış için test önce KIRMIZI görülür, sonra geçirilir; raporda kırmızı çıktının özeti yer alır.
- Arayüzde ya da iletişim kutusunda görünen her metin `ANA_MESAJLAR`dan (arayüzde `MASAUSTU_METIN`den) gelir. Yoruma
  ve test başlığına satır numarası yazılmaz (simge adı yazılır; "satır 1" biçimi de yazılmaz).
- Gizlilik kuralı ÜRÜNÜN günlük dosyası, hata mesajları ve kilit dosyası içindir: parola, kurtarma anahtarı, sır,
  belirteç, e-posta adresi, okul bilgisi ve dosya adı oraya düz metin yazılmaz. Testler kendi ürettikleri atılabilir
  değerleri kullanır. Senin raporun eksiksiz olur; yalnız parola, anahtar, sır ve belirteç DEĞERLERİNİ rapora da
  yazma (adını yaz).
- Kilidi, parolayı ya da boşta süresini atlatan / kısaltan ortam değişkeni, komut satırı argümanı ya da gizli köprü
  YAZILMAZ (`tests/ana-bekcisi.test.ts` B2). Bekçi düşerse kuralı gevşetme; dur ve sor.
- Windows izinlerini yalnız kendi yarattığın geçici klasörlerde değiştir (`os.tmpdir()` altında); `C:\ProgramData`
  altına hiçbir şey yazma, yönetici yetkisi isteme. Bilgisayarı kilitleme, uyutma, oturum kapatma komutu KOŞMA.
- Başlattığın her süreci kapat; koşu sonunda `tasklist` ile `electron.exe`, `postgres.exe` ve `postgrest.exe`
  kalmadığını göster (başka bir paketin o an koşan testine ait süreçleri öldürme; süreç numarasıyla ayırt et).
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve hedefli `npx vitest run <dosya>` koş
  (`apps/web` paketi: `npx tsc --noEmit`, `npm run lint`, hedefli vitest). `tsc` başka paketin yarım işinden hata
  verirse o dosyaya dokunma, raporla.
- Rapor: değişen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti · kırmızı görülen
  testler · karttan sapma (varsa, gerekçesiyle) · kapsam dışı bulgular.

## P1 — Kilit çekirdeği ve sır emaneti (Opus 5.5, efor `high`; Evre A)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/cekirdek/yollar.ts` · `apps/desktop/tests/yollar.test.ts` | değişir | A1 (`kilitDosyasi`) |
| `apps/desktop/src/cekirdek/kilit/parola.ts` · `kurtarma-anahtari.ts` · `emanet.ts` · `sayac.ts` · `bosta.ts` · `depo.ts` · `yonetici.ts` · `sir-kurtarma.ts` | yeni | A1, A2 (`emanet.ts` ve `depo.ts` iç modüllerdir: emanetin sarılıp çözülmesi, kilit dosyasının okunup yazılması) |
| `apps/desktop/tests/kilit-parola.test.ts` · `kilit-kurtarma-anahtari.test.ts` · `kilit-emanet.test.ts` · `kilit-sayac.test.ts` · `kilit-bosta.test.ts` · `kilit-depo.test.ts` · `kilit-yonetici.test.ts` · `kilit-sir-kurtarma.test.ts` | yeni | aşağıdaki ölçütler |
| `apps/desktop/src/cekirdek/sirlar.ts` · `apps/desktop/tests/sirlar.test.ts` | değişir | A3 |

`src/cekirdek/arka-uc.ts`, `src/cekirdek/gecit/` ve `src/ana/` bu paketin DEĞİLDİR.

**Kabul ölçütleri** (komutlar `apps/desktop` içinde):

| # | Komut | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/kilit-parola.test.ts` | geçer; 7 karakter ret, 8 kabul, 128 kabul, 129 ret, dize olmayan ret · özet kaydında N 65 536, r 8, p 1, tuz 16 bayt, özet 32 bayt · aynı parola iki kez özetlenince tuz ve özet farklı · doğru parola doğrulanır, bir karakter farklısı doğrulanmaz · Türkçe harfli ve boşluklu parola birebir (kırpılmadan) doğrulanır |
| 2 | `npx vitest run tests/kilit-kurtarma-anahtari.test.ts` | geçer; üretilen anahtar `^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){5}$` kalıbında · 15 bayt rastgelelik kullanır · düzleme: tireli, tiresiz, küçük harfli, boşluklu yazım aynı 24 karaktere iner; `O` → `0`, `I` ve `L` → `1`; 23 ve 25 karakter, `U` içeren ve dize olmayan girdi `null` |
| 3 | `npx vitest run tests/kilit-emanet.test.ts` | geçer; sarılan sırlar doğru anahtarla birebir çözülür · yanlış anahtar, değiştirilmiş `veri`, değiştirilmiş `etiket` ve değiştirilmiş `iv` → `null` (hata fırlatmaz) · emanet kaydının JSON metninde üç sırrın hiçbiri ve anahtar geçmez |
| 4 | `npx vitest run tests/kilit-sayac.test.ts` | geçer; G8 tablosunun her satırı (1 – 4 → 0; 5 → 60 000; 6 → 120 000; 7 → 240 000; 8 → 480 000; 9 ve 20 → 900 000) · bekleme sürerken `kalanMs` azalır, bitince 0 · saat geri alınınca (`simdi < sonGorulen`) `kalanMs` tam `beklemeMs`e döner ve `baslangic` güncellenir · saat ileri alınınca bekleme biter (belgelenmiş davranış) · sıfırlama `yanlis` 0 |
| 5 | `npx vitest run tests/kilit-bosta.test.ts` | geçer; dört seçenek için eşik tam dakikada `true`, 1 ms eksiğinde `false` · `sonEtkinlik` gelecekte 60 sn'den çok ileride → `true`, 59 sn ileride → `false` |
| 6 | `npx vitest run tests/kilit-depo.test.ts` | geçer; yazılan kayıt aynen okunur · yazım atomik (`.tmp` kalmaz; yarım `.tmp` varken okuma eski kaydı verir) · dosya yok → "yok" · JSON değil, `s` 2, eksik alan, N sınır dışı, `bostaDakika` 7 → "okunamıyor" · hata mesajında dosya yolu geçmez |
| 7 | `npx vitest run tests/kilit-yonetici.test.ts` | geçer; **başlangıç:** dosya yok + işaret yok → `parola-yok`; geçerli dosya → `kilitli`; dosya yok + işaret var → `bozuk`; okunamayan dosya → `bozuk` · **belirleme:** `parolaHazirla` anahtar döndürür ve diske HİÇBİR ŞEY yazmaz; `parolaOnayla` dosyayı yazar, `isaretiYaz`ı bir kez çağırır, durum `acik`; hazırlamadan onay `false`; iki `parolaHazirla` iki farklı anahtar verir ve yalnız SONUNCUSU bağlanır; `kilitli` durumda `parolaHazirla` → `durum` · **açma:** doğru parola `acik`; yanlış → `yanlis` + `kalanDeneme` 4, 3, 2, 1, 0; beşinciden sonra `beklemeSn` 60 ve doğru parola bile `bekle`; saat 61 sn ilerleyince doğru parola açar ve sayaç 0 · **sayım önce yazılır:** `ac` çağrısı sürerken (özet hesaplanmadan) dosyadaki `yanlis` artmıştır · **yeniden başlatma:** aynı dosyayla kurulan YENİ yönetici bekleme ve sayacı sürdürür · **değiştirme:** eski yanlışsa `yanlis` (sayaç işler), doğruysa yeni parola açar, ESKİ PAROLA AÇMAZ, emanet alanı değişmemiş · **kurtarma:** doğru anahtar + yeni parola → `acik`, yeni parola açar, eski açmaz, sayaç 0; yanlış anahtar sayacı işletir; geçersiz yeni parola → `gecersiz-parola` ve anahtar denemesi SAYILMAZ · **boşta:** `bostaDakikaYaz(15)` kalıcı, `7` ve `'15'` ret · **işaret onarımı:** `kilitKuruldu: false` + geçerli dosya → ilk başarılı `ac` `isaretiYaz`ı çağırır · **`bozuk`:** her çağrı `durum` · **sızıntı:** kilit dosyasının metninde parola, kurtarma anahtarı (tireli ve tiresiz) ve üç sır geçmez (utf8 + utf16le) |
| 8 | `npx vitest run tests/kilit-sir-kurtarma.test.ts` | geçer; `emanetVarMi`: geçerli dosya `true`, yok ve okunamayan `false` · doğru anahtar üç sırrı birebir verir · yanlış anahtar `yanlis` ve dosyadaki sayaç artmış · beş yanlıştan sonra doğru anahtar `bekle` · dosya yok → `emanet-yok` |
| 9 | `npx vitest run tests/sirlar.test.ts tests/yollar.test.ts` | geçer; var olan testlerin hepsi duruyor (silinen iddia yok) · yeni: `kilit` alansız eski dosya `kilitKuruldu: false` · `sirlariYaz(… kilitKuruldu: true)` sonrası yükleme `true` ve AYNI üç sır · `sirlariYaz` anahtar kalıcılaşmazsa `kalici-degil` · yazılan dosya açık metni içermez · `kilitDosyasi` `<veriKoku>\kilit.json` |
| 10 | `grep -rn "from 'electron'" src/cekirdek/kilit` | 0 satır |
| 11 | `npm run typecheck` · `npm run lint` | bu paketin dosyalarında 0 hata (başka paketin yarım dosyasından gelen hata ayrı raporlanır) |
| 12 | `git status --short` içinde bu paketin satırları | yalnız yukarıdaki dosyalar |

## P2 — Ağ geçidi kapısı ve oturum dönemi (Opus 5.5, efor `high`; Evre A)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/cekirdek/gecit/gecit.ts` | değişir | A4 |
| `apps/desktop/src/cekirdek/gecit/oturum.ts` | değişir | A5 |
| `apps/desktop/tests/gecit.test.ts` · `apps/desktop/tests/gecit-oturum.test.ts` | değişir | aşağıdaki ölçütler |
| `apps/desktop/tests/gecit-istemci.test.ts` | değişir | YALNIZ uyarlama: `gecidiBaslat`a `acikMi` verilir; iddia silinmez |

`src/cekirdek/arka-uc.ts` bu paketin DEĞİLDİR (P4 bağlar; Evre A sonunda orada `tsc` hatası BEKLENİR — G20).

**Kabul ölçütleri** (komutlar `apps/desktop` içinde):

| # | Komut | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/gecit.test.ts` (kilit) | geçer; `acikMi` `false` iken, GEÇERLİ anon anahtarı ve GEÇERLİ kullanıcı belirteciyle: `GET /rest/v1/<tablo>`, `POST /rest/v1/rpc/<ad>`, `POST /functions/v1/<ad>`, `GET /auth/v1/user`, `POST /auth/v1/token?grant_type=refresh_token` → hepsi 401 ve gövde `code: 'gecit-kilitli'`; üst akışa (sahte PostgREST ve program çağrısı sayaçları) İSTEK GİTMEMİŞ · uygulama kökeninden gelen kilitli istekte CORS başlıkları var · `OPTIONS` kilitliyken 204 · servis anahtarlı kökensiz istek kilitliyken üst akışa ulaşır · servis anahtarı Origin ile → 401 (bugünkü kural) · `acikMi` `true` olunca aynı istekler bugünkü gibi çalışır · kilit, apikey'siz isteğe `gecit-kilitli` değil bugünkü `gecit-yetkisiz` verir (sıra A4) |
| 2 | aynı dosya (belirteç) | geçer; `/rest/v1` ve `/functions/v1` isteğinde: geçerli kullanıcı belirteci geçer · uydurma `Bearer`, başka gizliyle imzalanmış belirteç ve `sifirla()` ÖNCESİNDE alınmış belirteç → 401 `gecit-yetkisiz`, üst akışa istek gitmez · `Authorization` yok → anon olarak geçer (bugünkü) · `Bearer <anon>` geçer |
| 3 | `npx vitest run tests/gecit-oturum.test.ts` | geçer; `sifirla()` sonrası: eski yenileme belirteci `yenile`de `null`, eski erişim belirteci `kullaniciyiDogrula`da `null`, yeni `oturumAl()` farklı `refresh_token` ve farklı `session_id` taşır ve doğrulanır · kullanıcısız yöneticide `sifirla` hata vermez · var olan testler duruyor |
| 4 | `npx vitest run tests/gecit-istemci.test.ts tests/gecit-cors.test.ts tests/gecit-jwt.test.ts tests/ilk-kurulum.test.ts` | geçer (ilk kurulum ağ geçidinden geçmediği için etkilenmez) |
| 5 | `git diff --stat tests/gecit.test.ts tests/gecit-oturum.test.ts` + rapor | silinen `it(` yok; değişen iddia varsa gerekçesiyle (Y6-4'ün "doğrulanmadan geçer" iddiası artık A4 (4c)'ye göre yazılır) |
| 6 | `npm run typecheck` · `npm run lint` | bu paketin dosyalarında 0 hata; G20'deki üç P4 dosyasında (`arka-uc.ts`, `giris.ts`, `onyukleme.cts`) görülen hatalar beklenir ve raporlanır |
| 7 | `git status --short` içinde bu paketin satırları | yalnız yukarıdaki beş dosya |

## P3 — Ekranlar, Ayarlar, köprü sözleşmesi (Opus 5.5, efor `high`; Evre A; `frontend-design` becerisi devrede)

`apps/web` içinde `npm run build` KOŞABİLİR (G20). Masaüstü e2e koşmaz.

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `packages/shared/src/masaustu-kopru.d.ts` | değişir | A6 |
| `apps/web/src/features/masaustu/messages.ts` | değişir | A9 (birebir) |
| `apps/web/src/features/masaustu/parola-kurallari.ts` | yeni | `PAROLA_EN_AZ = 8`, `PAROLA_EN_COK = 128`, form şeması, bekleme süresi metni |
| `apps/web/src/features/masaustu/acilis-kapisi.tsx` · `kurulum-sihirbazi.tsx` | değişir | A7 |
| `apps/web/src/features/masaustu/parola-belirleme.tsx` · `kilit-ekrani.tsx` · `kurtarma-formu.tsx` · `kilit-ayarlari-bolumu.tsx` | yeni | A7, A8 |
| `apps/web/src/routes/settings/hesabim/profil.tsx` · `apps/web/src/components/layout/topbar.tsx` · `apps/web/src/features/settings/ayar-dizini.ts` | değişir | A8 (yalnız köprü varken farklı davranır) |
| `apps/web/src/routes/dev/showcase/acilis-section.tsx` | değişir | yeni ekranların her durumu |
| `apps/web/tests/features/masaustu/acilis-kapisi.test.tsx` · `kurulum-sihirbazi.test.tsx` | değişir | A7 |
| `apps/web/tests/features/masaustu/parola-belirleme.test.tsx` · `kilit-ekrani.test.tsx` · `kurtarma-formu.test.tsx` · `kilit-ayarlari-bolumu.test.tsx` · `apps/web/tests/ui/topbar-kilit.test.tsx` | yeni | aşağıdaki ölçütler |
| `apps/web/tests/lib/masaustu.test.ts` · `apps/web/tests/routes/giris-sonrasi-kapi.test.tsx` | değişir | YALNIZ uyarlama: sahte köprü nesnesine A6'nın yeni üyeleri ve `hazir` aşamasına `donus: null` eklenir; iddia değişmez. Köprü türü yüzünden başka bir test dosyası `tsc` hatası verirse işçi durur ve sorar |

Vitrin, başlık, kart başlığı, tasarım ve i18n bekçi testlerinde (`tests/token-showcase-paritesi.test.ts`,
`tests/h1-parite-guard.test.ts`, `tests/features/kart-basligi-paritesi.test.ts`, `tests/design-guard.test.ts`) yeni
dosyalar yüzünden YALNIZ sayım / liste iddiası güncellenebilir; başka iddia değişecekse işçi durur ve sorar.
`components/ui/`, `lib/`, `hooks/`, `routes/guards.tsx`, `features/auth/` (yalnız İTHAL edilir: `SifreAlani`,
`FormHata`) ve `features/onboarding/` DEĞİŞMEZ.

**Kabul ölçütleri** (komutlar `apps/web` içinde):

| # | Komut | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/features/masaustu/acilis-kapisi.test.tsx` | geçer; yedi aşamanın her biri doğru ekranı çizer · `hazir` + `donus: '/children?x=1'` → o adrese geçer; `donus: null`, `'//kotu'`, `'https://x'` → `/` · `aciliyor` dışındaki aşamada yoklama DURUR (sahte zamanlayıcıyla çağrı sayısı sabit) · bir form `tamam` dönünce durum bir kez yeniden okunur · sihirbaz `onBitti` → durum yeniden okunur → `parola-belirle` ekranı; parola onayından sonra "Okulunuz hazır." ekranı, düğmesi geçişi yapar · sihirbazsız `parola-belirle` onaydan sonra doğrudan geçer · köprü yok (tarayıcı) → hemen geçiş (bugünkü) |
| 2 | `npx vitest run tests/features/masaustu/parola-belirleme.test.tsx` | geçer; 7 karakter → `kisa(8)` metni, köprü ÇAĞRILMAZ · farklı tekrar → `eslesmiyor` · geçerli giriş → `parolaHazirla` bir kez; dönen anahtar ekranda; onay kutusu işaretlenmeden "Devam" kapalı; işaretlenince `parolaOnayla` · `parolaOnayla` `false` → `hata` metni `role="alert"` ve parola alanlarına dönüş · çift tıklama tek çağrı · "Kopyala" panoya yazar ve `kopyalandi` bildirimi · anahtar `localStorage` / `sessionStorage`e yazılmaz |
| 3 | `npx vitest run tests/features/masaustu/kilit-ekrani.test.tsx` | geçer; doğru parola → `onAcildi` · `yanlis` + `kalanDeneme: 3` → `yanlis(3)` metni, alan boşalır ve odak alanda · `kalanDeneme: 0` + `beklemeSn: 60` → `yanlisBekle` ve `bekle('1 dakika')`, alan ve düğme kapalı; sahte saatle 60 sn sonra açılır · başlangıç `beklemeSn: 45` → `bekle('45 saniye')` · `bilinmeyen` ya da köprü hatası → `hata` · "Parolamı unuttum" → kurtarma formu; "Parola girişine dön" geri getirir |
| 4 | `npx vitest run tests/features/masaustu/kurtarma-formu.test.tsx` | geçer; parola yenileme kipi: anahtar + yeni parola + tekrar → `kurtarmaIleYenile({ anahtar, yeniParola })`; `yanlis` → `kurtarma.yanlis`; `bekle` → bekleme metni ve kapalı form; kısa parola → köprü çağrılmaz · sır kurtarma kipi: yalnız anahtar alanı, başlık `sirKurtarma.baslik`, gönderim `sirlariKurtar(anahtar)` · iki kipte de `yardim` metni görünür |
| 5 | `npx vitest run tests/features/masaustu/kilit-ayarlari-bolumu.test.tsx tests/ui/topbar-kilit.test.tsx` | geçer; bölüm: `kilitAyari()` değeri seçili gelir; seçim değişince `kilitAyariYaz({ bostaDakika })` ve `bostaKaydedildi`; `null` → hata durumu; parola formu `parolaDegistir({ eski, yeni })`, başarıda `parolaDegisti` ve form boş; `yanlis` → `eskiYanlis` · üst çubuk: köprü varken menüde "Şimdi kilitle" VAR, "Çıkış yap" YOK, tıklayınca `kilitle()` çağrılır ve `signOut` ÇAĞRILMAZ; köprü yokken menü bugünkü gibi |
| 6 | `npx vitest run tests/features/masaustu tests/lib/masaustu.test.ts tests/lib/supabase.test.ts tests/routes/giris-sonrasi-kapi.test.tsx` | geçer (dikiş ve Y6-5 testleri duruyor) |
| 7 | `npx tsc --noEmit` · `npm run lint` · `npx vitest run` | 0 hata · 0 hata · tamamı geçer (dosya ve test sayısı raporda; taban 401 / 7 241) |
| 8 | `npm run build` sonrası: `dist/acilis.html`in yüklediği betik dosyalarında `grep -l "supabase"` | 0 dosya (kapı sayfasına veritabanı istemcisi girmedi; işçi betik listesini `acilis.html`den okur ve komutu raporlar) · `npm run check:bundle` geçer |
| 9 | `grep -rn "useSession\|useOrganization\|react-router" src/features/masaustu` | yalnız `kilit-ayarlari-bolumu.tsx` eşleşebilir (ana uygulamada yaşar); kapı sayfası dosyalarında 0 |
| 10 | `/dev/showcase` (geliştirme sunucusu, işçi tarayıcıda açar) | parola belirleme, kurtarma anahtarı, kilit (boş / yanlış / bekleme), kurtarma (iki kip), kilit bozuk ve "Uygulama kilidi" kartı iki temada görünür; ekran görüntüleri raporda |
| 11 | `git status --short` içinde bu paketin satırları | yalnız yukarıdaki dosyalar (+ izinli bekçi sayım güncellemeleri, tek tek gerekçeli) |

## P4 — Arka uç, ana süreç, köprüler, uçtan uca (Opus 5.5, efor `high`; Evre B)

Evre A kabul edildikten ve lider `apps/web` içinde `npm run build`, `apps/desktop` içinde `npm run derle` koştuktan
sonra açılır.

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/cekirdek/arka-uc.ts` · `apps/desktop/tests/arka-uc.test.ts` | değişir | A10 |
| `apps/desktop/src/ana/giris.ts` | değişir | A11 (aşama hesabı, kilitleme, sır kurtarma) |
| `apps/desktop/src/ana/kopru-kanallari.ts` · `apps/desktop/src/onyukleme/onyukleme.cts` | değişir | A11 (on yeni kanal; preload etkinlik dinleyicisi) |
| `apps/desktop/src/ana/kopruler/bagla.ts` · `acilis.ts` · `kapatma-onayi.ts` | değişir | A11 |
| `apps/desktop/src/ana/kopruler/kilit.ts` | yeni | A11 (dokuz `invoke` kanalı + `etkinlik`) |
| `apps/desktop/src/ana/kilit-olaylari.ts` · `apps/desktop/src/ana/kurallar/kilit.ts` | yeni | A11 |
| `apps/desktop/tests/kilit-olaylari.test.ts` · `apps/desktop/tests/kural-kilit.test.ts` | yeni | aşağıdaki ölçütler |
| `apps/desktop/tests/e2e/yardimci/uygulama.ts` · `sablon.ts` | değişir | A12 |
| `apps/desktop/tests/e2e/ilk-acilis.spec.ts` · `panel.spec.ts` · `yasam-dongusu.spec.ts` · `kabuk.spec.ts` · `kopruler.spec.ts` · `altyapi.spec.ts` | değişir | YALNIZ uyarlama: sihirbazdan sonra parola adımı, ilk ekran beklentisi; iddia silinmez |
| `apps/desktop/tests/e2e/kilit.spec.ts` | yeni | aşağıdaki L1 – L14 |

`src/cekirdek/kilit/`, `src/cekirdek/gecit/`, `src/cekirdek/sirlar.ts`, `src/mesajlar/`, `apps/web/` ve `packages/`
bu paketin DEĞİLDİR. `tests/ana-bekcisi.test.ts` ve `tests/sigorta-bekcisi.test.ts` kuralları gevşetilmez.

**`kilit.spec.ts` testleri** (parola ve anahtar değerleri test çıktısına yazılmaz):

| # | Test | İddialar |
|---|---|---|
| L1 | İlk kurulumda parola (`bos` şablon) | `sihirbaziDoldur`: "Okulu Kur" → parola belirleme ekranı → kurtarma anahtarı kalıba uyar (A2) → onay → "Okulunuz hazır." → panel · kökte `kilit.json` VAR; metninde parola ve anahtar (tireli, tiresiz) YOK · kök tarandığında (Y6-5 `sir-taramasi` yöntemi, utf8 + utf16le) parola ve anahtar 0 dosyada |
| L2 | Anahtar ikinci kez gösterilemez | L1'in kökü kapatılıp açılır → kilit ekranı; ekranda ve sayfa kaynağında anahtar yok · `window.ilkadim.parolaHazirla(geçerli)` `tamam: false` döner |
| L3 | Onaylanmadan kapanan belirleme | `bos` şablon: sihirbaz → parola girilir, anahtar ekranı görünür, onay verilmeden uygulama kapatılır → `kilit.json` YOK → yeniden açılış parola belirleme ekranına gelir; yeni anahtar öncekinden FARKLI |
| L4 | Açılışta kilit ve ağ geçidi (`tohumlu`, `kilit: 'birak'`) | ilk ekran kilit ekranı; adres `acilis.html` · `oturumAl()` `null` · kilitliyken `baglanti` adresine geçerli anon anahtarıyla (kökenli ve kökensiz) `GET /rest/v1/children` → 401 `gecit-kilitli`, gövdede satır yok · doğru parola → panel, aynı istek oturum belirteciyle 200 |
| L5 | Yanlış sayacı ve yeniden başlatma | beş yanlış parola → bekleme metni, alan kapalı · uygulama kapatılıp açılır → kilit ekranı YİNE beklemede (`beklemeSn` > 0) · bekleme sürerken `kilidiAc(doğru)` → `bekle` · ana süreçte saat 61 sn ileri alınır → doğru parola açar · sonraki kilitte sayaç sıfırdan başlar (`kalanDeneme` 4) |
| L6 | "Şimdi kilitle" ve dönüş | panelde bir sayfaya gidilir (ör. `/children`) → üst çubuk menüsü → "Şimdi kilitle" → kilit ekranı; sayfa metninde öğrenci adı YOK · kilit öncesi alınmış erişim belirteciyle `GET /rest/v1/children` → 401 (kilitliyken `gecit-kilitli`; kilit açıldıktan SONRA aynı eski belirteç `gecit-yetkisiz`) · doğru parola → `/children` sayfasına dönülür |
| L7 | Kaydedilmemiş değişiklikle kilit | `beforeunload` dinleyicisi olan bir formda değişiklik yapılır (Y6-3 kapatma onayı testinin ekranı) → `kilitle` → onay kutusu AÇILMAZ (`taklitKaydi` mesaj kutusu 0), kilit ekranı gelir |
| L8 | Boşta kilit | panel açık; ana süreçte saat 11 dk ileri alınır → 15 sn içinde kilit ekranı · ayrı testte: saat ileri alınmadan 12 sn beklenir, panel açık kalır |
| L9 | Windows olayları | `lock-screen`, `suspend`, `resume` olaylarının her biri ana süreçte yayımlanır (kilit aralarda açılır) → her birinde kilit ekranı |
| L10 | İkincil pencere | uygulama içi bağlantıyla ikinci pencere açılır (Y6-4 yöntemi) → `kilitle` → ikinci pencere KAPANIR, ana pencere kilit ekranında |
| L11 | Parola değiştirme (Ayarlar) | Hesabım → "Uygulama kilidi": geçerli + yeni parola → bildirim · "Şimdi kilitle" → ESKİ parola `yanlis`, YENİ parola açar · boşta süresi 5 dakika seçilir → uygulama yeniden açılınca seçim 5 dakika |
| L12 | Kurtarma anahtarıyla yenileme | L1 düzeninde alınan anahtarla: kilit ekranı → "Parolamı unuttum" → anahtar (küçük harfli ve tiresiz yazılır) + yeni parola → panel · yeniden kilitle: eski parola açmaz, yeni açar · yanlış anahtar `kurtarma.yanlis` |
| L13 | Sırların kurtarılması | parolası belirlenmiş kök kapatılır; `electron\Local State` içindeki `os_crypt.encrypted_key` rastgele veriyle değiştirilir (K2) → açılış: kurtarma ekranı (`sirKurtarma.baslik`), süreç ÇIKMAZ · yanlış anahtar → `kurtarma.yanlis`, veri yerinde · doğru anahtar → ilerleme → kilit ekranı → parola → panel; okul adı ve kayıt sayıları ÖNCEKİYLE AYNI · uygulama kapatılıp açılır: kurtarma ekranı çıkmaz · aynı bozma `--duman` ile: çıkış 5 (G16) |
| L14 | Silinen kilit dosyası | parolası belirlenmiş kök kapatılır, `kilit.json` silinir → açılış: `kilitBozuk.baslik` ekranı; parola belirleme ekranı GELMEZ; `parolaHazirla` `tamam: false`; ağ geçidi 401 `gecit-kilitli` |

**Kabul ölçütleri** (komutlar `apps/desktop` içinde):

| # | Komut | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/arka-uc.test.ts` | geçer; var olan testler duruyor · yeni: parolasız sahipli kökte `oturumAl()` `null` ve `kilit.durum()` `parola-yok`; parola onayından sonra oturum verilir · `kilitle()` sonrası `oturumAl()` `null`, önceki erişim belirteci ağ geçidinde 401; `ac` sonrası yeni oturumun `session_id`i farklı · kilitliyken `ilkKurulum` yolu etkilenmez (sahipsiz kökte kurulum başarır) |
| 2 | `npx vitest run tests/kilit-olaylari.test.ts tests/kural-kilit.test.ts` | geçer; sahte olay yayıcıyla üç olayın her biri `kilitle`yi çağırır; `acikMi` `false` iken boşta denetimi çağırmaz; sahte saatle eşik aşılınca bir kez çağırır; `etkinlik()` sayacı sıfırlar; `durdur()` zamanlayıcıyı ve dinleyicileri bırakır · `donusYolu`: `app://ilkadim/children?x=1#y` → `/children?x=1#y`; `/acilis.html`, `/login`, `https://…`, `app://baska/…` ve bozuk adres → `null` |
| 3 | `npx vitest run tests/ana-bekcisi.test.ts tests/sigorta-bekcisi.test.ts tests/mesajlar.test.ts` | geçer, kurallar değişmeden (B2: yeni `ILKADIM_` adı yok; B4: on yeni kanal iki tarafta eşit) |
| 4 | `npm run e2e -- tests/e2e/kilit.spec.ts` | L1 – L14 geçer |
| 5 | `npm run e2e` (tamamı) | 0 başarısız; önceki 56 test duruyor (silinen test yok; `git diff` ile gösterilir) + yeni testler; toplam sayı ve süre raporda |
| 6 | `npm run e2e` art arda ikinci koşu | 0 başarısız |
| 7 | `npm run duman` (`ILKADIM_VERI` boş bir geçici kök) | `DUMAN_OK`, çıkış 0 |
| 8 | `grep -rn "process.env" src/ana src/onyukleme` | yalnız `giris.ts` (bugünkü gibi) |
| 9 | `npm run typecheck` · `npm run lint` · `npx vitest run` | 0 hata · 0 hata · tamamı geçer (dosya ve test sayısı raporda) |
| 10 | Günlük taraması: L4, L5, L11, L12 koşularının kök günlüklerinde `grep` | test parolası, kurtarma anahtarı ve belirteç 0 satır; kilit olayları (`kilitlendi` + neden, `kilit-acildi`, `kilit-yanlis`) var |
| 11 | `git status --short` | yalnız bu paketin dosyaları (Evre A dosyalarına ek) |
| 12 | `tasklist` (`electron.exe`, `postgres.exe`, `postgrest.exe`) · `ls C:\ProgramData\IlkAdim` | süreç yok · klasör YOK · `os.tmpdir()` altında `ilkadim-` önekli klasör kalmadı |

## Review Focus (bu koşunun en olası beş kırılma noktası; her birinin testi sahibi pakette)

1. **Kilit dosyası silinir, bozulur ya da eski bir kopyayla değiştirilir** → uygulama yeni parola belirletmemeli,
   veri vermemeli. Testler: P1 6 – 7 (`bozuk` durumu, işaret onarımı), P4 L14. (Eski kopyayla değiştirme sayacı geri
   alır; "açık kalanlar"da.)
2. **Kilitliyken ya da kilit sonrası eski belirteçle veri istenir** → 401, üst akışa istek gitmez. Testler: P2 1 – 3,
   P4 1, L4, L6.
3. **Yanlış deneme sayacı atlatılır** (uygulamayı yeniden başlatma, süreci öldürme, saati geri alma, kurtarma
   anahtarı ya da Ayarlar formu üzerinden deneme) → bekleme sürmeli. Testler: P1 4, P1 7 – 8, P4 L5.
4. **Yönetici anahtarı görmeden parola bağlanır ya da anahtar ikinci kez okunabilir** → anahtar yalnız onaydan önce
   ve bir kez görünmeli; diskte ve günlükte bulunmamalı. Testler: P1 7 (sızıntı), P3 2, P4 L1 – L3, P4 10.
5. **Kilit ekranına geçiş takılır** (kaydedilmemiş değişiklik kutusu, ikincil pencere, uykudan dönüş) → kilit her
   yoldan sormadan devreye girmeli ve önceki ekranın verisi pencerede kalmamalı. Testler: P4 L6 – L10.

## Lider adımları

1. **Evre A:** P1, P2 ve P3 oturumları açılır (model ve efor `get_session` ile doğrulanır). Bitince lider: `git diff
   --name-only` ile sahiplik (üç dosya listesi çakışmıyor) · üç kabul tablosunu tek tek koşar · `apps/desktop`:
   `npm run lint`, `npx vitest run` (beklenen kırmızı: yalnız `tests/arka-uc.test.ts`), `npm run typecheck` (beklenen:
   yalnız `arka-uc.ts`, `giris.ts` ve `onyukleme.cts` dosyalarında hata — G20) · `apps/web`: `npx tsc --noEmit`, `npm run lint`, `npx vitest
   run` · `git status --short supabase spike` boş.
2. **Tarayıcı turu (lider):** `/dev/showcase` yeni bölümü iki temada; parola belirleme, anahtar, kilit (üç durum),
   kurtarma (iki kip) ve kilit bozuk gerçek tarayıcıda açılır (ekran görüntüsü kayda).
3. **Evre B öncesi:** lider `apps/web` içinde `npm run build`, `apps/desktop` içinde `npm run derle` koşar.
4. **Evre B:** P4 oturumu açılır. Bitince lider P4 kabul tablosunu koşar; L1, L6 ve L13'ü kendisi izler (ekran
   görüntüsü: parola belirleme, anahtar, kilit, kurtarma).
5. **Kapanış kapıları (lider koşar):** `apps/desktop`: `npm run typecheck` · `npm run lint` · `npx vitest run` ·
   `npm run e2e` · `npm run duman`. Sigortalar: `npx --no-install electron-builder --dir -c electron-builder.yml` →
   yedi değer Y6-3'tekiyle aynı; program ÇALIŞTIRILMAZ, çıktı silinir. `apps/web`: `npx tsc --noEmit` · `npx vitest
   run` · `npm run build` · `npm run lint` · `npm run check:bundle` · `npm run check:headers` · tam e2e 30 spec
   (sıra `db reset` → `test db` → e2e; `topbar.tsx` ve `profil.tsx` değiştiği için). Depo: satır atıf aracı `--ozet`
   ve `--belgeler --ozet` işaretsiz 0 · `git status` yalnız bu kartın dosyaları · `tasklist` temiz ·
   `C:\ProgramData\IlkAdim` YOK · `graphify update .`.
6. **Kayıt:** kartın "Koşu kaydı" · aşama planı Y6-6 satırı ✅ + "Y6-6'da ölçülenler" · K-Y6-16 … K-Y6-19 aşama
   planının karar bölümüne · hafıza. Sonra 5 satırlık özet; commit yalnız kullanıcının açık onayıyla.

Aynı paket iki geri gönderimde kabul ölçütünü karşılamazsa lider durur ve durumu kanıtıyla kullanıcıya taşır.
Her evrenin oturumları kullanıcının mesajıyla başlayan turda açılır (otomatik olay turunda `start_session` reddedilir).

## Koşu sonunda bilinçli olarak açık kalanlar

- Parola da kurtarma anahtarı da kaybolursa uygulama içinden açılış yolu yoktur (K-Y6-8); sıfırlama aracı yazılmaz.
  Kilit dosyası silinir ya da bozulursa uygulama açılmaz (G2); geri dönüş Y8'in yedekten geri yüklemesidir.
- Kilit, aynı Windows hesabıyla dosya sistemine ve belleğe erişen becerili birine karşı koruma DEĞİLDİR (K12): eski
  bir `kilit.json` kopyasını geri koymak sayacı ve parolayı o kopyaya döndürür; PostgREST portuna doğrudan giden
  eski belirteç en çok 1 saat geçer (G10); veritabanı dosyalarını disk şifrelemesi korur (Y6-7, K-YW-48).
- Sistem saatini İLERİ almak beklemeyi bitirir (geri almak bitirmez).
- K-Y6-16 (a) seçilirse kilitlenince kaydedilmemiş form girdisi kaybolur (taslağı olan formlar hariç).
- Gerçek Windows kilidi, uyku ve oturum değişimi olayları — Y6-8 sanal makine turu. Paketli programda kilit — Y6-8.
- "Yeni kurtarma anahtarı üret", Windows Hello, parola gücü göstergesi, kilit ekranında okul adı — yok.
- Hesabım → Profil'de e-posta alanı boş görünür; giriş ekranı (`/login`) derlemede durur — Y7.
- Yedek dosyasının parola ya da kurtarma anahtarıyla açılması (tasarım §8 madde 5) — Y8.
- K-Y6-18 (a) seçilirse iki küçük Y5 işi — Y7.

## YAPILMAYANLAR

- `supabase/`, `spike/` ve `.claude/` değişmez; migration, pgTAP, sunucu programı yok; veritabanına kilitle ilgili
  hiçbir şey yazılmaz.
- `apps/web` içinde `use-session.tsx`, `guards.tsx`, `use-organization.tsx`, `lib/supabase.ts`, `lib/masaustu.ts`,
  `features/auth/`, `features/onboarding/`, `components/ui/`, giriş ekranı ve hukuki metinler.
- Kilidi, parolayı ya da boşta süresini atlatan / kısaltan ortam değişkeni, argüman ya da köprü; ana uygulama
  içinde kilit katmanı; ana süreçten sayfaya olay iten köprü.
- Veritabanı rol parolalarının yenilenmesi, geçici yerel güven ((b) seçilmedikçe); kurtarma anahtarının yenilenmesi.
- Disk şifrelemesi denetimi (Y6-7) · kurucu, imzalama, güncelleme, yedek (Y6-8 / Y8) · dosya saklama, zamanlayıcı,
  kura, giriş ekranının sökümü, tanılama paketi (Y7).
- Yeni npm paketi, `package-lock.json` değişikliği, CI değişikliği, belge (`teknik-mimari.md`, `README.md`,
  `CLAUDE.md`).
- `tests/ana-bekcisi.test.ts` ve `tests/sigorta-bekcisi.test.ts` kurallarının gevşetilmesi; var olan e2e ve vitest
  iddialarının silinmesi.

## Koşu kaydı

### Evre A (2026-12-10 → 2026-12-11) — KABUL EDİLDİ

Üç Opus 5.5 oturumu (efor `high`; model ve efor `get_session` ile doğrulandı): P1 `y66-p1-kilit`, P2 `y66-p2-gecit`,
P3 `y66-p3-ekranlar`. Sahiplik: değişen 21 dosya + 19 yeni dosya paket listelerine uyuyor; `supabase/` ve `spike/`
temiz.

- **P3 sorusu → G21:** hazır `SifreAlani` kapı sayfasına veritabanı kitaplığının hata sınıflarını çekiyordu (kabul 8
  kırılıyordu); parola alanı yerel yazıldı (`kurtarma-formu.tsx` içinde `ParolaAlani`; yeni dosya açılmadı).
- **P2 geri gönderim 1 (kapandı):** P2'nin kendi kapsam dışı bulgusu kusur sayıldı — `/rest/v1` ve `/functions/v1`
  altında OKUNAMAYAN `Authorization` başlığı (fazlalıklı `Bearer`, `Basic`, belirteçsiz, boş) (4c)'yi atlayıp üst akışa
  gidiyordu. Artık 401 `gecit-yetkisiz` (servis yetkili istek hariç). Sömürülebilirlik ölçülmedi; kapalı devre seçildi.
  A4 (4c) bu kuralla okunur.
- **P1 sapmaları (kabul edildi):** `sirlariYaz` anahtar kalıcılaşmazsa `kalici-degil` verir ama yazdığı dosyayı
  SİLMEZ (tek kopya olabilir); depo kullanılamıyorsa `depo-yok` · `ac` dize olmayan girdide `gecersiz-parola` döner ve
  saymaz · sayım diske yazılamazsa doğrulama yapılmaz (`durum`) · `emanettenKurtar` doğru anahtarda sayacı sıfırlar.
- **P3 notu (kabul edildi):** `ayar-dizini.ts`teki "Uygulama kilidi" adı ve açıklaması yerel kopyadır (dosyanın var
  olan kuralı: başka özelliğin metin dosyası ithal edilmez).

Lider ölçümleri: `apps/desktop` — `npm run typecheck` hataları YALNIZ `arka-uc.ts`, `giris.ts`, `onyukleme.cts`
(G20) · `npm run lint` 0 · `npx vitest run` 47 dosyanın 46'sı yeşil (731 testin 724'ü; kırmızı yalnız
`tests/arka-uc.test.ts`, G20) · P2 düzeltmesinden sonra altı ağ geçidi dosyası 88 / 88 · `src/cekirdek/kilit` içinde
Electron ithali 0, yeni `ILKADIM_` adı 0. `apps/web` — `npx tsc --noEmit` 0 · `npm run lint` 0 · `npx vitest run`
406 dosya / 7 309 test · `npm run build` 0 · `check:bundle` 247,71 KB (bütçe 296 KB) · `dist/acilis.html`in yüklediği
15 betikte "supabase" 0 dosya · `src/features/masaustu` içinde `features/auth`, oturum kancası ve yönlendirici ithali
0 · A9 metinleri `messages.ts` ile birebir. Tarayıcı turu: `/dev/showcase` yeni bölüm açık ve koyu temada görüldü
(parola belirleme, kurtarma anahtarı, kilit üç durum, kurtarma iki kip, kilit bozuk, "Uygulama kilidi" kartı);
yanlış parola denemesi elle sınandı; konsol hatasız.

Kart düzeltmesi: "Lider adımları" 3'teki `npm run derle` Evre B ÖNCESİ koşulamaz (`derle` tür denetimli; G20'nin üç
dosyası düzelmeden düşer) — `derle`yi P4 kendi bağlantılarından sonra koşar. `apps/web` derlemesi lider tarafından
Evre A kabulünde alındı (taze `dist`).

Evre B'ye devirler: P1 iç işlev listesi (`y6-6-p1-devir-notu.md`, ortak not klasörü) · `emanettenKurtar` `yanlis`
sonucu `kalanDeneme` taşımaz (köprü eşler) · süresi dolmuş belirteç artık ağ geçidinin 401 `gecit-yetkisiz` yanıtını
alır (PostgREST'in kendi 401'i yerine) — uçtan uca testte gözetilir · `features/auth/messages.ts` supabase-js ithal
ettiği için `SifreAlani`yi çeken her giriş paketi auth-js hata sınıflarını taşır (Y7 giriş ekranı sökümüne aday).

### Evre B (2026-12-11) — KABUL EDİLDİ

Tek Opus 5.5 oturumu (efor `high`; `get_session` ile doğrulandı): P4 `y66-p4-ana-surec`. Sahiplik: P4 yalnız kendi
listesindeki 16 dosyaya dokundu (10 değişen + 6 yeni); izinli olup dokunmadığı dosyalar: `kopruler/acilis.ts` ve
beş spec (`panel`, `yasam-dongusu`, `kabuk`, `kopruler`, `altyapi` — otomatik kilit açma yardımcıda, spec'ler
değişmeden geçti).

- **P4 geri gönderim 1 (kapandı):** `tests/e2e/kilit.spec.ts` satır atıf aracında 7 işaretsiz atıf veriyordu (araç
  `L` + iki rakamı satır numarası sayıyor: beş test başlığı + bir yorum; ayrıca bir yorumda "satır" sözcüğüyle
  madde atfı). Test kimlikleri on beş başlıkta `L-1` … `L-14` biçimine çekildi, yorum yeniden yazıldı. Bu kartın
  "L1 – L14" tablosu ile testlerin `L-1` … `L-14` kimlikleri aynı sırayla eşleşir.
- **P4 sapmaları (kabul edildi):** kilit yöneticisine `simdi: () => Date.now()` verilir (P1'in varsayılanı işlev
  başvurusunu yakalıyor; saat her çağrıda yeniden okunmalı) · `uygulamayiAc` kilidi yalnız kökte `kilit.json` varsa
  açar, `kilit: 'birak'` seçeneği eklendi · `sihirbaziDoldur`dan `sihirbaziGonder` ayrıldı · `ilk-acilis.spec.ts`
  çift gönderim testinde kurulumdan sonraki beklenen aşama `hazir` yerine `parola-belirle`, parola onayından sonra
  `{ hazir, donus: null }` (iddia silinmedi, değeri uyarlandı) · kilitlenirken öbür pencereler `destroy()` ile kapanır,
  ana pencerede gezinti geçmişi silinir.
- **Lider hatası (kayıt için):** ilk duman denemesi `npm run duman` ile veri kökü verilmeden koşuldu ve 3 koduyla
  düştü (`ILKADIM_VERI_YOK`); geçici kökle `node arac/electron-kos.ts . --duman` → `DUMAN_OK`, çıkış 0.

Kapanış kapıları (lider koştu, 2026-12-11): `apps/desktop` — `npm run typecheck` 0 · `npm run lint` 0 · `npx vitest
run` 49 dosya / 747 test · `npm run e2e` 71 / 71 (56 eski + 15 kilit; 13,1 dk) · geri gönderimden sonra
`npm run e2e -- tests/e2e/kilit.spec.ts` 15 / 15 (3,9 dk) · duman `DUMAN_OK` · sigortalar (`electron-builder --dir` →
`electron-fuses read`; program ÇALIŞTIRILMADI, `.bin/paket` silindi) yedi değer Y6-3'tekiyle aynı · `src/ana` ve
`src/onyukleme` içinde `process.env` tek yerde (`giris.ts`, veri kökü çözümü), yeni `ILKADIM_` adı yok. `apps/web` —
`npx tsc --noEmit` 0 · `npm run lint` 0 · `npx vitest run` 406 dosya / 7 309 test · `npm run build` 0 ·
`check:bundle` 247,71 KB (bütçe 296 KB) · `check:headers` başarılı · `db reset` → `test db` 116 dosya / 4 952 iddia →
tam e2e 30 spec 57 / 57 (3,2 dk). Depo — satır atıf aracı üç modda işaretsiz 0 · `git status` 31 değişen + 26 yeni
dosya, hepsi bu kartın listelerinde (+ kart) · `supabase/`, `spike/`, `.claude/` temiz · `tasklist`te `electron`,
`postgres`, `postgrest` yok · `os.tmpdir()` altında `ilkadim-` önekli klasör yok · `C:\ProgramData\IlkAdim` yok ·
`graphify update .` koşuldu.

Lider izleme turu (gerçek pencere, boş geçici kök; kök silindi): sihirbaz → parola belirleme → kurtarma anahtarı
(biçim uygun; görüntüde maskeli) → "Okulunuz hazır." → panel → köprüden kilitle → kilit ekranı → "Parolamı unuttum" →
kurtarma formu. Altı ekran görüntüsü alındı; ekranlar kartın A7 – A9 tanımlarıyla uyumlu.

P4'ün ölçümleri (lider yeniden koşmadı, test iddiası olarak tam koşularda geçti): günlükte parola, kurtarma anahtarı
(tireli, tiresiz, küçük harf) ve belirteç satırı 0; kilit olayları neden alanıyla yazılıyor (`elle`, `bosta`,
`windows-kilidi`, `uyku`, `uyanma`); ilk kurulum kökünde (utf8 + utf16le) düz metin parola / anahtar 0 dosya; gerçek
pencerede "Kopyala" → "Anahtar kopyalandı".

Sonraki kartlara devirler: bağlantıyla açılan ikinci pencere ana pencere kapanınca açık kalıyor (Y6-4'ten beri; Y7
kura kartı) · kurulum sürerken kapatma ≈ 40 sn (bilgi) · `features/auth/messages.ts` supabase-js ithali (Y7 giriş
ekranı sökümü) · K-Y6-17 sapması tasarım belgesine not olarak düşülecek (Y6-8 belge paketi) · gerçek Windows kilidi,
uyku ve paketli programda kilit (Y6-8 sanal makine turu).
