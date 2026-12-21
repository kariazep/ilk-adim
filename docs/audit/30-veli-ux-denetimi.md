# VELİ (PARENT) ROLÜ — KAPSAMLI UI/UX & RBAC DENETİMİ

*Denetim tarihi: 2026-08-19 · Denetçi: Opus 5 (G30 orkestrasyonu) · Kapsam:
`apps/web/src` veli yüzeyi + rota/guard katmanı + izin matrisi · Her bulgu
`dosya:satır` kanıtlıdır. · Tetikleyici: kullanıcının veli portalı tek-sayfa
düzenini "çok karışık ve göz yorucu" bulması + verdiği denetim prompt'u
(docs/plans/30-tema-v2.md ARA GÖREV bloğu).*

---

## 1. MEVCUT DURUM ÖZETİ & KRİTİK BULGULAR

### Mevcut mimari, tek cümlede
Velinin **tüm ürün deneyimi tek bir rotada** yaşıyor: `/portal/parent`
(`routes/portal/parent.tsx`, 286 satır) altında **18 kart bileşeni**
(`features/parent-portal/components/*` = 2752 satır +
`features/bulletins/components/gunluk-akis-karti.tsx`) 3 sütunlu bir ızgarada
(`parent.tsx:182` `lg:grid-cols-3`) aynı anda render ediliyor. Sol sütun 4
kart (`:192-201`), sağ sütun 14 blok (`:222-282`). Sidebar'daki 10 veli menü
öğesinin **9'u** gerçek bir rota değil, aynı sayfaya `#çıpa` ile kaydıran bir
bağlantı (`components/layout/nav-items.ts:180-188, 265-276`); kaydırmayı
`parent.tsx:167-171`'deki `scrollIntoView` efekti yapıyor.

### K1 — "Menü" bir yanılsama: 9 öğe tek sayfaya çıpalıyor 🔴 En kritik UX kusuru
`VELI_OGELERI` (`nav-items.ts:265-276`) kullanıcıya 10 satırlık bir menü
gösteriyor; Anasayfa dışındaki 9'u aynı DOM'a kaydırıyor. Menüden "Aidat"a
tıklayan veli **sayfayı terk etmiyor**, 14 kartlık bir kolonun ortasına
düşüyor; geri tuşu beklenen ekranı değil kaydırma geçmişini yönetiyor; hangi
"sayfada" olduğunun görsel göstergesi yok (aktiflik yalnız hash eşleşmesiyle,
`sidebar.tsx` `ogeAktifMi`). Kullanıcının "çok karışık ve göz yorucu" tarifi
doğrudan bu modelin sonucu.

### K2 — Açılışta ~18-20 eşzamanlı sorgu 🔴 Performans + algılanan karmaşa
Sayfa seviyesinde 5 veri kancası (`parent.tsx:64,75,76`) + kart içi 12
doğrudan `useQuery` + `useVeliKarne`/`useVeliAidat`/`useVeliRizalar`/
`useVeliTalepler`/`useVeliDuyurular`/`useEtkinlikler` sarmalayıcıları →
**tek açılışta yaklaşık 18-20 ağ isteği**. Hiçbiri koşullu/lazy değil: veli
"Aidat"a bakmak istese de İlaç, Gelişim, Galeri, KVKK, Servis, Acil Kişiler
sorguları da atılıyor. 18 iskelet aynı anda titriyor — "göz yorucu" algısının
ölçülebilir kaynağı.

### K3 — Kart değil, sayfa: KVKK 450 satır / 27 etkileşimli öğe 🟠
`kvkk-karti.tsx` **450 satır**, içinde **27 adet**
`Button/Input/Select/Textarea/Checkbox` (rıza anahtarları + KVKK talep formu
+ talep geçmişi + haklar bilgisi). Benzer: `mazeret-karti.tsx` 291 satır/9
etkileşim (form + geçmiş), `kisiler-karti.tsx` 233 satır/6 etkileşim (talep
akışı), `galeri-karti.tsx` 241 satır. Bunlar "özet kart" değil, **kart
kılığına sokulmuş tam sayfalar** — tek kolonda alt alta dizildiklerinde
bilişsel yük katlanıyor.

### K4 — İki ölü "Yakında" kartı hâlâ ekranda 🟠
`parent.tsx:195-200` iki `YakindaMiniKart` render ediyor (QR Kart, Bildirim —
`messages.ts:458`). Reponun kendi içtihadıyla çelişiyor: G12'de `YakindaPage`
tam bu gerekçeyle **silinmişti**; G30 Faz 2'de "Rol Özetleri" satırı aynı
gerekçeyle **eklenmedi**. Veliye işlevsiz iki kutu gösteriliyor; "Bildirim
(Yakında)" ayrıca **yanıltıcı** — bildirim zaten var (topbar zili).

### K5 — RBAC tarafı SAĞLAM; sızıntı rota katmanında yok 🟢 (olumlu bulgu)
Veliye açık rota **tam olarak iki tane**: `/portal/parent` ve
`/settings/profile` (`routes/router.tsx:288-293`). Kalan tüm rotalar
`RequireStaff` altında (`:294+`) ve guard veliyi koşulsuz `/portal/parent`'a
yönlendiriyor (`routes/guards.tsx:70-75`). Dashboard'un veli dalı G30 Faz
4a'da kaldırıldı; `/` artık veliye ulaşmıyor. **Yönetici/öğretmen ham
sayfası, ham tablosu veya aksiyon butonu veli yüzeyinde bulunamadı.** Veri
izolasyonu ayrıca RLS + `current_guardian_child_ids()` ile sunucu tarafında
kapalı (bkz. `get_pending_counts` parent dalı,
`supabase/migrations/20260825100000_g30_bildirim_sayaclari.sql:229-285`).

> **Not:** Bu denetimin ana bulgusu bir *yetki* sorunu değil, bir **bilgi
> mimarisi** sorunudur. Yetki kapıları doğru; sunum modeli yanlış.

---

## 2. MENÜ YAPILANDIRMA MATRİSİ

Kaynak: `nav-items.ts:180-188, 265-276` · etiketler
`components/layout/messages.ts:88-124`

| Mevcut Menü/Alt Menü | Durum | Önerilen İsim / Konum | Gerekçe & Yapılacak İşlem |
|---|---|---|---|
| **Anasayfa** → `/portal/parent` | **Kalsın (dönüşsün)** | **Bugün** → `/portal/parent` (index sekmesi) | Bugün odaklı özet: çocuk künyesi + bugünkü durum + 3-4 "eylem bekleyen" satırı. Şu an 18 kartın tamamını taşıyor; özet ekrana indirilecek. |
| **Günlük Akış** → `#gunluk-akis` | **Dönüştürülsün** | **Günlük Akış** → `?sekme=gunluk-akis` | Çıpa yerine gerçek sekme; kart kendi sekmesinde tam genişlik alır (`gunluk-akis-karti.tsx`, 2 sorgu). |
| **Mesajlar** → `#mesajlar` | **Dönüştürülsün** | **Mesajlar** → `?sekme=mesajlar` | Realtime aboneliği (`parent.tsx:75`) yalnız bu sekme açıkken kurulmalı — bugün her açılışta kuruluyor. |
| **Galeri** → `#galeri` | **Dönüştürülsün** | **Galeri** → `?sekme=galeri` | 241 satır + medya yükleme/lightbox; en ağır görsel yük, lazy sekme adayı. |
| **Mazeret Bildir** → `#mazeret` | **Dönüştürülsün** | **Devamsızlık & Mazeret** → `?sekme=devamsizlik` | `mazeret-karti` (291, form+geçmiş) ve `devamsizlik-karti` (76) **aynı konuyu** iki kartta anlatıyor; tek sekmede birleştir. 4b devri `#mazeret` ~184px kayması sekmeye geçince kendiliğinden kapanır. |
| **Aidat** → `#aidat` | **Dönüştürülsün** | **Ödemeler** → `?sekme=odemeler` | "Aidat" kurumsal terim; veli için "Ödemeler" daha net. Faz 5/B dekont yükleme buraya girecek — sekme zaten gerekli olacak. |
| **Gelişim & Karne** → `#gelisim` | **Dönüştürülsün** | **Gelişim Raporları** → `?sekme=gelisim` | `karne-karti` (208) + `gelisim-karti` (193) iki kart, tek konu; sekmede birleşik zaman çizelgesi. "Karne" ilkokul çağrışımı; anaokulunda "gelişim raporu" doğru terim. |
| **İlaç Takibi** → `#ilac` | **Dönüştürülsün** | **Sağlık** → `?sekme=saglik` | İlaç kayıtları tek başına menü olacak sıklıkta değil; künyedeki sağlık özetiyle (`kunye-karti.tsx` `kunye-saglik-ozeti`) birleşince anlamlı sekme. |
| **Servis** → `#servis` | **Kalsın (sekme)** | **Servis** → `?sekme=servis` | Rota/şoför/durak; servis kullanmayan velide kart "pasif" notu gösteriyor (`servis-karti.tsx` `servis-pasif-notu`) — sekme başlığı koşullu gizlenebilir. |
| **Onaylar** → `#onaylar` | **Dönüştürülsün** | **Onaylar & Bilgilerim** → `?sekme=onaylar` | `kvkk-karti` (450!) + `bilgilerim-karti` (97) + `kisiler-karti` (233) → "benim verilerim ve haklarım" teması. KVKK talep formu sekme içinde alt-akış olmalı. |
| *(menüde yok)* **Duyurular** | **Eklensin** | **Duyurular** → `?sekme=duyurular` | `duyurular-karti.tsx` sağ sütunun **en dibinde** (`parent.tsx:279`), menüde hiç yok. Okul iletişiminin ana kanalı; veli onu bulamıyor. |
| *(menüde yok)* **Etkinlikler** | **Eklensin (birleşik)** | Duyurular sekmesi içinde ikinci blok | `etkinlikler-karti.tsx:280` aynı dipte; "Duyurular & Takvim" tek sekmede. |
| **QR Kart (Yakında)** | **Çıkarılsın** | — | `parent.tsx:195` işlevsiz. G12 içtihadı: ölü kapı gösterilmez. Özellik geldiğinde eklenir. |
| **Bildirim (Yakında)** | **Çıkarılsın** | — | `parent.tsx:196-200` işlevsiz **ve yanıltıcı**: bildirim zaten var (topbar zili, `notification-bell.tsx` parent satırları). |
| **Okul İletişim** *(kart, menüsüz)* | **Kalsın (taşınsın)** | "Bugün" sekmesinin altbilgisi | `okul-iletisim-karti.tsx` 61 satır, statik bilgi; kendi sekmesini hak etmiyor, her sekmede erişilebilir altbilgi şeridi olabilir. |
| **Profil** *(topbar)* | **Kalsın** | Değişiklik yok | `/settings/profile` veliye açık (`router.tsx:293`); topbar menüsünden erişiliyor, doğru konum. |

**Sonuç:** 10 çıpa + 2 ölü kart → **8 gerçek sekme** (Bugün · Günlük Akış ·
Mesajlar · Duyurular · Ödemeler · Gelişim · Sağlık · Onaylar) + koşullu
Servis + Galeri.

---

## 3. ÖZET RAPOR / ÖNİZLEME DÖNÜŞÜM PLANI

İlke: **ham liste/form → özet + derinleşme.** Her sekme "önce özet, isteyene
detay" kurgusuna geçer.

| Bileşen (bugün) | Bugünkü hâli | Dönüşüm | Teknik kurgu |
|---|---|---|---|
| `kvkk-karti.tsx` (450 sat., 27 etkileşim) | Rıza anahtarları + talep formu + geçmiş + haklar metni, hepsi açık | **Özet + alt-akış** | Sekmede "3 rızadan 2'si verildi" özeti + eksik rızalar için tek satır aksiyon. KVKK **talep formu** `Dialog`/alt-akış olarak açılır; geçmiş katlanır liste. Sorgular (`useVeliRizalar`, `useVeliTalepler`) sekme açılınca çalışır. |
| `mazeret-karti.tsx` (291) + `devamsizlik-karti.tsx` (76) | İki ayrı kart, aynı konu | **Tek sekme, iki blok** | Üstte "Bu ay 2 gün devamsız" özet şeridi + mini takvim; "Mazeret bildir" birincil buton → form `Dialog`'da. Geçmiş salt-okunur liste. |
| `karne-karti.tsx` (208) + `gelisim-karti.tsx` (193) | Tarih seçicili karne + rapor listesi | **Zaman çizelgesi özeti** | "Son gelişim raporu: 12 Ağustos" kartı + tarihe sıralı salt-okunur liste; satır tıklanınca detay paneli. |
| `galeri-karti.tsx` (241) | Kart içinde ızgara + lightbox | **Kendi sekmesinde ızgara** | Tam genişlik; ilk 12 medya + "daha fazla". Lightbox aynen. |
| `kisiler-karti.tsx` (233) | Onaylı kişiler + talep akışı | **Onaylar sekmesinde blok** | "3 kişi yetkili" özeti + durum rozetleri; yeni kişi talebi `Dialog`. |
| `ilac-karti.tsx` (115) + künye sağlık özeti | Ayrı kart / künye içi blok | **Sağlık sekmesi** | "Bugün verilecek ilaç: 1" özeti + salt-okunur kayıt listesi. Alerji/kan grubu künyeden buraya taşınır. |
| `duyurular-karti.tsx` + `etkinlikler-karti.tsx` | Sağ sütun dibinde 2 küçük kart | **Duyurular sekmesi** | Duyuru listesi + yaklaşan etkinlikler; okundu/okunmadı görsel ayrımı. |
| `yakinda-mini-kart.tsx` ×2 | Ölü kutular | **Kaldır** | Bileşen dosyası kalabilir; `parent.tsx`'ten çağrı kaldırılır. |

**"Bugün" (index) sekmesinin yeni içeriği:** `PortalBanner` (çocuk seçici
dahil) → `KunyeKarti` özeti → **Dikkat/eylem şeridi** (`get_pending_counts`
parent sayaçlarının aynısı: okunmamış mesaj, okunmamış günlük akış, bekleyen
onay → ilgili sekmeye derin bağlantı) → bugünün günlük akışı özeti → son
duyuru. Toplam **3-4 sorgu**, 18 değil.

---

## 4. BİLEŞEN & KOD REFACTORING YOL HARİTASI

> 5 aşama doğrudan Sonnet görev kartlarına bölünebilir. **Hiçbiri migration
> gerektirmez** — tüm veri yolları mevcut.

### Aşama P1 — Sekme iskeleti + Bugün özeti *(temel; diğer her şey buna bağlı)*
**Mimari karar noktası:** `?sekme=` (teacher portal emsali,
`routes/portal/teacher.tsx:85-94` +
`features/teacher-portal/components/sekme-cubugu.tsx:26`) **mi**, alt-rota
(`/portal/parent/aidat`) **mı**? **Öneri: `?sekme=`.** Gerekçe: (a) repo
geleneği, kanıtlanmış kalıp; (b) **G15 "veliye tek ana ekran" kararını
bozmaz** — rota tek `/portal/parent`, `RequireStaff` istisna listesi
(`router.tsx:288-293`) ve `appshell-lazy-guard` sözleşmesi değişmez; (c)
`router.tsx`'e dokunulmaz; (d) 9 `#çıpa` tek dosyada (`nav-items.ts`)
`?sekme=`'ye çevrilir.
**Dosya kümesi:** YENİ `features/parent-portal/components/sekme-cubugu.tsx` ·
`routes/portal/parent.tsx` (yeniden kurgu) · YENİ `bugun-ozeti.tsx` ·
`components/layout/nav-items.ts` (9 `to`) ·
`components/layout/notification-bell.tsx` (3 parent hedefi) ·
`features/parent-portal/messages.ts` (sekme etiketleri).
**Kritik kapılar:** `tests/features/veli-cipa-senkron.test.tsx` çıpa→sekme
kapısına dönüşür (aynı kaynak-türetimli mantık); `parent-portal*.test.tsx`
(4 dosya) sekme kurulumuna uyarlanır; sayfa başına tam 1 `<h1>`
(`portal-banner.tsx:32`) korunur.

### Aşama P2 — Ağır kartların sekmelere dağıtılması + sorgu tembelleştirme
`GunlukAkisKarti`, `MesajlarKarti`, `GaleriKarti`, `AidatKarti`,
`ServisKarti` kendi sekmelerine; **her kartın sorgusu yalnız kendi sekmesi
aktifken `enabled`**. `useMessagesRealtime` (`parent.tsx:75`) Mesajlar
sekmesine iner. **Hedef ölçüm:** açılışta ağ isteği **18-20 → 3-4**.

### Aşama P3 — Konu birleştirmeleri (4 kart → 2 sekme)
`mazeret-karti` + `devamsizlik-karti` → **Devamsızlık & Mazeret**;
`karne-karti` + `gelisim-karti` → **Gelişim Raporları**. Formlar `Dialog`'a,
geçmişler salt-okunur listeye.

### Aşama P4 — "Onaylar & Bilgilerim" sekmesi + KVKK sadeleştirmesi
`kvkk-karti.tsx` üçe ayrılır: (i) rıza özeti bloğu, (ii) `Dialog` talep
formu, (iii) katlanır talep geçmişi. `bilgilerim-karti` + `kisiler-karti`
aynı sekmeye. **Dikkat:** rıza yazma yolları ve maskeleme fail-closed
davranışı **aynen korunur** (G26 sözleşmesi); yalnız sunum değişir.

### Aşama P5 — Temizlik, kopya (UX writing) ve tema paritesi
(a) İki `YakindaMiniKart` çağrısı kaldırılır (`parent.tsx:195-200`).
(b) **Kart başlığı paritesi** — 4b'nin devredilen ÖNEMLİ-1'i burada kapanır:
`text-caption font-semibold uppercase tracking-widest` başlık deseni
(`aidat-karti.tsx:98`, `devamsizlik-karti.tsx:52` …) prototipin `font:700
14px Nunito`, sıfır-uppercase hedefine çekilir → `text-body font-display
font-bold text-natural-text-strong`. Sekme yapısından sonra daha az karta
dokunur.
(c) Boş durum/hata metinleri veli diline göre gözden geçirilir (mevcutlar
iyi: `messages.ts:81-82`, `:98-99` "…burada görünecek" kalıbı güven verici;
"Bu tarih için karne yayımlanmadı" `:48` yeni terminolojiye göre güncellenir).

---

## 5. VELİ DENEYİMİNİ GELİŞTİRME ÖNERİLERİ (stratejik)

**Ö1 — "Bugün" odaklı açılış (Today-first pattern).** Veli günde 1-2 kez, 30
saniyeliğine, tek soruyla girer — *"çocuğum bugün nasıl?"*. Açılış ekranı bu
soruyu tek bakışta yanıtlamalı (bugünkü yoklama + günün akışı + bekleyen 1-2
eylem); geri kalan sekmede beklemeli. Bugünkü 18-kart duvarı bu soruyu
cevaplamıyor, erteliyor.

**Ö2 — Eylem odaklı bildirim köprüsü.** `get_pending_counts` parent dalı
zaten hesaplanıyor ve topbar zilinde. Aynı veri "Bugün" sekmesinde
**tıklanabilir eylem satırlarına** dönüşürse veli "yapılacak işi" menüde
aramak yerine karşısında bulur (inbox-zero kalıbının eğitim sürümü). Sıfır
yeni sorgu, sıfır yeni tablo.

**Ö3 — Mobil-önce tek sütun + yapışkan sekme çubuğu.** Veli trafiği ağırlıkla
telefondan; bugünkü `lg:grid-cols-3` mobilde 18 kartı tek uzun kolona diziyor
(en uzunu 450 satırlık KVKK). Sekmeli modelde yatay kaydırmalı yapışkan sekme
çubuğu + sekme başına 1-3 kart, dokunma hedefleri `min-h-touch` — kaydırma
derinliği ve bilişsel yük ~%80 düşer. (Bonus: `#mazeret` 184px kayma hatası
sekme modelinde tamamen ortadan kalkar.)

---

## Uygulama öncesi karar noktası

Rapor tamamlandı; **onaysız hiçbir kod değişikliği başlatılmayacak.**
Başlangıç önerisi **Aşama P1** (sekme iskeleti + "Bugün" özeti) — diğer tüm
aşamalar buna bağlı ve tek başına görünür kazanım sağlıyor. Bekleyen
kararlar: (1) `?sekme=` yaklaşımı onayı, (2) başlangıç aşaması, (3) menü
matrisindeki yeniden adlandırmalar (Aidat→Ödemeler, Gelişim & Karne→Gelişim
Raporları, İlaç Takibi→Sağlık, Mazeret Bildir→Devamsızlık & Mazeret) toplu
onayı.

---

## UYGULAMA SONUCU (P1-P5)

Yukarıdaki rapor + öneriler, G30 ARA GÖREV P1-P5 serisiyle uygulandı (dal
`feat/g30-tema-v2`). Aşağıdaki özet, serinin kapanışında (P5 kapanış
incelemesi, Opus onaylı) işlenmiştir.

**Mimari.** Tek sayfalık monolitik veli portalı (18 kart + 9 hash-çıpa,
`lg:grid-cols-3`) → `VeliPortalLayout` (kabuk) + index "Bugün" özeti + 10 alt
rota (`/portal/parent/{bugun,gunluk-akis,mesajlar,duyurular,devamsizlik,
odemeler,gelisim,saglik,onaylar,servis,galeri}`). Tek-kaynak
`features/parent-portal/rotalar.ts` (`VELI_ALT_ROTALAR`, `veliAltRotaYolu`);
eski `#çıpa` linkleri `ESKI_CIPA_HARITASI` üzerinden `navigate({replace:
true})` ile yeni rotaya köprülenir — geriye dönük link kırılmaz.

**Ölçümler (önce → sonra):**
- Açılış isteği (Bugün ekranı ilk giriş): **18-20 → 7**
- `/onaylar` sayfası ilk giriş: **4 → 3** istek (P4 — KVKK kartı üçe
  ayrılıp talep sorgusu tembelleştirildi); "Taleplerim" açılınca +1,
  "Yeni Talep" Dialog'u açılınca +0 (aynı queryKey, cache'den karşılanır)
- Entry bundle (ilk yükleme JS, gzip): **225.69 → 227.10 KB** (+1.41 KB;
  iki bağımsız ölçümle teyitli — P4 ve P5 kapanışında ayrı ayrı build
  alınıp doğrulandı), bütçe 260 KB — ~33 KB pay kalıyor
- `onaylar` route chunk: 18.0 → 19.56 KB ham (KVKK kartının 3 alt
  bileşene bölünmesinin net kod maliyeti — bkz. sapmalar)
- Test süiti: **3649 → 3692** (P1 başlangıcından P5 kapanışına; +43 test,
  hiçbiri silinmedi/zayıflatılmadı)

**Görsel dil.** Veli portalının **17 kartının tamamı** (P3: 4, P4: 3, P5:
10) ana başlığında `text-caption uppercase tracking-widest` → `text-body
font-display font-bold` kalıbına geçti; kart içi mini/alan etiketleri
standing kurala göre uppercase kaldı. ① İkon boyutu 14→16 büyütüldü — bu,
görev kartlarının talep ETMEDİĞİ, dönüşüm sırasında tutarlılık için alınan
KAPSAM DIŞI bir görsel karardır (kartta yazılı değil, kayda geçirilir).
Kalıcı regresyon kapısı (`tests/features/veli-kart-basligi.test.ts`) eski
kalıbın geri dönmesini engeller.

**Sapmalar (bilinçli, kullanıcı onaylı):**
- Gelişim raporu takvimi + günlük karne tek bir birleşik çizelgede
  gösterilmedi (P3) — "hangi günlerde karne var" sorgusu mevcut değil,
  yeni API+RLS gerektirirdi (kapsam dışı); sayfa sırası (Gelişim özeti+
  çizelge → Karne ayrı bölüm) tersine çevrildi — kullanıcı onayladı
  ("karne sapması kabul")
- `/onaylar` chunk'ı küçülmedi, büyüdü (P4) — 3 alt bileşene bölünmenin
  kod-bölme maliyeti
- KVKK "haklar/kapsam" bilgi kutuları artık rıza durumundan bağımsız her
  zaman görünür (P4) — eski "yalnız yükleme tamamlanınca" kısıtı,
  birleşik durum kontrolü kalkınca anlamsızlaştı

**Ölü kod (② SİLİNMEDİ — kullanıcı onayı bekliyor):**

| Dosya | Öğe | Kanıt |
|---|---|---|
| `yakinda-mini-kart.tsx` | `YakindaMiniKart` bileşeni (tüm dosya) | 0 gerçek import; tek isabet `okul-iletisim-karti.tsx:12`'de YORUM |
| `messages.ts` | `miniKart.rozet` | yalnız ölü bileşenden (satır 28) referans edilir |
| `messages.ts` | `miniKart.qr.{baslik,aciklama}` | 0 kullanım |
| `messages.ts` | `miniKart.bildirim.{baslik,aciklama}` | 0 kullanım |

③ **Devir notu:** `yakinda-mini-kart.tsx` yukarıdaki onayla silinirse, aynı
commit'te `tests/features/veli-kart-basligi.test.ts`'teki
`f.endsWith('yakinda-mini-kart.tsx')` İSTİSNASI da kaldırılmalı — dosya
gidince istisna satırı sessiz, işlevsiz bir boşluk olarak kalır (kapıyı
zayıflatmaz ama ölü referans bırakır).

**Merge-günü duman listesi (devir):** belgeli mazeret akışı (gerçek dosya
yükleme) + owner/admin/muhasebe rol turu + "dolu veri" turu (bu seri
boyunca demo verisi çoğu ekranda boş-durumu gösterdi — gerçek çocuk
geçmişi/rıza/talep dolu bir hesapla henüz görülmedi). Birleşik gelişim+
karne çizelgesi ayrı bir görev adayı (yeni API+RLS gerektirir).
