# Rapor 98 — G98: Sekme ve düğme taraması (tüm roller) ve beş düzeltme

Tarih: 2026-09-30 · Dal: `dev` (yerel; push kullanıcı talebiyle) · Plan `docs/superpowers/plans/2026-09-30-g98-buton-sekme-taramasi.md` (`db4f157f`) · Önceki: rapor 97.
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet`, iki koşu (§4, §9). Kod commit'leri `8ddf2bdd` (A) ve `977155c2` (D-1).

## 1. Kapsam ve kararlar

Kullanıcı talebi (2026-09-30): "Tüm sekmelerin ve butonların aktif ve çalışır durumda olup olmadığı kontrol edilsin; sorunlu kısımların tamamı düzeltilsin."

| Soru | Kullanıcı yanıtı |
|---|---|
| Hangi bulgular düzeltilsin (1-5 hepsi / yalnız 1-2) | "1-5 hepsi" |
| Bilinçli "Yakında" yer tutucuları (Toplu İletişim sekmesi, E-posta / Uygulama içi kanal seçenekleri, SMS/WhatsApp düğmeleri) | "Olduğu gibi kalsın" |
| Plan onayı | "Onayla, başlat" |

## 2. Tarama yöntemi

Fable'ın oturum-yerel aracı `apps/web/node_modules/.tarama/buton-sekme-tarama.mjs` (Playwright, depoya girmez; `node_modules/` gitignore). Her rol için gerçek giriş (seed hesapları; platform yetkilisi için API ile açılan TOTP'li hesap `e2e+tara-…@ornek.test`, e2e teardown deseni), her rotada:

1. **Yükleme:** `role="alert"` metinleri, hata kalıpları ("yüklenemedi", "ters gitti", "yetkiniz yok" …), iskelet kalıntısı, `h1` sayısı, yönlendirme; `rest|functions|auth|storage` yanıtlarında `status ≥ 400`; konsol hataları ve `pageerror`.
2. **Sekmeler:** `[role="tab"]` öğelerinin her biri tıklanır; `aria-selected`, `aria-controls` panelinin varlığı/görünürlüğü/boş olmaması, sekme içi hata ve ağ hatası ölçülür. Sekme tıklanınca beliren iç sekmeler kuyruğa eklenir (ebeveyn sekme önce tıklanır).
3. **Kontroller:** `button`, `a[href]`, `[role=button|menuitem|switch|checkbox|radio|tab|combobox]`, `summary` görünür öğeleri envanterlenir; her birinin React olay bağlayıcısı DOM düğümünün `__reactProps$` alanından okunur (`onClick`/`onPointerDown`/`onKeyDown`…), `type="submit"` düğmelerde formun `onSubmit`'i, bağlantılarda `href`. Bağlayıcısız + `href`siz + formsuz görünür düğme = "ölü" adayı.
4. **Güvenli tıklama:** ad başına ilk örnek tıklanır (bağlantılar, sekmeler, anahtar/onay kutuları ve form gönderen düğmeler hariç). Reddedilen adlar: son sözcüğü emir kipi mutasyon fiili olanlar (sil, kaldır, arşivle, askıya al, onayla, reddet, uygula, devret, yayınla, gönder, kaydet …), "çıkış", evrak matrisi durum hücreleri, MFA/şifre işlemleri. Etki: overlay (dialog/menü/listbox/popover), yönlendirme, ağ isteği, toast, `window.print`/`window.open`/pano/dosya seçici (stub), DOM metni değişimi, `aria-expanded`/`aria-pressed`. Açılan overlay'in kendi kontrolleri envanterlenir (bağlayıcı), Escape ile kapatılır. Hiçbir etki yoksa "etkisiz".
5. **Kabuk:** üst çubuk, kenar menü ve veli alt gezinmesi yalnız her rolün ilk rotasında tıklanır; 375 px'te hamburger → Sheet, arama, hızlı ekle, zil, profil, veli "Menü" düğmesi ayrıca ölçüldü.

Statik tamamlayıcılar (aynı dizin): `statik-dugme.mjs` (JSX'te bağlayıcısız `<Button>`/`<button>`, yer tutucu `onClick`, sabit `disabled`, `#` hedefli bağlantı, TODO/console.log) ve `statik-link.mjs` (koddaki 81 iç bağlantı hedefi ↔ `router.tsx` rota kalıpları: eşleşmeyen 0).

### 2.1 Kapsam sayıları (1280 px, dar deny listesi — `test-results/buton-tarama-p3/`)

| Rol | Rota | Sekme | Kontrol | Tıklama | Atlanan | Ağ hatası |
|---|---|---|---|---|---|---|
| yönetici (kurucu) | 53 | 65 | 1 604 | 273 | 69 | 0 |
| öğretmen | 18 | 37 | 521 | 126 | 22 | 0 |
| muhasebe | 10 | 2 | 196 | 40 | 9 | 1 |
| veli | 14 | 2 | 360 | 45 | 5 | 0 |
| platform yetkilisi | 12 | 16 | 240 | 24 | 9 | 0 |
| kimliksiz | 6 | 0 | 42 | 11 | 1 | 0 |
| **Toplam** | **113** | **122** | **2 963** | **519** | **115** | **1** |

Ek koşular: Duyurular şablon kütüphanesi iç sekmeleri (`buton-tarama-p4`: 2 rota, 40 sekme, 130 kontrol, 37 tıklama); 375 px (`buton-tarama-m375` + `m375b`: 24 rota, 348 kontrol, 76 tıklama). Menü hedeflerinin tamamı (48, `nav-items.ts` + `admin-nav-items.ts`) taranan rotalar arasında. Atlanan 115 düğmenin tamamının olay bağlayıcısı var; mutasyon akışları e2e paketinde (28 spec) ayrıca ölçülüyor.

Bağlayıcısız görünür düğme: 0 (tek eşleşme `<details><summary>` — yerel öğe, bağlayıcı gerektirmez). Yer tutucu `onClick`: 0. TODO/console.log: 0. `#` hedefli bağlantı: 0.

## 3. Bulgular

| No | Bulgu | Rol / rota | Ciddiyet | Sonuç |
|---|---|---|---|---|
| 1 | "… için resmî yazı hazırla" düğmesi pencereyi açıyor, pencere "yüklenemedi": `children` `select … single()` 406 `PGRST116`. Sunucu bu işlemi muhasebeye kapalı tutuyor (EF `ai-assistant` `official-letter` Kapı 1a `ROL_KUMELERI.personel` = owner/admin/teacher; `children_select` RLS). Düğme muhasebeye gösterilmemeliydi. | muhasebe `/fees` | yüksek | A1 — `can('org.staff')` kapısı |
| 2 | Gelişim Raporu sekmesinde "… raporunu görüntüle" düğmesi kurucu/yöneticide hiçbir şey yapmıyor: `!yazabilir` dalı `viewingReport` dalından önce render ediliyor; salt-okunur not metni ise "buradan yalnızca raporları görüntüleyebilirsiniz" diyor. Öğretmende çalışıyor. | yönetici `/portal/teacher` | yüksek | A3 — dal sırası |
| 3 | "Analitik" sekmesi öğretmene görünüyor, tıklanınca "Bu bölümü görüntüleme yetkiniz yok" (`analytics.view` yalnız owner/admin). | öğretmen `/announcements` | orta | A2 — sekme izinsiz role gizli |
| 4 | Radix Tabs filtre olarak kullanılan üç yerde tetikleyicilerin `aria-controls`'u var olmayan id'ye işaret ediyor: takvim tür filtresi, izin durum filtresi, duyuru şablon kategori filtresi (platform sayfaları aynı sorunu AP2 borcunda `LISTE_ID` + `role="tabpanel"` ile çözmüştü). | `/calendar`, `/leave`, `/announcements` › Oluştur | düşük (erişilebilirlik) | A4 — `useId` + tabpanel bağı |
| 5 | Veli portalı boş ("Öğrenci bulunamadı") ve hata durumlarında sayfada `h1` yok. | yönetici `/portal/parent` | düşük | A5 — `PageContainer title` |

Bilinçli, değişmeyen yer tutucular (§19 sahte gönderim yasağı; kullanıcı kararı "olduğu gibi kalsın"): Duyurular › Toplu İletişim sekmesi; devamsızlık uyarı ayarlarında "E-posta Yakında", "Uygulama İçi Yakında"; Manuel Hatırlatma SMS/WhatsApp düğmeleri; evrak tebligat SMS bölümü.

Tarama artefaktları (düzeltme gerektirmez): "Şifreyi göster" etkisiz görünmesi (düğme `type`ı değiştirir, ölçüm metin karması); `/fees` "İptal" ve "kalemlerini düzenle" düğmelerinin ikinci envanterde bulunamaması ("Gecikenleri göster" süzgeci satırı gizler); `/attendance/alerts › Hatalı & İptal` ve `/settings/kayit/kvkk` hata metni eşleşmeleri (açıklama metinleri "başarısız" / "yalnız gerçekten" içerir); `/lottery/*` ekranlarında az kontrol (seed'de kura başvurusu yok, dönem 2027-2028 boş — kura akışı `kura-kabul.spec.ts`te).

Durum bağımlı kapalı düğmeler (31; hepsi beklenen): "Sor" (soru yazılmadan), "Paylaş" (dosya seçilmeden), "Taslağı Kaydet"/"Yayınla" (metin yokken), "Excel'e aktar" (liste boşken), "Fotoğraf Yükle" (foto rızası yokken), "Sağlık Bilgilerini Kaydet" + "Kan Grubu" (sağlık rızası yokken), "Öneri üret" (kapsam seçilmeden), "Tümünü Aktar" (MEB takvimi zaten aktarılmış), "Detay" (yoklama durumu yokken), ilk/son satırın "yukarı/aşağı taşı" düğmeleri.

Tarama yerel demo veritabanına birkaç güvenli yazma yaptı (yoklama "Tümünü Geldi İşaretle", günlük akış "Yayımla", veli "Onay Ver"); kapanış öncesi `db reset` ile sıfırlandı.

## 4. Koşu

| Koşu | Kimlik | Ajan | Sonuç | Commit |
|---|---|---|---|---|
| A — beş düzeltme (A1–A5) | `wf_26d27863-471` | 4 (≈ 1,38 M, ≈ 50 dk) | kabul tur 0; 3 düşük Fable bulgusu (aşağıda) | `8ddf2bdd` |

Betik dosya yoluyla çağrıldı (`scriptPath`), "Script file" depo betiği. Bölme: Sonnet-A (aidat + duyurular + şablon kategori filtresi, 9 dosya) ‖ Sonnet-B (gelişim raporu + takvim/izin filtreleri + veli portalı, 9 dosya); kesişim yok, devir yok, yükseltme yok.

Bölme Opus'unun notları (kartlara işlendi, Sonnet'lere verilmedi): plan kabul ölçütü 6'daki grep sayısı yanlıştı (taban 1 → beklenen 3, "2" değil); `announcements-index.test.tsx` öğretmen/UnauthorizedState testi A2 ile öncülünü kaybediyor → yerinde güncelleme (silme yok; aynı iddia `announcements-analitik.test.tsx` bileşen testinde sürüyor); `fees-index.test.tsx` izole `InvoiceTableRow` mount'u yeni zorunlu prop'u almalı (tsconfig `tests`i kapsıyor); Radix Tabs `aria-controls` prop'unun spread'i ezdiği `node_modules/@radix-ui/react-tabs/dist/index.mjs:116-121`de doğrulandı.

Denetim (Opus, tur 0): `git status`/`diff --name-only` 18 dosya = kartlar; tsc 0; eslint 18 dosyada 0; kabul-1 vitest 14 dosya 456/456 (A 157, B 347 — Sonnet raporlarıyla birebir); TAM vitest 470 / 8 152; lint 0; paket 243,27 / 260 KB; kırmızı-önce bağımsız yeniden üretim (HEAD arşivi + yeni testler: zorunlu 11 test kırmızı, pozitif koruma testleri yeşil); grep ölçütleri yorum dahil/hariç sağlandı (`resmiYaziGorunur` 8, `can('org.staff')` 1, gelişim dal sırası 364 < 386, tabpanel 1/1/1, aria-controls 2/2/2, layout `title=` 2 / `sayfaBasligi` 3); `announcements/messages.ts` yalnız yorum (kod satırı farkı 0); tasarım kuralı taraması temiz; Opus kapısı `db reset` → `npm run build` → 5 e2e spec 5/5.

Üç düşük Fable bulgusu (ret gerektirmedi, Sonnet'e gitmedi):

1. Plan kabul ölçütü 6 (`grep -c "sayfaBasligi" … → 2`) tabana karşı ölçülmeden yazılmıştı; doğru değer 3. İş doğru, ölçüt bölmede düzeltildi.
2. Plan iki zorunlu mevcut-test güncellemesini adlandırmamıştı; ayrıca "her yeni test kırmızı-önce" kuralı pozitif koruma testleriyle (A1 owner, A3 ikinci) çelişir. Bu raporda anılıyor; bir sonraki planda pozitif koruma testleri ayrı sayılacak.
3. `packages/shared/src/permissions.ts:156-158` "org.admin/org.staff frontend'de ekran kapısı olarak kullanılmaz" yorumu bayat (`can('org.admin')` zaten `routes/children/detail.tsx`, `routes/documents/index.tsx`te; A1 `can('org.staff')` ekledi). Dosya bu koşuda yasaktı — açık kalem (§8).

## 5. Kapanış kapısı

Fable, `8ddf2bdd` üstünde (2026-10-01 00:05–00:35 İstanbul):

| Kapı | Sonuç |
|---|---|
| `npm run build` (tsc + vite) | 0 hata |
| `npm run lint` (web + shared) | 0 |
| TAM vitest | 470 dosya / 8 152 test yeşil (113 sn) |
| `npm run check:bundle` | 243,27 / 260 KB |
| `npx -y supabase@2.116.0 db reset` | başarılı (tarama ve e2e'nin demo verisi sıfırlandı) |
| `npx -y supabase@2.116.0 test db` | 140 dosya / 6 639 assert PASS |
| e2e TAM (`playwright test`, 28 spec) | 45 geçti, 1 kırmızı: `analitik.spec.ts` (aşağıda) |

`analitik.spec.ts` kırmızısı G98 dışı bir fikstür kusurudur: spec `bugun`u `new Date().toISOString().slice(0, 10)` ile **UTC** tarihinden üretip yoklamayı 2026-09-30'a yazıyor; ekranın "bu ay" dönemi ise **İstanbul** tarihine göre (2026-10-01 → Ekim) hesaplanıyor. Koşu ayın 1'inde 00:20 İstanbul'da (21:20 UTC, 30 Eylül) yapıldığı için yoklama Eylül'de kaldı ve yoklama bloğunda `%` görünmedi. Pencere: her ayın 1'i 00:00–03:00 İstanbul. Üründe karşılığı yok; Opus kapısındaki 5 spec ve diğer 45 test yeşil. Düzeltme (spec'te İstanbul tarihi — `helpers/kurulum.ts` `cariEgitimYili` kalıbı) §8'de açık kalem.

## 6. Doğrulama taraması

Kapıdan sonra aynı araçla yalnız düzeltilen rotalar (`node_modules/.tarama/out/dogrulama*/`, 1280 px, dar deny):

| Bulgu | Ölçüm | Sonuç |
|---|---|---|
| 1 | muhasebe `/fees`: "resmî yazı hazırla" düğmesi sayısı / ağ hatası | 0 / 0 (yönetici: 1 / 0) |
| 2 | yönetici `/portal/teacher` › Gelişim Raporu › "Elif Demir raporunu görüntüle" etkisi | `dom` (önce ETKİSİZ); öğretmende de `dom` |
| 3 | öğretmen `/announcements` üst sekmeler | Pano · Oluştur · İncele · Toplu İletişim (Analitik yok); yönetici 5 sekme |
| 4 | `/leave` 4 pil, `/calendar` 6 pil, şablon kategori pilleri | hepsinde `aria-controls` paneli var ve görünür (önce `panel: {var:false}`) |
| 5 | yönetici `/portal/parent` (öğrenci kaydı yok) | `h1` = "Veli Portalı" (önce `h1` yok) |

Takvim ölçümünde ilk koşu "Günün Hatırlatıcısı" diyaloğu kendiliğinden açıldığı için sayfanın kalanı `aria-hidden` altında kaldı (2 kontrol); araç açılış overlay'ini kapatacak şekilde düzeltildi ve yeniden ölçüldü (6/6 panel).

## 7. Dersler

1. **Tarama aracı gerçek kusurları buldu, statik tarama bulamadı.** JSX'te bağlayıcısız `<Button>` taraması 55 yanlış pozitif (Radix `asChild`/`DialogClose` sarmalayıcıları) verdi, 0 gerçek; beş bulgunun tamamı çalışan uygulamada rol × rota × tıklama ile bulundu (ikisi rol bağımlı: muhasebe, owner/admin). Rol kapısı olan her düğme için sunucu kümesi ile arayüz kümesi karşılaştırılmalı — bulgu 1'de `fees.manage` (muhasebe dahil) ile EF `personel` (muhasebe hariç) çakışıyordu.
2. **Kabul ölçütündeki sayı tabana karşı ölçülür** (ders tekrar: G74 "grep ölçütü yorum sayar"): `grep -c "sayfaBasligi" → 2` yazılmadan önce `git show HEAD:… | grep -c` koşulmalıydı (taban 1). Bölme Opus'u yakaladı; plan yazarken taban ölçüm zorunlu.
3. **"Her yeni test kırmızı-önce" pozitif koruma testleriyle çelişir**: owner'da düğmenin VAR olduğunu ölçen test değişiklikten önce de yeşildir. Planda "kırmızı-önce zorunlu" listesi ile "pozitif koruma" listesi ayrı yazılır.
4. **Mevcut testlerin öncülünü kaldıran değişiklik plana yazılır**: A2 öğretmende Analitik sekmesini kaldırınca "öğretmen sekmeye tıklar → yetkisiz" testi anlamsızlaştı; plan yalnız "adı geçen iddialar güncellenir" dediği için Opus boşluğu kartta kapattı. Plan yazarken `grep -rn "<kaldırılan öğe>" tests/` zorunlu.
5. **Tarama aracı dersleri:** `beforeunload` bekçisi (kaydedilmemiş form) `dismiss` edilirse sonraki tüm `goto`lar `ERR_ABORTED` — `accept` edilir; Radix Tabs yeniden mount olunca `aria-controls` id'si değişir — sekme adıyla bulunur; iç içe sekmeler ebeveyn tıklanarak açılır; MSYS (Git Bash) `--rota=/x` argümanını Windows yoluna çevirir — PowerShell'den çağrılır; Playwright `test-results/` dizinini her koşuda siler — araç çıktısı `node_modules/.tarama/out/`; Türkçe `İ` için `toLocaleLowerCase('tr')` yoksa `/işaretle/i` "İşaretle"yi eşlemez; kendiliğinden açılan diyalog (`aria-hidden`) envanteri boşaltır — açılışta kapatılır.
6. **Tarihe bağlı e2e fikstürü UTC ile yazılmaz** (ders tekrar: Aşama 13 "İstanbul-fikstür", G78-D3 `cariEgitimYili`): `analitik.spec.ts` ayın 1'i gece penceresinde düşer.

## 8. Açık kalemler (kapsam dışı bulgular) — hepsi D-1 ile KAPANDI (§9)

| No | Kalem | Yer | Öneri |
|---|---|---|---|
| 1 | `bugun = new Date().toISOString().slice(0, 10)` UTC tarihi; "bu ay" İstanbul'a göre — ayın 1'i 00:00–03:00 kırmızı | `apps/web/e2e/analitik.spec.ts:6,65` | İstanbul tarihi (`Intl.DateTimeFormat(…, { timeZone: 'Europe/Istanbul' })`, `kurulum.ts` kalıbı); küçük Sonnet koşusu |
| 2 | "org.admin/org.staff frontend'de ekran kapısı olarak KULLANILMAZ" yorumu bayat (`can('org.admin')` iki ekranda, G98 `can('org.staff')`) | `packages/shared/src/permissions.ts:156-158` | Yorum güncellenir (bu koşuda yasak dosyaydı) |
| 3 | `features/announcements/components/sekme-cubugu.tsx` başlık yorumundaki "3 gerçek + 2 Yakında" cümlesi G87'den beri bayat; G98 cümlesi güncel durumu ayrıca yazıyor | aynı dosya | İstenirse eski cümle silinir |
| 4 | Tarama aracı depoya alınmadı (oturum-yerel). G93 `ui:tara` gibi `apps/web/scripts/` altına alınması, `npm run ui:dugme` kapısı olarak periyodik koşulması düşünülebilir | — | Kullanıcı kararı |

## 9. Koşu D-1 — kapsam dışı dört kalem (2026-10-01)

Kullanıcı: "Kapsam dışı bulguları çözelim" → plan §7 (`beed7dff`), onay "Onayla, başlat".

| Koşu | Kimlik | Ajan | Sonuç | Commit |
|---|---|---|---|---|
| D-1 — §8'in dört kalemi | `wf_22382516-33b` | 4 (≈ 0,91 M, ≈ 39 dk) | kabul tur 0; 2 düşük | `977155c2` |

| §8 | Yapılan | Kanıt |
|---|---|---|
| 1 | `analitik.spec.ts` "bugün" = `istanbulBugunIso()` (`kurulum.ts` dışa açıldı, iki tüketici); `yil-devri`/`duyuru-analitik` değişmedi (açık borç yalnız `status`; duyuru analitiği ±2 gün tamponlu) | Fonksiyon düzeyi: `2026-09-30T21:20Z` → eski `2026-09-30`, yeni `2026-10-01`. Opus e2e `analitik` + `uyarilar` 2/2 (koşu 08:1x İstanbul — pencere dışı; penceredeki davranış fonksiyon kanıtıyla) |
| 2 | `permissions.ts` yorumu: `can('org.admin')` (çocuk detayı sözleşme sekmesi, evrak ekranı) ve `can('org.staff')` (aidat resmî yazı, G98) sayıldı | kod satırı diff'i 0; `grep "KULLANILMAZ (yalnız role_can"` 0 |
| 3 | `sekme-cubugu.tsx` Görev 13 cümlesi "Başlangıçta (Görev 13): … idi" | kod satırı diff'i 0 |
| 4 | `apps/web/scripts/buton-tarama.mjs` (485 satır) + `ozet-uret.mjs`; `npm run ui:dugme`, `ui:dugme:ozet`; dosya başı kullanım notu (MSYS uyarısı, `test-results/` silinme notu, platform hesabı teardown deseni) | eslint 0 (kaynak aracın tabanı 10 hata), `node --check` 0; Fable dumanı: `ui:dugme -- --rol=anonim,muhasebe --deny=dar --rota=/login,/fees` → muhasebe `/fees` resmî yazı düğmesi 0, ağ 0; `ui:dugme:ozet` özet üretti |

Kapı (Fable, `977155c2`): TAM vitest 470 / 8 152 · lint 0 · tsc 0. Opus'un iki düşük bulgusu: Sonnet-B'nin üç kanıt komutundaki `| cut` kırpması özetin dayandığı içeriği gizliyordu (iddialar kırpmasız doğru; kod değişikliği yok); plan §7 kapanış komutu Git Bash'te MSYS yol dönüşümüne uğrar (`--rota=/login` → `C:/Program Files/Git/login`) — PowerShell'den koşuldu, not §9.5 ve betik başlığında.

Ders: Workflow uzun sürerse (bu koşu makine uykusuyla 07:46–08:25'e kaydı) zaman penceresine bağlı e2e kanıtı pencere dışında koşmuş olabilir — pencereye bağlı davranış fonksiyon düzeyinde sabit zaman damgasıyla ayrıca kanıtlanır.
