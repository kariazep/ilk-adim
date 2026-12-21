# Y5-5b — Arayüz izin katmanı (2. koşu): kalan sayfa kümeleri ve çekirdek söküm

> **DURUM: ONAYLANDI 2026-12-08 (kullanıcı: "Onaylıyorum" — kart, "Aşama planında düzeltme" 1 … 5 ve liderin
> "K-Y5-17 (a) ile onaylıyor musunuz?" sorusuna yanıt olarak K-Y5-17 (a)). Evre A ve Evre B KABUL EDİLDİ, koşu sonu
> ölçümleri yeşil (2026-12-08; 135 kod / belge dosyası, vitest 397 / 7 146, pgTAP 115 / 4 918, e2e 57 / 57). KAPANDI —
> kullanıcı "Commit et" (2026-12-08), tek yerel commit.**

**Yürütme:** CLAUDE.md "Çalışma düzeni". Lider (Fable 5.2, efor `high`) kod yazmaz; dört paket Opus 5.5 işçi
oturumlarına gider. İki evre: **Evre A** P1, P2, P3 aynı anda; lider üçünü kabul edince **Evre B** P4 tek başına.
Arayüz işi olduğu için dört brief'e de "`frontend-design` becerisi devrede" yazılır. Agent aracı ve iş akışı yok.

**Hedef (K-Y5-10'un ikinci yarısı):** arayüzde rol ve izin soran hiçbir kod kalmaz. Kalan üç sayfa kümesi (para ·
personel, izin, servis · ayar sayfaları, özetler, yardım, gizlilik) `usePermission` / `can()` çağrılarını, sayfa içi
"yetkisiz" dallarını, o dalların metinlerini ve `can()` sonucunu taşıyan değişken ve prop'ları bırakır. Ardından
çekirdek sökülür: `usePermission` kancası, `UnauthorizedState`in "yetkisiz" çeşidi, `RequireYonetim` kapısı ve kapalı
hesap ekranı, sekme ve ayar kataloglarındaki izin alanları ve izin parametreleri; `rol-kalinti-bekcisi` bu adların
geri gelmesini yakalayacak biçimde genişler.

**Görünür fark:** kurucu hesabı için YOK — kurucuda her `can()` zaten `true`, her "yetkisiz" dalı ve kapalı hesap
ekranı ulaşılmaz. Veritabanı, sunucu programı, migration ve tohum değişmez. Kurucu dışında kalan üç fark:

1. KVKK ayar sayfasındaki iki denetim bölümü, "Erişim kayıtları" kartı ve ayar aramasındaki ilgili kayıt bugün
   yalnız kurucuya görünür (`can('org.audit')`). Koşulsuz görünür olur — K-Y5-16 (a) kararının (2026-12-07) bu koşuya
   düşen üç yeri; Y5-5 kartı bunları önceden saymıştı.
2. Kura aday kartında sunucu "yetkisiz" hatası dönerse bugün "İki aşamalı doğrulama gerekiyor" ekranı çıkıyor. İki
   aşamalı doğrulama Y3'te kalktı; bu durumda artık kartın genel hata durumu ("Aday kartı verisi yüklenemedi" +
   "Tekrar dene") görünür (F7).
3. Hukuki metin penceresinin "metin yayımlanmadı" boş durumunda veli için yazılmış ikinci cümle kalkar; tek metin
   kalır (F7).

**Yaklaşım:** önce yapraklar (Evre A), sonra çekirdek (Evre B). Evre A'da sayfalar ve bileşenler kancayı,
`UnauthorizedState`i ve sekme kataloğunun üç parametreli çağrısını KULLANMAYI bırakır; çekirdek dosyalar (kanca,
bileşen, kapı, kataloglar) Evre A boyunca DEĞİŞMEZ. Böylece Evre A'nın üç paketi birbirinin derlemesini kırmaz. Evre
B'de tek işçi artık tüketicisi kalmayan çekirdeği siler ve katalogların imzalarını sadeleştirir.

## Taban

HEAD `419625bc`, dal `dev` (origin'in 8 commit önünde), çalışma ağacı temiz. vitest 398 dosya / 7 245 test · pgTAP
115 / 4 918 · e2e 30 spec 57 / 57 · atlanmış test (`skip` / `todo`) 0.

## Kanıt (lider ölçtü, 2026-12-08; `git grep`, değer akışı taraması ve scratchpad sayım betikleri)

| Olgu | Değer |
|---|---|
| `usePermission` / `use-permission` | 78 satır / 38 dosya (src 31, tests 7); paket dışında 0 |
| `can(` | 81 satır / 39 dosya; paket dışında 0 |
| `UnauthorizedState` ithal eden src dosyası | 25 (24 sayfa ve bileşen + vitrin `group3-section.tsx`) |
| `organization?.role` okuması | 18 satır / 16 dosya; paket dışında 0 |
| `yetkisiz: {` metin bloğu | 19 (P1 4 · P2 5 · P3 10); her birinin kullanıcısı aynı pakette |
| `can()` sonucunu taşıyan ad (değer akışıyla tarandı) | `canManage` (9 src + 6 test dosyası + 1 e2e yorumu), `soforlerGorunur`, `resmiYaziGorunur`, `kuraYetkili`, `denetimYetkili`, `sahipMi` — toplam 133 satır, hepsi P1 … P3'te |
| Değerin prop dışı indiği yerler | kanca parametresi: `useKvkkTalepleri(yetkili)` · sorgu anahtarı ve sorgu işlevi: `routes/leave/index.tsx` (`canManage ? kampus : 'all'`) · olay geri çağrısı: `onKuraGit={kuraYetkili ? … : undefined}` · `?ekle` etkisi: `if (yetkili) set…(true)` (aidat, gelir-gider) |
| Prop'u değişen bileşenlerin bütün çağıranları | kendi paketinde (JSX kullanım taraması): `PersonelListesi`, `IzinListesi`, `GuzergahListesi`, `ServisSekmeCubugu` → P2; `InvoiceKart`, `InvoiceTableRow` (sayfa dosyasının içinde tanımlı) → P1 |
| `grupSekmeleri` üç parametreli çağrı | 10 sayfa (P1 6 · P2 2 · P3 2); tek parametreli biçim Y5-5'ten beri var |
| Ayar katalogları | `ayar-rotalari.ts` 7 izinli sayfa + `IzinKontrol`, `erisebilirMi`, `listelenirMi`, `grupIlkRotasi`, `ilkErisilebilirRota`; `ayar-gruplari.ts` `gorunurGruplar`; `ayar-dizini.ts` 1 izinli kayıt + `aramaEslesenler`. Çağıranlar: `settings-shell.tsx`, `routes/settings/index.tsx`, `grup-yonlendirmesi.tsx`, `komut-kutusu-mantik.ts` ve `sekme-katalogu.ts` (`IzinKontrol` tipini ithal eder) — hepsi P4 |
| Kapı | `guards.tsx` `RequireYonetim` + `KapaliHesap`; `route-messages.ts` `kapaliHesap`; `router.tsx`te `RequireOrg` ile `AppShell` arasında tek satır. Kapıyı ya da kapalı hesap ekranını anan dosya 29 (çoğu yorum) |
| `@shared/permissions` ithal eden kod | src 4 dosya (kanca + üç katalog, üçü yalnız tip) · tests 10 dosya. Sunucu programları (`supabase/functions`) ithal ETMEZ; kendi kopyası `_shared/roller.ts`, `roller-bekci.test.ts` ile `PERMISSIONS`ın üç anahtarına bağlıdır |
| Sunucu hata kodu çevirisi (`includes('yetkisiz')`, `hatalar.yetkisiz`) | src 26 satır / 25 dosya — KALIR (F2); yalnız aday kartındaki 1 satır F7 ile düşer → 25 |
| Bekçi | `tests/rol-kalinti-bekcisi.test.ts`: `IZIN_LISTESI` 11 girdi; "yaşayan adlar" listesi 27 ad, içinde bu koşuda yasaklanacak üçü: `<RequireYonetim />`, `can('member.invite')`, `usePermission()` |
| `teknik-mimari.md` | bu koşunun sildiği adları anan 40 satır; 34'ü §19 öncesinde, 6'sı §19 Karar Kaydı'nda (dokunulmaz) |
| İzin katmanı taşıyan dosya toplamı | 132 (aşama planı 118 demişti; fark: bu koşunun sildiği adı yalnız yorumunda anan dosyalar, e2e ve betik yorumları ve Y5-5'in geçiş dosyası `sekme-katalogu.ts` sayıma eklendi) |
| Rol sanılabilecek ama rol OLMAYAN | `assignment.role === 'asil'` (şoför ataması), `staff_members?.role === 'ogretmen'`, `row.role === 'servis'` (personel görev türü), `sistemdeki-verilerim.tsx` içindeki üyelik rol ETİKETİ — dokunulmaz |

## Kullanıcı kararları (onayda seçilir)

- **K-Y5-17 — `packages/shared/src/permissions.ts` ne olacak?** Dosya izin matrisinin arayüz kopyasıdır (29
  anahtar, 196 satır). Bu koşudan sonra arayüzde okuyanı kalmaz. Veritabanındaki `role_can` ayrı yaşar ve pgTAP ile
  ölçülür (K-Y5-7); sunucu programlarının rol kümeleri (`_shared/roller.ts`) bir bekçi testiyle bu dosyanın üç
  anahtarına (`org.admin`, `org.staff`, `fees.manage`) bağlıdır.
  - **(a) Önerilen — üç anahtara iner.** K-Y5-10'un onaylı metni budur ("sunucu programlarının kullandığı kadarına
    iner"). `PERMISSIONS` yalnız o üç anahtarı taşır; `roleCan` işlevi ve `PermissionKey` tipi silinir;
    `tests/shared/permissions.test.ts` SİLİNİR (yalnız silinen işlevi ve matris örneklerini ölçüyor);
    `permissions-bekci.test.ts` fikstürü üç anahtara iner; `bulletins-api.test.ts` içindeki `roleCan` bloğu silinir.
    `roller-bekci.test.ts` değişmez. vitest dosya sayısı 398 → 397.
  - **(b) Bu koşuda dokunulmaz.** Dosya ve üç testi olduğu gibi kalır (okuyanı yalnız testler olur); karar Y5-7
    kapanış koşusuna ertelenir. P4 beş dosya küçülür.
  - **(c) Tümüyle silinir.** Dosya, üç testi ve `roller-bekci.test.ts` silinir; sunucu programlarının rol kümeleri
    bekçisiz kalır. Önerilmez.

  Kart (a)'ya göre yazıldı. (b) seçilirse P4 listesinden `packages/shared/src/permissions.ts`,
  `tests/shared/permissions.test.ts`, `tests/shared/permissions-bekci.test.ts`, `tests/features/bulletins-api.test.ts`
  ve `e2e/helpers/kurulum.ts` düşer, P4 kabul 8 düşer; başka değişiklik gerekmez.

## Aşama planında düzeltme (bu kartla onaya gelir)

1. Aşama planı ayar kataloglarını ve ayar kabuğunu "ayarlar" kümesine yazmıştı. Kart onları **çekirdek pakete (P4)**
   alır: kataloglar `sekme-katalogu.ts` ve komut kutusuyla aynı izin tipini paylaşıyor, imzaları aynı anda değişmek
   zorunda. Ayar SAYFALARI P3'te kalır.
2. Dosya sayısı 118 → 132 (Kanıt tablosundaki son satır).
3. "Y5-5'in kapsam dışı bulguları" bu koşuda yalnız iki durumda ele alınır: (i) bulgu zaten bir paketin dosyasındaysa,
   (ii) yorum bu koşunun sildiği bir adı (`usePermission`, `RequireYonetim`, kapalı hesap ekranı, `@shared/permissions`
   anahtarı) anıyorsa. Genel rol dönemi yorumları, tüketicisiz test sahteleri ve `membership(role)` /
   `orgValue(role)` test yardımcılarının parametresi **Y5-7**'ye kalır (Y5-7 P2 "bayat yorum ve ölü okuma
   süpürmesi").
4. Bekçi: bu koşu `rol-kalinti-bekcisi`ne yalnız kendi sildiği adları ekler (F9). Rol sabitleri ve Y5'in bütün
   kalıpları Y5-7 P1'in işidir; planın o satırı değişmez.
5. Bu koşuda e2e dosyalarında yalnız yorum düzeltilir (6 dosya); e2e spec sayısı 30 kalır.

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Evre sınırı.** Evre A'da şu dosyalar DEĞİŞMEZ (hepsi P4'ün): `hooks/use-permission.ts`,
  `components/ui/unauthorized-state.tsx`, `routes/guards.tsx`, `routes/router.tsx`, `routes/route-messages.ts`,
  `components/layout/sekme-katalogu.ts`, `components/layout/komut-kutusu-mantik.ts`, `features/settings/ayar-*.ts`,
  `features/settings/components/settings-shell.tsx`, `routes/settings/index.tsx`,
  `routes/settings/grup-yonlendirmesi.tsx`, `packages/shared/**`, `tests/rol-kalinti-bekcisi.test.ts`.
- **F2 — Sunucu hata kodu çevirisi KALIR.** `error.message.includes('yetkisiz')` satırları ve `hatalar.yetkisiz`
  metinleri izin katmanı değil, sunucunun hâlâ fırlattığı bir hata kodunun çevirisidir. Tek istisna F7'deki aday
  kartı satırıdır.
- **F3 — Sayfa "yetkisiz" durumu kalkar.** `if (!can(…)) return <UnauthorizedState …/>`, `const yetkili = can(…)`,
  `const yetkisiz = organization?.role === …` ve onlara bağlı erken dönüş silinir; `enabled: yetkili && X` →
  `enabled: X`; `if (yetkili) set…(true)` → koşulsuz. Kancaların sırası değişmez; yükleniyor / boş / hata durumları
  ve `if (!organization) return null` satırları yerinde kalır.
- **F4 — `can()` sonucu sonuna kadar izlenir (K-Y5-15 (a)); ad değil DEĞER izlenir.** Değişken silinir, `true` kolu
  kalır, `false` kolu silinir. Değer bir bileşene prop olarak, bir kancaya parametre olarak ya da bir sorgu
  anahtarına / sorgu işlevine iniyorsa orada da sökülür (prop ve parametre tanımıyla birlikte; bileşenin testi ve
  vitrin örneği aynı pakette). `const x = true` bırakmak ya da prop'a sabit `true` geçmek söküm sayılmaz. Değerin
  indiği dosya paket listesinde değilse işçi durur ve sorar. İstisna: `DevirSonucAdimi`in `onKuraGit` prop'u bir
  olay geri çağrısıdır, isteğe bağlı kalır; sihirbaz onu koşulsuz geçer.
- **F5 — Metinler.** 19 `yetkisiz: { … }` bloğu, `adayKarti.aal2Gerekli`, `ROTA_METIN.kapaliHesap` ve
  `modal.bosAciklamaVeli` silinir; `modal.bosAciklamaOwner` anahtarı `bosAciklama` adını alır (metni değişmez).
  Silmeden önce `git grep` ile src ve tests içinde kullanıcısı kalmadığı ölçülür.
- **F6 — Testler.** Rol dışı kimlikle (`'teacher'`, `'parent'`, `'accounting'`) koşan test ve "yetkisiz durumu
  görünür" testi SİLİNİR; `usePermission` sahteleri kaldırılır. Kurucu kimliğiyle koşan her test KALIR;
  "`canManage=false` iken düğme görünmez" testi silinir, "`canManage=true` iken görünür" testi prop'suz hâliyle
  kalır. Rol tablosu (`it.each`) yalnız yaşayan role iner. `skip` / `todo` YOK. Her test dosyasında önce / sonra
  test sayısı raporlanır; hiçbir test dosyası 0 teste inmez (silinmesi kartta yazılı dosya hariç).
- **F7 — Tek tek dallar.**
  - `features/lottery/components/aday-karti.tsx`: sunucu "yetkisiz" hatasına özel dal ve `UnauthorizedState`
    kalkar; hata, bileşenin mevcut genel hata dalına düşer. Testi "sunucu 'yetkisiz' dönerse genel hata durumu ve
    'Tekrar dene' görünür" olarak yeniden yazılır.
  - `routes/help.tsx`: `rol` okuması ve `UnauthorizedState` dalı kalkar; katalog koşulsuz kurulur;
    `if (!organization) return null` kalıbı yeterlidir.
  - `features/fees/components/odeme-belgeleri-dialog.tsx`: `yonetici` değişkeni kalkar; silme koşulu yalnız belge
    durumuna bakar.
  - `routes/settings/kayit/kvkk.tsx`: `denetimYetkili` kalkar, iki bölüm koşulsuz görünür (K-Y5-16 (a));
    `useKvkkTalepleri` parametresiz çağrılır ve `features/privacy/api.ts` içindeki `enabled` parametresi silinir.
  - `features/privacy/components/hukuki-metin-modal.tsx`: `sahipMi` kalkar; boş durumda tek metin.
  - `routes/leave/index.tsx`: `canManage ? X : Y` biçimindeki her ifade `X` koluna iner (kampüs süzgeci KORUNUR).
- **F8 — Çekirdeğin hedef biçimi (P4).** İmzalar "Paketler arası arayüz"dedir. `RequireYonetim` tümüyle kalkar:
  K-Y5-10 onu "oturum + üyelik kapısına" indiriyordu, o kapı zaten `RequireOrg`dur; ikinci bir geçiş bileşeni
  bırakılmaz. `router.tsx`te `RequireOrg`un çocuğu doğrudan `AppShell` olur; rota listesi ve sırası değişmez.
  `UnauthorizedState` yalnız `tur="kilitli"` çeşidiyle yaşar (Y6'da sağlık ekranlarına bağlanacak; çağrı biçimi
  `<UnauthorizedState tur="kilitli" />` değişmez). `routes/settings/index.tsx` içindeki "tek grup görünüyorsa ilk
  sayfaya yönlen" dalı kalkar (dört grup her zaman görünür).
- **F9 — Bekçi genişletmesi (P4, kırmızı-önce).** `tests/rol-kalinti-bekcisi.test.ts` içindeki `DESENLER`e, her
  biri kendi `ornek`iyle, şu adlar eklenir: `usePermission`, `use-permission`, `RequireYonetim`, `KapaliHesap`,
  `kapaliHesap`, `erisebilirMi`, `ilkErisilebilirRota`, `IzinKontrol`, tırnaklı anahtarla `can('…')` çağrısı ve
  `tur="kilitli"` taşımayan `<UnauthorizedState` etiketi (K-Y5-17 (a) ise ayrıca `roleCan`). "Yaşayan adlar"
  listesinden `<RequireYonetim />`, `can('member.invite')` ve `usePermission()` çıkar (27 → 24). Sıra: desenler
  ÖNCE eklenir ve bekçinin KIRMIZI verdiği görülür (ihlal listesi rapora girer), sonra söküm tamamlanır. Söküm
  yüzünden gerçek eşleşmesini yitiren `IZIN_LISTESI` girdisi çıkarılır ve sayı iddiası güncellenir.
- **F10 — Yorumlar.** Dokunulan dosyada söküm yüzünden YANLIŞ kalan yorum düzeltilir ya da silinir; yoruma satır
  numarası yazılmaz (G107). Listedeki "yalnız yorum" dosyalarında başka değişiklik yapılmaz; oradaki iş, bu koşunun
  sildiği adı anan cümleyi bugünkü duruma göre düzeltmektir.
- **F11 — Belge işi (P4).** `teknik-mimari.md`de §19 öncesindeki 34 satırın her biri ya bugünkü duruma göre
  düzeltilir ya da "Y5-5b (2026-12-08): kalktı" notu alır; anlatım paragrafı silinmez; §19 satırlarına dokunulmaz
  (§19'a karar satırını lider yazar).
- **F12 — Dokunulmayanlar.** `useOrganization` kancası ve döndürdüğü `role` alanı, `@shared/roles`,
  `supabase/**`, `tests/shared/roller-bekci.test.ts`, `tests/satir-atif-bekcisi.test.ts`,
  `tests/platform-kimlik-kalinti-bekcisi.test.ts`, `components/ui/messages.ts`, Kanıt tablosunun son satırındaki
  dört yer, giriş ekranı, hukuki metinlerin içeriği.
- **F13 — Sayım / liste iddiası (CLAUDE.md 2026-11-18 istisnası).** Paketin kabul komutunda adı geçen bir test
  dosyasında yalnız sayım ya da liste iddiası değişecekse yeniden onay gerekmez; lider izni verir, karta not düşer.
- **F14 — Yeni npm paketi, yeni dosya, yeni soyutlama YOK.** Bu koşu yalnız siler ve sadeleştirir.

## Paketler arası arayüz (önceden sabit)

- **Evre A paketleri birbirine:** ortak dosya yok. Başka paketin `messages.ts` dosyasından metin OKUMAK serbesttir;
  başka paketin dosyası değiştirilmez.
- **Evre A → P4 (Evre A sonunda doğru olması gerekenler):** `hooks/use-permission.ts` ve
  `components/ui/unauthorized-state.tsx` dosyalarını P4 dışından ithal eden dosya kalmaz (bugün 25 ve 24);
  `grupSekmeleri` yalnız tek parametreyle çağrılır; P1 … P3 test dosyalarında `ilkErisilebilirRota`,
  `PermissionKey`, `roleCan` ve `use-permission` geçmez.
- **P3 içi:** `useKvkkTalepleri(): KvkkTalepleriResult` (parametresiz).
- **P4 içi yeni imzalar** (P4 dışında çağıranı yok):
  - `grupSekmeleri(grup: SekmeGrubu): SekmeTanimi[]` — `SekmeTanimi.izin` alanı ve katalogdaki `izin` değerleri
    kalkar.
  - `listelenirMi(r: Pick<AyarRotasi, 'cokKampus'>, kampusSayisi: number): boolean`
  - `grupIlkRotasi(grup: GrupSlug): string` — grubun katalogdaki ilk sayfası.
  - `gorunurGruplar(kampusSayisi: number): AyarGrubu[]`
  - `aramaEslesenler(aranan: string, kampusSayisi: number): AramaSonucu[]`
  - Silinenler: `IzinKontrol`, `erisebilirMi`, `ilkErisilebilirRota`, `AyarRotasi.izin`, `AyarKaydi.izin`,
    `usePermission`, `RequireYonetim`, `KapaliHesap`, `ROTA_METIN.kapaliHesap`.
  - `UnauthorizedStateProps = Omit<EmptyStateProps, 'icon' | 'title' | 'tone'> & { tur: 'kilitli'; title?: string }`
  - K-Y5-17 (a): `PERMISSIONS` üç anahtar (`org.admin`, `org.staff`, `fees.manage`); `roleCan` ve `PermissionKey`
    silinir.

## Paketler

Yollar `apps/web/` altındadır (P4'ün son iki satırı hariç).

### P1 — Para: aidat, gelir-gider, hatırlatma, kura · Evre A · efor `high` · 26 dosya (src 16, test 10; 377 test satırı)

**İş:** F3 … F7. Aidatlar (liste, planlar), Gelir-Gider, Hatırlatmalar ve Kura (başvurular, başvuru sihirbazı,
çekiliş, sonuçlar) sayfalarından izin katmanı kalkar. `routes/fees/index.tsx` içinde tanımlı `InvoiceKart` ve
`InvoiceTableRow`un `canManage` ve `resmiYaziGorunur` prop'ları (ve `kalemDuzenlenebilir` içindeki `&& canManage`)
sökülür; iki bileşenin dışa aktarımı değişmez. Ödeme belgeleri penceresi ve aday kartı F7'ye göre.

**Dosyalar:**
`src/routes/fees/`: `index.tsx`, `plans.tsx` · `src/routes/finance/analytics.tsx` ·
`src/routes/reminders/manual.tsx` · `src/routes/lottery/`: `applications.tsx`, `basvuru-sihirbazi.tsx`, `draw.tsx`,
`results.tsx` · `src/features/fees/`: `components/odeme-belgeleri-dialog.tsx`, `messages.ts` ·
`src/features/lottery/`: `components/aday-karti.tsx`, `messages.ts` · `src/features/finance/`:
`components/finans-grafikler.tsx` (yalnız yorum), `components/gider-listesi.tsx` (yalnız yorum), `messages.ts` ·
`src/features/reminders/messages.ts` · `tests/routes/`: `fees-index.test.tsx`, `fees-kart.test.tsx`,
`fees-plans.test.tsx`, `finance-analytics.test.tsx`, `reminders-manual.test.tsx`,
`lottery-application-sihirbaz.test.tsx`, `lottery-applications.test.tsx`, `lottery-draw.test.tsx`,
`lottery-results.test.tsx` · `tests/features/fees/odeme-belgeleri-dialog.test.tsx`

### P2 — Personel, izin, servis · Evre A · efor `medium` · 23 dosya (src 14, test 8, e2e 1; 132 test satırı)

**İş:** F3 … F6. Personel (liste, içe aktarma), İzinler ve Servis sayfaları. `canManage` dört bileşenden
(`PersonelListesi`, `IzinListesi`, `GuzergahListesi` ve `ServisSekmeCubugu`in `soforlerGorunur` prop'u) sökülür;
`routes/leave/index.tsx` F7'ye göre; `routes/transport/index.tsx` içindeki şoförler sekmesinin "yetkisiz" dalı
(`DRIVERS_METIN.yetkisiz`) kalkar. Vitrindeki `canManage=false` salt-okunur örneği kalkar. `e2e/operasyon.spec.ts`
içinde yalnız iki yorum düzeltilir (`canManageOthers` ve kapalı hesap atfı).

**Dosyalar:**
`src/routes/staff/`: `index.tsx`, `import.tsx` · `src/routes/leave/index.tsx` · `src/routes/transport/index.tsx` ·
`src/features/staff-members/`: `components/personel-listesi.tsx`, `messages.ts` · `src/features/leave/`:
`components/izin-listesi.tsx`, `messages.ts` · `src/features/transport/`: `components/guzergah-listesi.tsx`,
`components/servis-sekme-cubugu.tsx`, `messages.ts` · `src/features/drivers/messages.ts` ·
`src/features/data-export/components/personel-veri-paketi-eylemi.tsx` (yalnız yorum) ·
`src/routes/dev/showcase/operasyon-section.tsx` · `tests/routes/`: `staff.test.tsx`, `staff-import.test.tsx`,
`staff-vurgu-tekrar.test.tsx`, `leave.test.tsx`, `transport.test.tsx`, `transport-soforler.test.tsx` ·
`tests/features/`: `personel-listesi-bos-durum.test.tsx`, `personel-listesi-vurgu.test.tsx` ·
`e2e/operasyon.spec.ts` (yalnız yorum)

### P3 — Ayar sayfaları, özetler, yardım, gizlilik · Evre A · efor `high` · 35 dosya (src 24, test 11; 232 test satırı)

**İş:** F3 … F7. Yedi ayar sayfası (okul bilgileri, kampüsler, eğitim yılı, evrak, KVKK, günlük akış, devamsızlık),
iki özet sayfası, Yardım Merkezi; gizlilik bileşenleri (`ErisimKayitlari`in kendi "yetkisiz" dalı, hukuki metin
penceresi) ve yıl devri sihirbazındaki `kuraYetkili`. `routes/settings/okul/egitim-yili.tsx` içindeki
`gecerliOrgId = yetkili && orgId ? orgId : ''` ifadesi `yetkili` olmadan yazılır. Y5-5'in bilinçli bıraktığı iki
blok (`BULTEN_METIN.yetkisiz`, `ATTENDANCE_ALERT_METIN.ayarlar.yetkisiz`) bu pakette silinir. Ayar katalogları ve
ayar kabuğu bu paketin DEĞİLDİR (F1).

**Dosyalar:**
`src/routes/settings/okul/`: `bilgiler.tsx`, `kampusler.tsx`, `egitim-yili.tsx` · `src/routes/settings/kayit/`:
`evrak.tsx`, `kvkk.tsx` · `src/routes/settings/isleyis/`: `gunluk-akis.tsx`, `devamsizlik.tsx` ·
`src/routes/settings/hesabim/profil.tsx` (yalnız yorum) · `src/routes/ozet/`: `ogretmen.tsx`, `veli.tsx` ·
`src/routes/help.tsx` · `src/features/privacy/`: `api.ts`, `components/erisim-kayitlari.tsx`,
`components/hukuki-metin-modal.tsx`, `messages.ts` · `src/features/academic-year/`:
`components/devir-sihirbazi.tsx`, `tipler.ts` (yalnız yorum), `messages.ts` · `src/features/settings/messages.ts` ·
`src/features/attendance-alerts/messages.ts` · `src/features/bulletins/messages.ts` ·
`src/features/locations/messages.ts` · `src/features/help/messages.ts` · `src/features/summaries/messages.ts` ·
`tests/routes/`: `settings-organization.test.tsx`, `settings-locations.test.tsx`, `settings-egitim-yili.test.tsx`,
`settings-evrak.test.tsx`, `settings-privacy.test.tsx`, `settings-bulletins.test.tsx`,
`settings-attendance-alerts.test.tsx`, `ozet-ogretmen.test.tsx`, `ozet-veli.test.tsx`, `help.test.tsx` ·
`tests/features/hukuki-metin.test.tsx`

### P1 / P2 / P3 ortak kabul (her paket kendi dosya listesiyle; hepsi `apps/web` içinde)

Bugünkü değerler (temiz ağaçta ölçüldü, sıra P1 · P2 · P3) ayraç içindedir; hedef her birinde 0'dır.

1. `git grep -nE "usePermission|use-permission|UnauthorizedState|unauthorized-state|\bcan\(" -- <paket dosyaları>`
   → 0 satır, yorum dahil (bugün 54 · 24 · 93).
2. `git grep -nE "\b(canManage|canManageOthers|soforlerGorunur|resmiYaziGorunur|kuraYetkili|denetimYetkili|sahipMi)\b" -- <paket dosyaları>`
   → 0 satır (bugün 29 · 89 · 15).
3. `git grep -nE "\.yetkisiz\.(baslik|aciklama)|\bconst (yetkili|yetkisiz)\b|!yetkisiz\b|\byetkili &&|aal2Gerekli" -- <paket dosyaları>`
   → 0 satır (bugün 67 · 26 · 64).
4. `git grep -nE "^\s*yetkisiz: \{" -- <paketin messages.ts dosyaları>` → 0 satır (bugün 4 · 5 · 10).
5. `git grep -nE "organization\??\.role|'(teacher|parent|accounting)'" -- <paket dosyaları>` → 0 satır (bugün
   25 · 25 · 22).
6. `git grep -nE "grupSekmeleri\([^)]*," -- <paket dosyaları>` → 0 satır (bugün 6 · 2 · 2).
7. `git grep -nE "RequireYonetim|@shared/permissions|roleCan|PermissionKey|ilkErisilebilirRota|erisebilirMi|IzinKontrol|[Kk]apalı hesap" -- <paket dosyaları>`
   → 0 satır, yorum dahil (bugün 3 · 11 · 3).
8. `git grep -nE "includes\('yetkisiz'\)|hatalar?\.yetkisiz" -- src | wc -l` → P2 ve P3'ün dosyalarındaki satırlar
   değişmez (3 ve 3); P1'de 4 → 3 (yalnız aday kartı satırı düşer). Evre A sonunda toplam 25.
9. `git diff -U0 -- <paket dosyaları> | grep -cE "^\+.*\b(const|let) \w+ = true\b|^\+.*=\{true\}"` → 0 (F4: sabit
   `true` ile sökülmüş gibi bırakma yok; gerçek bir `={true}` eklemesi varsa raporda gerekçeli).
10. `npx tsc --noEmit` çıkış 0 · `npx vitest run <paket test dosyaları>` yeşil · `npx vitest run
    tests/design-guard.test.ts tests/rol-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts
    tests/h1-parite-guard.test.ts` yeşil. P3 ayrıca: `npx vitest run tests/routes/settings-kvkk-kart.test.tsx
    tests/routes/settings-locations-kart.test.tsx tests/features/privacy/erisim-kayitlari-kart.test.tsx
    tests/features/academic-year/devir-sonuc-adimi.test.tsx` yeşil (dosyalar değişmeden). P1 ayrıca: `npx vitest
    run tests/routes/fees-plans-kart.test.tsx tests/routes/finance-analytics-kart.test.tsx
    tests/routes/lottery-applications-kart.test.tsx tests/print-alanlari.test.tsx` yeşil (dosyalar değişmeden).
11. Rapor: test dosyası başına önce / sonra test sayısı ve silinen her test için tek satır gerekçe ("rol dışı
    kimlik", "yetkisiz durumu", "`canManage=false` kolu"); 0 teste inen dosya yok; `skip` / `todo` 0. Değer akışı:
    silinen her türev değişken için "nerede doğdu → nereye indi → orada ne oldu" tek satır.
12. `git status --short` içinde işçinin beyan ettiği dosyalar kendi listesinin alt kümesidir (öbür paketlerin
    dosyaları aynı anda değişiyor olabilir; işçi yalnız kendi listesini beyan eder). İşçi `npm run build`,
    `npm install`, `supabase db reset` ve e2e KOŞMAZ.

### P4 — Çekirdek, kataloglar, bekçi, belge · Evre B · efor `high` · 48 dosya (src 18, test 20, e2e ve betik 8, paylaşılan 1, belge 1)

**İş:** F8 … F11 ve K-Y5-17. Kanca dosyası silinir; `UnauthorizedState` tek çeşide iner; `RequireYonetim`,
`KapaliHesap` ve metni silinir, yönlendirici düzleşir; sekme ve ayar kataloglarından izin alanları ve izin
parametreleri çıkar, çağıranları (ayar kabuğu, ayar ana sayfası, grup yönlendirmesi, komut kutusu) yeni imzalara
geçer; vitrindeki "yetkisiz" örnekleri kalkar, `tur="kilitli"` örneği kalır; bekçi genişler; `permissions.ts` üç
anahtara iner; `teknik-mimari.md` güncellenir. "Yalnız yorum" dosyalarında bu koşunun sildiği adı anan cümle
düzeltilir.

**Dosyalar:**
`src/hooks/use-permission.ts` (SİLİNİR) · `src/components/ui/unauthorized-state.tsx` · `src/routes/`: `guards.tsx`,
`route-messages.ts`, `router.tsx`, `dashboard.tsx` (yalnız yorum) · `src/components/layout/`: `sekme-katalogu.ts`,
`komut-kutusu-mantik.ts`, `nav-items.ts` (yalnız yorum) · `src/features/settings/`: `ayar-rotalari.ts`,
`ayar-gruplari.ts`, `ayar-dizini.ts`, `components/settings-shell.tsx` · `src/routes/settings/`: `index.tsx`,
`grup-yonlendirmesi.tsx` · `src/routes/dev/showcase/group3-section.tsx` · `src/features/children/messages.ts`
(yalnız yorum) · `src/features/dashboard/messages.ts` (yalnız yorum) · `tests/routes/`: `guards.test.tsx`,
`eski-yol-yonlendirme.test.tsx`, `dashboard.test.tsx` (yalnız yorum), `settings-profile.test.tsx` (yalnız yorum) ·
`tests/ui/`: `unauthorized-state.test.tsx`, `sidebar.test.tsx` (yalnız yorum) · `tests/components/`:
`sekme-katalogu.test.ts`, `app-shell.test.tsx` (yalnız yorum) · `tests/features/`: `ayar-gruplari.test.ts`,
`ayar-rotalari-bekci.test.ts`, `ayar-hub.test.tsx`, `settings-shell.test.tsx`, `yardim-icerik.test.ts`,
`bulletins-api.test.ts` · `tests/hooks/use-organization.test.tsx` · `tests/rol-kalinti-bekcisi.test.ts` ·
`tests/h1-parite-guard.test.ts` (yalnız yorum) · `tests/nav-items-ozet.test.ts` (yalnız yorum) · `tests/shared/`:
`permissions.test.ts` (SİLİNİR), `permissions-bekci.test.ts` · `e2e/`: `gorusme-notlari.spec.ts`,
`mazeret-kaydi.spec.ts`, `komut-kutusu.spec.ts`, `yardim-merkezi.spec.ts`, `yeni-menusu.spec.ts`,
`helpers/kurulum.ts` (altısı yalnız yorum) · `scripts/`: `buton-tarama.mjs`, `ui-tarama.mjs` (ikisi yalnız yorum) ·
depo kökünden: `packages/shared/src/permissions.ts` · `teknik-mimari.md`

**P4 kabul** (komutlar `apps/web` içinde; "bekçi" = `tests/rol-kalinti-bekcisi.test.ts`):

1. `test ! -e src/hooks/use-permission.ts` · `git grep -nE "usePermission|use-permission" -- src tests e2e scripts`
   → yalnız bekçi (bugün 78 satır / 38 dosya).
2. `git grep -nE "\bcan\(" -- src tests e2e` → yalnız bekçi (bugün 81 satır / 39 dosya).
3. `git grep -l "UnauthorizedState" -- src tests` → tam beş dosya: `src/components/ui/unauthorized-state.tsx`,
   `src/components/ui/messages.ts`, `src/routes/dev/showcase/group3-section.tsx`,
   `tests/ui/unauthorized-state.test.tsx`, bekçi · `git grep -nE "<UnauthorizedState" -- src | grep -v 'tur="kilitli"'`
   → 0 satır.
4. `git grep -nE "RequireYonetim|KapaliHesap|kapaliHesap|[Kk]apalı hesap" -- src tests e2e scripts` → yalnız bekçi
   ve `tests/satir-atif-bekcisi.test.ts` içindeki bir tarihçe yorumu (bugün 69 satır / 29 dosya) ·
   `git grep -cE "\bpath:" src/routes/router.tsx` → 71 (rota sayısı değişmez).
5. `git grep -nE "erisebilirMi|ilkErisilebilirRota|IzinKontrol" -- src tests e2e` → yalnız bekçi (bugün 30 satır /
   9 dosya).
6. `git grep -nE "organization\??\.role" -- src tests` → yalnız `tests/hooks/use-organization.test.tsx` içinde 1 satır
   (kancanın kendi testi, döndürdüğü `role` alanını ölçer; bugün 18 satır / 16 dosya).
7. `git grep -nE "grupSekmeleri\([^)]*,|^\s*izin\??: |\bizin: '" -- src/components/layout/sekme-katalogu.ts
   src/features/settings/ayar-rotalari.ts src/features/settings/ayar-dizini.ts tests/components/sekme-katalogu.test.ts
   tests/features/ayar-gruplari.test.ts tests/features/ayar-rotalari-bekci.test.ts` → 0 satır.
8. K-Y5-17 (a): `test ! -e tests/shared/permissions.test.ts` · `git grep -nE "roleCan|PermissionKey" -- src tests
   ../../packages/shared/src` → yalnız bekçi ve `tests/platform-kimlik-kalinti-bekcisi.test.ts` (fikstür örneği) ·
   `git grep -l "@shared/permissions" -- src tests` → tam üç dosya: `tests/shared/permissions-bekci.test.ts`,
   `tests/shared/roller-bekci.test.ts`, `tests/satir-atif-bekcisi.test.ts` · `PERMISSIONS` tam üç anahtar.
9. Bekçi: raporda kırmızı-önce çıktısı (yeni desenler eklendikten sonra, söküm bitmeden bekçinin verdiği ihlal
   listesi); sonda `npx vitest run tests/rol-kalinti-bekcisi.test.ts` yeşil; eklenen her desenin `ornek`i var;
   "yaşayan adlar" 24; `IZIN_LISTESI` sayısı raporda önce / sonra.
10. Ayar kataloğu davranışı korunur: tek kampüste "Kampüsler" sayfası grup şeridinde, ayar aramasında ve komut
    kutusunda listelenmez, çok kampüste listelenir — `tests/features/ayar-gruplari.test.ts` ve
    `tests/components/komut-kutusu-mantik.test.ts` içindeki bu testler kalır ve yeşildir (komut kutusu testi
    değişmeden).
11. `npx tsc --noEmit` çıkış 0 · tam `npx vitest run` yeşil (arka planda; çıktı ve çıkış kodu dosyaya; Evre B'de
    başka işçi yok) · `npm run lint` hata 0.
12. Belge: `git grep -nE "usePermission|use-permission|UnauthorizedState|RequireYonetim|KapaliHesap|[Kk]apalı hesap|permissions\.ts|roleCan" -- ../../teknik-mimari.md`
    çıktısında §19 öncesindeki her satır bugünkü durumu anlatır ya da tarihli not taşır (rapor satır satır) ·
    `node ../../.claude/araclar/satir-atif-tara.js --belgeler --ozet` → 0 · `node ../../.claude/araclar/tablo-tara.js
    ../../teknik-mimari.md` → §19 dışı üç sayaç 0 · `git diff --stat ../../teknik-mimari.md` silinen anlatım
    paragrafı göstermez.
13. Rapor: test dosyası başına önce / sonra test sayısı ve silinen her test için tek satır gerekçe; 0 teste inen
    dosya yalnız `tests/shared/permissions.test.ts` (silinir); `skip` / `todo` 0.
14. `git status --short` ⊆ P4 listesi (Evre A'nın kabul edilmiş değişiklikleri ağaçta durur; işçi onlara dokunmaz).
    İşçi `npm run build`, `npm install`, `supabase db reset` ve e2e KOŞMAZ.

## Review Focus (bu koşuya özgü)

1. **Kanca sırası bozulur.** Erken dönüş silinirken altındaki kancalar koşullu kalır ya da `enabled` koşulu yanlış
   sadeleşir → her sayfada `enabled` satırları önce / sonra karşılaştırılır; `react-hooks/rules-of-hooks` lint'i
   yeşil; sayfanın yükleniyor / boş / hata testleri kalır.
2. **Sahte yeşil.** Rol testleri silinirken kurucu testi de gider → F6 sayımı; hiçbir test dosyası 0'a inmez; lider
   silinen test başlıklarını `git diff`ten okur.
3. **Kampüs süzgeci izinle birlikte kaybolur.** `canManage ? kampus : 'all'` yanlış kola iner ya da ayar
   kataloğundaki `cokKampus` süzgeci izin süzgeciyle birlikte silinir → F7 (izinler), P4 kabul 10; izinler ve
   personel sayfalarının kampüs testleri kalır.
4. **Kapı kalkınca rota ağacı bozulur.** `/help`, `/settings/hesabim` ve eski adres yönlendirmeleri bugün
   `RequireYonetim`in çocuğu → P4 kabul 4 (rota sayısı 71), `eski-yol-yonlendirme.test.tsx`, e2e
   `ayarlar-yonlendirme` ve `ogretmen-odasi-yonlendirme`.
5. **Sunucu hata çevirisi yanlışlıkla silinir** ("yetkisiz" sözcüğü iki anlamda geçiyor) → ortak kabul 8.
6. **Yarım sökülen değer.** Prop bileşende kalır ama çağıran geçmez, kanca parametresi kalır, değişken sabit `true`
   olur → `tsc --noEmit`, ortak kabul 2 ve 9, rapordaki değer akışı satırları.

## Lider kabulü

**Evre A sonu (P1, P2, P3):** `git diff --name-only` ↔ üç liste · her paketin ortak kabul 1 … 12'si yeniden koşulur
· ithal taraması: `use-permission` ve `unauthorized-state` dosyalarını P4 dışından ithal eden dosya 0 ·
`npx tsc --noEmit` · tam `npx vitest run` · `npm run lint`. Yeşilse Evre B açılır (kullanıcı mesajıyla başlayan bir
turda; uzaktan kumanda kuralı).

**Koşu sonu:** `git diff --name-only` ↔ dört liste · P4 kabul 1 … 14 tek tek · `npx tsc --noEmit` · tam
`npx vitest run` (beklenen: dosya sayısı 398 → 397, test sayısı raporlardaki düşüşlerin toplamı kadar azalır) ·
`npm run lint` · `npm run build` + `check:bundle` + `check:headers` · `npm run ui:tara` (önizleme sunucusuyla) ·
`npx -y supabase@2.122.0 db reset` → `test db` (`Files=115, Tests=4918` değişmez) → tam e2e (30 spec, 57 / 57) ·
tarayıcıda duman turu (giriş sonrası konsol hatası 0): Ayarlar ana sayfası, ayar araması, grup adresinden
yönlendirme, KVKK sayfası ve erişim kayıtları; Aidatlar, Gelir-Gider, Kura başvuruları ve aday kartı, Personel,
İzinler, Servis (şoförler sekmesi), Raporlar özetleri, Yardım Merkezi · `git status --short` içinde `supabase/`
satırı yok · `graphify update .` · Y5-5 kartına commit kimliği `419625bc` · aşama planına beş düzeltme ve K-Y5-17 ·
`teknik-mimari.md` §19'a karar satırı · hafıza · 5 satırlık özet · commit yalnız kullanıcı onayıyla (push Y5 aşama
kapanışında).

## Kapsam dışı bulgular

Y5-5'ten devralınıp Y5-7'ye bırakılanlar (bu koşuda kimsenin işi değildir):

1. Test yardımcıları `membership(role)` / `orgValue(role)` hâlâ rol parametresi alıyor (yalnız kurucu ile
   çağrılıyor).
2. `features/notifications/api.ts`, `features/dashboard/components/dikkat-gerektirenler.tsx`,
   `features/classes/api.ts`, `features/announcements/api.ts`, `sablon-kutuphanesi.tsx`, `routes/dashboard.tsx`
   (öğretmen kartı ve "tüm roller" ifadeleri) ve `tests/ui/layout.test.tsx` yorumları rol dönemini anlatıyor.
3. `tests/routes/gallery.test.tsx` ve `tests/features/media/galeri-klasore-kaydet.test.tsx` içindeki `use-session`
   sahtelerinin tüketicisi kalmamış olabilir; `features/bulletins/messages.ts` içinde `veli:` metin bloğu;
   `features/announcements/api.ts` içinde kullanılmıyor olabilecek `before` parametresi.

Bu kart yazılırken görülenler:

4. `components/ui/unauthorized-state.tsx` bugün "yetkisiz" çeşidinde başlık verilmezse "Bu bölüm kilitli" başlığına
   düşüyor (`title ?? UI_METIN.kilitli.baslik`). Çeşit bu koşuda kalktığı için ayrıca düzeltme gerekmez.
5. `@shared/roles` içindeki `ROLES` listesi beş rolü taşımaya devam ediyor (`tests/shared-alias.test.ts` ölçüyor);
   veritabanındaki rol CHECK kısıtıyla birlikte Y5-7 / kapanış işidir.

## Koşu kaydı (lider)

- 2026-12-08 — Kart yazıldı. Ölçüm betikleri scratchpad'de (`y55b-akis.js` değer akışı, `y55b-dogrula.js` paket
  doğrulaması, `y55b-ithal.js` ithal sızıntısı, `y55b-olcut.js` ve `y55b-kabul.js` ölçüt değerleri). Paket
  doğrulaması: 132 dosya, 4 paket, eksik dosya 0, iki pakette geçen dosya 0; paket dışında belirteç taşıyan 4 dosya
  (F12'de adıyla sayılanlar). İthal taraması: prop'u ya da imzası değişen her dosyanın bütün çağıranları kendi
  paketinde ya da P4'te.
- 2026-12-08 — Kullanıcı onayı ("Onaylıyorum"; K-Y5-17 (a)). Evre A açıldı: üç işçi oturumu aynı anda, `context`
  "fresh", bu klasörde ve `dev` dalında — P1 `y55b-p1-para` (`claude-opus-5-5`, `high`), P2 `y55b-p2-personel`
  (`claude-opus-5-5`, `medium`), P3 `y55b-p3-ayarlar` (`claude-opus-5-5`, `high`). Model ve efor `get_session` ile
  doğrulandı. Evre B (P4) Evre A lider kabulünden sonra, kullanıcı mesajıyla başlayan turda açılır.
- 2026-12-08 — **Evre A lider kabulü: üç paket KABUL, geri gönderim yok.** Lider ölçümü (işçi raporundan bağımsız):
  - Sahiplik: `git status --short` 84 değişen dosya = P1 26 + P2 23 + P3 35; liste dışı 0, dokunulmayan paket
    dosyası 0, `supabase/` 0.
  - Ortak kabul 1 … 7 (`y55b-kabul.js`, karttaki desenlerle aynı): P1, P2, P3'te hepsi 0. Ölçüt 8: sunucu hata
    çevirisi 25 satır / 24 dosya (yalnız aday kartı satırı düştü; paket başına 3 satır yerinde). Ölçüt 9: sabit
    `true` eklemesi 0. `skip` / `todo` eklemesi 0.
  - İthal taraması: `use-permission` / `unauthorized-state` ithal eden P4 dışı dosya 0 (kalan iki eşleşme
    `components/ui/maskeli-deger.tsx` ve `components/ui/messages.ts` içinde bileşen dosyasını anan yorumdur).
    Silinen metin anahtarlarının (`.yetkisiz.baslik` / `.aciklama`, `aal2Gerekli`, `bosAciklamaOwner` / `Veli`)
    src ve tests içinde kullanıcısı 0; `yetkisiz: {` bloğu src genelinde 0.
  - `npx tsc --noEmit` çıkış 0 · `npm run lint` çıkış 0 · tam `npx vitest run` 398 dosya / **7 181** test yeşil
    (7 245 → 7 181; −64 = P1 −18, P2 −21, P3 −25, işçi dökümleriyle aynı).
  - Farklar okundu: ödeme belgeleri "Kaldır" koşulu yalnız belge durumuna bakıyor; aday kartı genel hata dalına
    iniyor; izinler sayfasında kampüs süzgeci korunmuş; KVKK sayfasında iki denetim bölümü koşulsuz; yardım sayfası
    kataloğu koşulsuz kuruyor.
  - İşçi notları: P3 `routes/ozet/ogretmen.tsx` ve `veli.tsx` içindeki `enabled` satırlarını Edit yerine `sed -i`
    ile değiştirdiğini bildirdi (kural ihlali; fark okundu, içerik doğru, satır sonu bozulmamış — geri gönderim
    gerekmedi). P2 vitrindeki `VardiyaGridHucresiExample` örneğini bütünüyle sildi (örnek, bileşenin silinen
    salt-okunur kolunun kopyasıydı). P1 `odeme-belgeleri-dialog.test.tsx` dosyasını 0 teste indirmemek için
    testleri kurucu kimliğine çevirdi (11 → 11).
  - İşçilerin kapsam dışı bulguları (düzeltilmedi): `features/finance/components/kalem-katalog-sheet.tsx` yorumu
    "rota zaten kapılı" diyor · `kvkk.tsx` içinde "owner+admin (org.privacy, G55)" yorumları · `hukuki-metin-modal.tsx`
    içinde rol listesini anlatan yorum · `features/settings/messages.ts` "Profilim: tüm roller erişir" yorumu ·
    testlerdeki `membership(role)` yardımcıları (Y5-7) · `help.test.tsx` describe numarasında boşluk ·
    `transport.test.tsx` içinde "sayı RPC'den gelir" davranışını ölçen tek test rol dışı kimlikle koşuyordu ve
    silindi (kurucu kimliğiyle karşılığı yok) · testte artık kullanılmayan `InvoiceTableRow` dışa aktarımı.
- **2026-12-08 — Evre B açıldı** (kullanıcı: "Evre B'yi aç"). P4 işçisi `local_39e29c17-b52e-4dba-a55c-996515d32410`
  (`y55b-p4-cekirdek`); `get_session`: model `claude-opus-5-5`, efor `high`. Brief'e kartta olmayan iki açıklık
  yazıldı (iş kapsamı değişmedi): silinecek iki dosya düz `rm` ile silinir (`git rm` / `git add` yok — index'e
  dokunulmaz); kabul 14'ün sahiplik ölçümü Evre A'nın 84 dosyası çıkarıldıktan sonra yapılır. Evre A'daki `sed`
  sapması nedeniyle "yalnız Edit" kuralı brief'te örnekleriyle yinelendi.
- **2026-12-08 — P4 işçisinin sorusu; kart düzeltmesi (lider).** `tests/nav-items-ozet.test.ts` kartta "yalnız yorum"
  yazıyordu; ölçüm yanlıştı: dosyada sekme kataloğunun `izin` alanını ölçen iki iddia var (`git grep -nE "izin" --
  tests/nav-items-ozet.test.ts`). Alan F8 gereği kalkınca biri `tsc`de (TS2339), öbürü çalışma anında kırılıyor.
  Dosya P4 listesinde olduğu için dosya listesi, kabul ölçütü ve paket sayısı değişmedi; lider izni verildi ve
  kapsamı üç maddeyle sınırlandı: (1) "Raporlar sekmeleri: … izniyle kapılıdır" testi silinir (yalnız silinen alanı
  ölçüyor; F6), (2) "Şube dağıtımı sekmesi" testinde eşleştiriciden `izin: 'class.manage'` ve başlıklardan
  `class.manage` çıkar, "sekme var ve SON sekmedir" iddiası kalır, (3) dosya başı yorumu düzeltilir. Kullanıcıya
  adım özetinde bildirilir.
- **2026-12-08 — F13 izni (lider).** `tests/satir-atif-bekcisi.test.ts` (P4 kabul 4 ve 8'de adı geçer; F12
  listesinde) içindeki "kör tarama sigortası" iddiası kırmızı: eşik ≥ 1054, ölçülen 1052 — neden, bu koşunun
  sildiği iki dosya (`src/hooks/use-permission.ts`, `tests/shared/permissions.test.ts`; `git status` iki `D` satırı).
  İzin yalnız sayım için: eşik ve test başlığı 1054 → 1052, tarihçe yorumuna tek cümle. Ürün kodu ve başka iddia
  değişmez. Koşu sonu sahiplik ölçümünde bu dosya P4 listesine F13 istisnası olarak eklenir (49. dosya).
- **2026-12-08 — Dosya listesi genişledi; KULLANICI ONAYI (soru: iki bekçide taban 563 → 562 güncellensin mi;
  yanıt: "Ekle (Recommended)").** `tests/abonelik-kalinti-bekcisi.test.ts` ve `tests/sentry-import-bekcisi.test.ts`
  P4 listesine eklendi (50. ve 51. dosya). İkisi de `apps/web/src` dosya sayısı tabanını ölçüyor (563); kanca
  dosyası silinince ölçülen 562 oldu (lider ölçümü: `git ls-files src` 563 `.ts` / `.tsx`, 1 silinen). Kartın kabul
  komutlarında adları geçmediği için F13 istisnası uygulanmadı, onay kullanıcıdan alındı. Değişiklik: yalnız taban
  sayısı ve tarihçe yorumuna tek satır. Ders (kart yazımı): dosya SİLEN koşuda üç sayım sigortası
  (`satir-atif-bekcisi`, `abonelik-kalinti-bekcisi`, `sentry-import-bekcisi`) karta ve paket listesine önceden
  yazılır.
- **2026-12-08 — Aynı dosyada ikinci taban (lider izni).** `tests/abonelik-kalinti-bekcisi.test.ts` kapsam
  özdenetimi döngüsü ilk kırmızıda durduğu için `apps/web/tests` tabanı (400) `src` düzeltilince göründü: ölçülen
  399, neden `tests/shared/permissions.test.ts`in silinmesi (`git ls-files --deleted tests` tek satır). Dosya
  kullanıcı onayıyla listede ve değişiklik aynı türden sayım olduğu için yeniden onay istenmedi: `taban: 400` →
  `399` + tarihçe yorumuna tek satır. Kullanıcıya adım özetinde bildirilir.
- **2026-12-08 — Evre B lider kabulü (P4): KABUL, geri gönderim yok.** İşçi raporu:
  `side-session-notes/…/y5-5b-p4-rapor.md`; lider ölçümü rapordan bağımsız yapıldı.
  - Sahiplik: `git status --short` 136 satır = Evre A 84 + kart 1 + P4 51 (48 + `satir-atif-bekcisi` + iki sayım
    bekçisi); liste dışı 0, dokunulmamış liste dosyası 0. Evre A kümesinin fark özeti değişmedi (84 dosya, 614 ekleme /
    2 173 silme) — işçi Evre A dosyalarına dokunmadı. `supabase/` satırı 0.
  - P4 kabul 1 … 8 (lider koştu): kanca dosyası ve `permissions.test.ts` yok; `usePermission|use-permission`,
    `\bcan\(`, katalog adları yalnız bekçide; `UnauthorizedState` tam beş dosya, `tur="kilitli"` taşımayan etiket 0;
    kapı adları bekçi 5 satır + `satir-atif-bekcisi` 1 tarihçe yorumu; `path:` 71; `organization?.role` yalnız
    `use-organization.test.tsx` 1 satır; katalog grep'i 0; `roleCan|PermissionKey` bekçi 1 + platform-kimlik
    fikstürü 1; `@shared/permissions` tam üç dosya; `PERMISSIONS` üç anahtar.
  - Kabul 9: bekçi `DESENLER` 54 → 65 (11 yeni desen, her birinin `ornek`i var), "yaşayan adlar" 27 → 24,
    `IZIN_LISTESI` 11 → 12 (eklenen: `tests/platform-kimlik-kalinti-bekcisi.test.ts` — F12 gereği dokunulmayan
    dosyadaki `roleCan` fikstür satırı; kabul 8 o satırın kalmasını zaten öngörüyordu). Kırmızı-önce (işçi beyanı):
    126 satır / 22 dosya.
  - Kabul 10: `komut-kutusu-mantik.test.ts` ve `roller-bekci.test.ts` değişmedi (`git status`te yok); tam koşuda yeşil.
  - Kabul 11: `npx tsc --noEmit` çıkış 0 · `npm run lint` çıkış 0 · tam `npx vitest run` **397 dosya / 7 146 test**,
    çıkış 0 (Evre A sonu 398 / 7 181; −1 dosya, −35 test; koşu başı 7 245'ten toplam −99).
  - Kabul 12: `teknik-mimari.md` — değişen bütün satırlar §19 başlığından önce; eşleşen 34 satırın hepsi Y5-5b notlu
    ya da bitişik satırdaki notla kapsanıyor; `satir-atif-tara.js --belgeler --ozet` toplam 0; `tablo-tara.js` §19
    dışı üç sayaç 0; silinen anlatım paragrafı yok.
  - Kabul 13: test başına önce / sonra sayıları `git show HEAD:` ile karşılaştırıldı; silinen başlıklar okundu (hepsi
    silinen simgeyi ya da rol dışı kimliği ölçüyor); eklenen `skip` / `todo` / `only` 0.
  - Okunan farklar: `guards.tsx`, `router.tsx`, `route-messages.ts`, `unauthorized-state.tsx`, `sekme-katalogu.ts`,
    `ayar-rotalari.ts`, `ayar-gruplari.ts`, `ayar-dizini.ts`, `settings-shell.tsx`, `settings/index.tsx`,
    `grup-yonlendirmesi.tsx`, `komut-kutusu-mantik.ts`, vitrin, bekçi, `permissions.ts`, `teknik-mimari.md`.
  - İşçi notları: `router.tsx`te `AppShell` çocuklarının girintisi eski düzeyde bırakıldı (fark küçük kalsın diye;
    yorumla belirtildi) · `unauthorized-state.tsx`te `tur` DOM'a taşınmasın diye ayıklanıyor, tek satır
    `eslint-disable-next-line` gerekçesiyle · `yardim-icerik.test.ts` içindeki iki `src` dosya sayısı tabanı da 563 →
    562 (dosya P4 listesinde) · `use-organization.test.tsx` fikstüründe ikinci üyeliğin rolü `teacher` → `admin`.
  - İşçinin kapsam dışı bulguları (düzeltilmedi; Y5-7): `tests/nav-items-ozet.test.ts` başlık yorumunda `class.manage`
    · `components/layout/nav-items.ts` içinde "`navAgaciSec` onlara boş ağaç döner" cümlesi · `yardim-icerik.test.ts`
    başlık yorumunda "erişilebilen ayar sayfaları" ifadesi.
- **2026-12-08 — Koşu sonu lider kabulü: KABUL.**
  - Sahiplik (dört liste): `git status --short` 138 satır = P1 26 + P2 23 + P3 35 + P4 51 + lider belgeleri 3 (bu
    kart, aşama planı, Y5-5 kartı); liste dışı 0; `supabase/` satırı 0. `git diff --shortstat`: 137 dosya, 976
    ekleme / 3 225 silme.
  - `npx tsc --noEmit` çıkış 0 · `npm run lint` çıkış 0 · tam `npx vitest run` **397 dosya / 7 146 test**, çıkış 0
    (koşu başı 398 / 7 245; −1 dosya, −99 test: Evre A −64, Evre B −35).
  - `npm run build` çıkış 0 · `check:bundle` ilk yükleme JS 249,41 KB (bütçe 296 KB) · `check:headers` başarılı.
  - `npx -y supabase@2.122.0 db reset` çıkış 0 → `test db` **Files=115, Tests=4918, PASS** (değişmedi) → tam e2e
    **57 passed** (30 spec, 3,3 dk), çıkış 0.
  - `npm run ui:tara -- --base=http://localhost:4173` (önizleme sunucusu `web-onizleme`): 156 ölçüm (52 rota × 375 /
    768 / 1280), yatay taşma 0, h1≠1 0, kırpılan eylem 0, başlık atlaması 4 (Y5-5 kaydıyla aynı dört sayfa; bu koşunun
    dokunmadığı duyurular, takvim, sağlık, evrak).
  - Duman turu (Playwright, kurucu oturumu, 1280 × 800; giriş `scripts/ui-tarama.mjs` modülünün `girisYap`
    işleviyle, 27 durak): her durakta konsol hatası 0, 400+ yanıt 0, "yetkin yok" / "kilitli" / "hesap türü" metni
    yok. Ayarlar ana sayfası dört grup; ayar aramasında "erişim" → "İşlem ve erişim kayıtları" sonucu VAR; grup
    adresleri ilk sayfaya yönleniyor (`/settings/okul` → `bilgiler`, `/settings/kayit` → `evrak`, `/settings/isleyis` →
    `gunluk-akis`), eski adres `/settings/profile` → `/settings/hesabim`; KVKK sayfasında "İşlem ve Erişim
    Kayıtları" ile "Veri dışa aktarma ve silme talepleri" bölümleri görünür; tek kampüste "Kampüsler" ana sayfada,
    aramada ve komut kutusunda listelenmiyor, adresle açılıyor; Aidatlar, aidat planları, Gelir-Gider, Kura
    (başvurular, çekiliş, sonuçlar), Personel, İzinler, Servis (Şoförler sekmesi), Analitik, iki özet raporu, Yardım
    Merkezi, Yoklama, Genel Durum açılıyor. **Açılamayan tek durak: kura aday kartı** — e2e sonrası tohumda başvuru
    yok ("Bu dönemde henüz başvuru yok"); kart vitest (yeniden yazılan "sunucu 'yetkisiz' dönerse genel hata durumu")
    ve e2e `kura-kabul` ile ölçülü.
  - `graphify update .` koşuldu. Y5-5 kartına commit kimliği `419625bc` yazıldı. Aşama planına K-Y5-17, beş düzeltme,
    onay satırı ve Y5-5b vitest tabanı işlendi. `teknik-mimari.md` §19'a karar satırı yazıldı (sonrasında
    `tablo-tara.js` §19 dışı 0, `satir-atif-tara.js --belgeler --ozet` 0).

## Onay

- [x] Kullanıcı onayı — kart, K-Y5-17 seçimi, "Aşama planında düzeltme" 1 … 5 (2026-12-08, "Onaylıyorum"; K-Y5-17 (a))
- [x] Evre A lider kabulü (P1, P2, P3) — 2026-12-08, geri gönderim yok
- [x] Evre B lider kabulü (P4) — 2026-12-08, geri gönderim yok (P4 listesi 48 → 51: F13 izni 1, kullanıcı onayı 2)
- [x] Koşu sonu lider kabulü — 2026-12-08 (vitest 397 / 7 146, pgTAP 115 / 4 918, e2e 57 / 57)
- [x] Commit — kullanıcı 2026-12-08: "Commit et" (tek yerel commit; push Y5 aşama kapanışında). Commit kimliği:
  `9893663b` (Y5-6 commit'inde yazıldı).
