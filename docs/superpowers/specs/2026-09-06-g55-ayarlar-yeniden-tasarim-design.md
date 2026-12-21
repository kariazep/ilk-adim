# G55 — Ayarlar yeniden tasarımı (gruplu rotalar) · Tasarım

Tarih: 2026-09-06 · Sahip: ana oturum (Opus) · Durum: tasarım onaya sunuldu
Kaynak: kullanıcı talebi ("Ayarlar sayfası aşırı yoğun; gruplandırılmış, ayrı ayrı
görüntülenebilen, daha kompakt bir yapıya dönüştürelim") + 6 ajanlı salt-okunur keşif
(2026-09-06, `wf_721c1197-fc3`).

---

## 1. Sorun

Ayarlar bugün tek yatay şeritte **11 sekme** taşıyor (owner). Kullanıcı dört ayrı
şikâyeti de doğruladı:

1. Üstteki 11 sekmelik şerit (yatay kaydırılıyor, göz yoruyor).
2. Sayfa içi uzunluk (KVKK ve Onaylar ~1430 satır / 8 bölüm; Hesaplar ve Davetler 600;
   Profilim ~766; Devamsızlık ~735).
3. Nereye gideceğini bilememe (arama var ama insanlar önce göz gezdiriyor).
4. Görsel yorgunluk (kart yoğunluğu, boşluk ritmi).

### 1.1 Kök neden (keşif bulgusu)

G07 (2026-08-09) sorunu doğru teşhis etmişti: dert ayar **sayısı** değil, dağınıklıktı.
G16 (2026-08-11) beş sekmeli tek merkezde topladı ve kabul ölçütü olarak **"grup sayısı
7'yi geçmiyor"** koydu. Sonraki on üç ayın altı kartı (G20 Kampüsler, G23 Günlük Akış,
G24 Devamsızlık, G30 Ön Kayıt, G37 Destek, G45 Evrak) kendi sekmesini her seferinde
"Profilim'den hemen önce" kalıbıyla ekledi; **hiçbiri 7 tavanını yeniden değerlendirmedi.**
Bugün 11 sekme var ve G16'nın "sık ellenen önde" sıralama ilkesi ortadaki altı sekmeyi
artık açıklamıyor — fiilî sıra kronolojik ekleme sırası.

Yani bu iş yalnız bir görsel düzeltme değil; **eksik olan bir tavan kuralının yerine
kalıcı bir bilgi mimarisi koymak.**

---

## 2. Kullanıcı kararları (bu tasarımın girdileri)

| # | Karar | Seçim |
|---|---|---|
| K1 | Asıl dert | Dördü de (şerit + sayfa içi uzunluk + yön bulma + görsel yorgunluk) |
| K2 | Cihaz önceliği | Masaüstü ve mobil eşit — ikisi de birinci sınıf |
| K3 | Yaklaşım | **B · Grup rotaları (iki seviye URL)** |
| K4 | KVKK sayfasının yeri | "Kayıt ve Onaylar" grubunun içinde |
| K5 | Alt sayfa H1 | **Grup adı** ("Okul", "Kayıt ve Onaylar" …) |
| K6 | Yöneticinin KVKK yetkisi | `org.privacy` = owner + admin |
| K7 | Sıralama | G55 doğrudan sırada (2026-09-08) |
| K8 | Rota dili | Türkçe (`/settings/okul/kampusler`) |
| K9 | Denetim izi ve KVKK kısıtlı fatura | **Ayrılır** — yeni `org.audit` anahtarı, yalnız owner |

K6 iki kez soruldu: ilk yanıttan sonra veri tabanı okundu ve anahtarın dört ek kapıyı da
açtığı ortaya çıktı (§7.2); kullanıcı yeni bilgiyle kararını yineledi. K9 bunun ardından
Opus'un risk önerisi üzerine alındı: `org.privacy` yöneticiye açılır ama denetim izi ile
KVKK kısıtlı fatura görünürlüğü dar bir anahtarla kurucuda kalır.

---

## 3. Bilgi mimarisi

**5 grup, 11 sayfa.** Gruplar birbirini dışlar ve her biri okul personelinin kafasındaki
tek bir işe karşılık gelir (NN/g: kategoriler açıklayıcı, özgül ve birbirini dışlayıcı
olmalı).

| # | Grup | Yol | Sayfalar | Görebilenler |
|---|---|---|---|---|
| 1 | Okul | `/settings/okul` | Okul Bilgileri · Kampüsler · Hesaplar ve Davetler | owner, admin |
| 2 | Kayıt ve Onaylar | `/settings/kayit` | Ön Kayıt · Evrak · KVKK ve Onaylar | owner, admin |
| 3 | Günlük İşleyiş | `/settings/isleyis` | Günlük Akış · Devamsızlık | owner, admin |
| 4 | Abonelik ve Destek | `/settings/abonelik` | Abonelik · Destek | owner (2/2), admin (1/2) |
| 5 | Hesabım | `/settings/hesabim` | Profilim (tek sayfa) | **herkes** — öğretmen, muhasebe, veli dâhil |

Gerekçeler:

- **Grup 1** kurumun kendisi: kimliği, şubeleri, çalışanları. Bugün üç ayrı izne
  (`org.settings`, `locations.manage`, `member.invite`) dağılmış ama kullanıcı kafasında
  tek konu.
- **Grup 2** öğrenci alım hattı, zaman sırasıyla: başvuru açılır (Ön Kayıt) → belge
  toplanır (Evrak) → veli onayları alınır (KVKK ve Onaylar).
- **Grup 3** modüllerin veliye dönük günlük davranışı: ne, ne zaman gönderilsin.
- **Grup 4** platformla olan ticari ilişki.
- **Grup 5** ayrı duruyor çünkü tek herkese açık sayfa; guard ağacında da zaten
  kardeşlerinden farklı dalda yaşıyor (§6.2). Grup sınırı teknik gerçekle örtüşüyor.

Sıra ilkesi **iş sırasıdır**, sıklık değil: kurulum → alım → işleyiş → ticari → kişisel.
G16'nın sıklık ilkesi fiilen bozulduğu için diriltilmiyor, açıkça değiştiriliyor.

### 3.1 Grup tavanı (yeni kalıcı kural)

**Grup sayısı 5'i geçmez. Yeni bir ayar sayfası mevcut beş gruptan birine girer.**
Hiçbir gruba girmiyorsa bu, grup tanımlarının yeniden düşünülmesi gerektiğinin işaretidir
— yeni grup açmak son çare, ayrı bir karardır. Bu kural `teknik-mimari.md` §9'a yazılır
(bugün Ayarlar'ın iç düzeni için bağlayıcı bir madde **yok**; kurallar yalnız
`docs/audit/07` ve `docs/audit/16` raporlarında yaşıyor — G16'nın 7 tavanının sessizce
aşılmasının sebebi de bu).

---

## 4. Rota şeması

Grup dizini Türkçe, sayfa dizini Türkçe (`/on-kayit`, `/kura`, `/ozet`, `/settings/evrak`
ile aynı yönde; yeni rotalarda proje zaten Türkçe'ye geçmiş durumda).

| Yeni yol | Eski yol (yönlendirme ile korunur) |
|---|---|
| `/settings` (hub) | `/settings` (bugün yalnız yönlendirme) |
| `/settings/okul/bilgiler` | `/settings/organization` |
| `/settings/okul/kampusler` | `/settings/locations` |
| `/settings/okul/hesaplar` | `/settings/members` |
| `/settings/kayit/on-kayit` | `/settings/prereg` |
| `/settings/kayit/evrak` | `/settings/evrak` |
| `/settings/kayit/kvkk` | `/settings/privacy` |
| `/settings/isleyis/gunluk-akis` | `/settings/bulletins` |
| `/settings/isleyis/devamsizlik` | `/settings/attendance-alerts` |
| `/settings/abonelik/plan` | `/settings/subscription` |
| `/settings/abonelik/destek` | `/settings/support` |
| `/settings/abonelik/destek/:id` | `/settings/support/:id` |
| `/settings/hesabim` | `/settings/profile` |

**Eski yollar silinmez.** Her biri `<Navigate replace>` ile yenisine gider ve **hedefiyle
aynı guard dalında** kayıtlıdır (davranış değişmesin). Gerekçe: yer imleri, geçmiş
e-postalar/bildirimler ve dışarıdan gelen 7 derin bağlantı ölmemeli.

---

## 5. Ekran tasarımı

### 5.1 `/settings` — ayarlar ana sayfası (yeni)

Bugün boş bir yönlendirme; artık gerçek bir sayfa. Beş grup kartı; her kartın içinde o
grubun sayfaları **ad + tek cümle açıklama** ile listeli. Kullanıcı **tek tıkla hedef
sayfaya** gider (grup sayfasına uğrayıp ikinci tık atmaz). Arama kutusu üstte kalır.

Kart içindeki sayfa satırları izinle süzülür; grubun görünür sayfası kalmıyorsa **grup
kartı hiç render edilmez** ("ölü sekme kalmaz" sözleşmesinin grup seviyesindeki karşılığı).

Tek gruba erişimi olan roller (öğretmen, muhasebe, veli) hub'ı hiç görmez: `/settings`
doğrudan `/settings/hesabim`'e yönlenir — bugünkü `index.tsx` davranışının devamı.

Grup kartı başlığı **kategori/kimlik** etiketidir, durum değil: `Badge`'in beş kapalı
tonu kullanılamaz (`teknik-mimari.md` §9); gerekiyorsa `accent-*` pill deseni kullanılır.

### 5.2 Alt sayfa düzeni

```
Ayarlar › Okul                                   ← breadcrumb, "Ayarlar" hub'a döner
[ Ayarlarda ara...                              ]
[ Okul ][ Kayıt ve Onaylar ][ İşleyiş ][ Abonelik ][ Hesabım ]   ← grup şeridi (≤5)
[ Okul Bilgileri ][ Kampüsler ][ Hesaplar ve Davetler ]          ← grup içi şerit (≤3)
─────────────────────────────────────────────────
Bu sayfada: · Üyeler · Davetler                  ← uzun sayfalarda bölüm listesi
içerik
```

- Ekranda aynı anda en fazla **5 + 3 = 8** gezinme öğesi (bugün 11, tek şeritte).
- Grup tek sayfalıysa (Hesabım) ikinci şerit **hiç render edilmez**.
- H1 = **grup adı** (K5). `h1-parite-guard.test.ts` başlık metnine karışmıyor (yalnız
  "ham `<h1>` yok" + "`title` boş değil" der) — bekçi değişmez. `teknik-mimari.md`'deki
  "H1 = menü adı" (G15) cümlesi güncellenir.
- Şeritler `NavLink` tabanlı kalır. Radix `Tabs` **kullanılmaz**: sayfalar gerçek
  rotalardır, URL değişir, tarayıcı geri/ileri tuşu çalışmalıdır
  (`settings-tabs.tsx:13-17` mevcut gerekçesi aynen korunur).

### 5.3 Mobil (< 768px)

Grup şeridi gizlenir; yerine üstte `← Ayarlar` geri bağlantısı. Grup içi şerit kalır.
Yani **liste → detay → geri** akışı (Linear/Stripe/Notion'ın dar ekran kalıbı). Yeni npm
paketi gerekmez.

### 5.4 Sayfa içi kompaktlık

Gruplama tek başına "sayfa çok uzun" derdini çözmez. İki araç:

1. **"Bu sayfada" bölüm listesi** — sayfa başında çıpa bağlantıları. Mevcut `ayar-*` DOM
   çıpaları **aynen korunur** (arama sözleşmesi, §7.1).
2. **Nadir bölümler varsayılan katlanmış** — yeni `components/ui/katlanir-bolum.tsx`
   (düğme + `aria-expanded` + `hidden`). Radix Accordion/Collapsible repoda **kurulu
   değil**; bu bileşen saf React + mevcut token'larla yazılır, **yeni bağımlılık yok**.

| Sayfa | Bugün | Sonra |
|---|---|---|
| KVKK ve Onaylar (8 bölüm) | hepsi açık | Açık: Güncel Durum, Veli Talepleri. Katlı: Tarihçe, İşlem ve Erişim Kayıtları, Yeniden Onay Bekleyenler, Saklama ve İmha, Hukuki Metinler |
| Profilim (6 bölüm) | 6 ayrı blok | Ad-soyad + e-posta + tema tek "Kişisel bilgiler" kartı; Oturumlar ve Sistemdeki Verilerim katlı |
| Devamsızlık (3 bölüm) | 3 form açık | Kurallar açık; SMS ve Resmî yazı şablonları katlı |
| Hesaplar ve Davetler | 2 tablo açık | Üyeler açık; Davetler bekleyen davet yoksa katlı |
| Evrak | 3 arama kaydı **tek** çıpaya gidiyor | Gerçek alt-çıpalar eklenir; satır yoğunluğu azaltılır (G45'in açık bulgusu) |

**Katlı bölüme çıpa ile gelme:** `SettingsShell`'in mevcut hash döngüsü (20 deneme ×
200 ms) hedefi bulduğunda, hedef katlı bir bölümün içindeyse bölüm **otomatik açılır**,
sonra kaydırma ve odak verilir. Bu adım olmadan arama sonuçları sessizce ölür.

Katlama durumu **hatırlanmaz** (her girişte varsayılan). Gerekçe: kalıcı durum
`localStorage` gerektirir, cihazlar arası tutarsızlık ve "ayar kayboldu" algısı yaratır.

### 5.5 Görsel yorgunluk

Dert #4 kodcu kartında `frontend-design` skill'iyle ele alınır (CLAUDE.md protokol §20:
UI kartlarında zorunlu). Kapsam: kart yoğunluğu, boşluk ritmi, başlık hiyerarşisi,
tablo/form satır yüksekliği. Ham hex ve rastgele ölçü yasağı (`design-guard`) aynen
geçerli; her yeni `ui/` bileşeni `/dev/showcase`'e kaydedilir.

---

## 6. Teknik yapı

### 6.1 Yeni ve değişen dosyalar

**Yeni**
- `apps/web/src/features/settings/ayar-gruplari.ts` — grupların tek doğru kaynağı:
  `{ slug, ad, aciklama, sayfalar: [{ slug, ad, aciklama, izin?, rota }] }`.
  Şerit, hub, breadcrumb, arama dizini ve `index.tsx` yönlendirmesi **hepsi bu tek
  listeden türetilir.** Bugünkü "dört-dokunuş elle senkron" kuralı böylece ortadan kalkar
  (§8.1).
- `apps/web/src/features/settings/components/grup-seridi.tsx`
- `apps/web/src/features/settings/components/sayfa-seridi.tsx`
- `apps/web/src/features/settings/components/ayar-hub.tsx`
- `apps/web/src/components/ui/katlanir-bolum.tsx` + showcase bölümü
- `apps/web/src/features/settings/components/bu-sayfada.tsx` (bölüm listesi)

**Değişen**
- `settings-shell.tsx` (breadcrumb + iki şerit + grup adı H1 + katlı-çıpa açma)
- `settings-tabs.tsx` → `grup-seridi.tsx` + `sayfa-seridi.tsx` ile değiştirilir
- `ayar-dizini.ts` (38 kayıt: `grup` alanı, yeni `rota`lar, evrak çıpaları)
- `messages.ts` (yeni `gruplar` bloğu; `sekmeler` bloğu grup/sayfa adlarına dönüşür)
- `routes/settings/index.tsx` (yönlendirme → hub; hiç çalışmayan dal temizlenir)
- `routes/settings/**` — 12 dosya `git mv` ile grup klasörlerine taşınır
- `routes/router.tsx` (yeni ağaç + 12 eski yol yönlendirmesi)
- 7 derin bağlantı kaynağı: `topbar.tsx:266`, `dashboard.tsx:430`,
  `classes/detail.tsx:255`, `subscription-expired.tsx:141`,
  `notification-bell.tsx:66,74,77`, `dikkat-gerektirenler.tsx:36`,
  `lottery/components/aday-karti.tsx:247`
- `packages/shared/src/permissions.ts` (`org.privacy` → owner+admin)
- `teknik-mimari.md` §5.2 yetki matrisi, §9 (grup tavanı + H1 kuralı), §11.1 ekran envanteri

### 6.2 Guard ağacı — bozulmaması gereken şey

`/settings/profile` bugün `RequireStaff`'ın **dışında**, `AppShell`'in doğrudan çocuğu
(`router.tsx:416-427`). Diğer on rota `RequireStaff` + `RequireNotAccounting` içinde
(`:428-461`, `:535-570`). Bu yüzden veli ve muhasebe profil sayfasına erişebiliyor.

**Kural:** `/settings/hesabim` ve eski `/settings/profile` yönlendirmesi `RequireStaff`
dışında kalır. Kaçırılırsa veli ve muhasebe profil erişimini kaybeder.

Bu yüzden **tek bir `Outlet` layout rotasına geçilmez**; bugünkü bileşim kalıbı
(her sayfa kendi içinde `SettingsShell` çağırır) korunur.

`/settings` hub'ı `RequireStaff` içinde, `RequireNotAccounting` **dışında** kalır:
muhasebe hub'a girer ve oradan `/settings/hesabim`'e yönlenir; veli `RequireStaff` ile
`/portal/parent`'a gider (bugünkü davranış).

### 6.3 Bundle

12 rotanın tamamı bugün `React.lazy`; bütçe (`check-bundle-budget.mjs:36`, 260 KB gzip)
yalnız entry chunk'ı ölçüyor ve ayarlar entry'de **değil** (ölçüm 242.22/260 KB, boşluk
~17.78 KB). Yeni hub ve bileşenler aynı lazy kalıpta kaldığı sürece entry'ye hiçbir şey
eklenmez.

**Tek risk:** kodcunun yanlışlıkla `router.tsx`/`guards.tsx`/`app-shell.tsx`/`sidebar.tsx`
içine üst-seviye (eager) bir import (özellikle bir ikon) eklemesi. Kart metnine açık
yasak olarak yazılır; `dogrulayici` `npm run build && node scripts/check-bundle-budget.mjs`
ile ölçer.

---

## 7. Uyumluluk ve göç

### 7.1 Arama sözleşmesi

`AYAR_DIZINI` 38 kayıt taşıyor; her kayıt bir DOM çıpasına (`ayar-*`) bağlı ve
`SettingsShell` hash'e programatik kaydırma + odak yapıyor. **Çıpa id'leri korunur.**
Değişen yalnız `rota` alanı ve yeni `grup` alanı. Sonuç satırı bugünkü `Sekme: X` yerine
`Okul › Kampüsler` gösterir.

Düzeltilecek mevcut kusur: Evrak'ta üç farklı arama kaydı (Belge kataloğu / Belge
zorunluluğu / Tarama yükleme izni) **tek** `ayar-belge-katalogu` çıpasına gidiyor; gerçek
alt-çıpalar eklenir.

`ayar-dizini.ts`'i koruyan **hiçbir test yok** — kayıt/rota/çıpa tutarlılığını sınayan
yeni bir bekçi bu işin parçasıdır (rota gerçekten var mı, çıpa hedef dosyada geçiyor mu).

### 7.2 `org.privacy` genişlemesi + `org.audit` ayrımı (K6, K9)

`org.privacy` yalnız KVKK ekranının kapısı değil; SQL tarafında altı kapı açıyor. K9 kararı
bunlardan **ikisini ayırıyor**: denetim izi ve KVKK kısıtlı fatura görünürlüğü yeni ve dar
bir `org.audit` anahtarına taşınıyor ve **yalnız owner**'da kalıyor.

| Kapı | Kaynak | Bugün | Sonra | Anahtar |
|---|---|---|---|---|
| Rıza verme/alma | `20260804110000_consents.sql:81,123` | RLS zaten owner+admin | değişmez | — |
| Hukuki metin yayımlama | `20260819100000_g26_riza_sema.sql:206` | owner | owner+admin | `org.privacy` |
| Saklama/imha yazma + özet | `20260820120000_g26_saklama_rpc.sql:200,264` | owner | owner+admin | `org.privacy` |
| Saklama tablosu RLS | `20260820100000_g26_saklama_sema.sql:86` | owner | owner+admin | `org.privacy` |
| İşlem/erişim kayıtları | `20260822120000_g26_erisim_log_ekran.sql` | owner | **owner (değişmez)** | **`org.audit`** |
| KVKK kısıtlı fatura görme (RESTRICTIVE) | `20260821100000_g26_haklar_kisitlama.sql:299,309` | owner | **owner (değişmez)** | **`org.audit`** |

Ayrımın gerekçesi (kullanıcı kararı K9, Opus önerisi):

- **İşlem ve erişim kayıtları** denetim izidir — kimin neye eriştiğinin kaydı. Denetlenen
  kişinin kendi izini okuyabilmesi denetimin değerini düşürür.
- **KVKK kısıtlı faturalar** özelliğinin varlık sebebi zaten görünürlüğü daraltmaktır
  (veli kısıtlama talebi). Kitleyi genişletmek özelliğin kendi amacını zayıflatır ve
  veliye/kuruma karşı "kısıtladık" savunmasını çürütür.
- Kalan dört kapı operasyoneldir: müdür yardımcısının günlük işi.

Gerekli iş (tek migration):
- `public.role_can` yeniden tanımlanır: `org.privacy` → `p_role in ('owner','admin')`,
  **yeni** `org.audit` → `p_role = 'owner'`. Fonksiyon bugüne dek beş migration'da
  yeniden tanımlanmış; en son `20260816100000_g24_uyari_sema.sql:285`. Damga
  `20260905120000`'den **büyük** olmalı. Başına geri alma (rollback) SQL'i yazılır.
  `revoke all on function … from public, anon, authenticated` üçlüsü (G40) korunur.
- İki bağlantı noktası `org.audit`'e çevrilir: `get_audit_entries`
  (`20260822120000_g26_erisim_log_ekran.sql`) ve `invoices_kisit_kapisi` RESTRICTIVE
  policy'si (`20260821100000_g26_haklar_kisitlama.sql:299,309`).
- pgTAP:
  - `70_g26_riza_sema.sql:310`, `72_g26_saklama.sql:209,214,782,931` — "admin → yetkisiz"
    negatifleri **pozitife** çevrilir (`org.privacy` artık admin'de).
  - `73_g26_haklar.sql:200` ve `74_g26_erisim_logu.sql:557` — "admin GÖREMEZ" negatifleri
    **aynen kalır**, yalnız gerekçe metni `org.audit`'e güncellenir. Bu iki negatif artık
    `org.audit`'in kalıcı bekçisidir.
  - Yeni pozitif/negatif çift: `org.audit` için owner ✓ / admin ✗ (role_can seviyesinde).
  - **teacher/accounting/parent negatifleri her iki anahtarda aynen kalır.**
- `permissions.ts:14` (`org.privacy` → owner+admin, `org.audit` → owner) +
  `teknik-mimari.md` §5.2 / §11.1 satır 36.
- Ekran tarafı: KVKK sayfasında "İşlem ve Erişim Kayıtları" bölümü `org.audit` ile
  kapılanır; admin sayfayı görür, bu bölüm ona **hiç render edilmez** ("ölü sekme kalmaz"
  ilkesinin bölüm seviyesindeki karşılığı — kilitli boş kutu gösterilmez).
  `ayar-dizini.ts`'teki `ayar-erisim-kayitlari` kaydının izni de `org.audit` olur.
- Bunun sonucu olarak bildirim zilinin admin'e verdiği `/settings/kayit/kvkk` bağlantısı
  ölü uç olmaktan çıkar (`notification-bell.tsx:60-66`,
  `dikkat-gerektirenler.tsx:31-36`).

**Bu bir güvenlik yüzeyi değişikliğidir** (CLAUDE.md insan kapısı #4) — plan onayında
ayrıca teyit alınır.

### 7.3 Testler

Kesin etkilenen (10 dosya): sekiz route testi `settings-{members,privacy,profile,support,
bulletins,locations,organization,attendance-alerts}.test.tsx` + iki e2e
(`e2e/iletisim.spec.ts`, `e2e/davet-giris.spec.ts`).

Koşullu (URL değiştiği için, ~9 dosya): `guards.test.tsx`, `layout.test.tsx`,
`dashboard.test.tsx`, `classes-detail.test.tsx`, `subscription-expired.test.tsx`,
`kabuk-bildirim.test.tsx`, `dikkat-href-senkron.test.tsx`,
`lottery-application-sihirbaz.test.tsx`, `e2e/muhasebe.spec.ts`.

İki özel kalem:

- **`kart-basligi-paritesi.test.ts` sahte-yeşil riski.** Glob'u `'/src/routes/settings/*.tsx'`
  (tek seviye) ve `endsWith('/settings/privacy.tsx')` diye sabit bir çıpa iddiası var.
  Dosyalar alt klasöre taşınınca bu bekçi **sessizce hiçbir şey taramaz**. Glob
  `'/src/routes/settings/**/*.tsx'`e genişletilir, çıpa iddiası yeni yola güncellenir,
  `toBeGreaterThanOrEqual(77)` eşiği yeniden ölçülür. Bu, repoda **daha önce yaşanmış**
  bir hata sınıfı (G35 AP1'de `admin/organizations.tsx` taşınmasında).
- **`settings-bulletins.test.tsx`** içindeki kaynak-tarama bekçisi `settings-tabs.tsx`'in
  ternary-spread kod stiline birebir bağımlı. Şerit tek listeden türetilince bu bekçi
  anlamsızlaşır; yamalanmaz, **yeniden yazılır** (yeni sözleşme: her grup/sayfa
  `ayar-gruplari.ts`'ten gelir ve izni hedef rotanın izniyle aynıdır).

### 7.4 Yol boyunca kapanan eski borçlar

- `routes/settings/index.tsx`'te hiçbir rol altında çalışmayan `locations.manage` dalı.
- `prereg` doküman çelişkisi: `ayar-dizini.ts:270-281` "ekran SALT-OKUNUR" diyor, kod
  `savePreregSettings` + `yeniKodMutation` ile yazıyor.
- Evrak'ın tek çıpaya bağlı üç arama kaydı (§7.1).
- `docs/audit/45-evrak-takibi.md:678`'deki açık "/settings/evrak kart yoğunluğu" bulgusu.

---

## 8. Bu tasarımın kalıcı kazançları

### 8.1 "Dört-dokunuş senkron" kuralının kaldırılması

Bugün yeni bir ayar sayfası eklemek dört dosyanın elle senkron tutulmasını gerektiriyor
(`settings-tabs.tsx`, `ayar-dizini.ts`, `messages.ts`, `router.tsx`) ve bu senkronu
doğrulayan **hiçbir otomatik bekçi yok**. G16'nın 7 grup tavanının sessizce 11'e çıkması
doğrudan bunun sonucu.

Yeni yapıda grup ve sayfa tanımı `ayar-gruplari.ts`'te **tek kaynaktan** gelir; şerit,
hub, breadcrumb, arama dizini ve yönlendirme hepsi ondan türetilir. Yeni sayfa eklemek =
bir kayıt + bir rota. Tutarlılık bekçisi (§7.1) bunu sınar.

### 8.2 Grup tavanı kuralı

§3.1 `teknik-mimari.md` §9'a yazılır — bugün Ayarlar'ın iç düzeni için bağlayıcı bir
madde yok, kurallar yalnız güncellenmeyen audit raporlarında yaşıyor.

---

## 9. Kapsam dışı

- Ayar sayfalarının **işlevlerinde** değişiklik yok: hangi alanın anında kaydedildiği,
  hangisinin "Kaydet" istediği, hangisinin onay dialogu açtığı — G07 §4'te tanımlanmış ve
  G16'da doğrulanmış davranış **aynen korunur**, yeniden icat edilmez.
- Sidebar'ın kendisi (`nav-items.ts`) değişmez: "Ayarlar" tek düz nav öğesi kalır.
  `NavItem` tipine alt öğe (`children`) **eklenmez**.
- Merkezî `organization_settings` şeması açılmaz (G23'te bilinçle reddedilmiş karar).
- Yeni npm paketi eklenmez.

---

## 10. Açık kalemler — karara bağlandı (2026-09-06)

| # | Kalem | Karar |
|---|---|---|
| K7 | **Sıralama** | **G55 doğrudan sıradadır.** 2026-09-06'da bir ön koşula bağlanmıştı; o koşul 2026-09-08'de ortadan kalktı ve bağımlılık kaldırıldı. |
| K8 | **Rota dili** | **Türkçe** — `/settings/okul/kampusler`, `/settings/kayit/kvkk`, `/settings/hesabim`. Projenin yeni rotalarıyla (`/on-kayit`, `/kura`, `/ozet`, `/settings/evrak`) aynı yönde. |
| K6 | **Güvenlik yüzeyi kapısı** (§7.2 `org.privacy` genişlemesi) | Kullanıcı iki kez teyit etti (ikincisi dört ek kapı gösterildikten sonra). Ayrıca sorulmaz; migration yazılırken düşen izin istemleriyle uygulanır. |

### 10.1 Bu tasarımın uygulanma sırası

G55 **doğrudan sıradadır**. 2026-09-06'da bir ön koşula bağlanmıştı; o koşul
2026-09-08'de ortadan kalktı ve bağımlılık kaldırıldı. Sonraki adım: bu spec
`writing-plans` ile uygulama planına çevrilir.

---

## 11. Riskler ve azaltımlar

Her risk için **azaltım kartın parçasıdır**, iyi niyet temennisi değil.

### R1 — Yetki genişlemesi KVKK duruşunu zayıflatır

K9 ile azaltıldı: `org.audit` (denetim izi + KVKK kısıtlı fatura) owner'da kalıyor
(§7.2). Kalan genişleme operasyonel dört kapı. Kalıcı bekçi: `73_g26_haklar.sql:200` ve
`74_g26_erisim_logu.sql:557` negatifleri **korunur** — admin bu ikisini göremediğini her
koşuda kanıtlar. Geri alma: migration başındaki rollback SQL'i.

### R2 — 12 adres değişiyor, biri atlanırsa bağlantı ölür

Dört katmanlı azaltım:

1. **Yönlendirmeler elle yazılmaz.** `ayar-gruplari.ts` her sayfa için `eskiRota` alanı
   taşır; `router.tsx` `<Navigate replace>` kayıtlarını **bu listeden üretir**. Elle
   yazılan 12 satır olmadığı için biri atlanamaz.
2. **Bekçi testi** (yeni): (a) her `eskiRota` bir yeni rotaya çözülüyor mu, (b) her yeni
   rota router'da kayıtlı mı, (c) kaynak ağacında eski `/settings/<eski>` literal'i kaldı
   mı — (c) yedi derin bağlantı dosyasını da tarar.
3. **E2E duman:** 12 eski adres tek tek gezilir, hedef yeni yola düştüğü doğrulanır.
4. **Yönlendirmeler kalıcıdır**, geçiş dönemi değildir — silinmeleri ayrı bir karar olur.

### R3 — Bekçi testleri sessizce sahte-yeşile düşer

`kart-basligi-paritesi.test.ts` tek seviyeli glob + sabit dosya iddiası taşıyor; dosyalar
alt klasöre taşınınca hiçbir şey taramaz (§7.3). Aynı sınıf hata G35 AP1'de yaşanmış.
Azaltım: glob `settings/**/*.tsx`, çıpa iddiası yeni yola güncellenir, dosya sayısı eşiği
**yeniden ölçülür** (tahminle yazılmaz). Dalga 0'ın kabul ölçütü: bekçilerin gerçekten
dosya bulduğu kanıtla gösterilir.

### R4 — Tek dev commit'te teslim

Azaltım: beş dalga, her biri kendi commit'i ve tam doğrulama şeridi.

| Dalga | İçerik | Neden bu sırada |
|---|---|---|
| 0 | `ayar-gruplari.ts` sözleşmesi + üç bekçi testi (arama tutarlılığı, rota/yönlendirme, kart-başlığı globu) | Sonraki her dalga bu sözleşmeye yaslanır; bekçiler önce kurulur |
| 1 | Rota ağacı + 12 yönlendirme + 7 derin bağlantı | Adres katmanı tek seferde tutarlı olur |
| 2 | Kabuk: breadcrumb + iki şerit + hub sayfası + H1 | Görünen değişimin gövdesi |
| 3 | Sayfa içi kompaktlık (bölüm listesi, katlanır bölüm, Evrak çıpaları) | Kabuk oturmadan sayfa içi düzenlenmez |
| 4 | `org.privacy` + `org.audit` migration + pgTAP + ekran kapısı | Güvenlik yüzeyi en sona; ayrı ONAY ile |

### R5 — Bundle bütçesi (entry 242.22/260 KB, boşluk ~17.78 KB)

Ayarlar entry'de değil (§6.3); risk yalnız yanlışlıkla `router.tsx`/`guards.tsx`/
`app-shell.tsx`/`sidebar.tsx` içine eager import (özellikle ikon) eklenmesi. Kart metnine
açık yasak; `dogrulayici` her dalgada ölçer.

### R6 — İki temada görsel doğrulama atlanır

Proje geçmişinde tekrarlayan kalem. Dalga 2 ve 3'ün kapanış koşulu: açık ve koyu temada,
masaüstü ve mobil genişlikte görsel tur (hub + beş grup + üç uzun sayfa).



---

## Alinan kararlar (kullanici, 2026-09-06)

Kararlar 2026-09-06'da ayrı bir karar defterinde tutuluyordu; o defter kaldırıldı ve
kararların kendisi G55'e ait olduğu için buraya taşındı.

| Kimlik | Tarih | Tur | Kart | Konu | Karar | Gerekce |
|---|---|---|---|---|---|---|
| KARAR-016 | 2026-09-06 | KARAR | G55 | Ayarlar yeniden tasarımı yaklaşımı | (B) Grup rotaları: 11 sekmelik tek yatay şerit yerine 5 gruplu iki seviye rota (`/settings/<grup>/<sayfa>`); `/settings` gerçek bir ana sayfa (grup kartları) olur; eski 12 URL kalıcı yönlendirmeyle korunur. Gruplar: Okul · Kayıt ve Onaylar · Günlük İşleyiş · Abonelik ve Destek · Hesabım. | A (URL'siz sol sütun) önerilmişti; kullanıcı B'yi seçti. Bedeli açıkça kabul edildi: 12 URL değişir, 7 derin bağlantı + 38 arama kaydı + ~18 test dosyası güncellenir. Yanlışsa: yönlendirmeler zaten kalıcı, geri dönüş rota ağacının revert'i. |
| KARAR-017 | 2026-09-06 | KARAR | G55 | Grup tavanı (yeni kalıcı kural) | Ayarlar'da grup sayısı 5'i geçmez; yeni ayar sayfası mevcut beş gruptan birine girer. Kural `teknik-mimari.md` §9'a yazılır. | G16'nın "grup sayısı 7'yi geçmiyor" ölçütü yalnız audit raporunda yaşadığı için altı ayrı kartta hiç kontrol edilmeden 11'e çıktı. Bağlayıcı yere yazılmazsa aynı sızma tekrarlar. |
| KARAR-018 | 2026-09-06 | KARAR | G55 | Alt sayfa H1 | H1 = grup adı ("Okul", "Kayıt ve Onaylar" …); konum breadcrumb + iki şeritle gösterilir. | `h1-parite-guard` başlık metnine karışmıyor, bekçi değişmez; yalnız teknik-mimari.md'deki "H1 = menü adı" (G15) cümlesi güncellenir. |
| KARAR-019 | 2026-09-06 | KARAR | G55 | `org.privacy` yöneticiye açılır | `org.privacy` = owner + admin (hukuki metin yayımlama, saklama/imha yazma, rıza yönetimi). KARAR-022 ile daraltıldı: denetim izi ve KVKK kısıtlı fatura bu anahtarda DEĞİL. | Kullanıcıya iki kez soruldu; ikincisinde dört ek kapı tablo hâlinde gösterildi, karar yinelendi. GÜVENLİK YÜZEYİ insan kapısı — kart açılırken ONAY-nnn alınır. Yanlışsa: `role_can` migration'ı geri alınır (rollback SQL migration başında), pgTAP negatifleri eski hâline döner. |
| KARAR-020 | 2026-09-06 | KARAR | G55 | Rota dili | Yeni grup/sayfa dizinleri Türkçe (`/settings/okul/kampusler`, `/settings/kayit/kvkk`, `/settings/hesabim`). | Projenin yeni rotaları zaten Türkçe (`/on-kayit`, `/kura`, `/ozet`, `/settings/evrak`); İngilizce seçmek yönü geri çevirirdi. |
| KARAR-022 | 2026-09-06 | KARAR | G55 | `org.audit` — denetim izi ayrılır | Yeni ve dar anahtar `org.audit` = **yalnız owner**. İşlem/erişim kayıtları RPC'si (`get_audit_entries`) ve KVKK kısıtlı fatura RESTRICTIVE policy'si (`invoices_kisit_kapisi`) `org.privacy` yerine buna bağlanır. KVKK ekranında "İşlem ve Erişim Kayıtları" bölümü admin'e HİÇ render edilmez. | Opus önerisi, kullanıcı kabul etti. Denetlenen kişi kendi izini okumamalı; KVKK kısıtlaması özelliğinin varlık sebebi görünürlüğü daraltmak — kitleyi genişletmek özelliği çürütür. Ek maliyet küçük: aynı migration'da bir anahtar + iki bağlantı noktası + birkaç pgTAP iddiası. Bekçi: `73_g26_haklar.sql:200` ve `74_g26_erisim_logu.sql:557` negatifleri KORUNUR. |
| KARAR-023 | 2026-09-06 | RULING | G55 | 12 URL değişiminin azaltımı | Yönlendirmeler elle yazılmaz, `ayar-gruplari.ts`'teki `eskiRota` alanından ÜRETİLİR; yeni bekçi testi (eski rota çözülüyor mu · yeni rota kayıtlı mı · kaynakta eski literal kaldı mı) + 12 adresi gezen e2e duman; teslim tek commit değil 5 dalga (0 sözleşme+bekçiler · 1 rota+yönlendirme · 2 kabuk+hub · 3 sayfa içi · 4 izin+migration). | Elle yazılan 12 satırda bir tanesinin atlanması en olası kırılma; veriden üretim bu hatayı yapısal olarak imkânsızlaştırır. Bekçiler dalga 0'da kurulur ki sonraki dalgalar korumalı ilerlesin. |
