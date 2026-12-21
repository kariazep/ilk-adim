# Y6-5 — İlk açılış (paket kartı)

> **DURUM:** ONAYLANDI 2026-12-10 (kullanıcı: "Onayla: (a) atlansın") — kartın tamamı ve **K-Y6-15 = (a)**:
> masaüstü kipinde hukuki onay kapısı atlanır. KOŞU BİTTİ 2026-12-10: Evre A ve Evre B kabul edildi, kapanış kapıları
> yeşil ("Koşu kaydı"). Commit yalnız kullanıcının açık onayıyla.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md` (Y6-5 satırı, "Güvenlik
> girdileri" madde 1 ve 2, K-Y6-5 … K-Y6-11). **Tasarım:**
> `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` (K-YW-45, §8 ilk açılış sırası, K-YW-54).

**Hedef:** Bu koşunun sonunda boş bir veri köküyle açılan uygulama şunu yapar: pencere hemen açılır ve veritabanı
kurulurken (bu makinede ≈ 31 sn) bir ilerleme ekranı gösterir; kurulum bitince ilk açılış sihirbazı çıkar (okul
bilgileri, eğitim yılı, ilk sınıflar); "Okulu Kur" ile veritabanında tek okul ve tek `owner` üyeliği yaratılır ve panel
açılır. İkinci açılışta sihirbaz çıkmaz. Aynı koşuda Y6-4'ten devreden üç güvenlik işi kapanır: veri kökünün Windows
izinleri sıkılaştırılır (güvenilmeyen klasör reddedilir), JWT gizlisi (oturum belirteçlerini imzalayan sır)
veritabanı ayarından kaldırılır, sırların hiçbir dosyada düz metin durmadığı testle ölçülür.

**Yaklaşım:**

1. **Kapı sayfası.** Arayüzün ana girişi (`index.html`) bağlantı bilgisi olmadan yüklenemez (`lib/supabase.ts`
   modül yüklenirken istemciyi kurar). Bu yüzden ilerleme ekranı ve sihirbaz, arayüze eklenen İKİNCİ bir HTML
   girişinde (`acilis.html`) yaşar: içinde veritabanı istemcisi, yönlendirici ve oturum kancası yoktur; ana süreçle
   yalnız `window.ilkadim` köprüsü üzerinden konuşur (K-Y6-6). Ana süreç pencereyi arka uçtan ÖNCE bu sayfayla açar.
   Sayfa durumu yoklar; durum "hazır" olunca `window.location.replace('/')` ile ana uygulamaya geçer. Böylece
   `use-session.tsx`, `guards.tsx`, `use-organization.tsx` ve `lib/supabase.ts` DEĞİŞMEZ.
2. **Yerel kurulum yolu.** Oturum yalnız `owner` üyeliği varken verilir (Y6-4 G6 değişmez); sihirbaz çalışırken
   oturum yoktur. Sihirbaz bu yüzden sunucu programını değil köprüyü çağırır: ana süreç tek kullanıcı satırını
   yaratır, o kullanıcı adına kısa ömürlü bir belirteç üretir ve var olan `create_organization_with_setup` SQL
   işlevini PostgREST üzerinden çağırır. İş kuralı SQL işlevinde kalır; `create-organization` sunucu programı ve
   `/onboarding` rotası değişmez.
3. **Veri kökü güvenliği açılışın ilk adımıdır.** Günlük, `userData` ve tek örnek kilidinden önce veri kökünün sahibi
   ve izin listesi okunur; kök güvenilir değilse uygulama açılmaz.
4. **Dört paket, iki evre.** Evre A: P1 (güvenlik) ∥ P2 (arka uç çekirdeği) ∥ P3 (kapı sayfası ve köprü sözleşmesi)
   — dosyaları çakışmaz. Lider denetimi ve taze web derlemesinden sonra Evre B: P4 (ana süreç ve uçtan uca).

**Taban:** HEAD `c901b4c3` (`dev`, origin'in 6 commit önünde), çalışma ağacı temiz. `apps/desktop` vitest 35 dosya /
528 test, e2e 46 / 46; `apps/web` vitest 399 dosya / 7 218 test, e2e 30 spec 57 / 57; pgTAP 116 dosya / 4 952 iddia;
migration 291, son damga `20261212100000`; masaüstü paketi 12, sigortalar yedi değerde.

## Kanıt (lider ölçtü, 2026-12-10; ölçüm betikleri atılabilir, depoya girmedi, geçici kökler silindi)

| # | Ölçüm | Sonuç |
|---|---|---|
| K1 | `src/ana/giris.ts` açılış sırası | Pencere bugün `arkaUcuBaslat` bittikten SONRA açılıyor; `apiKokenleri = [arkaUc.baglanti.adres]` oturum kurallarına ve şema işleyicisine kurulumda BİR kez veriliyor; köprüler (`kopruleriBagla`) arka uçtan sonra bağlanıyor. Ağ geçidi portu "tercih" portudur (`tercihPort: yollar.gecitPortu`); gerçek köken arka uç başlamadan bilinmez |
| K2 | İlk kurulumun adım süreleri (gerçek ikililer, geçici kök, 291 migration) | Toplam 31,3 sn: `kume` 0 – 4,6 sn, `sunucu` + `taklit` 4,6 – 5,8 sn, `goc` 5,8 – 31,3 sn (≈ %81). 302 ilerleme olayı. Kurulu kökte ikinci `veritabaniniHazirla` 428 ms (`mevcut`) |
| K3 | `goc.ts` ilerleme olaylarının sırası (`bildir` çağrıları) | Yeni kurulum: `kume` (0 / 1) → `sunucu` (0 / 1) → `taklit` (0 / n … n / n) → `goc` (0 / m … m / m) → isteğe bağlı `tohum` → `bitti`. Kurulu kök: `sunucu` → `goc` (0 / 0) → `bitti`. Olaylar adımın BAŞINDA düşer |
| K4 | Windows izinleri (yönetici olmayan oturum, `%TEMP%` altında geçici klasör) | Yeni klasörün izin listesi devralınmış üç satır: SYSTEM, Administrators, geçerli kullanıcı. `icacls <kök> /inheritance:r /grant:r` üç kimlikle 16 ms, çıkış 0; sonuç `D:PAI` + üç `(A;OICI;FA;;;…)` satırı; alt klasör üç satırı devralıyor. Ayrı `powershell.exe -NoProfile -NonInteractive` süreciyle kullanıcı kimliği + `(Get-Acl).Sddl` okuması 163 ms ve 195 ms |
| K5 | `C:\ProgramData` izin listesi | `Users` grubu okuyabiliyor ve alt klasör yaratabiliyor (`(A;OICI;0x1200a9;;;BU)`, `(A;CI;DCLCRPCR;;;BU)`). Yani ProgramData altında yaratılan klasörü bu bilgisayardaki her kullanıcı okur; uygulamadan önce aynı adla klasör de yaratabilir — sıkılaştırma ve reddetme kuralı gerçekten gerekli |
| K6 | `taklit/01-semalar.sql` | `alter database postgres set app.settings.jwt_secret = '${JWT_GIZLI}';` satırı duruyor. `JWT_GIZLI` geçen dosyalar: `src/cekirdek/goc.ts`, `src/cekirdek/taklit.ts`, `taklit/01-semalar.sql`, `tests/taklit.test.ts`. `app.settings.` okuyan satır `supabase/`, `apps/web/src`, `packages`, `apps/desktop/src` içinde 0. `arac/parite.ts` bu ayarı karşılaştırmıyor (yorumunda yazıyor) |
| K7 | PostgREST'e sırların geçişi (`surec/postgrest.ts`) | Tamamı çocuk sürecin `PGRST_*` ortam değişkenleriyle; yapılandırma dosyası yazılmıyor. JWT gizlisinin diske düştüğü tek yer K6'daki veritabanı ayarı |
| K8 | `initdb` parola dosyası (`surec/postgres.ts`) | `<veriKoku>\calisma\initdb-<rastgele>.tmp`, `wx` ile yaratılıyor, `initdb` bitince siliniyor. Klasör kökün izinlerini devralıyor |
| K9 | `create_organization_with_setup(p jsonb)` (katalogdan) | SECURITY DEFINER; `auth.uid()` boşsa `yetkisiz`, etkin üyelik varsa `zaten_uye`, ad 3 karakterden kısa ya da şehir boşsa `gecersiz_girdi`; okul + `owner` üyeliği + ayarlar + sınıfları yazar. `authenticated` rolünün EXECUTE hakkı var. `create-organization` sunucu programı istek gövdesini olduğu gibi `{ p: gövde }` olarak geçiriyor |
| K10 | Kullanıcı satırı (katalogdan) | `auth.users`ta NOT NULL sütunlar yalnız `id`, `is_sso_user`, `is_anonymous`; e-posta zorunlu değil. `handle_new_user` tetikleyicisi `profiles` satırını `raw_user_meta_data->>'full_name'`den yazar; hukuki onay satırını yalnız `legal_kanal` `register` ya da `invite` ise yazar. E-posta okuyan işlev 0, e-posta geçen politika 0 |
| K11 | Hukuki onay kapısı (`routes/giris-sonrasi-kapi.tsx`) | Oturum açık kullanıcının `user_legal_acceptances` satırı eksikse `/auth/hukuki-onay`a yönlendiriyor. Sihirbazın yarattığı kullanıcının onay satırı yok → K-Y6-15 |
| K12 | Sihirbaz bileşenleri (`features/onboarding/components/`) | `OrganizationStep`, `ClassesStep`, `Stepper`, `SuccessStep` veritabanı istemcisi ve yönlendirici ithal ETMİYOR (yalnız form kitaplığı, `@shared/onboarding`, `components/ui`, `ONBOARDING_METIN`) — kapı sayfasında yeniden kullanılabilir |
| K13 | Arayüz yapısı (`vite.config.ts`, `index.html`, `scripts/check-bundle-budget.mjs`) | Tek HTML girişi; bütçe betiği yalnız `dist/index.html`i okuyor; tema ilk boyamadan önce `/theme-init.js` ile uygulanıyor; `kurallar/sema.ts` var olan her `.html` dosyasını içerik güvenlik başlığıyla sunuyor |
| K14 | e2e altyapısı (`tests/e2e/yardimci/sablon.ts`) | `bos` şablon bugün "sahip yok → `/login`" bekliyor; `kabuk.spec.ts` ve `kopruler.spec.ts` (Y6-3'ün testleri) giriş ekranına dayanıyor. Ekran turu sabitleri (`TUR_ADRESLERI`, 29 adres) `panel.spec.ts` içinde |
| K15 | Üst çubuk ve profil | Üst çubuk adı `profiles.full_name`den, yoksa e-postadan, o da yoksa sabit "Kullanıcı" metninden alıyor. Hesabım → Profil e-postayı devre dışı alanda gösteriyor |

## Kullanıcı kararı (onayda bağlanır)

**K-Y6-15 — Masaüstünde hukuki onay kapısı.** Sihirbazdan sonra yeni kullanıcının hukuki onay satırı yoktur; bugünkü
kod onu panelden önce "Hukuki Onay" ekranına yollar. O ekrandaki metinler web (SaaS) dönemine aittir.

- **(a) — öneri:** masaüstü kipinde kapı atlanır (`giris-sonrasi-kapi.tsx` köprü varken sorguyu koşmaz, doğrudan
  içeriği gösterir). Tarayıcı kipi değişmez. Yerel ürünün lisans ve hukuki ekranı Y8 kurucusunda (lisans ekranı) ve
  Y10 metin yeniden yazımında ele alınır. Hiçbir hukuki METİN değişmez.
- **(b):** kapı kalır; yönetici sihirbazdan sonra web dönemi metinlerini onaylar. Kod değişmez; P3'ün kapı dosyası
  ve testi listeden düşer, P4'ün uçtan uca testleri onay ekranından geçer.
- Onay satırını kullanıcı adına otomatik yazmak ÖNERİLMEZ (verilmemiş bir onayın kaydı olur) ve bu kartta yoktur.

Kart (a) varsayımıyla yazıldı; (b) seçilirse yalnız işaretli satırlar değişir, yeniden onay gerekmez.

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **G1 — Kapı sayfası ayrı HTML girişidir** (`apps/web/acilis.html` + `src/acilis.tsx`). Gerekçe K1 ve yaklaşım 1.
  Y6-6'nın kilit ekranı da bu sayfaya oturabilir (bu kartın işi değil).
- **G2 — Durum yoklanır, itilmez.** Kapı sayfası `window.ilkadim.acilisDurumu()` köprüsünü 250 ms'de bir çağırır.
  Ana süreçten sayfaya olay itmek preload'a dinleyici arayüzü ister; yoklama sayfa yenilense de çalışır.
- **G3 — İlk kurulum köprüden geçer; iş kuralı SQL'de kalır.** Ana süreç `create_organization_with_setup` işlevini
  PostgREST üzerinden (`127.0.0.1`, JSON gövde) çağırır. Kullanıcı girdisi hiçbir SQL metnine yazılmaz.
- **G4 — Tek kullanıcı satırı ilk kurulum sırasında yaratılır.** `auth.users` boşsa bir satır eklenir: e-posta YOK,
  `raw_user_meta_data.full_name` = `ANA_MESAJLAR.yoneticiAdi` ("Yönetici"). Bir satır varsa (yarım kalmış deneme) o
  kullanılır; birden çok satır hatadır. Ad metni SQL'e base64 ile gömülür (Windows kod sayfası tuzağı). `admin`
  üyeliği yaratan yol YAZILMAZ (K-Y5-7).
- **G5 — Oturum yöneticisi yenilenebilir olur.** Ağ geçidine verilen yönetici, arka ucun içinde tuttuğu etkin
  yöneticiye yönlendiren bir vekildir; ilk kurulum başarıyla bitince `sahibiOku` yeniden çağrılır ve etkin yönetici
  değişir. Y6-4 G6 ("oturum yalnız `owner` üyeliğinin kullanıcısına") değişmez.
- **G6 — Pencere arka uçtan önce açılır; köprüler pencereden önce bağlanır.** `baglanti` köprüsü arka uç hazır olana
  dek `null` verir. Oturum kuralları ve şema işleyicisi API kökenini dizi olarak değil okuyucu işlev olarak alır
  (kapı sayfası yüklenirken köken listesi boştur — kapı sayfası ağ isteği yapmaz).
- **G7 — Arka uç açılış hatasında davranış değişmez:** Türkçe kutu ya da `DUMAN_ARKA_UC_HATASI`, çıkış 5. Kapı
  sayfasında ayrı bir "arka uç hatası" durumu YOKTUR.
- **G8 — Kurulum sürerken pencere kapatılırsa kurulum İPTAL EDİLMEZ.** Ana süreç arka ucun açılışının bitmesini
  bekler (sınır `ILK_KURULUM_KAPANIS_SINIRI_MS = 90_000`), sonra düzgün durdurur ve çıkar. İptal yolu (her migration
  arasında bayrak) yarım durum üretir ve bu koşuda gereksizdir; süreç en çok ≈ 30 sn görünmeden çalışır (açık kalem).
- **G9 — `--duman` anlamı:** `DUMAN_OK` ancak arka uç hazır olduktan (durum `aciliyor` DEĞİL) ve ilk sayfa
  yüklendikten sonra yazılır.
- **G10 — İlerleme yüzdesi ölçüme dayanır (K2, K3):** `kume` → 5 · `sunucu` → 20 · `taklit` → 22 · `goc` →
  25 + 70 × tamamlanan / toplam (toplam 0 ise 95) · `tohum` → 95 · `bitti` → 97 · arka uç hazır → 100. Yüzde yalnız
  artar. Kurulu kökte çubuk 2 – 3 sn içinde dolar; ayrı "belirsiz" kip yazılmaz.
- **G11 — Veri kökü kuralı (güvenlik girdisi 2).** Güvenilir kimlikler: geçerli Windows kullanıcısı, Administrators
  (`S-1-5-32-544`), SYSTEM (`S-1-5-18`). Hedef biçim: devralma kapalı + tam üç izin satırı (üç kimlik, tam denetim,
  alt klasör ve dosyalara geçer). Karar tablosu A1'dedir. Okuma `powershell.exe` ile kimlik + SDDL (yerelleştirilmiş
  grup adlarına bağlı kalmamak için; ≈ 0,2 sn, her açılışta), yazma işçinin seçtiği Windows aracıyla; ölçüt sonuçtur.
- **G12 — `initdb` parola dosyası yerinde kalır** (`<veriKoku>\calisma`). Kök izinleri sıkılaşınca dosyayı yalnız
  üç güvenilir kimlik okuyabilir. Güvenlik girdisindeki "yalnız geçerli kullanıcı" ifadesi böyle yorumlandı:
  Administrators ve SYSTEM bilgisayarın tamamına zaten hâkimdir; dosya 5 sn yaşar. İtiraz edilirse dosyaya ayrıca
  kullanıcıya özel izin yazılır (P1'e bir satır).
- **G13 — JWT ayarı (güvenlik girdisi 1):** `app.settings.jwt_secret` satırı ve `JWT_GIZLI` yer tutucusu kalkar;
  `app.settings.jwt_exp` satırı kalır (sır değil). Daha önce kurulmuş köklerde ayarı silen geri dönük temizlik
  YAZILMAZ: gerçek kurulum yok, e2e şablonları her koşuda yeniden kurulur.
- **G14 — e2e şablonları:** `bos` = "kurulu, sahipsiz kök" olarak kalır ama ilk ekranı artık sihirbazdır; giriş
  ekranına dayanan Y6-3 testleri `app://ilkadim/login` adresine AÇIKÇA gider (giriş ekranının sökümü Y7). Gerçek
  boş kökten (kurulumsuz) açılış yalnız `ilk-acilis.spec.ts`in iki testinde ve kapatma testinde koşar (her biri ≈ 35 sn).
- **G15 — Sihirbaz var olan iki adımdır** (okul bilgileri; eğitim yılı + ilk sınıflar) ve var olan bileşenlerle
  kurulur; `ONBOARDING_METIN` metinleri değişmez. Tasarım §8'deki "parola + kurtarma anahtarı → yedek klasörü"
  adımları Y6-6 ve Y7'dedir.
- **G16 — Ana süreç girdiyi kendisi doğrular** (arayüze güvenilmez): biçim ve sınırlar elle (masaüstünde `zod`
  yok, yeni paket yok); bilinen alanlardan yeni nesne kurulur, bilinmeyen alan geçmez. İş kuralı yine SQL'dedir.
- **G17 — Çıkış kodu 6 = veri kökü hatası** (3 veri kökü yok, 4 arayüz yok, 5 arka uç; değişmez).
- **G18 — Aşama planından sapmalar:** (i) üç paket yerine DÖRT paket, iki evre (ana süreç ve uçtan uca testler ayrı
  pakete alındı — Y6-4'ün düzeni); (ii) "yerel kurulum yolu" arayüz paketinden arka uç paketine taşındı (P2,
  `high`), arayüz paketi `medium`e indi; (iii) P3 `apps/web` içinde `npm run build` koşabilir (kapı sayfasının
  paket içeriği ancak derlemeyle ölçülür; Evre A'da masaüstü e2e koşmaz).

## Arayüzler (paketler arası sözleşme; imzalar bağlayıcı)

**A1 — Veri kökü (P1):** `apps/desktop/src/cekirdek/veri-koku.ts` (Electron ithal ETMEZ; eşzamanlı çalışır)

```ts
export interface GuvenlikTanimi {
  sahip: string;                 // tam SID; BA / SY takma adları tam SID'e çevrilmiş
  devralmaKapali: boolean;       // SDDL D: bayraklarında P
  satirlar: Array<{ tur: string; bayraklar: string; haklar: string; kimlik: string }>;
}
export function sddlCoz(sddl: string): GuvenlikTanimi;                    // saf; çözülemeyen metin hata fırlatır
export function kokKarari(girdi: { tanim: GuvenlikTanimi; kullaniciSid: string; bosMu: boolean }):
  { karar: 'uygun' | 'uygula' | 'reddet'; neden?: 'sahip' | 'izin' };     // saf
export class VeriKokuGuvenlikHatasi extends Error { readonly tur: 'guvenilmez' | 'izin-uygulanamadi' | 'okunamadi' }
// Ad koşu içinde düzeltildi (2026-12-10): `yollar.ts` zaten `VeriKokuHatasi` dışa aktarıyor. Kartın aşağısında
// "VeriKokuHatasi" geçen her yerde bu sınıf kastedilir.
export function veriKokunuHazirla(veriKoku: string): { olusturuldu: boolean; izinUygulandi: boolean };
```

| Kökün durumu | Karar |
|---|---|
| Klasör yok | yaratılır → hedef biçim uygulanır → yeniden okunup doğrulanır → klasör boş değilse `guvenilmez` |
| Var, boş, sahibi güvenilir | hedef biçim uygulanır (yabancı satırlar dahil hepsi kalkar) → doğrulanır → hâlâ boş değilse `guvenilmez` |
| Var, dolu, sahibi güvenilir, BÜTÜN satırlar izin türünde (`A`) ve güvenilir kimliğe ait | hedef biçimdeyse `uygun` (yazma yok); değilse uygulanır ve doğrulanır |
| Sahibi güvenilir değil (boş ya da dolu) | `guvenilmez` (`neden: 'sahip'`) |
| Dolu ve en az bir satır yabancı kimliğe ait ya da izin türünde değil | `guvenilmez` (`neden: 'izin'`) |

- Uygulamadan sonra okunan tanım hedef biçimde değilse `izin-uygulanamadi`; okuma aracı çalışmazsa `okunamadi`.
- Klasör yolu hiçbir komut METNİNE gömülmez (argüman ya da çocuk sürecin ortam değişkeniyle geçer); çocuk süreç
  kabuk üzerinden başlatılmaz. Hata mesajına yol ve kimlik yazılmaz.

**A2 — Taklit (P1):** `yerTutuculariDoldur(metin, { AUTHENTICATOR_PAROLA })` — `JWT_GIZLI` tipten, `goc.ts`teki
`degerler` nesnesinden ve `taklit/01-semalar.sql`den kalkar. `VeritabaniSirlari.jwtGizlisi` DURUR (PostgREST ve ağ
geçidi kullanır).

**A3 — İlerleme (P2; saf):** `apps/desktop/src/cekirdek/acilis-ilerleme.ts`

```ts
export function ilerlemeYuzdesi(onceki: number, olay: GocOlayi): number; // G10 tablosu; sonuç >= onceki, 0 – 97
```

**A4 — İlk kurulum (P2):** `apps/desktop/src/cekirdek/ilk-kurulum.ts` (Electron ithal ETMEZ)

```ts
export interface IlkKurulumGirdisi {
  organization: { name: string; city: string; phone?: string; address?: string };
  academicYear: string;
  classes: Array<{ name: string; ageGroup?: string; capacity?: number }>;
}
export type IlkKurulumSonucu =
  | { tamam: true }
  | { tamam: false; hata: 'gecersiz-girdi' | 'zaten-kurulu' | 'bilinmeyen' };
export function girdiyiDogrula(ham: unknown): IlkKurulumGirdisi | null;        // saf (G16)
export function kurulumYuku(girdi: IlkKurulumGirdisi): Record<string, unknown>; // saf; SQL işlevinin `p` nesnesi
export function ilkKurulumuYap(girdi: {
  ham: unknown;
  psql: PostgresDenetcisi['psql'];
  postgrestPortu: number;
  jwtGizlisi: string;
  yoneticiAdi: string;
  gunluk: Gunluk;
  istek?: typeof fetch;
}): Promise<IlkKurulumSonucu>;
```

- `girdiyiDogrula` sınırları: `name` 3 – 200, `city` 2 – 100, `phone` en çok 50, `address` en çok 500 karakter
  (kırpılmış); `classes` en çok 50 öğe, `name` 1 – 100, `ageGroup` en çok 50, `capacity` 1 – 1000 tam sayı;
  `academicYear` sınıf varsa `^\d{4}-\d{4}$`, yoksa boş da olabilir. Aksi `null`.
- `kurulumYuku`, `apps/web/src/features/onboarding/api.ts`teki `toRequestBody` ile AYNI nesneyi üretir: `name`,
  `city`, doluysa `phone` ve `address`, `academic_year`, `classes: [{ name, age_group, capacity }]`.
- Sıra: doğrula (`null` → `gecersiz-girdi`) → `sahibiOku` (sahip varsa `zaten-kurulu`, veritabanına yazılmaz) →
  kullanıcı satırı (G4) → o kullanıcı için `oturumYoneticisi(...).oturumAl()` ile erişim belirteci →
  `POST http://127.0.0.1:<postgrestPortu>/rpc/create_organization_with_setup`, gövde `{ p: kurulumYuku(girdi) }` →
  yanıt: başarı `{ tamam: true }`; hata iletisi `gecersiz_girdi` → `gecersiz-girdi`, `zaten_uye` → `zaten-kurulu`,
  gerisi (ağ hatası dahil) → `bilinmeyen`.
- Günlük olayları: `ilk-kurulum-basladi`, `ilk-kurulum-tamam` (süre), `ilk-kurulum-hatasi` (tür). Okul adı, şehir,
  telefon, adres, sınıf adı ve belirteç günlüğe yazılmaz.

**A5 — Arka uç (P2):** `apps/desktop/src/cekirdek/arka-uc.ts`

```ts
export interface ArkaUc {
  readonly baglanti: { adres: string; anonAnahtar: string };
  readonly kurulum: GocSonucu['kurulum'];
  oturumAl(): Oturum | null;
  kurulumGerekliMi(): boolean;                         // sahip üyeliği yokken true
  ilkKurulum(ham: unknown): Promise<IlkKurulumSonucu>; // tek uçuş; başarıda oturum yöneticisi yenilenir (G5)
  durdur(): Promise<void>;
}
export function arkaUcuBaslat(girdi: {
  yollar: Yollar; depo: GuvenliDepo; anahtarKaliciMi: () => boolean; gunluk: Gunluk;
  efDizini: string; izinliKoken: string; yoneticiAdi: string;
  tohumDosyasi?: string; ilerleme?: (olay: GocOlayi) => void;
}): Promise<ArkaUc>;
```

- "Tek uçuş": aynı anda yalnız bir kurulum koşar; ikinci çağrı ilkinin bitmesini bekler ve sonra kendi sırasını
  koşar (ilki başardıysa doğal sonucu `zaten-kurulu`dur).
- `ilkKurulum` `tamam` ya da `zaten-kurulu` döndüğünde `kurulumGerekliMi()` `false`, `oturumAl()` sahibin oturumudur.
- `durdur()` çağrıldıktan sonra `ilkKurulum` `bilinmeyen` döner. Başlatma sırası ve hata davranışı Y6-4 A9'daki
  gibi kalır.

**A6 — Köprü sözleşmesi (P3):**

```ts
// packages/shared/src/masaustu-kopru.d.ts — eklenenler
export type AcilisDurumu =
  | { asama: 'aciliyor'; ilkKurulum: boolean; yuzde: number } // yuzde 0 – 100 tam sayı
  | { asama: 'kurulum-gerekli' }
  | { asama: 'hazir' };
export interface IlkKurulumGirdisi { /* A4 ile AYNI alanlar */ }
export type IlkKurulumSonucu = /* A4 ile AYNI birleşim */;
export interface IlkadimKoprusu {
  // surum, baglanti, oturumAl, pdfKaydet değişmez
  acilisDurumu(): Promise<AcilisDurumu>;
  ilkKurulum(girdi: IlkKurulumGirdisi): Promise<IlkKurulumSonucu>;
}

// apps/desktop/src/ana/kopru-kanallari.ts — eklenenler (ikisi de invoke)
acilisDurumu: 'ilkadim:acilis-durumu',
ilkKurulum: 'ilkadim:ilk-kurulum',
```

Tipler P2'de ve P3'te yapısal olarak aynı yazılır (Y6-4'teki `Oturum` / `MasaustuOturumu` emsali); uyumu P4'ün
`kopruler/acilis.ts` dosyası derlenirken `tsc` ölçer.

**A7 — Kapı sayfası (P3):**

```ts
// apps/web/src/features/masaustu/acilis-kapisi.tsx
export function AcilisKapisi(props: {
  kopru: IlkadimKoprusu | null;
  hazirOlunca?: () => void;          // varsayılan: window.location.replace('/')
  yoklamaAraligiMs?: number;         // varsayılan 250
}): ReactElement;
// apps/web/src/features/masaustu/ilerleme-ekrani.tsx
export function IlerlemeEkrani(props: { yuzde: number; ilkKurulum: boolean }): ReactElement;
// apps/web/src/features/masaustu/kurulum-sihirbazi.tsx
export function KurulumSihirbazi(props: {
  onGonder: (girdi: IlkKurulumGirdisi) => Promise<IlkKurulumSonucu>;
  onBitti: () => void;
}): ReactElement;
```

- `acilis.html`: `index.html`in sade kopyası (`lang="tr"`, karakter kümesi, görünüm alanı, `theme-color`, başlık
  "İLK ADIM", simgeler, `/theme-init.js`, `#root`, `/src/acilis.tsx`); paylaşım (og) ve açıklama etiketleri yok.
- `src/acilis.tsx`: yazı tipleri, `styles/app.css`, `zod` Türkçe yerel ayarı, `<AcilisKapisi kopru={window.ilkadim
  ?? null} />`. Kapı sayfasının ithal ağacında `lib/supabase`, `react-router`, `@tanstack/react-query`,
  `providers`, `hooks/use-session`, `hooks/use-organization` YOKTUR.
- Davranış: köprü `null` (tarayıcı) → hemen `hazirOlunca`. `aciliyor` → `IlerlemeEkrani` (`components/ui`
  `IlerlemeCubugu`; `role="progressbar"`, `aria-valuenow` = yüzde). `kurulum-gerekli` → `KurulumSihirbazi`; yoklama
  durur. `hazir` → `hazirOlunca` bir kez. `acilisDurumu()` reddederse hata durumu (`EmptyState` + "Tekrar dene";
  düğme yoklamayı yeniden başlatır).
- Sihirbaz: `Stepper` + `OrganizationStep` + `ClassesStep`; ikinci adımın gönderimi `onGonder`i çağırır (çağrı
  sürerken düğme kilitli). `tamam` → `SuccessStep`, düğmesi `onBitti`. `zaten-kurulu` → `onBitti`. `gecersiz-girdi`
  ve `bilinmeyen` → form açık kalır, hata metni gösterilir (`role="alert"`). Sayfada tema düğmesi vardır
  (`PublicTemaDugmesi`).
- Ekran durumları: yükleniyor = ilerleme ekranı; hata = durum okunamadı; "boş" durumu YOKTUR (liste ekranı değil).
- Metinler `apps/web/src/features/masaustu/messages.ts` içinde `MASAUSTU_METIN` (birebir; işçi daha iyi bir ifade
  önerirse raporunda önerir, kendisi değiştirmez):

| Anahtar | Metin |
|---|---|
| `acilis.ilkKurulumBaslik` | İlk kurulum yapılıyor |
| `acilis.ilkKurulumAciklama` | Uygulama ilk kullanım için hazırlanıyor. Bu işlem bir iki dakika sürebilir ve yalnız ilk açılışta yapılır. Lütfen pencereyi kapatmayın. |
| `acilis.aciliyorBaslik` | Açılıyor |
| `acilis.aciliyorAciklama` | Verileriniz hazırlanıyor. |
| `acilis.ilerlemeEtiketi` | Açılış ilerlemesi |
| `acilis.hataBaslik` | Uygulama durumu okunamadı |
| `acilis.hataAciklama` | Uygulamayı kapatıp yeniden açın. Sorun sürerse bilgisayarı yeniden başlatın. |
| `acilis.tekrarDene` | Tekrar dene |
| `kurulum.karsilama` | Hoş geldiniz. Başlamak için okulunuzun bilgilerini girin. |
| `kurulum.hataBilinmeyen` | Okul kurulamadı. Lütfen tekrar deneyin. |

  `gecersiz-girdi` için var olan `ONBOARDING_METIN.hata.gecersizGirdi` kullanılır.

**A8 — Ana süreç (P4):**

```ts
// src/ana/uygulama-semasi.ts
export function semaIsleyicisiniKur(girdi: { webDizini: string; apiKokenleri: () => readonly string[] }): void;
// src/ana/oturum-kurallari.ts
export function oturumKurallariniKur(girdi: { gunluk: Gunluk; apiKokenleri: () => readonly string[] }): void;
// src/ana/kopruler/baglanti.ts
export function baglantiKoprusunuBagla(baglam: {
  gunluk: Gunluk; baglantiAl: () => MasaustuBaglantisi | null; oturumAl: () => MasaustuOturumu | null;
}): void;
// src/ana/kopruler/acilis.ts (yeni)
export function acilisKoprusunuBagla(baglam: {
  gunluk: Gunluk; acilisDurumu: () => AcilisDurumu; ilkKurulum: (ham: unknown) => Promise<IlkKurulumSonucu>;
}): void;
// src/ana/kopruler/bagla.ts — kopruleriBagla beş alanı birlikte alır (gunluk, baglantiAl, oturumAl, acilisDurumu, ilkKurulum)
```

- Yeni iki kanalda da gönderen `gonderenUygunMu` ile denetlenir: uygun değilse `acilisDurumu` çağrısı reddedilir,
  `ilkKurulum` `{ tamam: false, hata: 'bilinmeyen' }` döner; günlüğe `reddedildi` düşer.

**`giris.ts` sırası (bağlayıcı):**

1. `yollariBul()` (bugünkü gibi; veri kökü yoksa çıkış 3).
2. `veriKokunuHazirla(yollar.veriKoku)`. `VeriKokuHatasi` → `--duman` ise stderr'e `DUMAN_VERI_KOKU_HATASI <tur>`,
   değilse `dialog.showErrorBox` (`guvenilmez` → `hata.veriKokuGuvenilmez`, gerisi → `hata.veriKokuIzin`) →
   `app.exit(6)`. Bu adımdan ÖNCE veri köküne hiçbir şey yazılmaz.
3. `userData`, şema kaydı, tek örnek kilidi (bugünkü gibi).
4. `ready`: günlük, hata yakalama, başlangıç denetimi (`acilis.html` de aranır; yoksa çıkış 4).
5. Açılış durumu (ana süreçte tek nesne): `aciliyor`, `ilkKurulum = kurulum işareti dosyası YOK`, `yuzde = 0`.
6. Oturum kuralları, şema işleyicisi (köken okuyucusuyla) ve köprüler bağlanır.
7. Pencere açılır: `loadURL('app://ilkadim/acilis.html')`.
8. `arkaUcuBaslat({ …, yoneticiAdi: ANA_MESAJLAR.yoneticiAdi, ilerleme })` — her olayda `yuzde =
   ilerlemeYuzdesi(yuzde, olay)`. Başarı: durum `kurulumGerekliMi()` ise `kurulum-gerekli`, değilse `hazir`. Hata: G7.
9. `ilkKurulum` köprüsü `arkaUc.ilkKurulum(ham)` çağırır; sonuç `tamam` ya da `zaten-kurulu` ise durum `hazir` olur.
   Arka uç hazır değilken gelen çağrı `bilinmeyen` döner.
10. Kapanış: arka uç hâlâ açılıyorsa G8; değilse bugünkü sıra ve `KAPANIS_SINIRI_MS`.

**`ANA_MESAJLAR`a eklenenler (birebir):**

| Anahtar | Metin |
|---|---|
| `yoneticiAdi` | Yönetici |
| `hata.veriKokuGuvenilmez` | Uygulamanın veri klasörüne bu bilgisayardaki başka kullanıcılar da erişebiliyor. Verilerinizi korumak için uygulama açılmadı. |
| `hata.veriKokuIzin` | Veri klasörünün erişim izinleri ayarlanamadı. Bilgisayarı yeniden başlatıp uygulamayı tekrar açın. |

**A9 — Test altyapısı (P4):**

- `tests/e2e/yardimci/sablon.ts`: `bos` şablon kurulurken beklenen ilk ekran sihirbazdır (`app://ilkadim/acilis.html`,
  "Okulunu Kur" başlığı); `tohumlu` bugünkü gibi panel. Şablon kökleri kurulduktan sonra hedef izin biçimindedir.
- `tests/e2e/yardimci/uygulama.ts`: `uygulamayiAc` imzası değişmez. Yeni dışa aktarılanlar:
  `sihirbaziDoldur(sayfa, girdi?)` (iki adımı doldurur, "Okulu Kur"a basar, başarı ekranından panele geçer) ve
  `kokIzinleri(veriKoku)` (kökün SDDL metni).
- `tests/e2e/yardimci/tur.ts` (yeni): `panel.spec.ts`teki tur sabitleri ve tur gövdesi buraya TAŞINIR
  (`TUR_ADRESLERI`, `TUR_ADRES_SAYISI = 29`, `BEKLENEN_YONLENDIRMELER`, `turuKos(sayfa, veriKoku)`); `panel.spec.ts`
  ve `ilk-acilis.spec.ts` aynı işlevi çağırır. İddialar değişmez.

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
- `supabase/` ve `spike/` ağaçları yalnız OKUNUR. İşlev gövdeleri migration metninden değil katalogdan okunur.
- Önce test: her davranış için test önce KIRMIZI görülür, sonra geçirilir; raporda kırmızı çıktının özeti yer alır.
- Arayüzde ya da iletişim kutusunda görünen her metin `ANA_MESAJLAR`dan (arayüzde mesaj eşlemesinden) gelir. Yoruma
  satır numarası yazılmaz (simge adı yazılır).
- Gizlilik kuralı ÜRÜNÜN günlük dosyası ve hata mesajları içindir: sır, belirteç, anahtar, e-posta adresi, okul
  bilgisi ve dosya adı oraya yazılmaz. Senin raporun eksiksiz olur; yalnız sır ve belirteç DEĞERLERİNİ rapora da
  yazma (adını yaz).
- Windows izinlerini yalnız kendi yarattığın geçici klasörlerde değiştir (`os.tmpdir()` altında); `C:\ProgramData`
  altına hiçbir şey yazma, başka klasörün izinlerine dokunma, yönetici yetkisi isteme.
- Başlattığın her süreci kapat; koşu sonunda `tasklist` ile `electron.exe`, `postgres.exe` ve `postgrest.exe`
  kalmadığını göster (başka bir paketin o an koşan testine ait süreçleri öldürme; süreç numarasıyla ayırt et).
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve hedefli `npx vitest run <dosya>` koş. `tsc`
  başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Rapor: değişen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti · kırmızı görülen
  testler · karttan sapma (varsa, gerekçesiyle) · kapsam dışı bulgular.

## P1 — Güvenlik: veri kökü izinleri, JWT ayarının sökümü, sır taraması (Opus 5.5, efor `high`; Evre A)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/cekirdek/veri-koku.ts` | yeni | A1 |
| `apps/desktop/tests/veri-koku.test.ts` | yeni | A1 testleri (saf + gerçek geçici klasör) |
| `apps/desktop/taklit/01-semalar.sql` | değişir | `app.settings.jwt_secret` satırı kalkar (G13) |
| `apps/desktop/src/cekirdek/taklit.ts` · `apps/desktop/src/cekirdek/goc.ts` | değişir | A2 (`JWT_GIZLI` kalkar; başka satır değişmez) |
| `apps/desktop/tests/taklit.test.ts` | değişir | A2 |
| `apps/desktop/arac/parite.ts` | değişir | yalnız bayatlayan yorum ("JWT gizlisi orada") düzeltilir |
| `apps/desktop/tests/sir-taramasi.test.ts` | yeni | bilinen sırlarla kurulum → PostgREST başlat → durdur → kökte sır araması |

`src/ana/giris.ts` bu paketin DEĞİLDİR (P4 bağlar).

**Kabul ölçütleri** (komutlar `apps/desktop` içinde):

| # | Komut | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/veri-koku.test.ts` (saf bölüm) | geçer; `sddlCoz`: K4'teki iki biçim (devralınmış ve `PAI`) doğru çözülür, `BA` / `SY` takma adı ile tam SID aynı kimliğe çıkar, `S:` bölümü taşıyan metin çözülür, bozuk metin hata fırlatır · `kokKarari`: A1 tablosunun beş satırı ayrı ayrı; ek olarak ret türünde (`D`) satır → `reddet`, sahibi Administrators → güvenilir, sahibi başka kullanıcı → `reddet` (`sahip`), `Users` (`S-1-5-32-545`) satırı taşıyan dolu kök → `reddet` (`izin`), aynı satırı taşıyan boş kök → `uygula` |
| 2 | aynı dosya (gerçek klasör bölümü; `os.tmpdir()` altında) | olmayan yol: klasör yaratılır, dönen `{ olusturuldu: true, izinUygulandi: true }`, okunan tanım hedef biçimde (devralma kapalı, tam üç satır) · var olan dolu ve devralınmış üç güvenilir satırlı kök: hedef biçime getirilir, içindeki dosya durur · ikinci çağrı `izinUygulandi: false` (yazma yok) · boş köke `Users` için açık okuma izni eklenmişken çağrı: sonuçta `Users` satırı YOK · dolu köke aynı izin eklenmişken çağrı: `VeriKokuHatasi` `tur: 'guvenilmez'` ve kökün izin listesi DEĞİŞMEMİŞ · hazırlanan kökte yaratılan `calisma` alt klasörü ve içine yazılan dosya yalnız üç güvenilir kimliğin satırını taşır (G12) · boşluk ve kesme işareti içeren klasör adı çalışır · hata iletisinde klasör yolu geçmez |
| 3 | `grep -rn "JWT_GIZLI\|app.settings.jwt_secret" src taklit arac` | 0 satır |
| 4 | `npx vitest run tests/taklit.test.ts tests/taklit-uret.test.ts tests/goc.test.ts tests/goc-kurtarma.test.ts` | geçer; `taklit.test.ts`te yeni iddia: doldurulmuş `01-semalar.sql` metninde `jwt_secret` geçmez ve doldurulmamış yer tutucu kalmaz |
| 5 | `npx vitest run tests/sir-taramasi.test.ts` | ÖNCE KIRMIZI (satır kaldırılmadan: JWT gizlisi en az bir dosyada bulunur; raporda dosyanın kök içindeki göreli yolu), SONRA yeşil: `postgresParolasi`, `authenticatorParolasi`, `jwtGizlisi` değerleri kökteki 0 dosyada (`metinGecenDosyalar`, utf8 + utf16le) · taranan dosya sayısı 0'dan büyük (kör tarama sigortası) · süreçler durmuş, `postmaster.pid` yok |
| 6 | `npx vitest run tests/goc-tam.test.ts` | geçer; 291 / 291 migration |
| 7 | `node arac/parite.ts` (yerel Supabase yığını açık; yalnız okur) | son satır `PARITE_OK kume=0 govde=0 bilinenDisi=0` |
| 8 | `npm run typecheck` · `npm run lint` | 0 hata (başka paketin yarım dosyasından gelen hata ayrı raporlanır) |
| 9 | `git status --short` içinde bu paketin satırları | yalnız yukarıdaki sekiz dosya |
| 10 | `tasklist //FI "IMAGENAME eq postgres.exe"` · `postgrest.exe` | bu paketin açtığı süreç yok; `os.tmpdir()` altında bu paketin bıraktığı klasör yok |

## P2 — Arka uç: ilk kurulum, ilerleme, yenilenen oturum (Opus 5.5, efor `high`; Evre A)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/cekirdek/acilis-ilerleme.ts` · `apps/desktop/tests/acilis-ilerleme.test.ts` | yeni | A3 |
| `apps/desktop/src/cekirdek/ilk-kurulum.ts` · `apps/desktop/tests/ilk-kurulum.test.ts` | yeni | A4 |
| `apps/desktop/src/cekirdek/arka-uc.ts` · `apps/desktop/tests/arka-uc.test.ts` | değişir | A5 |

`src/cekirdek/goc.ts`, `src/cekirdek/gecit/oturum.ts` ve `src/ana/` bu paketin DEĞİLDİR. `arka-uc.test.ts`teki
var olan çağrılara yalnız yeni zorunlu alan (`yoneticiAdi`) eklenir; var olan iddialar değişmez.

**Kabul ölçütleri** (komutlar `apps/desktop` içinde):

| # | Komut | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/acilis-ilerleme.test.ts` | geçer; G10 tablosunun her satırı · `goc` 0 / 291 → 25, 291 / 291 → 95, 146 / 291 → 60 · `goc` 0 / 0 → 95 · K3'teki yeni kurulum olay dizisi baştan sona işlenince değerler hiç azalmaz ve son değer 97 · önceki 60 iken gelen `kume` olayı 60 döndürür |
| 2 | `npx vitest run tests/ilk-kurulum.test.ts` (saf bölüm) | geçer; `girdiyiDogrula`: geçerli örnek aynen döner · bilinmeyen alan sonuçta YOK · her sınırın bir üstü ve bir altı (ad 2 ve 3 karakter, 51 sınıf, kapasite 0 ve 1001, kesirli kapasite) · sınıf varken bozuk eğitim yılı `null`, sınıf yokken boş eğitim yılı geçerli · dize olmayan alan, `null`, dizi olmayan `classes` → `null` · `kurulumYuku`: örnek girdinin çıktısı `toRequestBody`nin ürettiği nesneyle alan alan aynı (boş telefon ve adres anahtarı YOK) |
| 3 | aynı dosya (gerçek veritabanı; tohumsuz geçici kök) | boş kökte `ilkKurulumuYap` → `{ tamam: true }`; ardından `psql` ile: `auth.users` 1 satır ve `email` boş · `profiles.full_name` = verilen `yoneticiAdi` (Türkçe harf bozulmadan) · `organizations` 1 · `organization_members` 1 ve rolü `owner`, `admin` 0 · sınıf sayısı girilen kadar · `user_legal_acceptances` 0 · ikinci çağrı `zaten-kurulu`, sayılar aynı · okul adı `O'Brien "Çiçek"; drop table organizations;--` iken kayıt başarılı ve ad veritabanında BİREBİR bu metin · `istek` ilk çağrıda ağ hatası fırlatırsa sonuç `bilinmeyen` ve `auth.users` 1, `organizations` 0; ikinci çağrı başarılı ve `auth.users` hâlâ 1 · `auth.users`ta iki satır varken (test ekler) sonuç `bilinmeyen`, okul yaratılmaz · geçersiz girdi `gecersiz-girdi`, veritabanına yazılmaz (`auth.users` 0) · işlevin `gecersiz_girdi` hatası (şehir yalnız boşluk; `girdiyiDogrula` atlatılarak) `gecersiz-girdi`ye eşlenir |
| 4 | `npx vitest run tests/arka-uc.test.ts` | geçer; var olan testler duruyor; yeniler: tohumsuz kökte `kurulumGerekliMi()` `true`, `oturumAl()` `null` → `ilkKurulum(geçerli)` `{ tamam: true }` → `kurulumGerekliMi()` `false`, `oturumAl()` dolu ve bu oturumla ağ geçidi üzerinden `supabase-js` okul satırını okur (1 satır, adı girilen ad) · aynı anda başlatılan iki `ilkKurulum` çağrısı: biri `tamam`, öbürü `zaten-kurulu`, `organizations` 1 · tohumlu kökte `kurulumGerekliMi()` `false`, `ilkKurulum` `zaten-kurulu` · `durdur()` sonrası `ilkKurulum` `bilinmeyen` · yeniden başlatılan arka uçta `kurulumGerekliMi()` `false` ve AYNI kullanıcı · günlük dosyasında okul adı, şehir ve `eyJ` geçmez; `ilk-kurulum-tamam` olayı var |
| 5 | `npx vitest run tests/gecit-oturum.test.ts tests/gecit.test.ts` | geçer (bu paket o dosyalara dokunmadı; yenilenen yönetici ağ geçidini bozmadı) |
| 6 | `npm run typecheck` · `npm run lint` | 0 hata (başka paketin yarım dosyasından gelen hata ayrı raporlanır) |
| 7 | `git status --short` içinde bu paketin satırları | yalnız yukarıdaki altı dosya |
| 8 | `tasklist //FI "IMAGENAME eq postgres.exe"` · `postgrest.exe` | bu paketin açtığı süreç yok |

## P3 — Kapı sayfası, sihirbaz, köprü sözleşmesi (Opus 5.5, efor `medium`; Evre A; `frontend-design` becerisi devrede)

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `packages/shared/src/masaustu-kopru.d.ts` | değişir | A6 |
| `apps/desktop/src/ana/kopru-kanallari.ts` · `apps/desktop/src/onyukleme/onyukleme.cts` | değişir | A6 (iki yeni kanal, iki yeni köprü işlevi) |
| `apps/web/acilis.html` · `apps/web/src/acilis.tsx` | yeni | A7 |
| `apps/web/vite.config.ts` | değişir | yalnız ikinci HTML girişi (`build.rolldownOptions.input`); test ayarları değişmez |
| `apps/web/src/features/masaustu/acilis-kapisi.tsx` · `ilerleme-ekrani.tsx` · `kurulum-sihirbazi.tsx` · `messages.ts` | yeni | A7 |
| `apps/web/tests/features/masaustu/acilis-kapisi.test.tsx` · `kurulum-sihirbazi.test.tsx` | yeni | A7 testleri |
| `apps/web/src/routes/dev/showcase/acilis-section.tsx` | yeni | vitrin: ilerleme (0, 42, 100; ilk kurulum ve açılış), sihirbaz, hata durumu |
| `apps/web/src/routes/dev/showcase.tsx` | değişir | yalnız yeni bölümün kaydı |
| `apps/web/src/routes/giris-sonrasi-kapi.tsx` · `apps/web/tests/routes/giris-sonrasi-kapi.test.tsx` | değişir | K-Y6-15 (a): köprü varken onay sorgusu koşmaz, içerik gösterilir. **(b) seçilirse bu satır listeden DÜŞER** |
| `apps/web/tests/lib/masaustu.test.ts` · `apps/web/tests/lib/supabase.test.ts` | değişir | YALNIZ sahte köprü nesnesine iki yeni işlev (tip uyumu) gerekiyorsa; iddia değişmez |

`ONBOARDING_METIN`, `features/onboarding/` bileşenleri, `routes/onboarding.tsx`, `lib/supabase.ts`, `lib/masaustu.ts`
ve `components/ui/` DEĞİŞMEZ. Yeni `components/ui` bileşeni yazılmaz; ham `<button>` / `<input>`, ham renk ve
rastgele ölçü yok; iki temada da okunur. Bu paket `apps/web` içinde `npm run build` koşabilir (G18).

**Kabul ölçütleri:**

| # | Komut | Beklenen |
|---|---|---|
| 1 | `apps/web`: `npx vitest run tests/features/masaustu/acilis-kapisi.test.tsx` | geçer; köprü `null` → `hazirOlunca` 1 kez, köprü çağrılmaz · `aciliyor` (ilk kurulum, 42) → `progressbar` `aria-valuenow="42"` ve `ilkKurulumBaslik` metni; `ilkKurulum: false` → `aciliyorBaslik` · yoklama: sahte zamanlayıcıyla 250 ms'de bir çağrı; yüzde 42 → 60 ekrana yansır · `kurulum-gerekli` → sihirbaz başlığı görünür ve yoklama DURUR (sonraki 2 sn'de çağrı sayısı artmaz) · `hazir` → `hazirOlunca` tam 1 kez (iki yoklama aralığı sonra da 1) · `acilisDurumu` reddederse `hataBaslik` + "Tekrar dene"; düğme yoklamayı yeniden başlatır · bileşen sökülünce zamanlayıcı kalmaz |
| 2 | `apps/web`: `npx vitest run tests/features/masaustu/kurulum-sihirbazi.test.tsx` | geçer; iki adım doldurulup gönderilince `onGonder` 1 kez ve argümanı A4 biçiminde (okul adı, şehir, eğitim yılı, bir sınıf) · çağrı sürerken gönderim düğmesi devre dışı; ikinci tıklama `onGonder`i yeniden çağırmaz · `tamam` → başarı ekranı; düğmesi `onBitti` · `zaten-kurulu` → `onBitti` · `gecersiz-girdi` → `ONBOARDING_METIN.hata.gecersizGirdi` `role="alert"` içinde, form açık · `bilinmeyen` → `kurulum.hataBilinmeyen` · sınıfsız gönderim geçerli (`classes` boş dizi) · "Geri" ilk adımın değerlerini korur |
| 3 | `apps/web`: `npx vitest run tests/routes/giris-sonrasi-kapi.test.tsx` — yalnız (a) | geçer; eski testler duruyor; yeni: `window.ilkadim` varken onay sorgusu ÇAĞRILMAZ ve içerik gösterilir; köprü yokken davranış eski testlerdekiyle aynı |
| 4 | `apps/web`: `npx tsc --noEmit` · `npm run lint` · `npx vitest run` | 0 hata · 0 hata · tamamı geçer (399 dosya + yeni dosyalar; dosya ve test sayısı raporda) |
| 5 | `apps/web`: `npm run build`, sonra `dist/acilis.html`in yüklediği betik ve ön yükleme dosyalarında `grep -c "supabase"` | derleme başarılı; `dist/acilis.html` var; listedeki her dosyada 0 (dosya adları ve boyutları raporda) · `dist/index.html` var |
| 6 | `apps/web`: `npm run check:bundle` | geçer; ana girişin ölçülen boyutu ile derleme öncesi değer raporda (kapı sayfası ana girişi büyütmemeli) |
| 7 | `apps/desktop`: `npm run derle` sonrası `grep -c "require(" dist/onyukleme/onyukleme.cjs` | `1` |
| 8 | `apps/desktop`: `npx vitest run tests/ana-bekcisi.test.ts` | geçer (B4: preload'daki kanal dizeleri `KANALLAR` ile aynı küme — beş kanal) |
| 9 | `git diff --stat -- apps/web/src` + `git status --short apps/web packages` | yalnız yukarıdaki dosyalar |
| 10 | `tasklist //FI "IMAGENAME eq electron.exe"` | bu paketin açtığı süreç yok |

## P4 — Ana süreç ve uçtan uca (Opus 5.5, efor `high`; Evre B)

Evre A kabul edildikten ve lider `apps/web` içinde `npm run build`, `apps/desktop` içinde `npm run derle`
koştuktan sonra açılır.

**Dosyalar (tam liste):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/src/ana/giris.ts` | değişir | A8 sırası, G7, G8, G9, G17 |
| `apps/desktop/src/ana/uygulama-semasi.ts` · `apps/desktop/src/ana/oturum-kurallari.ts` | değişir | A8 (köken okuyucusu) |
| `apps/desktop/src/ana/kopruler/bagla.ts` · `apps/desktop/src/ana/kopruler/baglanti.ts` | değişir | A8 |
| `apps/desktop/src/ana/kopruler/acilis.ts` | yeni | A8 |
| `apps/desktop/src/mesajlar/ana.ts` · `apps/desktop/tests/mesajlar.test.ts` | değişir | üç yeni metin (birebir) |
| `apps/desktop/tests/e2e/yardimci/sablon.ts` · `apps/desktop/tests/e2e/yardimci/uygulama.ts` | değişir | A9 |
| `apps/desktop/tests/e2e/yardimci/tur.ts` | yeni | A9 (taşıma) |
| `apps/desktop/tests/e2e/altyapi.spec.ts` · `kabuk.spec.ts` · `kopruler.spec.ts` · `yasam-dongusu.spec.ts` | değişir | YALNIZ uyarlama: giriş ekranına açıkça gitme (G14), ilk ekran beklentisi; iddia silinmez |
| `apps/desktop/tests/e2e/panel.spec.ts` | değişir | tur `tur.ts`ten çağrılır; başka iddia değişmez |
| `apps/desktop/tests/e2e/ilk-acilis.spec.ts` | yeni | aşağıdaki E1 – E10 |

`src/cekirdek/`, `src/onyukleme/`, `kopru-kanallari.ts`, `apps/web/` ve `packages/` bu paketin DEĞİLDİR.
`tests/ana-bekcisi.test.ts` ve `tests/sigorta-bekcisi.test.ts` kuralları gevşetilmez; bekçi düşerse işçi durur ve sorar.

**`ilk-acilis.spec.ts` testleri:**

| # | Test | İddialar |
|---|---|---|
| E1 | Boş kökten ilk açılış (şablonsuz, argümansız) | ilk pencerenin adresi `app://ilkadim/acilis.html` · ilerleme çubuğu kurulum işareti dosyası henüz YOKKEN görünür (pencere arka uçtan önce açıldı) · `acilis.html` yanıtının içerik güvenlik başlığında `127.0.0.1` geçmez · örneklenen `aria-valuenow` değerleri hiç azalmaz ve en az üç farklı değer görülür · 120 sn içinde sihirbaz başlığı · `sihirbaziDoldur` → panel: `main#icerik h1` görünür, yol `/login` ve `/auth/hukuki-onay` DEĞİL ((b) seçilirse: onay ekranından geçilir) · konsol hatası ve sayfa hatası yok |
| E2 | Veritabanı sonucu (E1'in kökü; oturumla ağ geçidi üzerinden) | `organizations` 1 satır ve adı girilen ad · `organization_members` 1 satır, rolü `owner`; `admin` 0 · sınıf sayısı girilen kadar · `profiles` 1 satır, `full_name` "Yönetici" · üst çubukta "Yönetici" görünür |
| E3 | İkinci açılış (aynı kök kapatılıp açılır) | sihirbaz ÇIKMAZ; 30 sn içinde panel; okul adı aynı · günlükte kurulum `mevcut` |
| E4 | K-Y6-10 turu yeni kurulmuş kökte (`bos` şablon + `sihirbaziDoldur`) | `turuKos`: 29 adres, sapma yok, hata durumu yok, konsol ve sayfa hatası yok, `gecit-hata` satırı yok |
| E5 | Kurulum sürerken kapatma (boş kök) | ilerleme çubuğu görününce pencere kapatılır → süreç 100 sn içinde çıkış kodu 0 ile biter · `kumeSurecleri(kok)` boş, PostgREST süreci yok · aynı kökle yeniden açılış hatasız sihirbaza varır |
| E6 | Çift gönderim (`bos` şablon) | sayfadan aynı anda iki `window.ilkadim.ilkKurulum(geçerli)` çağrısı: biri `{ tamam: true }`, öbürü `zaten-kurulu` · sonrasında `acilisDurumu()` `hazir` · okul 1 satır |
| E7 | Köprü sınırları | `tohumlu` kökte `ilkKurulum(geçerli)` → `zaten-kurulu`, okul sayısı değişmez · `bos` kökte bozuk girdi (`{}`) → `gecersiz-girdi`, sihirbaz açık kalır · uygulama kökeni dışındaki sayfadan (Y6-3'teki gönderen testi yöntemiyle) iki yeni köprü de çalışmaz, günlükte `reddedildi` |
| E8 | Güvenilmeyen veri kökü | `bos` şablon kopyasına `Users` için okuma izni eklenir → `kosVeBekle(kok, ['--duman'])` çıkış 6, stderr'de `DUMAN_VERI_KOKU_HATASI guvenilmez` · PostgreSQL başlamadı · kökte yeni dosya ve yeni günlük satırı YOK (dosya listesi ve günlük boyutu önce / sonra aynı) |
| E9 | İzinler | olağan bir açılış ve kapanıştan sonra `kokIzinleri(kok)` hedef biçimde (devralma kapalı, üç satır) · `pg`, `calisma`, `electron`, `gunluk` alt klasörlerinde yalnız devralınmış üç satır |
| E10 | `--duman` boş kökte | çıkış 0, `DUMAN_OK` · kurulum işareti dosyası VAR (arka uç hazır olana dek beklendi) · süreç kalmadı |

**Kabul ölçütleri** (komutlar `apps/desktop` içinde):

| # | Komut | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/mesajlar.test.ts tests/ana-bekcisi.test.ts tests/sigorta-bekcisi.test.ts` | geçer; üç yeni metin A8 tablosuyla birebir |
| 2 | `npm run e2e -- tests/e2e/ilk-acilis.spec.ts` | E1 – E10 geçer; raporda E1'in ölçtüğü süreler (pencerenin açılışı, sihirbazın görünmesi, panelin açılışı) |
| 3 | `npm run e2e` (tamamı) | 0 başarısız; Y6-3 ve Y6-4'ün 46 testi duruyor (silinen test yok; `git diff` ile gösterilir) + yeni testler; toplam sayı raporda |
| 4 | `npm run e2e` art arda ikinci koşu | 0 başarısız (şablon ve izin düzeni yinelenebilir) |
| 5 | `npm run duman` (`ILKADIM_VERI` boş bir geçici kök) | `DUMAN_OK`, çıkış 0 |
| 6 | `grep -n "loadURL" src/ana/giris.ts` | ilk yüklenen adres `acilis.html`; `arkaUcuBaslat` çağrısı ondan SONRA |
| 7 | `npm run typecheck` · `npm run lint` · `npx vitest run` | 0 hata · 0 hata · tamamı geçer (dosya ve test sayısı raporda) |
| 8 | `git status --short` | yalnız bu paketin dosyaları (Evre A dosyalarına ek) |
| 9 | `tasklist` (`electron.exe`, `postgres.exe`, `postgrest.exe`) · `ls C:\ProgramData\IlkAdim` | süreç yok · klasör YOK · `os.tmpdir()` altında `ilkadim-` önekli klasör kalmadı |

## Review Focus (bu koşunun en olası beş kırılma noktası; her birinin testi sahibi pakette)

1. **Yönetici "Okulu Kur"a iki kez basar ya da ilk deneme yarıda kalır** → ikinci okul ya da ikinci kullanıcı
   yaratılmamalı. Testler: P2 3 (ağ hatasından sonra yeniden deneme, iki kullanıcı satırı), P2 4 (eşzamanlı iki
   çağrı), P3 2 (düğme kilidi), P4 E6.
2. **Kurulum sürerken pencere kapatılır ya da bilgisayar kapanır** → süreç kalmamalı, sonraki açılış kurulumu
   tamamlamalı. Testler: P4 E5; yarım kurulumdan dönüş Y6-2'nin `goc-kurtarma.test.ts` testinde (P1 4 yeniden koşar).
3. **Veri klasörü uygulamadan önce başkasınca yaratılmış ya da izinleri gevşetilmiş** → uygulama o klasörle
   açılmamalı ve içine hiçbir şey yazmamalı. Testler: P1 1 – 2, P4 E8.
4. **Okul adında tırnak, noktalı virgül, Türkçe harf** → ad veritabanına birebir geçmeli, SQL metnine girmemeli.
   Testler: P2 3 (tırnaklı ad, Türkçe yönetici adı).
5. **İlerleme çubuğu geri gider, takılı kalır ya da kurulu kökte sihirbaz yeniden çıkar** → yüzde yalnız artmalı,
   ikinci açılış doğrudan panele gitmeli. Testler: P2 1, P3 1, P4 E1 ve E3.

## Lider adımları

1. **Evre A:** P1, P2 ve P3 oturumları açılır (model ve efor `get_session` ile doğrulanır). Bitince lider: `git diff
   --name-only` ile sahiplik (üç dosya listesi çakışmıyor) · üç kabul tablosunu tek tek koşar · `apps/desktop`:
   `npm run typecheck`, `npm run lint`, `npx vitest run` · `node arac/parite.ts` → `PARITE_OK` · `node
   arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4952` (güvenlik girdisi 1: gömülü pgTAP yeniden ölçülür)
   · `apps/web`: `npx tsc --noEmit`, `npm run lint`, `npx vitest run` · `git status --short supabase spike` boş.
2. **Tarayıcı turu (lider):** `/dev/showcase` yeni bölümü iki temada; ilerleme, sihirbaz ve hata durumu gerçek
   tarayıcıda açılır (ekran görüntüsü kayda).
3. **Evre B öncesi:** lider `apps/web` içinde `npm run build`, `apps/desktop` içinde `npm run derle` koşar.
4. **Evre B:** P4 oturumu açılır. Bitince lider P4 kabul tablosunu koşar; E1'i kendisi izler (ekran görüntüsü:
   ilerleme, sihirbaz, panel).
5. **Kapanış kapıları (lider koşar):** `apps/desktop`: `npm run typecheck` · `npm run lint` · `npx vitest run` ·
   `npm run e2e` · `npm run duman`. Sigortalar: `npx --no-install electron-builder --dir -c electron-builder.yml` →
   yedi değer Y6-3'tekiyle aynı; program ÇALIŞTIRILMAZ, çıktı silinir. `apps/web`: `npx tsc --noEmit` · `npx vitest
   run` · `npm run build` · `npm run lint` · `npm run check:bundle` · `npm run check:headers` · tam e2e 30 spec
   (sıra `db reset` → `test db` → e2e). Depo: satır atıf aracı `--ozet` ve `--belgeler --ozet` işaretsiz 0 · `git
   status` yalnız bu kartın dosyaları · `tasklist` temiz · `C:\ProgramData\IlkAdim` YOK · `graphify update .`.
6. **Kayıt:** kartın "Koşu kaydı" · aşama planı Y6-5 satırı ✅ + "Y6-5'te ölçülenler" + güvenlik girdileri 1 ve 2
   "kapandı" · hafıza. Sonra 5 satırlık özet; commit yalnız kullanıcının açık onayıyla.

Aynı paket iki geri gönderimde kabul ölçütünü karşılamazsa lider durur ve durumu kanıtıyla kullanıcıya taşır.
Her evrenin oturumları kullanıcının mesajıyla başlayan turda açılır (otomatik olay turunda `start_session` reddedilir).

## Koşu sonunda bilinçli olarak açık kalanlar

- "Çıkış yap" ve parola değiştirme çalışmaz hâlde kalır; Hesabım → Profil'de e-posta alanı boş görünür; yönetici
  adı sabit "Yönetici"dir (Profil'den değiştirilebilir) — Y6-6 P3.
- Kurulum sürerken pencere kapatılırsa süreç kurulum bitene dek (en çok ≈ 30 sn, sınır 90 sn) görünmeden çalışır; o
  sırada uygulamayı yeniden açmak pencere getirmez (G8).
- Sihirbazın parola, kurtarma anahtarı ve yedek klasörü adımları (tasarım §8) — Y6-6 ve Y7. Disk şifrelemesi
  denetimi ilerleme ekranından önce gelir — Y6-7. Kilit ekranının kapı sayfasına oturması — Y6-6.
- Paketli programda `C:\ProgramData\IlkAdim` altındaki gerçek izin davranışı (yükseltilmiş kurucu, ikinci Windows
  hesabı) bu makinede ölçülemez — Y6-8 sanal makine turu.
- Daha önce kurulmuş geliştirme köklerinde eski `app.settings.jwt_secret` ayarı durur (G13). Geliştirme
  bilgisayarında sistem sürücüsü dışındaki eski DOLU kökler, izin listelerinde başka kimlik (ör. Authenticated
  Users) taşıyorsa artık reddedilir; yeni bir kök açılır (ürün davranışı bu, kusur değil).
- (a) seçilirse yerel ürünün lisans ve hukuki ekranı — Y8 / Y10. Kapı sayfası web derlemesinde de bulunur
  (tarayıcıda ana uygulamaya geçer); giriş ekranının sökümüyle birlikte Y7'de yeniden bakılır.

## YAPILMAYANLAR

- `supabase/`, `spike/` ve `.claude/` değişmez; migration, pgTAP, sunucu programı (`create-organization` dahil) yok.
- `apps/web` içinde `use-session.tsx`, `guards.tsx`, `use-organization.tsx`, `lib/supabase.ts`, `lib/masaustu.ts`,
  `routes/onboarding.tsx`, `features/onboarding/`, `components/ui/`, hukuki METİNLER ve `/auth/hukuki-onay` ekranı.
- Kilit, kurtarma anahtarı, "Şimdi kilitle" (Y6-6) · disk şifrelemesi denetimi (Y6-7) · kurucu, imzalama,
  güncelleme (Y6-8 / Y8) · dosya saklama, zamanlayıcı, kura, giriş ekranının sökümü, tanılama paketi (Y7).
- `admin` üyeliği ya da ikinci kullanıcı yaratan yol; kullanıcı adına hukuki onay satırı yazan kod.
- Kurulumu yarıda iptal eden yol; ana süreçten sayfaya olay iten köprü; kurulu köklerde geri dönük ayar temizliği.
- Yeni npm paketi, `package-lock.json` değişikliği, CI değişikliği, belge (`teknik-mimari.md`, `README.md`,
  `CLAUDE.md`).
- `tests/ana-bekcisi.test.ts` ve `tests/sigorta-bekcisi.test.ts` kurallarının gevşetilmesi; var olan e2e
  iddialarının silinmesi.

## Koşu kaydı

### Evre A (2026-12-10) — P1 ∥ P2 ∥ P3, kabul edildi

**Oturumlar:** P1 `y65-p1-guvenlik` (Opus 5.5, `high`), P2 `y65-p2-arka-uc` (Opus 5.5, `high`), P3
`y65-p3-kapi-sayfasi` (Opus 5.5, `medium`); model ve efor `get_session` ile doğrulandı. Commit yok.

**Geri gönderim (1, yalnız P1; ilk seferde kapandı):**

1. `tests/veri-koku.test.ts` başlıklarında satır numaralı atıf ("satır 1 / 2 / 4 / 5") satır atıf bekçisini
   düşürüyordu (web tam vitest'te 1 düşen test). Başlıklar durumun adıyla yeniden yazıldı.
2. Kartın hatası: A1'deki `VeriKokuHatasi` adı `yollar.ts`in dışa aktardığı sınıfla çakışıyordu. Sınıf
   `VeriKokuGuvenlikHatasi`, tür `VeriKokuGuvenlikHataTuru` oldu; kartın A1 bölümü güncellendi.

**Lider ölçümleri (rapora güvenilmedi; hepsi lider koştu):**

| Kapı | Sonuç |
|---|---|
| Sahiplik (`git status --short`) | 29 satır; hepsi üç paketin listelerinde (+ kart, + `.claude/launch.json`); `supabase` ve `spike` 0 satır |
| `apps/desktop` `npm run typecheck` | tek hata: `src/ana/giris.ts` `yoneticiAdi` eksik (P2'nin P4'e beklenen devri) |
| `apps/desktop` `npm run lint` | 0 hata |
| `apps/desktop` `npx vitest run` | 39 dosya / 608 test, tamamı geçti (taban 35 / 528; yeni dört dosya: `veri-koku`, `sir-taramasi`, `acilis-ilerleme`, `ilk-kurulum`) |
| `node arac/parite.ts` | `PARITE_OK kume=0 govde=0 bilinenDisi=0` |
| `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4952` | `PGTAP dosya=116 kirilan=0 toplam=4952 gecen=4952 basarisiz=0 veriDegisti=0` (güvenlik girdisi 1 yeniden ölçüldü) |
| `grep -rn "JWT_GIZLI\|app.settings.jwt_secret" src taklit arac` | 0 satır |
| `apps/web` `npx tsc --noEmit` · `npm run lint` | 0 hata · 0 hata |
| `apps/web` `npx vitest run` | 401 dosya / 7 241 test, tamamı geçti (taban 399 / 7 218) |
| `apps/web` `npm run build` · `check:bundle` · `check:headers` | başarılı · ilk yükleme 247,94 KB (bütçe 296 KB) · başarılı |
| Kapı sayfası paketi | `dist/acilis.html` 1 795 B; yüklediği 13 dosyanın hepsinde `supabase` 0, `createClient` 0 |
| Satır atıf aracı (`--ozet`, `--basliklar --ozet`, `--belgeler --ozet`) | üçünde de `isaretsiz` 0; bekçi testi 117 / 117 |
| Temizlik | `postgres.exe`, `postgrest.exe`, `electron.exe` yok; `C:\ProgramData\IlkAdim` yok; `%TEMP%` altında `ilkadim-` önekli klasör yok |

**Tarayıcı turu (lider, `/dev/showcase` "Masaüstü kapı sayfası" bölümü):** iki temada açıldı; ilerleme ekranı
(ilk kurulum ve olağan açılış, yüzde 0 / 42 / 100), sihirbaz (iki adım dolduruldu, sahte gönderimden sonra başarı
ekranı) ve hata durumu ("Uygulama durumu okunamadı" + "Tekrar dene") göründü; konsol hatası yok. Köprüsüz
tarayıcıda `/acilis.html` ana uygulamaya geçti (`/login`). Tur için `.claude/launch.json`a geliştirme sunucusu
kaydı (`web-gelistirme`, 5173) eklendi; vitrin yalnız geliştirme sunucusunda açılıyor.

**İşçi sapmaları (lider okudu, kabul etti):**

- P1: izin yazımı `icacls` yerine .NET'in SDDL yazımıyla (izin listesinin tamamı değişir; ret ve yabancı satırlar da
  kalkar). Kök bir bağlantıysa (junction / sembolik bağ) ya da klasör değilse `guvenilmez`; hedefin izinlerine
  dokunulmaz (kartta yoktu, testi var). Hata iletisine ret nedeni eklenir (`sahip` / `izin` / `tur` / `icerik`); yol
  ve kimlik taşımaz. `taklit.ts` ve `01-semalar.sql`de bayatlayan iki yorum güncellendi.
- P2: `girdiyiDogrula` değerleri kırpılmış döndürür; sınıf yokken eğitim yılı boş olabilir. Kurulum `tamam` olsa bile
  sahip yeniden okunamazsa `ilkKurulum` `bilinmeyen` döner (günlükte `oturum-yenilenemedi`). `durdur()` süren
  kurulumu beklemez (G8'in bekleme sınırı P4'te `giris.ts`tedir). Tek uçuş, günlük sırası iddiasıyla sınanıyor.
- P3: sihirbaz boş telefon, adres ve yaş grubu alanlarını göndermez; `onGonder` reddederse sonuç `bilinmeyen`;
  ilerleme ekranında süs olarak `/favicon.svg`.

**Sır taraması bulgusu (P1, önce kırmızı):** `app.settings.jwt_secret` satırı dururken JWT gizlisi kümede iki dosyada
düz metin bulundu (veritabanı ayar tablosunun dosyası ve bir WAL dosyası); satır kalkınca üç sır 0 dosyada
(1 709 dosya tarandı).

**Evre B'ye devir (P4):** `giris.ts` `arkaUcuBaslat`a `yoneticiAdi` verir (tek tip hatası bununla kapanır);
`veri-koku.ts`in hata sınıfı `VeriKokuGuvenlikHatasi`dır (`yollar.ts`in `VeriKokuHatasi` sınıfıyla karıştırılmaz).
Lider adımı 3'teki `npm run derle` bu tip hatası yüzünden P4'ten önce geçemez; `npm run e2e` ve `npm run duman`
derlemeyi kendisi koşar, P4 `giris.ts`i bağladıktan sonra derler.

**Kapsam dışı bulgular (Evre A; dokunulmadı):** `tests/goc-kurtarma.test.ts`te "JWT gizlisi tasarım gereği küme içinde
veritabanı ayarıdır" yorumu bayatladı · Y0 katalog dökümündeki `create_organization_with_setup` gövdesi bayat
(`subscriptions`, `invitations` geçiyor; güncel gövde katalogdan okunur) · `arka-uc.test.ts` geçici köklerini dosya
toplanırken açıyor, `-t` süzgeciyle koşunca boş kökler kalıyor · yerleşik Administrator hesabında SDDL `LA` takma
adı ve kısıtlı dil kipi (AppLocker / WDAC) bu makinede ölçülemedi (Y6-8 sanal makine turu) · sihirbaz başlığı
"Okulunu Kur" ile karşılama metni "okulunuzun" hitap farkı (metin `ONBOARDING_METIN`de, değişmedi).

### Evre B (2026-12-10) — P4, kabul edildi

**Oturum:** `y65-p4-ana-surec` (Opus 5.5, `high`; `get_session` ile doğrulandı), kullanıcının "Başlat" mesajıyla
açıldı. Geri gönderim yok. Commit yok.

**Yapılan:** `giris.ts` A8'in 10 adımlı sırasını kuruyor: veri kökü hazırlığı (güvenilmezse çıkış 6) → tek örnek
kilidi → `ready` → açılış durumu → oturum kuralları, şema ve köprüler (API kökeni okuyucu işlevle, arka uç hazır
olana dek liste boş) → pencere kapı sayfasıyla (`acilis.html`) → arka uç → ilk kurulum köprüsü. Yeni
`kopruler/acilis.ts` iki kanalı yalnız uygulama kökeninin ana çerçevesinden kabul ediyor. `ANA_MESAJLAR`a üç metin
eklendi (yaprak sayısı 18 → 21). Tur `tests/e2e/yardimci/tur.ts`e taşındı; yeni `ilk-acilis.spec.ts` (E1 – E10).

**Lider ölçümleri (rapora güvenilmedi; hepsi lider koştu):**

| Kapı | Sonuç |
|---|---|
| Sahiplik | P4'ün 16 dosyası kendi listesinde; `altyapi.spec.ts` ve `yasam-dongusu.spec.ts` değişmedi; `apps/web`, `packages`, `src/cekirdek`, `src/onyukleme` P4'te değişmedi |
| Eski e2e iddiaları | `kabuk` ve `kopruler`: silinen satırların tamamı `girisEkraniHazir` çağrısı (yerine `giriseGit`, G14), silinen `expect` 0 · `panel`: silinen 9 `expect` `tur.ts`te birebir duruyor · test sayısı 5 + 14 + 12 + 11 + 4 = 46 eski, 10 yeni |
| `apps/desktop` `npm run typecheck` · `npm run lint` | 0 hata · 0 hata |
| `apps/desktop` `npx vitest run` | 39 dosya / 608 test, tamamı geçti |
| `apps/desktop` `npm run e2e` | 56 / 56, 10,8 dk (P4 ayrıca iki tam tur koştu: ikisi de 56 / 56) |
| `apps/desktop` `npm run duman` (boş geçici kök) | `DUMAN_OK electron=45.6.1 chrome=156.0.8078.129 node=24.23.0`, çıkış 0 |
| Sigortalar (`electron-builder --dir` → `electron-fuses read`; program ÇALIŞTIRILMADI, `.bin/paket` silindi) | yedi değer Y6-3'tekiyle aynı (`RunAsNode` kapalı · `EnableCookieEncryption` açık · `EnableNodeOptionsEnvironmentVariable` kapalı · `EnableNodeCliInspectArguments` kapalı · `EnableEmbeddedAsarIntegrityValidation` açık · `OnlyLoadAppFromAsar` açık · `GrantFileProtocolExtraPrivileges` kapalı) |
| `apps/web` `npx tsc --noEmit` · `npm run lint` · `npm run build` · `check:bundle` · `check:headers` | hepsi başarılı; ilk yükleme 247,94 KB (bütçe 296 KB) |
| `apps/web` `npx vitest run` | 401 dosya / 7 241 test (Evre A ölçümü; `apps/web` ve `packages` o ölçümden sonra değişmedi) |
| `supabase db reset` → `supabase test db` (CLI 2.122.0) | 116 dosya / 4 952 iddia, PASS |
| `apps/web` tam e2e | 30 spec, 57 / 57, 3,3 dk |
| Satır atıf aracı (üç mod) | `isaretsiz` 0 / 0 / 0 |
| Depo | `git status --short` 44 satır: bu kartın dosyaları + kart + `.claude/launch.json`; `supabase`, `spike` 0 satır |
| Temizlik | `electron.exe`, `postgres.exe`, `postgrest.exe` yok · `C:\ProgramData\IlkAdim` yok · `%TEMP%` altında `ilkadim-` önekli klasör yok |
| `graphify update .` | grafik güncellendi |

**E1'i lider izledi** (atılabilir betik, boş geçici kök, gerçek pencere; ekran görüntüleri scratchpad'de, depoya
girmedi): kapı sayfası `app://ilkadim/acilis.html` ve ilerleme çubuğu 1,7 sn'de · sihirbaz 44 sn'de · sihirbaz
doldurulduktan sonra panel 47 sn'de, yol `/` ("Hoş geldiniz, Yönetici", üst çubukta "Yönetici", okul adı
kırıntıda). İlerleme ekranı "İlk kurulum yapılıyor" başlığı ve çubukla göründü.

**P4'ün ölçtükleri (E1 – E10, lider koşusunda da geçti):** yüzde 188 örnekte hiç düşmedi, 76 farklı değer (0 → 97)
· kapı sayfasının içerik güvenlik başlığında `127.0.0.1` yok · veritabanında 1 okul, 1 `owner`, `admin` 0, 2 sınıf,
1 profil (`full_name` "Yönetici") · ikinci açılışta sihirbaz çıkmıyor (günlükte kurulum `yeni` → `mevcut`) · yeni
kurulmuş kökte 29 adreslik tur sapmasız · kurulum sürerken pencere kapatılınca süreç 40 – 42 sn'de çıkış 0 ile
bitiyor, küme ve PostgREST kalmıyor, sonraki açılış sihirbaza varıyor · eşzamanlı iki gönderimden biri `tamam`,
öbürü `zaten-kurulu`, tek okul · bozuk girdi `gecersiz-girdi` · uygulama kökeni dışındaki sayfadan iki köprü de
çalışmıyor (günlükte `reddedildi`) · `Users` izni eklenmiş kökte duman çıkış 6, `DUMAN_VERI_KOKU_HATASI
guvenilmez`, köke hiçbir şey yazılmıyor · kök hedef izin biçiminde, dört alt klasörde yalnız devralınmış üç satır.

**İşçi sapmaları (lider okudu, kabul etti):** E7'nin "yabancı kökenden gönderen" denetimi ana süreçte açılan gizli
bir pencereyle (`data:` sayfası + ürünün preload'u) yapıldı; Y6-3'te bu denetim uçtan uca ölçülmemişti. Karta ek
iddialar yazıldı (E3 günlük gizliliği, E5'te `kapanis-acilis-bekleniyor`).

**Kart düzeltmeleri (koşu içi):** A1 sınıf adı `VeriKokuGuvenlikHatasi` · lider adımı 3'teki `npm run derle` P4'ten
önce geçemezdi (`yoneticiAdi` zorunlu olunca `giris.ts` tip hatası verdi); derleme P4'ün `e2e` ve `duman`
koşularında alındı.

**Sayılar (Y6-5 sonu):** masaüstü vitest 39 dosya / 608 test · masaüstü e2e 56 / 56 · web vitest 401 / 7 241 · pgTAP
116 / 4 952 (yerel yığın ve gömülü küme) · parite fark 0 · web e2e 30 spec 57 / 57 · migration 291, son damga
`20261212100000` (değişmedi).

**Y6-6 ve sonrasına devirler:** kapanışta süren SİHİRBAZ gönderimi beklenmez (`durdur()` kurulumu beklemez; yarım
kalan kurulum sonraki açılışta aynı kullanıcı satırıyla tamamlanır — P2 testi) · açılış hata verirken pencere
kapatılırsa çıkış kodu 0 ya da 5 olabilir (yarış; ölçülmedi) · web derlemesinin pakete alınması (`acilis.html`
dahil ek kaynaklar) Y6-8 P1 · sistem sürücüsü dışındaki eski dolu geliştirme kökleri reddedilebilir · Evre A'nın
kapsam dışı bulguları yukarıda.
