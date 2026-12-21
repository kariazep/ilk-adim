# Y7-7 — Giriş ekranının sökümü ve tarayıcı kipinin kapanması

> **DURUM:** ONAYLI (kullanıcı, 2026-12-15: "Onaylıyorum, başla"); K-Y7-28, 29, 30, 31 hepsinde (a). **KOŞU BİTTİ 2026-12-15:**
> dört paket kabul edildi, kapanış kapıları yeşil (ayrıntı "Koşu kaydı"). **KAPANDI 2026-12-15:**
> kullanıcı onayıyla ("Onaylıyorum, commit at") tek yerel commit `e20583c5`; push Y7 kapanışında.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-11-y7-yerel-karsiliklar-plani.md` (Y7-7 satırı, K-Y7-1 (a), K-Y7-10,
> silme listesi, gözden geçirme odağı 5). **Devirler:** Y7-5 (tanılama kartının ayar araması, açılış hatasında
> tanılama, tanılama başlığında migration sayısı), Y6-4 (`VITE_` değerleri derlemede), Y6-5 (kapı sayfasının tarayıcı
> dalı), Y6-6 (Profilim'de boş e-posta alanı, kimlik hata eşlemeleri).

**Hedef:** Uygulama yalnız masaüstü penceresinde çalışır. Giriş ekranı, onun arkasındaki web dönemi sayfaları ve
tarayıcıyla bağlanma yolu kalkar. Bunlardan önce, tarayıcıda koşan 30 uçtan uca test dosyasının (e2e: uygulamayı
gerçek kullanıcı gibi gezen test) hâlâ değerli olan akışları masaüstü penceresine taşınır; hiçbir akış karşılıksız
silinmez.

**Yaklaşım:** Önce taşı, sonra sök. Evre A'da iki paket akışları masaüstü testlerine taşır, bir paket ekran ve düğme
tarama araçlarını masaüstü penceresine uyarlar; ürün kodu değişmez. Evre B, Evre A kabul edilmeden başlamaz: tek paket
söküm yapar, tarama paketi belgeleri günceller. Aşama planının taslağında tarama araçları Evre B'deydi; öne alındı,
çünkü araçlar ürün koduna bağlı değil ve söküm sürerken web derlemesi bayat kalacağı için aynı evrede koşulamaz.

---

## Kanıt (lider ölçümü, 2026-12-15, HEAD `7d5a4861`)

| Konu | Yer | Ölçülen |
| --- | --- | --- |
| Tarayıcı dalı | `apps/web/src/lib/supabase.ts` | `webIstemcisi()` iki `VITE_` değişkenini okur, eksikse fırlatır; `supabase = kopru === null ? webIstemcisi() : masaustuIstemcisi(kopru)` |
| `/login` anan kaynak | `apps/web/src` | `topbar`, `guards`, `router`, `login`, `hukuki-onay`, `no-organization`, `hukuki/metin` kodda; `sidebar`, `auth-split-layout`, `features/auth/messages`, `styles/app.css` yalnız yorumda |
| Masaüstünde giriş akışı | `routes/giris-sonrasi-kapi.tsx`, `routes/onboarding.tsx`, `routes/no-organization.tsx` | Kapı masaüstünde yalnız `<Outlet />` döner (K-Y6-15 (a)); okul kurulumu kapı sayfasındaki `KurulumSihirbazi`nda; okulsuz hesap sayfasına tek yol `RequireOrg`un boş üyelik dalı |
| Çıkış | `components/layout/topbar.tsx` | Köprü varken "Şimdi kilitle"; `signOut` yalnız tarayıcıda |
| `features/auth` tüketicileri | `apps/web/src` | Söküm sonrası yaşayan iki şey: `hooks/use-profile.ts` (dört ekran) ve `AUTH_METIN.topbar.profil` ("Profilim") |
| Web e2e ağacı | `apps/web/e2e` | 30 spec + 7 yardımcı / yapılandırma = 37 dosya |
| Gizli bağ 1 | `apps/web/e2e/node-globals.d.ts` | Ana `tsconfig.json` programının Node bildirimleri buradan gelir; `node:` ithal eden 10 web testi ona dayanır. Ağaç silinince `tsc` düşer |
| Gizli bağ 2 | `supabase/config.toml` | `[auth.email.template.confirmation]` ve `[auth.email.template.recovery]` blokları `./emails/…` okur; `emails/` silinip bloklar kalırsa yerel Docker yığını açılmaz (pgTAP ve parite onu kullanır) |
| Gizli bağ 3 | `apps/web/tests` | `../e2e/…` okuyan 5 test; `apps/web/e2e` kapsam satırı taşıyan 3 kalıntı bekçisi; gerçek istemciye dayanan `routes/fees-index.test.tsx` (`vite.config.ts` `test.env`) |
| Gizli bağ 4 | `apps/desktop/tests/e2e/{kabuk,kopruler}.spec.ts` | 26 test taşıyıcı sayfa olarak `app://ilkadim/login` açar; `mailto:` testi giriş altbilgisindeki bağlantıya dayanır |
| Gizli bağ 5 | `apps/desktop/tests/e2e/yardimci/sablon.ts` | `apps/web/dist`, `apps/web/src`ten eskiyse koşu düşer: söküm sürerken başka paket e2e koşamaz |
| Excel okuma | `apps/desktop/package.json` | `exceljs` yok; `apps/web/node_modules/exceljs` var |
| Eski adres testi | `apps/web/tests/routes/eski-yol-yonlendirme.test.tsx` | 30 eski → yeni adres çifti gerçek bileşenle ölçülür; dört web e2e testinin iddiası burada zaten var |
| CI | `.github/workflows/saas-ci.yml` | Son adım `gh workflow run saas-e2e.yml`; `permissions: actions: write` yalnız onun için |
| Tabanlar (Y7-6 kapanışı) | — | masaüstü vitest 78 dosya / 1 237 test · masaüstü e2e 121 (23,9 dk) · web vitest 414 / 7 459 · pgTAP 116 / 4 957 · parite 0 / 0 / 0 |

---

## Kullanıcı kararları

Dördü de **(a)** olarak karara bağlandı (2026-12-15). Onay, P4 "Silinen" listelerini de kapsar.

- **K-Y7-28 — Taşıma tablosu.** (a) Aşağıdaki tablo olduğu gibi: 36 yeni masaüstü testi; telefon / tablet ve giriş
  ekranı testleri bırakılır. (b) Tabloda değişiklik istenir.
- **K-Y7-29 — Giriş ekranının arkasındaki öbür web sayfaları.** Giriş kalkınca dört adres daha ulaşılmaz olur:
  okulsuz hesap (`/no-organization`), web kurulum sihirbazı (`/onboarding`), hukuki onay (`/auth/hukuki-onay`), davet
  (`/invite/…`). (a) Dördü de bu koşuda kalkar; masaüstündeki kurulum sihirbazı ve hukuki metin sayfaları
  (`/hukuki/aydinlatma`, `/hukuki/kosullar`) kalır, hukuki metinler değişmez. (b) Yalnız giriş ekranı kalkar, ölü
  sayfalar Y10'a kalır.
- **K-Y7-30 — `.github/workflows/saas-e2e.yml`.** Tarayıcı testlerini GitHub'da elle çalıştıran iş akışı; testler
  silinince çalışamaz. (a) Bu koşuda silinir; Y8-3 masaüstü karşılığını yeni yazar (eskisi git geçmişinde). (b) Y8'e
  dek çalışmaz hâlde durur.
- **K-Y7-31 — Uygulama hiç açılamadığında tanılama dosyası.** Bugün dosya yalnız Profilim'den alınır. (a) Y8-4'e
  bırakılır: o koşu aynı açılış hatası penceresine "yedekten geri yükle" yolunu ekleyecek; iki düğme birlikte
  tasarlanır, Y8-4 kartının zorunlu ölçütü olarak yazılır. (b) Bu koşuya beşinci iş olarak eklenir (ana süreçteki
  hata kutusu ve kapı sayfasının iki hata ekranı); söküm paketini büyütür.

**Ekranda değişecekler (K-Y7-28 … 31 hepsinde (a) ise):** Profilim'de boş duran "E-posta" alanı kalkar · "Ayarlarda
ara" artık "Tanılama dosyası"nı bulur · oturum kurulamazsa giriş ekranı yerine "Oturum açılamadı" ekranı görünür.
Başka görünür değişiklik yoktur.

### Taşıma tablosu (30 web spec'i)

| Web spec'i | Karar | Masaüstündeki karşılığı |
| --- | --- | --- |
| `aidat-belge` (2) | zaten kapsanıyor | `dosyalar.spec.ts` D-5; `/fees/receipts` → `eski-yol-yonlendirme.test.tsx` |
| `aidat-kalemler` (1) | taşınır | FN-1 (makbuz zaten E-2) |
| `analitik` (1) | taşınır | FN-5 |
| `ayarlar-yonlendirme` (2) | zaten kapsanıyor | `eski-yol-yonlendirme.test.tsx`; davet adresi kalkar |
| `disa-aktarim` (4) | taşınır | DA-1 … DA-4 (PDF raporu zaten E-3) |
| `diyalog-boyut` (3 × ekran) | en küçük pencerede taşınır | GZ-9 … GZ-11; telefon ve tablet boyları bırakılır (pencere en az 1024 × 640) |
| `gelir-gider` (3) | taşınır | FN-2 … FN-4 |
| `giris-mobil` (3) | bırakılır | ekran kalkıyor |
| `gorusme-notlari` (1) | taşınır | OP-3 |
| `hukuki-ve-sifre` (3) | bırakılır | onay kapısı ve şifre kalkıyor; parola değiştirme `kilit.spec.ts`te |
| `kayit-belgesi-pdf` (1) | zaten kapsanıyor | `pdf.spec.ts` E-1 |
| `komut-kutusu` (2) | taşınır | GZ-2, GZ-3 |
| `kura-kabul` (1) | zaten kapsanıyor | `kura.spec.ts` (13 test) |
| `kvkk-kayit` (1) | taşınır | KV-1 |
| `mazeret-kaydi` (1) | taşınır | MZ-1 |
| `ogrenci-ice-aktar` (3) | taşınır | IA-1 … IA-3 |
| `ogretmen-odasi-yonlendirme` (1) | zaten kapsanıyor | `eski-yol-yonlendirme.test.tsx` (9 çift) |
| `operasyon` (1) | taşınır | OP-1 (izin), OP-2 (servis); gider FN-2'de |
| `personel-ice-aktar` (1) | taşınır | IA-4 |
| `saglik-kayit` (1) | zaten kapsanıyor | ilaç `saglik-kilidi.spec.ts` S-1 ve S-12; mazeret MZ-1 |
| `sinif-ogretmen-atama` (1) | taşınır | SN-1 |
| `sube-dagitimi` (1) | taşınır | SN-2 |
| `tek-kabuk` (1) | taşınır | GZ-1 |
| `temel-akis` (1) | zaten kapsanıyor | `ilk-acilis.spec.ts` E1 – E4 |
| `uyarilar` (2) | ilki taşınır | UY-1; ikincisi zaten `zamanlayici.spec.ts` Z-4 |
| `veliler` (1) | taşınır | VL-1 |
| `veri-disa-aktarma` (1) | taşınır | VP-1 (okul paketi), VP-2 (personel paketi) |
| `yardim-merkezi` (8) | dördü taşınır | GZ-5 … GZ-8; telefon / dokunmatik bırakılır, `/assistant` vitest'te |
| `yeni-menusu` (1) | taşınır | GZ-4 |
| `yil-devri` (1) | taşınır | SN-3 |

Okullar arası izolasyon adımları taşınmaz: bilgisayarda tek okul yaşar, izolasyon pgTAP'te ölçülür.

---

## Lider kararları

- **G1 — Oturumsuz durum.** `RequireAuth` anonimken yönlendirmez; tam sayfa hata ekranı çizer (A1 metni). "Tekrar dene"
  bir bağlantıdır: `<Button asChild><a href="/acilis.html">`. Kapı sayfası gerçek durumu bilir (kilitli, kurulum
  gerekli, hazır) ve doğru ekrana götürür. Kendiliğinden yönlendirme YAZILMAZ: kapı "hazır" deyip oturum yine
  kurulamazsa sonsuz döngü olurdu.
- **G2 — Üyeliksiz durum.** `RequireOrg` boş üyelikte aynı kalıpta "Okul kaydı bulunamadı" ekranını çizer, düğme üyelik
  sorgusunu yeniler. `UyelikGuardHatasi` bu üç durumun ortak, dosya içi bileşeni olur.
- **G3 — Köprüsüz `lib/supabase.ts`.** Ürün yalnız köprüyle çalışır. Köprü yokken istemci, hiçbir zaman bağlanamayan
  sabit bir adresle ve oturum saklamadan kurulur (A2). Fırlatmak seçilmedi: zorunlu `/dev/showcase` sayfası ve web
  birim testleri modülü köprüsüz yükler. Böylece köprüsüz açılan sayfa G1 ekranını gösterir; veriye ulaşamaz.
- **G4 — Öbür köprü-yok dalları yerinde kalır** (`lib/print.ts`, `disa-aktar-menusu`, `sahne`, imha, sağlık kilidi,
  üst çubuk ve Profilim'deki `kopru !== null` koşulları): tip korumasıdır ve birim testlerinin köprüsüz ortamını
  taşır. Yalnız kullanıcıya ikinci bir yol sunan dallar kalkar: çıkış, giriş yöntemi, ayar aramasındaki kayıt değişimi.
- **G5 — `features/auth`** yalnız `hooks/use-profile.ts` ile yaşar. "Profilim" metni `components/layout/messages.ts`e
  taşınır; `packages/shared/src/auth.ts`te yalnız `emailSchema` kalır.
- **G6 — Profilim.** E-posta alanı, `ayar-eposta` araması ve metni kalkar (yerelde giriş kimliği yok, alan boş
  görünüyor). Kart çapası `ayar-giris-yontemi` → `ayar-uygulama-kilidi`. `AYAR_DIZINI`: e-posta çıkar, "Tanılama
  dosyası" girer → sayı 35 kalır. "Bu sayfada" listesine tanılama kartı eklenir.
- **G7 — Çıkış kalkınca taslaklar.** `lib/oto-taslak.ts`in tek çağıranı `signOut`tu; modül silinir. Masaüstünde çıkış
  zaten yoktu, davranış değişmez. Kilitlenince silmek seçilmedi: yarım başvuru kaybolurdu. `features/lottery/taslak.ts`
  yorumu düzeltilir. "24 saati geçen taslak yalnız aynı form açılınca siliniyor" bulgusu Y8-5 KVKK listesine yazılır.
- **G8 — `hooks/use-session.tsx`.** `SIGNED_OUT` dalı ve `queryClient.clear()` kalır (belirteç yenilenemezse kütüphane
  bu olayı yayar); yalnız giriş ekranına ait `anaokulu.giris-rol-kontrol` temizliği kalkar.
- **G9 — Kapı sayfası.** `AcilisKapisi` `kopru` özelliği boş olamaz; `acilis.tsx` köprü yoksa fırlatır.
- **G10 — Kalıntı bekçisi.** Yeni `tests/tarayici-kipi-kalinti-bekcisi.test.ts` (ortak `kalinti-tarama.ts` ile): yorum
  dışı `/login`, `signInWithPassword`, `auth.signOut`, `VITE_`, `/no-organization`, `/auth/hukuki-onay`, `/invite/` —
  kapsam `apps/web/src` ve `apps/desktop/src`, izin listesi boş.
- **G11 — Node bildirimleri** `apps/web/tests/node-globals.d.ts`e taşınır; yalnız web testlerinin kullandığı yüzey.
  `@types/node` ana programa girmez (G117 kararı sürer).
- **G12 — Excel testleri.** Yeni paket yok; masaüstü testi `exceljs`i web klasöründen çözer (A3 `exceljsYukle`).
- **G13 — Taşınan testlerin biçimi.** Dosya başına TEK tohumlu kök ve tek açılış, testler sırayla koşar
  (`pdf.spec.ts` düzeni); veri tohumdan ya da testin kendi eklediğinden gelir. Web spec'indeki iddia korunur, veri
  kurulumu değişebilir. Veritabanı kanıtı `sqlKos` ile. Her test tek başına da geçmelidir (`--grep`).
- **G14 — Tarama araçları** Playwright üstünde ayrı yapılandırmayla koşar (`playwright.tarama.config.ts`); şablon kök,
  parola ve bayat derleme denetimi `sablon.ts`ten gelir. Pencere genişlikleri 1024 × 640 ve 1280 × 800; telefon /
  tablet ve dokunmatik kalkar. `ui:satir` (G113'ün tek seferlik satır ölçümü) taşınmaz, silinir; `ui:dugme:ozet`
  düğme taramasının içine girer.
- **G15 — CI.** Tetik adımı ve yalnız ona ait `actions: write` izni birlikte kalkar (K-Y7-10). İki derleme adımındaki
  `VITE_*` sahte değerleri okunmaz olur; Y8'e bırakılır.
- **G16 — Tanılama başlığında migration sayısı YAPILMAZ:** uygulama sürümü başlıkta zaten var ve migration kümesini
  belirler. Y7-5 devri kapanır.
- **G17 — `create-organization` sunucu programı kalır** (masaüstü arka uç testleri kullanır, program sayısı 15); tek
  web çağıranı kalkar. Y10 söküm adayı olarak yazılır. `@playwright/test`in web `package.json`undan çıkması Y7-9'da.
- **G18 — Sayım izni.** Kabul komutlarında adı geçen test dosyalarında, yalnız bu kartın sökümünden doğan sayım / liste
  güncellemesi onaylıdır; iddia gevşetilmez, gerekçe satırı yazılır.

---

## Arayüzler (önceden sabit)

### A1 — Metinler (BİREBİR; `routes/route-messages.ts` `ROTA_METIN`, `components/layout/messages.ts`)

```ts
oturumHatasi: {
  baslik: 'Oturum açılamadı',
  aciklama: 'Okul bilgilerine ulaşılamadı. Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
  tekrarDene: 'Tekrar dene',
},
okulYok: {
  baslik: 'Okul kaydı bulunamadı',
  aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
  tekrarDene: 'Tekrar dene',
},
```

Üst çubuk menüsü "Profilim" (metin değişmez, yeri değişir). `LEGAL_METIN.sayfa.girisDon: 'Girişe dön'` →
`LEGAL_METIN.sayfa.anaSayfa: 'Genel Durum’a dön'`, hedef `/`. "Tanılama dosyası" arama kaydı: çapa `ayar-tanilama`, ad
'Tanılama dosyası', açıklama 'Bir sorun yaşadığınızda destek için teknik kayıtları tek dosyada toplar.'

### A2 — `lib/supabase.ts`

```ts
const KOPRUSUZ_ADRES = 'http://127.0.0.1:9';
const KOPRUSUZ_ANAHTAR = 'kopru-yok';
// kopru === null → createClient(KOPRUSUZ_ADRES, KOPRUSUZ_ANAHTAR,
//   { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
```

### A3 — `apps/desktop/tests/e2e/yardimci/ekran.ts` (P1 ilk iş olarak yazar, P2 ve P3 yalnız kullanır)

```ts
export function icerik(sayfa: Page): Locator;                          // main#icerik
export function toast(sayfa: Page, metin: string): Locator;            // [data-sonner-toast] içinde metin
export async function gezin(sayfa: Page, yol: string): Promise<void>;  // app://ilkadim + yol, ilk h1 görünene dek
export interface TohumluKok {
  ac(kaydetYolu?: string | null): Promise<{ uygulama: ElectronApplication; sayfa: Page; veriKoku: string }>;
  hedef: () => string;            // testin kendi geçici kayıt klasörü
  kapat(): Promise<void>;         // uygulama, kök ve hedef temizliği
}
export async function tohumluKokKur(onek: string): Promise<TohumluKok>; // pdf.spec.ts beforeAll / ac / afterAll düzeni
export async function restOku<T>(sayfa: Page, yol: string): Promise<T[]>; // pencerenin kendi oturumuyla /rest/v1
export function exceljsYukle(): ExceljsModulu;                          // apps/web/node_modules'ten, yapısal dar tip
```

Var olan spec dosyalarındaki yerel kopyalar bu koşuda bu yardımcıya TAŞINMAZ.

### A4 — Tarama komutları (P3 yazar; `apps/desktop/package.json`)

`ui:tara` ve `ui:dugme`: `npm run derle && playwright test --config=playwright.tarama.config.ts <ekran|dugme>`. Ortam:
`TARAMA_TEMA` (`acik` varsayılan, `koyu`), `TARAMA_CIKTI` (varsayılan `.bin/tarama-cikti/<araç>`, git dışı).

---

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir; scratchpad serbest. Depo dosyası için Bash heredoc ile
  taslak YAZMA, `sed -i` KULLANMA. Commit, dal değişimi, push, `npm install`, `supabase` komutları,
  `electron-builder` ve `graphify update` KOŞMA. `apps/web` içinde `npm run build` yalnız paketin açıkça izin
  veriyorsa koşulur. Alt ajan ya da yeni oturum başlatma. `.claude/` altına yazma.
- Dosya silmek yalnız paketinin "Silinen" listesindeki dosyalar için serbesttir.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden); ham dosyayı yalnız grafiğin ya da
  kartın işaret ettiği yer için oku.
- `apps/desktop` kuralları: TypeScript, göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`, kurucu parametre
  özelliği yok; yeni npm paketi yok. Electron yalnız `node arac/electron-kos.ts` ya da test yardımcısıyla ve
  `ILKADIM_VERI` (mutlak, yalnız ASCII, boş ya da o koşuya ait geçici klasör) verilerek açılır; paketlenmiş
  `IlkAdim.exe` ASLA çalıştırılmaz.
- Evre A'da üç paket aynı anda çalışır: lider `npm run derle`yi dağıtımdan önce koşmuştur, sen KOŞMA; testini
  `npx playwright test <dosya> --output .bin/e2e-cikti-<paket>` ile koş. Tam e2e ve tam vitest lidere aittir. Başka
  paketin süreçlerini öldürme.
- Ürün kusuru bulursan testi kusura uydurma ve ürünü düzeltme: adımları ve ölçümü yaz, lidere bildir.
- Testler güne, saate ve koşu sırasına bağlı olmaz; sabit bekleme (`waitForTimeout`) yerine görünürlük ya da
  `expect.poll` kullanılır. Metinler web sözlüğünden BİREBİR kopyalanır (`M` sabiti). Çıplak `getByText` yerine
  içerik ya da pencere kapsamı kullanılır. Uyumsuz yüklenen listede `first()` değil ad ile seçilir.
- Belirteç, anahtar, parola, imzalı adres, nesne yolu ve kişisel değer günlüğe, test çıktısına ve rapora YAZILMAZ.
  Test verisi uydurmadır.
- Arayüzde görünen her metin i18n nesnesinden gelir; A1 metinleri BİREBİR yazılır. Yoruma ve test başlığına satır
  numarası yazılmaz. Test kimlikleri harf + tire + sayı biçimindedir (`FN-1`).
- Tasarım sistemi: ham hex renk, rastgele ölçü, `dark:` öneki, ham `<button>` / `<input>` yok; yalnız
  `components/ui/`. Arayüzde rol ya da izin soran kod YAZILMAZ.
- Geçici dosyalar yalnız `os.tmpdir()` altındaki kendi klasöründe; `C:\ProgramData` altına hiçbir şey yazma.
  Bilgisayarın saatini ve disk şifrelemesi durumunu değiştiren komut KOŞMA. `.env` dosyasını okuma, silme.
- Başlattığın her süreci kapat; koşu sonunda `tasklist` ile sana ait `electron.exe`, `postgres.exe`, `postgrest.exe`
  kalmadığını göster. Bir test yalnız zaman aşımıyla düşerse bir kez yeniden koş ve rapora yaz.
- Satır atıf aracını depo KÖKÜNDEN koş: `node .claude/araclar/satir-atif-tara.js --ozet`, `--basliklar --ozet`,
  `--belgeler --ozet` → `"isaretsiz":0`.
- Rapor: değişen / eklenen / silinen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti ·
  karttan sapma (gerekçesiyle) · kapsam dışı bulgular.

---

# EVRE A — taşıma ve araçlar (ürün kodu değişmez)

## P1 — Öğrenci, veli, sınıf ve devam akışları (efor `high`)

**İş.** Önce A3 yardımcısını yaz. Sonra `kabuk.spec.ts` ve `kopruler.spec.ts`in taşıyıcı sayfasını `/login`den
`/hukuki/aydinlatma`ya geçir (hazır ölçütü: sayfanın birinci düzey başlığı); ikinci pencere testi bu yüzden
`/hukuki/kosullar` açar; `mailto:` iddiası, testin sayfaya eklediği `mailto:deneme@ornek.invalid` bağlantısıyla ölçülür.
Test sayısı değişmez (14 + 12). Ardından 13 test:

| Test | Kaynak | Ölçülen |
| --- | --- | --- |
| IA-1 | `ogrenci-ice-aktar` 1 | Şablon indirilir ve okunur; doldurulan dosya yüklenir, öğrenciler listede ve veritabanında; aynı dosya ikinci kez yüklenince satırlar "zaten kayıtlı", yazma kilitli |
| IA-2 | aynı, 2 | CSV yükleme; "Zaten kayıtlı satırları güncelle" açıkken alan güncellenir, öğrenci sayısı artmaz |
| IA-3 | aynı, 3 | Servis ve aidat planı sütunları → fatura önizlemesi → vade → yazma; servis ataması ve fatura sayıları SQL'de |
| IA-4 | `personel-ice-aktar` | Personel şablonu ve toplu yükleme; sayı SQL'de |
| VL-1 | `veliler` | Arama → detay → düzenle → öğrenci bağla → bekleyen kişi talebini onayla; SQL kanıtı |
| SN-1 | `sinif-ogretmen-atama` | Öğretmen atanır; sınıf detayı, Sınıflar kartı ve çocuk künyesinde görünür; kaldırılınca üçünden de gider |
| SN-2 | `sube-dagitimi` | Kapsam → öneri → uygula → sonuç; sınıfsız öğrenciler kapasiteyi aşmadan yerleşir |
| SN-3 | `yil-devri` | Plan → karar → önizleme → uygula → sonuç; yeni yılın sınıf ve kayıtları SQL'de (dosyanın SON testi: yılı değiştirir) |
| MZ-1 | `mazeret-kaydi`, `saglik-kayit` mazeret adımı | Mazeret eklenir, "Onaylandı", Yoklama › Bugün'de "İzinli", öğrencinin Devam sekmesinde görünür |
| UY-1 | `uyarilar` 1 | Bekleyen devamsızlık uyarısı üç sekmede doğru yerde; çocuk sayfasının Devam bölümünde görünür |
| KV-1 | `kvkk-kayit` | Rıza formu penceresi; kâğıt kanallı rıza ver / geri çek ve tarihçe; KVKK talebi kaydı |
| VP-1 | `veri-disa-aktarma` okul | Okul veri paketi: kimlik numarası onay kilidi, dosya okunur, denetim satırı, iptal dosya bırakmaz |
| VP-2 | aynı, personel | Personel veri paketi yönetici yolundan iner ve okunur |

**Dosyalar.** Yeni: `apps/desktop/tests/e2e/yardimci/ekran.ts`, `apps/desktop/tests/e2e/{ice-aktar,sinif-veli,devam-kvkk,veri-paketi}.spec.ts`.
Değişen: `apps/desktop/tests/e2e/{kabuk,kopruler}.spec.ts`.

**Kabul** (`apps/desktop` içinde)

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P1-1 | Yardımcı A3 imzalarıyla birebir | `npm run typecheck && npm run lint` | 0 hata |
| P1-2 | Taşıyıcı sayfa değişti | `npx playwright test tests/e2e/kabuk.spec.ts tests/e2e/kopruler.spec.ts --output .bin/e2e-cikti-p1` | 26 geçti; iki dosyada `/login` 0 satır |
| P1-3 | 13 yeni test | aynı komut, dört yeni dosyayla | 13 geçti |
| P1-4 | Tek başına koşabilirlik | `--grep "IA-3"`, `--grep "SN-2"`, `--grep "VP-1"` ayrı ayrı | her biri 1 geçti |
| P1-5 | Sahte yeşil yok | Üç testte (IA-1, VL-1, MZ-1) beklenen SQL değeri geçici bozulur | üçü de düşer; değer geri alınır, yeniden geçer |
| P1-6 | Süre | dört dosyanın toplam süresi | rapora yazılır |

## P2 — Finans, operasyon ve gezinme akışları (efor `high`)

**İş.** 23 test. A3 yardımcısını P1 yazar; `ekran.ts` gelene dek web spec'lerini oku, dosya gelmeden kopyasını YAZMA.

| Test | Kaynak | Ölçülen |
| --- | --- | --- |
| FN-1 | `aidat-kalemler` | İndirim ve ek kalem tanımı → önizleme → üretim → kalem silme; tutarlar ekranda ve SQL'de aynı |
| FN-2 | `gelir-gider` 1, `operasyon` gider | Gider → belge ekle → düzenle → kopyala |
| FN-3 | aynı, 2 | Süzgeç, pasif kalem, özel kalem |
| FN-4 | aynı, 3 | Gelir kaydı ve iki sayfalı Excel; toplamlar dosyada ve ekranda aynı |
| FN-5 | `analitik` | Analitik raporun üç bloğu dolu; verisiz dönemde boş durum; Excel |
| DA-1 | `disa-aktarim` 1 | Aidatlar Excel: başlık satırı, 9 sütun, satır sayısı; CSV: BOM ve aynı satırlar |
| DA-2 | aynı, 2 | Acil Durum Listesi yazdırma alanı doğru öğrencileri taşır (`window.print` sayaca çevrilir) |
| DA-3 | aynı, 3 | Veliler Excel ve `data.exported` denetim satırı |
| DA-4 | aynı, 4 | Personel CSV |
| OP-1 | `operasyon` izin | İzin kaydı eklenir, listede ve SQL'de |
| OP-2 | aynı, servis | Servis, şoför ve öğrenci ataması |
| OP-3 | `gorusme-notlari` | Not eklenir, panoda takip satırı 1 → tamamlanınca kaybolur → not silinir |
| GZ-1 | `tek-kabuk` | Menünün öğe sayısı ve sırası, özet sekme adları, tek kampüste Kampüsler gizli, pano blok sırası |
| GZ-2 | `komut-kutusu` 1 | Ctrl+K ile öğrenciye, personele, veliye gidilir |
| GZ-3 | aynı, 2 | Hızlı eylem, sınıf, duyuru; son kullanılanlar |
| GZ-4 | `yeni-menusu` | 8 eylem + "Daha fazla" → 15; iki form açılır, adres `?ekle` taşımaz |
| GZ-5 … GZ-8 | `yardim-merkezi` 1 – 4 | Menüden açılır; soru konuyu açar ve sunucu programına istek gitmez; konu bağlantısı gerçek adrese gider; üst çubuk düğmesi ilgili konuyu açar |
| GZ-9 … GZ-11 | `diyalog-boyut` | 1024 × 640 içerikte Belge Ekle, Fatura Üret (20 öğrenci), Şoför Ekle: başlık ve eylem düğmesi pencere içinde, tek kaydırma kabı |

**Dosyalar.** Yeni: `apps/desktop/tests/e2e/{finans,disa-aktar,operasyon,gezinme,diyalog-boyut}.spec.ts`. Değişen: yok.

**Kabul** (`apps/desktop` içinde)

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P2-1 | Tip ve biçem | `npm run typecheck && npm run lint` | 0 hata |
| P2-2 | 23 yeni test | `npx playwright test <beş dosya> --output .bin/e2e-cikti-p2` | 23 geçti |
| P2-3 | Tek başına koşabilirlik | `--grep "FN-4"`, `--grep "DA-3"`, `--grep "GZ-3"` ayrı ayrı | her biri 1 geçti |
| P2-4 | Sahte yeşil yok | FN-1, DA-1, OP-2'de beklenen değer geçici bozulur | üçü de düşer; geri alınır, geçer |
| P2-5 | Diyalog ölçümü gerçekten 640 yükseklikte | GZ-9 çıktısında `innerWidth` / `innerHeight` | 1024 / 640 |
| P2-6 | Süre | beş dosyanın toplam süresi | rapora yazılır |

## P3 — Tarama araçları (Evre A) ve belgeler (Evre B) (efor `medium`)

**İş, Evre A.** `apps/web/scripts/ui-tarama.mjs` ve `buton-tarama.mjs`i masaüstü penceresine uyarla (G14, A4). Ölçüm
işlevleri (`OLCUM`, `ENVANTER`, `HATA_TARA`, `ANLIK`, `PANEL_DURUMU`) ve tıklama yasak listeleri korunur; giriş, taban
adres ve mobil boyut kodu taşınmaz. Yasak listesine "Şimdi kilitle" eklenir. Ekran listesi: web betiğindeki yönetici
listesinin tamamı, öğrenci ve sınıf detayı, `/olmayan-sayfa`; çıkarılan her adres gerekçesiyle raporda. Kayıt penceresi
ve dosya açma `taklitKur` ile; `window.print` sayaca çevrilir. Web betiklerini SİLME (P4).

**İş, Evre B** (lider P4 ilerlerken aynı oturuma iletir). Bu kartın sonucuna göre yalnız şu belgeler: giriş ekranı,
tarayıcı kipi, web e2e, `.env.example`, `emails/` ve `saas-e2e.yml` anlatımı güncellenir. Tarihli kayıt ve §19 satırı
değişmez; hukuki metin değişmez.

**Dosyalar.** Yeni: `apps/desktop/playwright.tarama.config.ts`, `apps/desktop/tests/e2e/tarama/{ortak,ekran.tarama,dugme.tarama}.ts`.
Değişen (A): `apps/desktop/package.json` (yalnız iki betik), `apps/desktop/tsconfig.json` (yalnız `include`). Değişen
(B): `README.md`, `README.en.md`, `teknik-mimari.md` (§13 ve §19 dışı), `apps/desktop/README.md`,
`docs/runbooks/restore.md`, `docs/route-redirects.md`.

**Kabul**

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P3-1 | Ekran taraması iki boy ve iki temada | `npx playwright test --config=playwright.tarama.config.ts ekran` (`TARAMA_TEMA=acik`, sonra `koyu`) | geçti: yatay taşma 0, başlık (`h1`) sayısı her ekranda 1, adsız kontrol 0, konsol ve sayfa hatası 0; öbür ölçümler `ozet.txt`te sayı |
| P3-2 | Düğme taraması | aynı, `dugme` | geçti: ölü düğme 0, sayfa hatası 0, beklenmeyen 4xx / 5xx 0 (beklenenler adıyla listede); `ozet.md` yazılır |
| P3-3 | Araç gerçekten ölçüyor | Sayfaya betikle 2000 px öğe ve işleyicisiz düğme eklenen sınama koşusu | taşma 1, ölü düğme 1 bulunur; sınama kodu geri alınır |
| P3-4 | Olağan e2e tarama dosyalarını görmez | `npx playwright test --list` | listede `tarama` 0 satır |
| P3-5 | Tip ve biçem | `npm run typecheck && npm run lint` | 0 hata |
| P3-6 | Belgeler (Evre B) | `git grep -nE "test:e2e\|\.env\.example\|saas-e2e\|VITE_SUPABASE" -- README.md README.en.md apps/desktop/README.md docs/runbooks docs/route-redirects.md` | 0 satır ya da "kaldırıldı" anlatımı; satır atıf aracı `--belgeler` 0 |

P3-1 ya da P3-2'de sıfır olmayan değer ürün kusuruysa paket onu düzeltmez; ekran, ölçüm ve görüntü lidere gider,
lider kullanıcıya taşır.

### Evre A kapısı (lider)

Üç paket kabul edilmeden Evre B başlamaz: taşıma tablosunun her satırı testin adı ve iddiasıyla karşılaştırılır (web
spec'i yanında açık okunur), `npm run e2e` tam koşulur → **157 geçti** (121 + 36).

---

# EVRE B — söküm

## P4 — Söküm (efor `high`, `frontend-design` becerisi)

Tek paket, dört adım; her adım kendi yeşiliyle kapanır. Bu pakette `apps/web` içinde `npm run build`, ardından
`check:bundle`, `check:headers` ve `apps/desktop` içinde `npm run derle` koşmak serbesttir.

**Adım 1 — Web e2e ağacı ve ona bağlı altyapı.** Önce `tests/node-globals.d.ts` yazılır ve `tsconfig.json`
`include`inden `e2e` çıkar, sonra ağaç silinir (G11). `config.toml`daki iki şablon bloğu ve açıklaması `emails/` ile
AYNI adımda kalkar. `saas-ci.yml`den tetik adımı ve `actions: write` (G15). `package.json`dan `test:e2e`, `ui:tara`,
`ui:satir`, `ui:dugme`, `ui:dugme:ozet`. → `npx tsc --noEmit`, `npm run lint`, aşağıdaki bekçiler yeşil.

**Adım 2 — Giriş ve arkasındaki sayfalar** (G1, G2, G5 – G9). Önce kırmızı: yeni `guards` testleri (anonim → A1 ekranı,
bağlantı `/acilis.html`; boş üyelik → "Okul kaydı bulunamadı", düğme yeniden sorar), `topbar` (köprü yokken çıkış öğesi
yok), Profilim ("E-posta" yok, tanılama araması), yönlendirici (`/login`, `/onboarding`, `/no-organization`,
`/auth/hukuki-onay`, `/invite/x` → "Sayfa bulunamadı"). Rota ağacı: `RequireAuth` → `RequireOrg` → `AppShell` ve Sahne;
hukuki sayfalar, 404 ve `/dev/showcase` değişmez. Yalnız giriş ekranının kullandığı `marka-doku`, `yil-golge`
ve `animate-fade-in-up-gec` yardımcı sınıfları kalkar (`marka-doku-yan` kalır).

**Adım 3 — `VITE_` ve tarayıcı istemcisi** (G3, A2). `vite.config.ts` `test.env`, `.env.example`. `dist` içinde eski
değişken adları ve sabit yerel adres kalmadığı ölçülür.

**Adım 4 — Bekçiler ve masaüstü kalıntısı** (G10). Kapsam tabanları ölçülen değere iner (yalnız bu sökümden doğan
fark, gerekçe satırıyla); izin listeleri: `rol-kalinti` 32 → 29, `platform-kimlik` 8 → 7. Masaüstünde `/login`
hariç yolu ve testlerdeki altı olumsuz iddia kalkar (`kural-erisim` örnek adresi değişir). Yeni gerçek pencere testi OT-1: kurulmamış kökte
`app://ilkadim/` → "Oturum açılamadı", "Tekrar dene" → kurulum sihirbazı; `app://ilkadim/login` → "Sayfa bulunamadı".

**Dosyalar**

*Silinen — kaynak (20):* `apps/web/src/` altında `routes/auth/{login,hukuki-onay}.tsx`,
`routes/{no-organization,onboarding,giris-sonrasi-kapi}.tsx`, `routes/yonlendirme.ts`,
`components/layout/{auth-layout,auth-split-layout}.tsx`, `features/auth/{api,hatirlanan-eposta,messages}.ts`,
`features/auth/components/{form-hata,giris-yontemi-bolumu,sifre-alani}.tsx`, `features/onboarding/api.ts`,
`features/legal/api.ts`, `features/legal/components/{hukuk-altbilgi,hukuk-onay-kutulari,platform-metin-modal}.tsx`,
`lib/oto-taslak.ts`.

*Silinen — test (20):* `apps/web/tests/` altında `{e2e-import-zinciri-bekcisi,e2e-fikstur-deseni,emails-sablon-paritesi}.test.ts`,
`features/{auth-api-legal,auth-api-signout,auth-messages,onboarding-api,legal-api}.test.ts`,
`features/{legal-altbilgi,legal-modal}.test.tsx`,
`routes/{login,hukuki-onay,no-organization,onboarding,giris-sonrasi-kapi,auth-h1-sozlesmesi}.test.tsx`,
`routes/{router-giris-sonrasi-kapi-guard,yonlendirme}.test.ts`, `ui/{auth-layout,auth-split-layout}.test.tsx`.
`legal-modal` içindeki "hukuki metin gövdesinde destek adresi geçmez" iddiası `routes/hukuki-metin.test.tsx`e taşınır.

*Silinen — öbür:* `apps/web/e2e/` (37 dosya, tamamı), `apps/web/.env.example`,
`apps/web/scripts/{ui-tarama,buton-tarama,satir-olc,ozet-uret}.mjs`, `emails/{README.md,dogrulama.html,sifre-sifirlama.html}`,
`.github/workflows/saas-e2e.yml` (K-Y7-30).

*Yeni:* `apps/web/tests/node-globals.d.ts`, `apps/web/tests/tarayici-kipi-kalinti-bekcisi.test.ts`,
`apps/desktop/tests/e2e/oturumsuz.spec.ts`.

*Değişen — web kaynağı:* `lib/{supabase,masaustu}.ts`, `acilis.tsx`, `features/masaustu/{acilis-kapisi.tsx,messages.ts}`,
`hooks/{use-session,use-organization}.tsx`, `routes/{router,guards,not-found}.tsx`, `routes/route-messages.ts`,
`routes/hukuki/metin.tsx`, `routes/settings/hesabim/profil.tsx`, `features/settings/{ayar-dizini,messages}.ts`,
`features/legal/{messages,surumler}.ts`, `features/legal/components/platform-metin-govdesi.tsx`,
`features/onboarding/messages.ts`, `features/lottery/taslak.ts`, `components/layout/{topbar,sidebar,notification-bell}.tsx`,
`components/layout/messages.ts`, `styles/app.css`, `packages/shared/src/auth.ts`; yalnız e2e ya da silinen dosya anan
yorum satırı için: `features/announcements/messages.ts`, `features/children/import/ayristir.ts`,
`features/staff-members/messages.ts`, `features/dashboard/components/gorevler-checklist.tsx`, `components/ui/empty-state.tsx`,
`features/lottery/components/basvuru-sihirbazi.tsx`.

*Değişen — web yapılandırma ve depo:* `apps/web/{package.json,tsconfig.json,tsconfig.node.json,eslint.config.js,vite.config.ts}`
(`package.json`da yalnız `scripts`), `.github/workflows/{saas-ci,saas-deploy}.yml` (`saas-deploy`de yalnız sürüm pini
yorumu), `supabase/config.toml`, `.graphifyignore`.

*Değişen — web testleri:* `{abonelik-kalinti,platform-kimlik-kalinti,rol-kalinti,satir-atif,types-node-kapsam}-bekcisi.test.ts`,
`{legal-sql-paritesi,legal-lazy-guard,appshell-lazy-guard,design-guard,h1-parite-guard,https-guard,firebase-guard}.test.ts`,
`lib/{supabase,masaustu}.test.ts`, `shared/auth.test.ts`, `features/ayar-rotalari-bekci.test.ts`,
`features/masaustu/{acilis-kapisi,kilit-ayarlari-bolumu}.test.tsx`, `features/hukuki-metin.test.tsx`,
`hooks/{use-session-signout,use-organization}.test.tsx`, `components/{app-shell,yukleme-kapisi}.test.tsx`,
`routes/{guards,eski-yol-yonlendirme,hukuki-metin,not-found,settings-profile,fees-index,classes-list,lottery-application-sihirbaz}.test.tsx`,
`ui/{layout,topbar-kilit,topbar-yardim,overlay}.test.tsx`.

*Değişen — yalnız yorum* (silinen dosyayı anan satır; kod değişmez): `apps/web/src/` altında
`components/layout/komut-kutusu-mantik.ts`, `features/fees/components/invoice-items-dialog.tsx`,
`features/legal/metinler.ts` (metin gövdesi DEĞİŞMEZ), `features/masaustu/kurulum-sihirbazi.tsx`,
`features/onboarding/components/classes-step.tsx`, `features/shared/edge-error.ts`, `routes/kok-hata.tsx`;
`apps/web/tests/` altında `{ef-supabase-js-surum-paritesi,kontrast}.test.ts`, `features/data-export-paketler.test.ts`,
`features/onboarding-steps.test.tsx`, `routes/settings-organization.test.tsx`,
`shared/{inter-font-bekcisi,use-locations-mock-bekcisi}.test.ts`; `apps/desktop/src/cekirdek/ilk-kurulum.ts`,
`apps/desktop/tests/ilk-kurulum.test.ts`.

*Değişen — masaüstü:* `src/ana/kurallar/kilit.ts`, `tests/{kural-kilit,kural-erisim}.test.ts`,
`tests/e2e/{ilk-acilis,kilit,panel,yasam-dongusu}.spec.ts`, `tests/e2e/yardimci/{sablon,tur}.ts` (yalnız `/login` satırları).

**Kabul**

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P4-1 | Tip, biçem, derleme | `apps/web`: `npm run typecheck && npm run lint && npm run build && npm run check:bundle && npm run check:headers` | hepsi 0 hata; giriş paketi boyutu önce / sonra rapora |
| P4-2 | Kalıntı yok | `git grep -nE "/login\|signInWithPassword\|VITE_" -- apps/web/src apps/desktop/src apps/desktop/tests ":!apps/desktop/tests/e2e/oturumsuz.spec.ts"` | 0 satır (yorumlar dahil) |
| P4-3 | Derleme ürünü temiz | `grep -rlE "VITE_SUPABASE\|127\.0\.0\.1:54321" apps/web/dist` | 0 dosya |
| P4-4 | Yeni bekçi (önce kırmızı: sökümden önce eşleşme bulur) | `npx vitest run tests/tarayici-kipi-kalinti-bekcisi.test.ts` | geçti; kırmızı çıktının özeti raporda |
| P4-5 | Guard, üst çubuk, Profilim, yönlendirici (önce kırmızı, ayrı ayrı) | `npx vitest run tests/routes/guards.test.tsx tests/ui/topbar-kilit.test.tsx tests/routes/settings-profile.test.tsx tests/routes/eski-yol-yonlendirme.test.tsx tests/features/ayar-rotalari-bekci.test.ts` | geçti; eski adres çifti 30 → 29; `AYAR_DIZINI` 35 |
| P4-6 | Bekçiler | `npx vitest run` + listedeki bütün bekçi dosyaları | geçti; taban ve izin farkları tek tek gerekçeli |
| P4-7 | Web birim testlerinin tamamı | `npx vitest run` (arka planda) | 0 kaldı; dosya sayısı 414 − 20 + 1 = 395; test sayısı farkı dosya dosya açıklanır |
| P4-8 | Masaüstü birim | `apps/desktop`: `npm run typecheck && npm run lint && npx vitest run tests/kural-kilit.test.ts tests/kural-erisim.test.ts` | 0 hata, geçti |
| P4-9 | Gerçek pencere | `npm run derle && npx playwright test tests/e2e/oturumsuz.spec.ts tests/e2e/kabuk.spec.ts tests/e2e/kilit.spec.ts` | OT-1 ve ötekiler geçti |
| P4-10 | Tasarım sayfası köprüsüz açılır | geliştirme sunucusu + `/dev/showcase` (yerleşik tarayıcı; `apps/web/.env` okunmaz) | sayfa çizilir, konsol hatası 0; `/` → "Oturum açılamadı"; ekran görüntüsü açık ve koyu temada |

---

## Review Focus (gözden geçirme odağı)

1. **Sessizce kaybolan akış (P1, P2, lider).** Taşınan test web spec'inin asıl iddiasını değil yalnız "sayfa açıldı"yı
   ölçerse söküm kapsam kaybettirir. Karşılık: P1-5, P2-4 bozma sınaması; Evre A kapısında satır satır karşılaştırma.
2. **Oturum açılamayınca döngü ya da boş ekran (P4).** Uyku sonrası belirteç yenilenemezse kullanıcı boş sayfa değil,
   çıkış yolu olan bir ekran görmeli; yol kendiliğinden dönmemeli. Karşılık: P4-5 `guards`, P4-9 OT-1.
3. **Yerel veritabanı yığını açılmaz (P4, lider).** `config.toml` ile `emails/` birlikte kalkmazsa pgTAP ve parite
   koşulamaz. Karşılık: lider adımı 6, `supabase stop` / `start` + pgTAP + parite.
4. **Silinen dosyaya bağlı gizli tip (P4).** Node bildirimleri eksik taşınırsa `tsc` geçer ama `process` tarayıcı
   koduna sızabilir. Karşılık: P4-1 ve `types-node-kapsam-bekcisi`.
5. **Yarım kalan başvuru (P4).** Çıkış temizliği kalkarken kura başvuru taslağı bozulmamalı. Karşılık:
   `lottery-application-sihirbaz.test.tsx` taslak testleri değişmeden geçer (P4-7).

## Lider adımları

1. Onaydan sonra: DURUM satırı ve kararlar karta; `git status` boş; `npm run build` (web) ve `npm run derle`
   (masaüstü); boş bellek ölçülür.
2. Evre A: P1, P2, P3 açılır; `get_session` ile model ve efor doğrulanır. Aynı anda üç Electron koşusu tek örnek
   kilidine ya da belleğe takılırsa koşular sıraya alınır.
3. Evre A kapısı: değişiklikler okunur, sahiplik `git diff --name-only` ile ölçülür, masaüstü `typecheck`, `lint`, tam
   `vitest`, tam `e2e` (157), `ui:tara` ve `ui:dugme`.
4. Evre B: P4 açılır; P3'e belge işi iletilir. `.claude/araclar/satir-atif-tara.js` ve `yorum-kalinti-tara.js`
   dizin listelerinden `apps/web/e2e` ve `emails` lider tarafından çıkarılır (bekçiyle aynı liste).
5. Kapanış kapıları: web `typecheck`, `lint`, tam `vitest`, `build`, `check:bundle`, `check:headers` · masaüstü
   `typecheck`, `lint`, tam `vitest`, `e2e` → **158 geçti** (157 + OT-1), `duman`, `ui:tara`.
6. Docker yığını (Docker Desktop Terminal panelinden): `npx -y supabase@2.122.0 stop` / `start`, `db reset`, `test db`
   → 116 / 4 957; `apps/desktop/arac/parite.ts` → 0 / 0 / 0. Migration yok.
7. CLAUDE.md: geçiş takvimine Y7-7 satırı; CLI pininin dosya sayısı üçten ikiye; canlı belge listesinden `emails/`;
   migration damga notu `20261214100000`. `graphify update .`
8. Kart "Koşu kaydı", aşama planı satırı, hafıza; Y7-6 kartının DURUM satırına commit `7d5a4861`. 5 satırlık özet ve
   commit onayı. Push Y7 kapanışında.

## Bilinçli olarak kapsam dışı

- `netlify.toml`, `_headers`, `_redirects`, `check:bundle`, `check:headers`, paylaşım görseli ve bulut bekçisi → Y7-8.
- `@playwright/test` ve öbür web paketleri → Y7-9. Web `package.json`unda yalnız betikler değişir.
- Hukuki metinlerin yeniden yazımı ve kura / KVKK metinlerindeki web dönemi anlatımı → Y10; lisans ekranı → Y8-1.
- `user_legal_acceptances` tablosu, `hukuki_onay_ver` işlevi, GoTrue ayarları ve `create-organization` programı:
  veritabanı ve program ağacı bu koşuda değişmez → Y10 söküm adayları.
- CI'daki `VITE_*` sahte değerleri ve CI'nın masaüstüne taşınması → Y8-3.
- Açılışta tanılama düğmesi → Y8-4 (K-Y7-31 (a)).

## Koşu kaydı

### 2026-12-15 — Evre A başladı

- Kart onaylandı; HEAD `7d5a4861`, çalışma ağacında yalnız bu kart.

### 2026-12-15 — Evre A kabul edildi

- **Paketler:** P1 (13 test), P2 (23 test), P3 (tarama araçları). Geri gönderim: P2 bir (OP-1 tarihi UTC günüyle
  karşılaştırıyordu, gece 00:00 – 03:00 arasında düşerdi), P3 bir (tembel açılan pencere ölçülmüyor ve sonraki
  sekmenin envanterini örtüyordu; hata kalıbı yardım metnine takılıyordu). İkisi de ilk seferde kapandı.
- **Lider denetimi:** taşıma tablosunun her satırı web spec'inin iddialarıyla karşılaştırıldı; taşınması kararlaştırılan
  akışlarda kaybolan iddia yok. Masaüstü `typecheck` ve `lint` 0; tam `vitest` 78 dosya / 1 237; tam `e2e` 157 geçti
  (25,8 dk).
- **Taramalar (işçi koşusu, özet dosyaları lider tarafından okundu):** ekran taraması 51 ekran × iki boy × iki tema —
  yatay taşma 0, `h1` ≠ 1 0, adsız kontrol 0, konsol ve sayfa hatası 0. Düğme taraması 48 adres, 1 316 kontrol, 262
  tıklama — ölü düğme 0, beklenmeyen ağ hatası 0; tek etkisiz tıklama "Tanılama dosyası oluştur" (etkisi ana süreçte).
- **Kabul edilen sapmalar:** VL-1'de çocuk adları yerine "+1" kanıtı (adların sırası sabit değil); SN-3'te mezun adayı 7
  yaşında ve yaş grubu boş sınıflara "3-4 yaş" yazılıyor; FN-1, GZ-2, GZ-3 kendi kaydını SQL ile kuruyor (tohum
  kimlikleri); adsız kontrol ölçümü metinli sarmalayan `<label>`ı ad sayıyor; `/lottery` başvuru detayı tohumda yok,
  atlanıyor.
- **Kapsam dışı bulgular (düzeltilmedi):** (1) Veliler listesinde "Çocuklar" hücresindeki adların sırası koşudan koşuya
  değişiyor. (2) Yıl devrinde yaş grubu boş bir sınıf varsa üst yaş sınırı kalkıyor: 7 yaşındaki çocuğa mezuniyet yerine
  terfi öneriliyor. (3) `supabase/seed.sql` sabit kimlikleri istemcinin UUID denetiminden geçmiyor; yalnız tohumlu
  geliştirme kökünü etkiler. (4) Dört ekranda başlık düzeyi atlıyor: duyuru oluşturma, takvim, sağlık, evrak.
- Lider `.claude/araclar/satir-atif-tara.js` ve `yorum-kalinti-tara.js` dizin listelerinden `apps/web/e2e` ve `emails`i
  çıkardı; üç kipte işaretsiz 0.

### 2026-12-15 — Evre B sürerken eklenen izin

- `apps/web/tests/sentry-import-bekcisi.test.ts` P4 dosya listesine eklendi (kullanıcı onayı: "Onaylıyorum"). Yalnız kapsam
  sayımı 562 → 560 ve gerekçe yorumu; sebep 20 kaynak dosyanın silinmesi (580 → 560, lider ölçtü). Başka iddia değişmez.
- `apps/web/tests/features/yardim-icerik.test.ts` aynı gerekçeyle eklendi (kullanıcı onayı: "Onaylıyorum"): iki "ithal sınırı"
  testindeki kapsam sayımı 562 → 560 ve bir gerekçe yorumu. P4'ün tam koşusunda (395 dosya / 7 223 test) kırmızı olan yalnız bu
  iki testti. Ders: kaynak silen paketin kartı yazılırken `apps/web/src` dosya sayısını tabana bağlayan bütün testler sayıyla aranır.

### 2026-12-15 — Evre B ve koşu kabul edildi

- **Paketler:** P4 (söküm) ve P3'ün belge işi geri gönderimsiz kabul. Lider bütün değişiklikleri okudu; silinen 86 dosya
  "Silinen" listeleriyle birebir, değişen dosyaların hepsi kartta.
- **Kapanış kapıları (lider koştu):** web `typecheck`, `lint`, `build`, `check:bundle`, `check:headers` 0; tam `vitest` 395 dosya /
  7 223 test · masaüstü `typecheck`, `lint` 0, `vitest` 78 / 1 237, `e2e` 158 geçti (26,0 dk), `DUMAN_OK`, `ui:tara` temiz ·
  `test db` 116 / 4 957 · `PARITE_OK kume=0 govde=0 bilinenDisi=0` · satır atıf aracı üç kipte işaretsiz 0 · `dist` içinde eski
  bağlantı adı 0 · koşu sonunda kalan süreç yok. P4-10'u (tasarım sayfası, iki tema) yalnız işçi koştu.
- **Ölçülenler:** giriş paketi 248,05 → 204,04 KB (bütçe 296). Web testi 414 → 395 dosya, 7 459 → 7 223 test: silinen 20 dosya
  −219, değişen dosyalar −17 (en büyükleri `legal-lazy-guard` −14, `settings-profile` −7; yeni bekçi +5).
- **Kabul edilen sapmalar:** `ilk-kurulum.test.ts`te bir `describe` başlığı da değişti (silinen dosyayı anıyordu);
  `yukleme-kapisi.test.tsx` sahte oturum kancası dış depoya abone oldu (kapı artık konum okumaz); yeni bekçi masaüstü yol
  kısaltmasını kendi içinde düzeltir. Hukuki metnin 12 000 karakter tavanını ölçen iddia `legal-modal` testiyle kalktı; sürüm
  deseni `legal-sql-paritesi`nde ölçülmeye devam eder.
- **Kapsam dışı bulgular (düzeltilmedi):** (1) silinmiş web e2e dosyalarını ya da `e2e-import-zinciri-bekcisi`ni anan yorumlar:
  `features/{analytics,children,data-export,guardians}/messages.ts`, `packages/shared/src/{children-sabitler,csv}.ts` ve P4
  raporundaki öbür dosyalar; (2) `.gitignore` `.env.example`ı anıyor; (3) `ilk-acilis.spec.ts`te `/auth/hukuki-onay` olumsuz
  iddiası; (4) `teknik-mimari.md` §12.1 Node satırı "üç workflow" diyor. Dördü de Y7-8 kartına devredildi.
- **Devirler:** Y8-4 kartına zorunlu ölçüt — açılış hata ekranında tanılama düğmesi (K-Y7-31 (a)); 24 saati geçen kura taslağı
  Y8-5 KVKK listesine.
- **Dersler:** Git Bash `/` ile başlayan arama desenini dosya yoluna çevirir ve sahte "0 satır" verir: böyle desenler
  `MSYS_NO_PATHCONV=1` ile koşulur ve aynı desenin eski sürümde eşleştiği gösterilir. Yan oturum bildirimiyle başlayan turda yeni
  oturum açılamaz.
