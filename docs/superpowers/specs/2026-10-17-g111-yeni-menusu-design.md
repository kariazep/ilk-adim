# G111 — "Yeni" hızlı eylem menüsü: rol bazlı yeniden kuruluş — Tasarım

> Tarih: 2026-10-17 · Yazan: Fable 5.1 (ana oturum) · Durum: TASLAK, kullanıcı onayı bekliyor.
> Kaynak: kullanıcı talebi 2026-10-17 ("Yeni sekmesini kullanıcılara en iyi seçenekleri sunacak
> şekilde düzenleyelim… kapsamlı araştırıp analiz ederek en iyi önerilerimizi sunalım; ardından
> birlikte karar verelim"). Keşif Fable tarafından koddan yapıldı; bağımsız analiz paneli
> `wf_38503758-571` (Sonnet-A yönetim/muhasebe merceği ‖ Sonnet-B öğretmen/veli + teknik
> merceği → Opus çürütme/sentez; 3 ajan, ≈ 1,44 M token, 46 dk, 376 araç çağrısı; salt-okunur).
> Brainstorming sınıflandırması: **proje** (çok dosyalı; üç koşu; yazılı tasarım + plan).
> İnşaatçı kontrolü `wf_2426e6a3-bdb` (Opus 5.5, salt-okunur, 68 dosya): 3 soru → D11/D12/D15 ile
> Fable kararı; 6 belge hatası (draw/settings-prereg test tarifi, eksik `lottery-applications-kart`
> testi, çapasız etiketler, `/fees` altı erken dönüş, `on-kayit` `values` seçeneği, `HIZLI_EYLEMLER`
> üç tüketici) bu sürümde düzeltildi.

## 0. Özet (sade dil)

Üst çubuktaki yeşil **"Yeni"** düğmesi bir "yeni kayıt başlat" menüsüdür. Bugün dört öğe
taşır: Öğrenci Ekle, Duyuru Ekle, Günlük Rapor, Personel Ekle. Kurucu ve yönetici dördünü,
öğretmen ikisini görür; muhasebe ve veli düğmeyi hiç görmez. Aynı liste, Ctrl+K ile açılan
hızlı arama kutusunun "Hızlı eylemler" bölümünü de besler.

Bu iş menüyü **role göre** kurar: kurucu ve yönetici 7 öğe (dört küme), öğretmen 6 öğe (günün
akışı sırasıyla), muhasebe 3 öğe (ilk kez düğme görür), veli yine düğmesiz. Üç ekranda
(Takvim, Gelir-Gider, Aidatlar) menüden gelen kullanıcı için ilgili form **kendiliğinden
açılır** (Personel ekranındaki mevcut yöntemle). Menüye yükseklik sınırı eklenir; bir bekçi
test her öğenin rolüyle, izniyle ve hedef adresiyle uyumunu kalıcı denetler.

Ön koşul (Koşu A): kura **başvuru dönemi varsayılanı** bugün bazı ekranlarda takvim yılından,
bazılarında okulun cari eğitim yılından türüyor; Ocak–Temmuz arasında ikisi farklı yılı
gösterir. "Başvuru Ekle" kısayolu eklenmeden önce tüm kura ekranları tek kurala alınır.

## 1. Kararlar

### 1.1 Kullanıcı kararları (2026-10-17, AskUserQuestion — birebir)

| # | Karar | Seçim |
|---|---|---|
| K-G111-1 | Paket | **Dengeli**: kurucu/yönetici 7, öğretmen 6, muhasebe 3 öğe; veli yok; Takvim, Gelir-Gider ve Aidatlar ekranlarına formu doğrudan açan küçük ekler |
| K-G111-2 | Kurucu/yönetici menüsünde "Günlük Rapor" | **Çıksın** (öğretmen menüsünde kalır) |
| K-G111-3 | Kura "Başvuru Ekle" kısayolu | **Önce dönem hatası düzeltilir, sonra kısayol eklenir** (bu plan: Koşu A → Koşu B) |
| K-G111-4 | Öğretmen menüsünde "Yoklama Al" | **Evet, ilk sırada** |

Kullanıcıya varsayılan olarak bildirilen, itiraz gelmeyen kararlar (metinde "itiraz gelmezse
şöyle varsayacağım"): 8. yer boş kalır (tavan 8, kullanılan 7); etiketler ekranlarda zaten
yazan adlardır; komut kutusu boş açıldığında kısayolların hepsi listelenir (G73-D1 korunur).

### 1.2 Tasarım kararları (bu belgede alındı)

| # | Karar | Gerekçe |
|---|---|---|
| D1 | Katalog **rol bazlı sıralı diziler** olur (yönetici / öğretmen / muhasebe; veli boş), tek saf seçici `hizliEylemleriSec(rol, can)` iki tüketiciyi (menü + komut kutusu) besler | Bugünkü tek dizi + `can()` ne role özel sırayı ne de role özel üyeliği verebilir; `nav-items.ts` + `navAgaciSec` emsali. Yalnız öğretmenin yazabildiği işler (ilaç kaydı) yönetici dizisine girmediği için kullanılamaz öğe çıkmaz |
| D2 | Seçici rol dizisini `can(izin)` ile **ikinci kez** süzer | Savunma: ileride owner/admin ayrımı taşıyan bir öğe eklenirse (`org.subscription` gibi) menü yine doğru kalır; bugün 7 öğenin hepsi owner+admin ortak |
| D3 | Gruplama yalnız yönetici dizisinde, **başlıksız ayraç** (`DropdownMenuSeparator`) ile; öğretmen ve muhasebe düz liste; komut kutusu grubu yok sayar | `ui/dropdown-menu.tsx` Group/Label-ile-Group dışa açmaz; başlık ekran okuyucuya grup olarak bağlanmaz ve ≈ 29 px yer alır. G109 "Dışa aktar" menüsü ayraç emsali |
| D4 | Etiketler: ekranda o iş için **zaten yazan bir eylem metni varsa aynısı** (Başvuru Ekle, Etkinlik Ekle, Gider Ekle, Gelir Ekle, Fatura Üret, Günlük Akış); yoksa **nesne + fiil, en çok 3 kelime** — yeni sözler "Yoklama Al" (pano kartı başlığı "Yoklama al"ın başlık biçimi), "İlaç Kaydı", "Fotoğraf Paylaş" (galeri düğmesi "Paylaş"). Mevcut dört etiket değişmez ("Duyuru Ekle" ekranın "Yeni Duyuru"sundan farklı kalır — D14). "Yeni X" kalıbı kullanılmaz; fiil eki ("Yaz", "Gir") eklenmez | Kullanıcı menüde ve sayfada aynı sözü görür; `komut-kutusu.test` 'kur' alt-dize beklentisi korunur; Playwright alt-dize çakışması büyümez |
| D5 | Etiketler `LAYOUT_METIN.hizliEylem` içinde **kopya** olarak durur; ekran metniyle eşitlik **yalnız çapası olan altı etikette** bekçi testle kilitlenir (§5.5 md.6); çapasız üç yeni söz bekçide yalnız alt-dize kuralına tabidir | Katalog `features/*/messages.ts` ithal etmez (AppShell paketi feature sözlüklerini çekmesin); kayma testle yakalanır |
| D6 | Derin bağlantı yalnız **adres parametresi** `?ekle=` ile; tek parametre adı, değerler `1` (Takvim, Aidatlar, Personel) ve `gider` / `gelir` (Gelir-Gider). Okuyucu her ekranda `routes/staff/index.tsx`'teki G93-F-2 efektinin **birebir kalıbı** (satır içi, ortak kanca yazılmaz) | Son kullanılanlar `hedef`i metin olarak saklar, `location.state` çalışmaz; üç kopya × ≈ 10 satır, tek kanıtlanmış emsal |
| D7 | Okuyucu **yetki kapısını kendisi koyar**: izinsiz rolde form açılmaz ama parametre yine silinir | Takvim'de `EtkinlikModal` sayfada `canManage` ile kapılı değil (yalnız tetik düğmeleri kapılı); öğretmen `/calendar?ekle=1` ile formu açabilirdi |
| D8 | Takvim'e `?ekle=1` ile gelinirse "Günün Hatırlatıcısı" penceresi o ziyarette **açılmaz** ve `sessionStorage` anahtarı **yazılmaz** | İki pencere üst üste binmesin; sonraki normal ziyarette hatırlatıcı yine görünür |
| D9 | Menü içeriğine yükseklik sınırı: `max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] overflow-y-auto` — yalnız `QuickActions`'ın `DropdownMenuContent`'inde | 7 öğe + 3 ayraç ≈ 343 px, yatay telefonda taşar; ortak `DropdownMenuContent`e konmaz (profil ve satır menülerini etkilerdi); `ui/select.tsx` emsali; design-guard `ARBITRARY_PX` yalnız `[NNpx]` yakalar |
| D10 | Katalogda **özellik (paket) kapısı yok**: "Başvuru Ekle" (`lottery`) ve "Fatura Üret" (`fees`) statik görünür, özellik kapalı pakette hedef ekranın "özellik yok" boş durumu görünür | Yan menü de özellik kapısı taşımaz (Kura öğeleri her pakette görünür); menü ile yan menü aynı davranır. Özellik kapısı ikisine birlikte eklenecek ayrı bir iş |
| D11 | Koşu A: kura ekranlarının tamamı dönem varsayılanını **okulun cari eğitim yılından** türetir (`useCariYil` → `defaultApplicationPeriod(new Date(), cariYil.yil)`); dönem seçici seçenekleri de aynı tabandan: `applicationPeriodOptions(date, cariYil?)` yeni isteğe bağlı parametre → `[cari, cari+1, cari+2]` **ve** takvim varsayılanı `defaultApplicationPeriod(date)` bu pencerede yoksa o da eklenir, liste artan sıralanır (ayar güncelken yine 3 seçenek; ayar bayatsa 4) | G67 spec §"Cari yıl tüketicileri" bu türetimi Ocak–Ağustos için yanlış sayıp yalnız `/lottery/draw` ve panoyu geçirmişti; liste, sihirbaz, sonuçlar, ön kayıt kuyruğu ve ön kayıt ayarları takvim türetiminde kaldı. Nisan 2027 örneği: liste ve sihirbaz `2028-2029`, Kura paneli ve pano `2027-2028`. Sihirbazda dönem değiştirilemez. Güvenlik ağı (inşaatçı kontrolü S1): `organization_settings` satırı her okulda var (G78) ve kendiliğinden ilerlemez; yıl devri yapmayan okulda ayar bayatlar — takvim varsayılanının seçicide kalması kullanıcıya kaçış yolu bırakır; devir hatırlatması §8'de 🔒 |
| D12 | Koşu A testleri `useCariYil`i **sabit yıla** (`{ yil: '2026-2027', kaynak: 'ayar', isPending: false }`) mock'lar ve beklenen dönemi ondan türetir (`2027-2028`). Kapsam: `lottery-applications`, `lottery-applications-kart`, `lottery-application-sihirbaz`, `lottery-results`, `lottery-prereg`, `settings-prereg`, `lottery-draw` rota testleri | Bugünkü kura rota testleri `DONEM = defaultApplicationPeriod()` (takvim) hesaplar; `draw.tsx` cari tabanlı olduğu için bu testler Ocak–Temmuz arasında zaten kırılmaya açık (gizli mevsim bağımlılığı). Mock, mevsimden bağımsızlık sağlar |
| D15 | Ayar sorgusu henüz dönmemişken (`cariYil.isPending`) dönemi **URL'ye yazan üç efekt** (Başvurular, Sonuçlar, Kura paneli) **çalışmaz**; başvuru sihirbazı rotası create modunda `cariYil.isPending` iken mevcut yükleniyor iskeletini gösterir (sihirbaz bileşeni dönemi ilk render'da `useState` ile yakalar). Ön kayıt kuyruğu kendiliğinden düzelir (durum türetimli). Ön kayıt ayarları: `values` yalnız satır varken türetimliydi — okulda `prereg_settings` satırı yokken form ilk render'daki türetilmiş dönemde kalır ve Kaydet onu yazar (Koşu A denetçisi yalıtılmış kopyada kanıtladı; Rev. 2 düzeltmesi): `values` `query.isSuccess` iken satır yokken de kurulur. Ayar beklenirken Başvurular ve Sonuçlar ekranlarındaki `?period=` bağlantıları dönemsiz verilir (hedef ekran kendi D15 kapısıyla bekler). e2e fikstürü `e2e/helpers/kurulum.ts` `varsayilanDonem` artık `cariEgitimYili()`'nden cari + 1 türetir | İnşaatçı kontrolü S3: ayar türetilmişten olağan biçimde sapar (Haziran–Temmuz'da erken devir; Ağustos'tan devire kadar; devir yapmayan okul). Önbellek boşken türetilmiş değer URL'ye kalıcı yazılır ya da sihirbaz formuna gömülürdü — Koşu A'nın gidermek istediği tutarsızlığın kendisi. S2: e2e okulu `cariEgitimYili()` ile kurulur ama fikstür dönemi takvim kuralıyla üretilir; `kura-kabul.spec.ts` Ocak–Temmuz'da kırılırdı |
| D13 | Tetik düğmesi değişmez: etiket "Yeni", erişilebilir ad "Hızlı ekle", `primary` (G93-A R3, G101) | Kullanıcı kararları; WCAG 2.5.3 uyumu ayrı karar (§8) |
| D14 | Ekran düğme metinleri değişmez ("Yeni Duyuru", "Yeni Etkinlik" kalır) | Yardım Merkezi bilgi tabanı ve bekçileri bu metinlere bağlı; ayrı iş |

## 2. Mevcut durum ve ölçümler (2026-10-17, HEAD `3a417089`, çalışma ağacı temiz)

### 2.1 Kod envanteri

- Menü: `apps/web/src/components/layout/quick-actions.tsx` — `HIZLI_EYLEMLER.filter((e) => can(e.izin))`; hiç öğe geçmezse `null`. Topbar sağ blok sırası `[Sabah/Öğle] · [Ara] · [Yeni] · [Yardım] · [Zil] · [Profil]`; 640 px altında yalnız `Plus` ikonu.
- Katalog: `apps/web/src/components/layout/hizli-eylemler-katalog.ts` — `HizliEylem { izin; etiket; to; Ikon }`, `HIZLI_EYLEMLER` (4 öğe), `hizliEylemleriSuz`.
- Komut kutusu: `apps/web/src/components/layout/komut-kutusu.tsx` — `izinliEylemler = HIZLI_EYLEMLER.filter(can)`; `komut-kutusu-mantik.ts` `bolumleriBirlestir({ eylemler?: readonly HizliEylem[] })` (eylem bölümü `BOLUM_TAVANI` ile kesilmez — G73-D1).
- Metinler: `apps/web/src/components/layout/messages.ts` `LAYOUT_METIN.hizliEylem` { `aria: 'Hızlı ekle'`, `baslik: 'Yeni'`, `ogrenciEkle`, `duyuruEkle`, `gunlukRaporEkle: 'Günlük Rapor'`, `personelEkle` }.
- İzin matrisi: `packages/shared/src/permissions.ts` (33 anahtar; yeni anahtar AÇILMAZ). Yazar-rolü sapmaları (teknik-mimari §5.2): `log_medication`, `save/publish_development_report` yalnız teacher; `send_message` personel dalı yalnız teacher|parent.
- Derin bağlantı emsali: `apps/web/src/routes/staff/index.tsx` — `searchParams.get('ekle') !== '1'` → `setFormAcik(true)` → `prev.delete('ekle')` + `{ replace: true }` (G93-F-2).
- Hedef ekranlar ve tetik türü: `/calendar` `etkinlikEkle()` (`setEditing(null)` + `setModalOpen(true)`; `HatirlaticiModal` ilk ziyarette `sessionStorage['takvim-hatirlatici-<gün>']` ile kendiliğinden açılır; `EtkinlikModal` `orgId ?` dalında, `canManage` kapısı yalnız tetiklerde) · `/finance/analytics` `setFormSheet({ tur: 'gider' | 'gelir' })` (`yetkili = can('expense.manage')`; Sheet hazır dalda) · `/fees` `setGenerateOpen(true)` (`yetkili = can('fees.manage')`; `useSearchParams` HENÜZ ithal değil — üç hedef rotanın hiçbirinde yok; **altı** erken dönüş: `!yetkili`, `featuresQuery.isPending`, `featuresQuery.isError`, `!ozellikVar`, `query.isPending`, `query.isError`; `GenerateInvoicesDialog` `orgId ?` dalında, `isAccounting` + `dialogRoster` muhasebe dalı hazır).
- `HIZLI_EYLEMLER` HEAD'de **üç** tüketici: `quick-actions.tsx`, `komut-kutusu.tsx`, `tests/components/hizli-eylemler-katalog.test.ts` (+ `komut-kutusu.test.tsx` Enter testinde yalnız yorum atfı). `komut-kutusu-mantik.test.ts` yalnız `HizliEylem` TİPİNİ ithal eder (fikstür `hizliEylem()`), etkilenmez.
- Öğretmen portalı sekmeleri (`features/teacher-portal/components/sekme-cubugu.tsx` `OGRETMEN_SEKME_KIMLIKLERI`): `yoklama | mesajlar | galeri | gunluk-akis | ilac | gelisim | taslaklar`; `routes/portal/teacher.tsx` `?sekme=` tek kaynak, bilinmeyen değer `mesajlar`a düşer. Günlük Akış sekmesi `BultenFormu`yu doğrudan render eder (sınıf seçici + form).
- Pano örtüşmeleri (`routes/dashboard.tsx`): öğretmene `YoklamaEylemKarti` (yalnız ana sayfada); owner/admin'e raporsuz sınıf kartı (`/reports/new`); muhasebeye `HizliBaglantilar` (Aidatlar / Gelir-Gider / Hatırlatmalar — gezinme, form açmaz).
- Paket: `AppShell` `router.tsx`'te lazy (`appshell-lazy-guard.test.ts`); Topbar/QuickActions/katalog giriş paketinde DEĞİL. `check:bundle` yine koşulur (son ölçüm 249,34 KB ≤ 260).
- Kura dönem türetimi: `features/lottery/api.ts` `defaultApplicationPeriod(date, cariYil?)` (ikinci parametre G67-B) ve `applicationPeriodOptions(date)` (yalnız takvim). Çağrı yerleri: cari tabanlı `routes/lottery/draw.tsx` (yalnız varsayılan; seçenekler takvim; URL'ye geri yazma efekti var) ve `routes/dashboard.tsx` (URL'ye yazmaz); takvim tabanlı `routes/lottery/applications.tsx` (varsayılan + seçenekler + URL'ye geri yazma efekti), `routes/lottery/basvuru-sihirbazi.tsx` (`donemUrlden`; `BasvuruSihirbazi` bileşeni `useState(() => baslangicDegerleri ?? bosDegerler(period))` ile dönemi İLK render'da yakalar), `routes/lottery/results.tsx` (varsayılan + seçenekler + URL'ye geri yazma efekti), `routes/lottery/prereg.tsx` (`useState(defaultApplicationPeriod())` + seçenekler; URL yok), `routes/settings/kayit/on-kayit.tsx` (`useForm` `defaultValues.period` ve `values.period` geri düşüşü — `reset` çağrısı YOK, `resetOptions: { keepDirtyValues: true }`; seçenekler). e2e: `e2e/helpers/kurulum.ts` `varsayilanDonem` takvim kuralı (`istanbulYear + 1`), `cariEgitimYili` Ağustos kuralı; `kura-kabul.spec.ts` `/lottery/draw`a dönemsiz gider, fikstürleri `okul.period` ile kurar. `useCariYil(orgId)` → `{ yil, kaynak: 'ayar' | 'turetilmis', isPending }`; türetilmiş yedek `defaultAcademicYear(new Date())` (Ağustos ve sonrası `Y-(Y+1)`, öncesi `(Y-1)-Y`); `organization_settings` satırı G78'den beri her yeni okulda yazılır, yalnız yıl devri (`apply_academic_year_rollover`) ya da elle düzenleme ile ilerler.

### 2.2 Rol başına bugünkü görünüm

| Rol | Menüde | Komut kutusu "Hızlı eylemler" |
|---|---|---|
| owner / admin | Öğrenci Ekle · Duyuru Ekle · Günlük Rapor · Personel Ekle | aynı 4 |
| teacher | Duyuru Ekle · Günlük Rapor | aynı 2 |
| accounting | düğme yok | bölüm yok |
| parent | düğme yok (kart §5.2 kararı) | bölüm yok |

### 2.3 Test tabanları (`grep -cE "^\s*(it|test)\("`)

| Dosya | it |
|---|---|
| `tests/components/hizli-eylemler-katalog.test.ts` | 5 |
| `tests/ui/kabuk-bildirim.test.tsx` (QuickActions describe: 2) | 13 |
| `tests/components/komut-kutusu.test.tsx` | 20 |
| `tests/components/komut-kutusu-mantik.test.ts` | 22 |
| `tests/ui/layout.test.tsx` (G93-A "Yeni" etiketi testi korunur) | 72 |
| `tests/ui/topbar-yardim.test.tsx` ("+ Yeni" primary testi korunur) | 9 |
| `tests/routes/calendar.test.tsx` | 29 |
| `tests/routes/finance-analytics.test.tsx` | 76 |
| `tests/routes/fees-index.test.tsx` | 40 |
| `tests/routes/staff.test.tsx` (emsal; değişmez) | 26 |
| `tests/routes/lottery-applications.test.tsx` | 34 |
| `tests/routes/lottery-applications-kart.test.tsx` (aynı sayfayı render eder, `DONEM` takvim) | 4 |
| `tests/routes/lottery-application-sihirbaz.test.tsx` | 83 |
| `tests/routes/lottery-results.test.tsx` | 48 |
| `tests/routes/lottery-prereg.test.tsx` | 13 |
| `tests/routes/settings-prereg.test.tsx` | 7 |
| `tests/routes/lottery-draw.test.tsx` | 32 |
| `tests/features/lottery-api.test.ts` (`istanbulYear / defaultApplicationPeriod / applicationPeriodOptions` ve `defaultApplicationPeriod — cariYil parametresi (G67-B)` describe'ları) | 135 |
| e2e `e2e/komut-kutusu.spec.ts` (boşken ilk seçenek "Öğrenci Ekle" → `/children/new`; korunur) · `e2e/kura-kabul.spec.ts` (Koşu A kapısı) | 34 spec / 64 test toplam |

Tam vitest son ölçüm: 516 dosya / 9 563 test (G110 Koşu C).

### 2.4 Satır sonları (`git ls-files --eol`, çalışma ağacı — korunur)

CRLF: `components/layout/messages.ts`, `quick-actions.tsx`, `nav-aktiflik.ts`, `routes/calendar/index.tsx`, `routes/fees/index.tsx`, `routes/lottery/applications.tsx`, `routes/lottery/basvuru-sihirbazi.tsx`, `routes/lottery/prereg.tsx`, `features/lottery/api.ts`, `tests/ui/kabuk-bildirim.test.tsx`, `tests/ui/layout.test.tsx`, `tests/routes/calendar.test.tsx`, `tests/routes/finance-analytics.test.tsx`, `tests/routes/lottery-applications.test.tsx`, `tests/routes/lottery-draw.test.tsx`, `tests/routes/lottery-prereg.test.tsx`, `tests/routes/lottery-results.test.tsx`, `tests/routes/settings-prereg.test.tsx`.
LF: `hizli-eylemler-katalog.ts`, `komut-kutusu.tsx`, `komut-kutusu-mantik.ts`, `routes/finance/analytics.tsx`, `routes/lottery/results.tsx`, `routes/lottery/draw.tsx`, `routes/settings/kayit/on-kayit.tsx`, `tests/components/hizli-eylemler-katalog.test.ts`, `tests/components/komut-kutusu.test.tsx`, `tests/components/komut-kutusu-mantik.test.ts`, `tests/routes/fees-index.test.tsx`, `tests/routes/lottery-application-sihirbaz.test.tsx`, `tests/features/lottery-api.test.ts`, `e2e/komut-kutusu.spec.ts`, `teknik-mimari.md`. Plan yazılırken ölçülecekler: `tests/routes/lottery-applications-kart.test.tsx`, `e2e/helpers/kurulum.ts`, `e2e/kura-kabul.spec.ts`.

### 2.5 Kütüphane gerçekleri

- lucide-react `1.27.0`: `FilePlus`, `CalendarPlus`, `Receipt`, `ReceiptText`, `HandCoins`, `Camera`, `Pill`, `Newspaper`, `ClipboardCheck` dışa açık (doğrulandı); `UserPlus`, `Megaphone`, `NotebookPen`, `UserCog`, `Plus` zaten kullanımda.
- Radix DropdownMenu içerik yüksekliği değişkeni `--radix-dropdown-menu-content-available-height`; `ui/select.tsx` aynı kalıbı `--radix-select-content-available-height` ile kullanır.

## 3. Tek tanımlar (sözlük — plan ve kartlar aynı adları kullanır)

| Ad | Tanım |
|---|---|
| **Katalog** | `hizli-eylemler-katalog.ts`: öğe sabitleri + üç rol dizisi + `hizliEylemleriSec` + `hizliEylemleriSuz` |
| **Rol dizisi** | `YONETICI_HIZLI_EYLEMLER` (7), `OGRETMEN_HIZLI_EYLEMLER` (6), `MUHASEBE_HIZLI_EYLEMLER` (3); veli için dizi yok (seçici boş döner) |
| **Seçici** | `hizliEylemleriSec(rol: Role \| undefined, can: (izin: PermissionKey) => boolean): HizliEylem[]` — `owner`/`admin` → yönetici dizisi, `teacher` → öğretmen, `accounting` → muhasebe, `parent`/`undefined` → `[]`; sonuç `can(izin)` ile süzülür; sıra dizinin sırası |
| **Grup** | `HizliEylem.grup?: 'ogrenci' \| 'iletisim' \| 'muhasebe' \| 'personel'` — yalnız ayraç çizimi için; ekranda başlık yok |
| **Okuyucu** | Bir rota dosyasındaki `?ekle=` efekti: parametre geçerliyse ve rol yetkiliyse formu açar; her durumda parametreyi `replace` ile siler |
| **Bekçi** | `hizli-eylemler-katalog.test.ts` içindeki kalıcı iddialar (§5.5) |

## 4. Tasarım — kullanıcıya görünen

### 4.1 Kurucu ve yönetici (7 öğe, ayraçla 4 küme)

| Sıra | Etiket | Hedef | İzin | Grup | Hazırlık |
|---|---|---|---|---|---|
| 1 | Öğrenci Ekle | `/children/new` | `child.create` | ogrenci | mevcut; dizinin İLK öğesi KALIR (e2e + komut kutusu Enter testi) |
| 2 | Başvuru Ekle | `/lottery/applications/yeni` | `lottery.manage` | ogrenci | Koşu A sonrası; `?period` verilmez, sihirbaz cari kuralla dönemi kendisi çözer |
| 3 | Duyuru Ekle | `/announcements/new` | `announcement.publish` | iletisim | mevcut |
| 4 | Etkinlik Ekle | `/calendar?ekle=1` | `calendar.manage` | iletisim | okuyucu (Koşu B) |
| 5 | Gider Ekle | `/finance/analytics?ekle=gider` | `expense.manage` | muhasebe | okuyucu (Koşu B) |
| 6 | Fatura Üret | `/fees?ekle=1` | `fees.manage` | muhasebe | okuyucu (Koşu B) |
| 7 | Personel Ekle | `/staff?ekle=1` | `staff.manage` | personel | mevcut okuyucu |

Ayraçlar 2–3, 4–5 ve 6–7 arasına düşer (grup değişiminde). "Günlük Rapor" bu diziden çıkar
(K-G111-2).

### 4.2 Öğretmen (6 öğe, düz liste, günün akışı sırasıyla)

| Sıra | Etiket | Hedef | İzin | Not |
|---|---|---|---|---|
| 1 | Yoklama Al | `/attendance` | `attendance.take` | K-G111-4; panodaki kartla bilinçli örtüşme |
| 2 | Günlük Rapor | `/reports/new` | `report.write` | mevcut |
| 3 | Günlük Akış | `/portal/teacher?sekme=gunluk-akis` | `bulletin.write` | sekme formu doğrudan gösterir; ikon `Newspaper` (Günlük Rapor `NotebookPen` ile ayrışsın) |
| 4 | Fotoğraf Paylaş | `/portal/teacher?sekme=galeri` | `org.staff` | tek yeni söz; galeri düğmesi "Paylaş" |
| 5 | İlaç Kaydı | `/portal/teacher?sekme=ilac` | `health.manage` | yalnız öğretmen dizisinde (yazar-rolü sapması) |
| 6 | Duyuru Ekle | `/announcements/new` | `announcement.publish` | mevcut; sona iner |

### 4.3 Muhasebe (3 öğe, düz liste)

| Sıra | Etiket | Hedef | İzin |
|---|---|---|---|
| 1 | Gider Ekle | `/finance/analytics?ekle=gider` | `expense.manage` |
| 2 | Fatura Üret | `/fees?ekle=1` | `fees.manage` |
| 3 | Gelir Ekle | `/finance/analytics?ekle=gelir` | `expense.manage` |

"Gelir Ekle" yalnız muhasebe dizisinde (owner/admin için aidat dışı gelir nadir; 8. yer boş).

### 4.4 Veli

Düğme yok; komut kutusunda "Hızlı eylemler" bölümü çıkmaz (bugünkü davranış).

### 4.5 Komut kutusu (Ctrl+K)

Boşken rolün tüm eylemleri "Hızlı eylemler" başlığı altında düz liste (grup yok; en çok 7
satır, liste kaydırılır); yazınca etiketle süzülür. Muhasebede bölüm ilk kez görünür (3).
Yöneticide ilk satır "Öğrenci Ekle" kalır.

### 4.6 Derin bağlantı davranışı

Menüden "Etkinlik Ekle" / "Gider Ekle" / "Gelir Ekle" / "Fatura Üret" seçilince hedef sayfa
açılır, sayfa hazır olduğunda ilgili form kendiliğinden açılır, adres çubuğundaki `?ekle=`
silinir (geri tuşu parametreyi geri getirmez). Yetkisiz rolde yalnız sayfa açılır. Takvim'de
hatırlatıcı penceresi o ziyarette çıkmaz (D8). Özellik kapalı pakette ("fees" yoksa) sayfanın
kendi "özellik yok" durumu görünür, form açılmaz (D10).

### 4.7 Görsel

Menü mevcut `DropdownMenu` görünümünde; öğe satırı 44 px; ayraç `DropdownMenuSeparator`;
içerik en çok `min(24rem, kullanılabilir yükseklik)` ve kaydırılabilir. 320 / 768 / 1280 px
ve iki temada, üç rolde gerçek tarayıcıda açılarak doğrulanır (durum tablosu = görsel öğe
matrisi dersi).

## 5. Tasarım — teknik

### 5.1 Koşu A — kura dönem varsayılanı (ön koşul, kendi commit'i: `fix(g111)`)

- `features/lottery/api.ts`: `applicationPeriodOptions(date: Date = new Date(), cariYil?: string): string[]` — `cariYil` `^\d{4}-\d{4}$` ise `[cari, cari+1, cari+2]` + takvim varsayılanı `defaultApplicationPeriod(date)` pencerede yoksa eklenir, artan sıralı (D11); `cariYil` yoksa/bozuksa eski takvim davranışı (geriye uyumlu, aynı `ACADEMIC_YEAR_PATTERN`).
- Beş rota dosyası `useCariYil(orgId)` tüketir ve her `defaultApplicationPeriod()` / `applicationPeriodOptions()` çağrısına `(new Date(), cariYil.yil)` geçer: `routes/lottery/applications.tsx`, `routes/lottery/basvuru-sihirbazi.tsx`, `routes/lottery/results.tsx`, `routes/lottery/prereg.tsx` (`useState<string | null>(null)` + `period = secim ?? defaultApplicationPeriod(new Date(), cariYil.yil)` — ayar geç gelirse varsayılan güncellenir, kullanıcı seçimi korunur), `routes/settings/kayit/on-kayit.tsx` (`defaultValues.period` ve `values.period` geri düşüşü; `reset` yok, seçenekler). `routes/lottery/draw.tsx` yalnız seçeneklerini cari tabana alır (varsayılanı zaten cari). `routes/dashboard.tsx` değişmez.
- D15: `applications.tsx`, `results.tsx`, `draw.tsx`'teki "URL'de `period` yoksa varsayılanı geri yaz" efektleri `cariYil.isPending` iken erken çıkar (ayar gelince bir sonraki çalışmada yazar); `basvuru-sihirbazi.tsx` create modunda `cariYil.isPending` iken mevcut yükleniyor iskeletini gösterir, sihirbaz bileşeni ancak dönem kesinleşince mount olur. `prereg.tsx` türetimli olduğu için ek koşul almaz. **Rev. 2 (Koşu A denetçi bulgusu, Koşu A-2):** `on-kayit.tsx` `values` satır yokken de kurulur (`query.isSuccess` → `query.data ?? { isOpen: false, period: defaultApplicationPeriod(new Date(), cariYil.yil), notice: '' }`); `applications.tsx` `yeniBasvuruHref` ve `results.tsx` Kura paneli bağlantıları `cariYil.isPending` iken dönemsiz; `hukuki-metin.test.tsx` `use-cari-yil` mock'u alır; `e2e/sube-dagitimi.spec.ts` yorumu `cariEgitimYili()`a döner.
- e2e fikstürü: `e2e/helpers/kurulum.ts` `varsayilanDonem(date)` → `cariEgitimYili(date)`'den cari + 1 (ürünün Ağustos kuralı); dosya başı yorumu güncellenir. `kura-kabul.spec.ts` DEĞİŞMEZ, Koşu A kapısında koşulur.
- Testler (D12): yedi kura rota testi `features/academic-year/use-cari-yil` modülünü `vi.mock` ile `{ yil: '2026-2027', kaynak: 'ayar', isPending: false }` döndürür (mevcut `'2027-2028 Asıl Kura'` fikstürleriyle uyumlu); `DONEM` sabiti `'2027-2028'`. Yeni iddialar: `lottery-api.test.ts` +3 (geçerli cari → `[cari, cari+1, cari+2]` takvim varsayılanı pencerede; iki yıl bayat cari → takvim varsayılanı da listede, artan sıra; bozuk cari → takvim). `lottery-applications` / `lottery-application-sihirbaz` / `lottery-results` +1'er: `vi.setSystemTime` Nisan 2027 + mock cari `2026-2027` → sorgu/URL `2027-2028` (takvim `2028-2029` verirdi — kırmızı-önce). `lottery-draw` +1: kırmızı-önce yalnız SEÇENEKLER üzerinden (mock cari `2024-2025`, Nisan 2027 → seçici `2024-2025, 2025-2026, 2026-2027, 2028-2029` dört seçenek; eski kod takvim üçlüsünü verir). `lottery-prereg` +1 (varsayılan dönem seçicide `2027-2028`). `settings-prereg` +1: kayıtlı dönem geçersiz (`'bozuk'`) → form `values` geri düşüşü `2027-2028` (Nisan 2027'de takvim `2028-2029` verirdi). D15 geçiş testleri +1'er (`lottery-applications`, `lottery-results`, `lottery-draw`, `lottery-application-sihirbaz`): mock ilk render'da `{ yil: türetilmiş, kaynak: 'turetilmis', isPending: true }`, sonra `{ yil: '2027-2028', kaynak: 'ayar', isPending: false }` → URL'ye/sorguya yalnız ayar değeri (`2028-2029`) gider; sihirbaz ayar gelmeden form render etmez.
- Belge: teknik-mimari §7.2w "Cari yıl tüketicileri" notu tüm kura ekranlarını + e2e fikstürünü sayar; §19 satırı (Koşu A kaydı).

### 5.2 Koşu B — katalog, menü, komut kutusu, okuyucular (kendi commit'i: `feat(g111)`)

**Katalog (`hizli-eylemler-katalog.ts`)**
- `HizliEylem` → `{ izin: PermissionKey; etiket: string; to: string; Ikon: LucideIcon; grup?: HizliEylemGrubu }`; `HizliEylemGrubu = 'ogrenci' | 'iletisim' | 'muhasebe' | 'personel'`.
- Öğe sabitleri tek yerde (13 nesne), rol dizileri bu nesneleri referansla kullanır (`nav-items.ts` kalıbı). `HIZLI_EYLEMLER` dışa açılması KALDIRILIR — HEAD'deki üç tüketicisi (`quick-actions.tsx`, `komut-kutusu.tsx`, katalog testi) aynı koşuda seçiciye/rol dizilerine geçer; `komut-kutusu.test.tsx` Enter testindeki `HIZLI_EYLEMLER[0]` yorum atfı "yönetici dizisinin ilk öğesi" olarak güncellenir. `hizliEylemleriSuz` aynen.
- `hizliEylemleriSec(rol, can)` (§3). React/JSX ithal etmez; `Role` tipi `@shared/roles`.
- Her `to` rol içinde benzersiz (React key, `eylem:<to>` id, `aria-activedescendant`).

**Metinler (`messages.ts` `LAYOUT_METIN.hizliEylem`)**: mevcut 4 anahtar + `basvuruEkle: 'Başvuru Ekle'`, `etkinlikEkle: 'Etkinlik Ekle'`, `giderEkle: 'Gider Ekle'`, `gelirEkle: 'Gelir Ekle'`, `faturaUret: 'Fatura Üret'`, `yoklamaAl: 'Yoklama Al'`, `gunlukAkis: 'Günlük Akış'`, `fotografPaylas: 'Fotoğraf Paylaş'`, `ilacKaydi: 'İlaç Kaydı'`. `aria` ve `baslik` değişmez.

**Menü (`quick-actions.tsx`)**: `const { organization } = useOrganization(); const eylemler = useMemo(() => hizliEylemleriSec(organization?.role, can), [organization?.role, can])`; boşsa `null`. Render: ardışık iki öğenin `grup`u farklıysa ve ikisi de tanımlıysa aralarına `DropdownMenuSeparator`. `DropdownMenuContent className` D9. Düğme/aria/`whitespace-nowrap` aynen.

**Komut kutusu (`komut-kutusu.tsx`)**: `izinliEylemler = useMemo(() => hizliEylemleriSec(organization?.role, can), …)`; başka değişiklik yok (`bolumleriBirlestir` imzası aynen).

**Okuyucular (üç dosya, staff emsali birebir, hook bloğunda — erken dönüşlerden ÖNCE)**
- `routes/calendar/index.tsx`: `useSearchParams` ithali; efekt: `ekle !== '1'` → çık; `canManage` ise `etkinlikEkle()`; `ekleIleGelindiRef.current = true`; parametre `prev.delete('ekle')` + `replace`. Hatırlatıcı efekti `ekleIleGelindiRef.current` ise erken çıkar (anahtar yazılmaz) — D8.
- `routes/finance/analytics.tsx`: `useSearchParams` ithali; efekt: `ekle` `'gider'` ya da `'gelir'` değilse çık; `yetkili` ise `setFormSheet({ tur: ekle })`; parametre silinir.
- `routes/fees/index.tsx`: `useSearchParams` ithali (bugün yalnız `Link`); efekt: `ekle !== '1'` → çık; `yetkili` ise `setGenerateOpen(true)`; parametre silinir. Özellik kapalıysa diyalog render edilmediği için açılmaz (D10).

**Testler**
- `hizli-eylemler-katalog.test.ts` yeniden yazılır (§5.5 bekçi dahil).
- `kabuk-bildirim.test.tsx` QuickActions: teacher → 6 etiket var, Öğrenci/Personel/Gider yok; parent → null (mevcut); +owner → 7 etiket ve 3 `separator` rolü, sıra; +accounting → 3 etiket, ayraç yok.
- `komut-kutusu.test.tsx`: mevcut owner "Öğrenci Ekle ilk" korunur; +accounting boş sorguda "Hızlı eylemler" 3 seçenek; +teacher 6 seçenek, ilk "Yoklama Al".
- `calendar.test.tsx` +3: owner `?ekle=1` → etkinlik diyaloğu açık + `search === ''`; teacher → diyalog yok + parametre silinir; 14 gün içinde etkinlik varken `?ekle=1` → hatırlatıcı açılmaz ve `sessionStorage` anahtarı yok.
- `finance-analytics.test.tsx` +3: `?ekle=gider` → gider Sheet başlığı; `?ekle=gelir` → gelir Sheet başlığı; teacher (yetkisiz) → Sheet yok, parametre silinir.
- `fees-index.test.tsx` +3: owner `?ekle=1` → "Fatura Üret" diyaloğu + parametre silinir; accounting → aynı; `fees` özelliği kapalı → diyalog yok, parametre silinir.
- Kırmızı-önce: yeni testler eski kodda kırmızı (katalog testinde modül imzası, rota testlerinde diyalog bulunamaz).

### 5.3 Koşu C — e2e, görsel tur, belgeler (kendi commit'i: `docs(g111)` ya da `test(g111)`)

- e2e yeni `e2e/yeni-menusu.spec.ts` (2 test): kurucu "Yeni" → "Etkinlik Ekle" → `/calendar` etkinlik diyaloğu görünür, adres `?ekle` taşımaz; muhasebe (mevcut yardımcılarla) "Yeni" → "Gider Ekle" → gider Sheet görünür. Locator'lar rol/ad ile, çıplak `getByText` yok; `name: 'Ekle'` gibi alt-dize sorgusu yok.
- `komut-kutusu.spec.ts` değişmez (ilk öğe "Öğrenci Ekle").
- Görsel tur (Opus kapısı, sonra Fable): 3 rol × 320/768/1280 × iki tema; menü taşmıyor, ayraçlar doğru yerde, muhasebe üst çubuğu 320'de çakışmıyor.
- Belgeler: teknik-mimari §11.1 G84 notuna G111 eki (rol dizileri 7/6/3/0, `?ekle=` okuyucuları, yükseklik sınırı, bekçi); §9.4 md.15 "+ Yeni" ifadesi korunur, "rol bazlı katalog" cümlesi eklenir; §19 satırı. CLAUDE.md değişmez. Rapor `docs/audit/111-yeni-menusu.md` G-kapanışında (Fable).

### 5.4 Sahiplik önerisi (Opus böler; dosya ayrıklığı)

- Koşu A: Sonnet-A `features/lottery/api.ts` + `e2e/helpers/kurulum.ts` + `routes/lottery/{applications,basvuru-sihirbazi,results}.tsx` + `lottery-applications`, `lottery-applications-kart`, `lottery-application-sihirbaz`, `lottery-results` rota testleri + `lottery-api.test.ts`; Sonnet-B `routes/lottery/{prereg,draw}.tsx` + `routes/settings/kayit/on-kayit.tsx` + `lottery-prereg`, `lottery-draw`, `settings-prereg` rota testleri.
- Koşu B: Sonnet-A katalog + `quick-actions.tsx` + `komut-kutusu.tsx` + `messages.ts` + `hizli-eylemler-katalog.test.ts` + `kabuk-bildirim.test.tsx` + `komut-kutusu.test.tsx`; Sonnet-B üç rota dosyası + üç rota testi.
- Koşu C: Sonnet-A e2e spec; Sonnet-B teknik-mimari.

### 5.5 Bekçi (kalıcı iddialar, `hizli-eylemler-katalog.test.ts`)

1. Rol dizileri: yönetici 7 / öğretmen 6 / muhasebe 3 öğe, sıra ve `to` birebir §4 tabloları.
2. Her dizideki her öğe için `roleCan(rol, izin)` doğru — yönetici dizisi `owner` VE `admin` için; öğretmen `teacher`; muhasebe `accounting`.
3. Yalnız-öğretmen işler (`/portal/teacher?sekme=ilac`) yönetici ve muhasebe dizisinde YOK.
4. `to` rol içinde benzersiz; her `to`nun yol kısmı `routes/router.tsx` kaynağında `path: '<yol>'` olarak geçer (dosya metni okunur); `?sekme=` değeri `OGRETMEN_SEKME_KIMLIKLERI` içinde; `?ekle=` değeri `1 | gider | gelir`.
5. Rol içinde hiçbir etiket bir diğerinin alt dizesi değil (`toLocaleLowerCase('tr')`).
6. Etiket eşitlikleri (yalnız çapası olan altı etiket — D5): `basvuruEkle === LOTTERY_METIN.basvurular.yeniBasvuru`, `giderEkle === FINANCE_METIN.ekle.tetik`, `gelirEkle === FINANCE_METIN.gelirEkle.tetik`, `faturaUret === FEES_METIN.faturalar.uretDialog.baslik`, `gunlukAkis === NAV_METIN.oge.gunlukAkis`, `etkinlikEkle === CALENDAR_METIN.bos.eylem` (`'Etkinlik Ekle'`, doğrulandı). `yoklamaAl`, `ilacKaydi`, `fotografPaylas` ve mevcut dört etiket için ekran çapası YOK (kodda `'Yoklama Al'` ve `'İlaç Kaydı'` literal'i geçmez; pano kartı `'Yoklama al'`, sekme `'İlaç Takibi'`, ilaç formu `'İlaç Verildi Kaydı'`); bunlar yalnız 5. madde (alt-dize) ve 1. madde (sabit liste) ile kilitlenir.
7. `hizliEylemleriSec`: `parent` ve `undefined` → `[]`; `can` hep `false` → `[]`.
8. `hizliEylemleriSuz` mevcut 3 iddia (boş sorgu hepsi; `'öğr'` → Öğrenci Ekle; `'DUYURU'` → Duyuru Ekle) yönetici dizisi üzerinden; sentetik `'İzin'` iddiası aynen.

## 6. Kapsam dışı (bu işte yapılmaz)

- Veli için "Yeni" düğmesi; velinin "Bugün" sayfasına "Mazeret Bildir" kartı (ayrı küçük iş, kullanıcı kararı gerekir).
- "Tahsilat Gir", "Sınıf Ekle", "Yeni Plan", "Güzergah/Şoför Ekle", "Kampüs Ekle", toplu içe aktarma, "Hatırlatma", "Personel Davet Et", "İzin Talebi", öğretmen "Mesaj Yaz", "Gelişim Raporu".
- Katalogda özellik (paket) kapısı (D10); Yardım Merkezi bilgi tabanına "Yeni düğmesi" konusu (EF dağıtımı gerektirir).
- Ekran düğme metinlerinin menüyle hizalanması (D14); komut kutusunda aynı hedefe eylem + sayfa satırı tekilleştirmesi.
- `?ekle=` okuyucusunun `staff/index.tsx`ten ortak kancaya çıkarılması (D6).
- Tetiğin erişilebilir adı (§8).

## 7. Riskler ve karşılıklar

| Risk | Karşılık |
|---|---|
| Okuyucu `organization` yüklenmeden çalışır, `can()` false olur, parametre tüketilir ama form açılmaz | `RequireOrg` altında organizasyon her zaman dolu; rota testleri owner/teacher/accounting ile kilitler |
| Takvim'de iki pencere üst üste | D8 ref + test |
| Aidatlar'da beş erken dönüş; efekt yanlış yere konursa hook sırası bozulur | Efekt hook bloğunda, `useQuery` tanımlarından sonra, ilk `if (!yetkili)` dönüşünden önce; eslint `rules-of-hooks` |
| Mevsim bağımlı testler (Koşu A) | D12 mock; Nisan 2027 kırmızı-önce testleri; e2e fikstürü D15 |
| Yıl devri yapmayan okulda ayar bayatlar; kura ekranlarının varsayılanı geride kalır | D11 güvenlik ağı: takvim varsayılanı seçicide kalır (4 seçenek); devir hatırlatması §8 🔒 |
| Ayar sorgusu geç dönerken türetilmiş dönem URL'ye ya da sihirbaz formuna gömülür | D15: üç URL efekti ve sihirbaz create modu `cariYil.isPending` bitene kadar bekler; geçiş testleri |
| Playwright `name: 'Ekle'` alt-dize çakışması muhasebe akışlarında | e2e'de `exact: true` ya da tam ad; mevcut `muhasebe.spec` `'Öğrenci Ekle'` `toHaveCount(0)` etkilenmez |
| Menü yüksekliği kısa ekranda | D9 |
| İkon paketi | Yeni 7 ikon AppShell chunk'ında; `check:bundle` giriş paketini ölçer, artış beklenmez; yine de ölçülür |
| Bekçi 4 `router.tsx` metnini okur; yol biçimi değişirse kırılır | Bekçi `path: '<yol>'` ve `path: "<yol>"` ikisini arar; kırılma tasarım gereği gürültülüdür |

## 8. 🔒 Kullanıcı kararı bekleyen / sonraki işler

- WCAG 2.5.3: tetiğin erişilebilir adı "Hızlı ekle" görünen "Yeni"yi içermiyor (ör. "Yeni: hızlı ekle"); G93-A kabul ölçütü ve iki test bu ada bağlı. Ayrı karar.
- Veli "Bugün" sayfasına "Mazeret Bildir" kartı.
- Yan menü + Yeni menüsü için ortak özellik (paket) kapısı.
- Yıl devri hatırlatması: `organization_settings.current_academic_year` kendiliğinden ilerlemez; Ağustos'tan sonra devir yapılmamışsa panoda/ayarlarda uyarı yok. Bayat ayarda kura ekranları bir yıl geride açılır (D11 güvenlik ağı yalnız seçiciyi korur, menüden açılan sihirbaz dönemi değiştiremez). Ayrı iş + ürün kararı.
- Kullanım ölçümü yok: sıklık sıralaması alan akıl yürütmesidir; canlıda gözlemle yeniden değerlendirilebilir.
