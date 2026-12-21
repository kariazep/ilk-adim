# Y4-11b — Belgeler, bayat ekran metinleri, "hazırlayan" envanteri ve Y4 kapanışı (paket kartı)

> **DURUM: KOŞU KAPANDI 2026-12-06** (onay: kullanıcı "Onaylıyorum", F2 metin tablosu dahil; ikinci tur "Evet, ikinci
> tur"; lider kabulü ve koşu kaydı aşağıda; commit onayı "Evet, commit at"). Y4 kapanış adımları ayrıca onaylanır.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (Y4-11 satırı, K-Y4-9, "Y4
> kapanışı"). Tasarım: `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` (§3, K-YW-49).

**Hedef:** Y4 kapanır. Yöneticinin ekranda gördüğü, hâlâ veliye ya da öğretmene seslenen metinler düzelir; canlı
belgeler (`teknik-mimari.md` §5 / §11, README'ler) Y4 sonundaki gerçeği anlatır; "hazırlayan" alanının hangi kayıtlara
ekleneceğini gösteren envanter yazılır (Y5 girdisi); lider Y4'ü kapatır.

**Yaklaşım:** Üç paket birlikte koşar, dosyalar çakışmaz: P1 mimari belgesi ‖ P2 README'ler + envanter ‖ P3 ekran
metinleri + küçük kod kalıntıları. Belgelerde tam yeniden yazım YOK (K-YW-49: Y10) — bayat iddialar düzelir, her
bölümün başına "Y4 sonu durumu" özeti gelir. Kapanış adımları (CLAUDE.md kural değişikliği, toplu push) koşu
commit'inden SONRA, her biri ayrıca onayınla yapılır.

**Taban:** HEAD `4be9e4ae` (`dev`, origin'in 17 commit önünde; çalışma ağacı temiz). vitest 400 dosya / 7 375 test ·
pgTAP 118 / 5 300 · e2e 31 spec / 60 test · build 249,60 KB. Yeni npm paketi YOK. Veritabanı şeması DEĞİŞMEZ.

## Kanıt (lider ölçtü, 2026-11-30)

| Olgu | Ölçüm |
|---|---|
| Canlı belgeler | `README.md` (329 satır; web dönemini anlatıyor — "Veli portalı: 12 sayfalık…", "Öğretmen Odası 7 sekme", "beş rol", "hesaplar davetle açılır"; rol / portal / davet sözcüğü 16 satırda), `docs/README.md` (15 satır), `docs/superpowers/README.md` (21 satır) |
| `teknik-mimari.md` §5 | §5.1 Roller tablosunda `parent` satırı hâlâ "portal (11 alt-rota, canlı) + 8 yazma yolu" diyor; §5.2 yetki matrisi beş rol sütunlu; §5.3 "Kullanıcı nasıl sisteme girer" davet akışını anlatıyor |
| `teknik-mimari.md` §11 | §11.1 "Tam liste" ve §11.2 "Ekran ekran veri ihtiyaçları" koşu koşu "KALDIRILDI" notlarıyla yamalı; bölüm başında bugünkü ekran sayımını veren özet yok. §9.4 başlık kuralı maddesi hâlâ "58 menü öğesi", "öğretmende 4 / veli'de 9" ve silinmiş `VELI_OGELERI` ağacını anlatıyor (Y4-6 devrindeki "7 öğe" ifadesi dosyada bulunamadı — kart ona dayanmıyor) |
| Veliye / öğretmene seslenen ekran metinleri | `grep` (metin modülleri, yorum hariç): KVKK ayar sayfası (3 metin), Ayarlar › Okul Bilgileri alan açıklamaları (4) ve grup açıklaması (1), Galeri yükleme formu (7), mazeret reddetme penceresi (1), evrak düzeltme notu (1), "Atanmış sınıfınız yok" boş durumu (3 ekran) — aşağıdaki F2 tablosu |
| Tüketicisi olmayan metin anahtarları | `BULTEN_METIN.altbaslik`, `BULTEN_METIN.bos.veli` (kaynakta tüketici 0). `features/children/messages.ts` davet hata etiketleri (`zaten_bagli`, `davet_zaten_var`) hata eşlemesinde ve testinde yaşıyor; davet işlevleri veritabanında Y5'e dek durduğu için KALIR |
| Kod kalıntıları (bekçi kapsamı dışı) | `apps/web/vite.config.ts` `DOM_TS` listesinde var olmayan iki test dosyası (`tests/features/messages.test.ts`, `tests/features/parent-portal-api.test.ts`) · `apps/web/eslint.config.js` yorumunda silinmiş `use-messages-realtime.ts` · `features/documents/components/uretilen-belgeler.tsx` `mod: 'personel' \| 'veli'` — `mod="veli"` geçiren yer yok · showcase `tokens-section.tsx` "veli portalı banner'ı" açıklaması · `tests/kontrast.test.ts` iki başlıkta "veli Bugün h1" / "kendi sohbet balonu" |
| Metinleri iddia eden testler | `tests/routes/attendance-index.test.tsx`, `tests/routes/gallery.test.tsx`, `tests/features/distribution/taslak-listesi.test.tsx` (F10 ile uyarlanır) |
| "Hazırlayan" adayları | hesap adını (`profiles.full_name`) okuyan 20 `api.ts` dosyası (`attendance`, `attendance-alerts`, `children`, `classes`, `data-export`, `documents`, `guardians`, `health`, `leave`, `lottery`, `medication`, `privacy`, `reminders`, `reports`, `settings`, `staff`, `summaries` …) — hangisinin ekranda / çıktıda "kim yaptı" olarak göründüğü envanterde ölçülür |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Belgelerde yama, yeniden yazım değil:** `teknik-mimari.md` §5 ve §11'in başına "Y4 sonu durumu" özeti gelir;
  bayat İDDİALAR düzelir (yaşayan şey gibi anlatılan silinmiş şey). Tarihçe anlatımı ve "KALDIRILDI (Y4-N)" notları
  kalır. README'ler bugünü anlatır: silinen yetenekler çıkar, başa "geçiş durumu" notu gelir; kurulum / yayım bölümleri
  (Netlify, Supabase) Y7 / Y8'e dek işaretli kalır. Tam yeniden yazım Y10 (K-YW-49). §13 ve §19'a işçi dokunmaz.
- **F2 — Ekran metinleri (arayüz metni — tablo onayına sunulur; işçi BİREBİR yazar):**

  | Yer | Bugünkü metin | Yeni metin |
  |---|---|---|
  | Yoklama › mazeret reddetme penceresi | "… için mazeret talebini reddetmek üzeresiniz. Bu not veliye gösterilecek." | "… için mazeret talebini reddetmek üzeresiniz. Red notu kayıtta saklanır." |
  | Evraklar › düzeltme notu | "Bu not veliye gösterilir — kişisel veri yazmayın." | "Bu not evrak kaydında saklanır — gereksiz kişisel veri yazmayın." |
  | Galeri › form başlığı | "Yeni Paylaşım" | "Yeni Fotoğraf veya Video" |
  | Galeri › hedef sorusu | "Kimlerle paylaşılsın?" | "Kime ait?" |
  | Galeri › hedef seçenekleri | "Tüm sınıf velileri" · "Yalnızca bir öğrencinin velisi" | "Tüm sınıf" · "Yalnızca bir öğrenci" |
  | Galeri › düğme ve bildirim | "Paylaş" · "Paylaşıldı." | "Ekle" · "Eklendi." |
  | Galeri › KVKK notu | "Paylaşımlar yalnızca ilgili sınıfın velilerine görünür ve KVKK kapsamındadır." | "Fotoğraf ve videolar okul kayıtlarında tutulur ve KVKK kapsamındadır." |
  | KVKK ve Onaylar › veri talepleri açıklaması | "Veliler kendi veri paketlerini veli portalındaki "Verilerim (KVKK)" kartından indirebilir; silme ve düzeltme taleplerini de aynı portaldan açar. Bu talepler hemen aşağıdaki "Veli Talepleri" bölümünden sonuçlandırılır. Personel verisi için dışa aktarma bu ekrandan henüz yapılamıyor." | "Bir velinin veri paketini öğrenci kartındaki "Veri paketi (KVKK)" bölümünden indirip kendisine teslim edebilirsiniz. Velinin ilettiği silme ve düzeltme taleplerini aşağıdaki "Veli Talepleri" bölümünde kaydedip sonuçlandırırsınız. Personel verisi için dışa aktarma bu ekrandan henüz yapılamıyor." |
  | KVKK ve Onaylar › talep listesi boşken | "Bir veli silme ya da düzeltme talebi oluşturduğunda burada görünecek." | "Bir velinin silme ya da düzeltme talebini "Talep kaydet" ile eklediğinizde burada görünür." |
  | KVKK ve Onaylar › talep sonuçlandırma penceresi | "… talebi. Veliye görünecek bir sonuç notu yazın." | "… talebi. Sonucu açıklayan bir not yazın; not kayıtta saklanır." |
  | Ayarlar › "Günlük İşleyiş" grubu | "Modüllerin veliye dönük günlük davranışı." | "Modüllerin günlük işleyiş ayarları." |
  | Ayarlar › Okul Adı | "Bu ad menüde, veli ekranlarında ve resmî belgelerde görünür." | "Bu ad menüde ve resmî belgelerde görünür." |
  | Ayarlar › Şehir | "Veli Portalı'ndaki Okul İletişim kartında görünür." | "Okulun bulunduğu şehir." |
  | Ayarlar › Telefon | "Veliler bu numarayı Okul İletişim kartından arayabilir." | "Okulun iletişim numarası." |
  | Ayarlar › Adres | "Veliler bu adresi Okul İletişim kartında görür." | "Okulun açık adresi." |
  | Yoklama / Günlük Rapor / Galeri › hiç sınıf yokken | "Atanmış sınıfınız yok" + "… için bir sınıfa atanmanız gerekiyor." | "Henüz sınıf yok" + "Yoklama alabilmek / Rapor yazabilmek / Galeriyi kullanabilmek için önce Sınıflar sayfasından bir sınıf ekleyin." |

  KVKK açıklamasındaki bölüm adını ("Veri paketi (KVKK)") işçi ekrandaki gerçek adla doğrular; farklıysa DURUR ve sorar.
- **F3 — Yetkisiz ekran metinleri kalır (Y5):** "Bu ekran öğretmen ve yöneticilere açıktır." ve "…yalnızca okulun
  kurucusu, yöneticisi ya da öğretmenine açık" türü metinler yalnız sayfa içi yetkisiz dalında görünür; o dallara
  yönetici ulaşamaz ve dallar Y5'te koduyla birlikte kalkar. Giriş ekranı marka panelindeki veli cümlesi Y7.
- **F4 — Kullanılmayan metin anahtarı ve kod silinir (silme onayı bu kartla alınır):** `BULTEN_METIN.altbaslik`,
  `BULTEN_METIN.bos.veli`; `uretilen-belgeler.tsx`teki `mod="veli"` dalı (`mod` özelliği tek değerli kalıyorsa özellik
  de kalkar), `features/documents/messages.ts`teki yalnız o dalın kullandığı `veliBaslik` metni ve
  `tests/features/uretilen-belgeler.test.tsx`teki `mod="veli"` testi; `vite.config.ts` `DOM_TS` listesindeki var
  olmayan iki dosya girdisi. (`official-letter` modülündeki aynı adlı `veliBaslik` yaşıyor — DOKUNULMAZ.) Silmeden önce işçi tüketiciyi ölçer;
  kaynakta tüketici çıkarsa o kalemi silmez, DURUR ve sorar.
- **F5 — "Hazırlayan" envanteri yalnız belgedir (K-Y4-9):** kod ve veritabanı değişmez. Envanter, hesabın adını "kim
  yaptı / kim hazırladı" olarak GÖSTEREN her yeri sayar (ekran, çıktı, PDF, dışa aktarma): kayıt türü · veritabanı
  kolonu · gösterildiği yer · bugün ne görünüyor (tek hesap olduğu için hep aynı ad) · Y5 için öneri (serbest metin
  "hazırlayan" alanı / gösterme / olduğu gibi kalsın). Dosya: `docs/superpowers/specs/2026-11-30-y4-hazirlayan-envanteri.md`.
- **F6 — Renk token'ı ve oran iddiası değişmez:** `tests/kontrast.test.ts`te yalnız iki başlıktaki silinmiş ekran eki
  düzelir; beklenen oranlar aynı kalır. `app.css`e dokunulmaz.
- **F7 — Dokunulmayanlar:** hukuki metinler (K-YW-53), `audit/etiketler.ts`teki geçmiş eylem etiketleri (eski kayıtlar
  için), kayıt formu / sözleşme metinleri (velinin kâğıtta imzaladığı metinler), yardım içerikleri, veritabanı,
  `supabase/functions/**`, `teknik-mimari.md` §13 ve §19, CLAUDE.md (kapanışta lider).
- **F8 — Liste dışı test dosyası (ÖNCEDEN ONAYLI istisna; onay bu kartla alınır):** bir paket, KENDİ değiştirdiği
  metni / kodu sınayan, listede olmayan bir test dosyasıyla (`apps/web/tests/**`, `apps/web/e2e/**`) karşılaşırsa
  durmaz — yalnız o iddiayı uyarlar, raporda dosyayı ve gerekçeyi yazar. Liste dışı KAYNAK ya da BELGE için: DUR ve sor.

> **Koşu içi düzeltme 1 (2026-11-30; LİDER KUSURU — P3 buldu, lider doğruladı; kullanıcı onayı soru penceresiyle:
> "İkisi de düzelsin" + "'düğmesiyle' olsun").** Kabul grep'inin 25 taban satırından 4'ü P3 listesinin dışındaydı
> (lider tabanı saydı ama hangi dosyalardan geldiğine bakmadı). P3 listesine iki dosya eklendi:
> `features/help/icerik/konular-yonetici.ts` (yalnız `yonetici-galeri` konusunun iki adımı ve etiketleri: "Yeni
> Fotoğraf veya Video bölümünden fotoğraf ya da video seçin ve başlık yazın." / "KVKK beyanını işaretleyip Ekle
> düğmesine tıklayın." / `['Galeri', 'Yeni Fotoğraf veya Video', 'Ekle']` — F7'deki "yardım içerikleri" kaydına tek
> istisna) ve `features/contacts/messages.ts` (kişi talebi reddetme penceresi: "Bu kişi talebini reddetmek üzeresiniz.
> Red notu kayıtta saklanır."). `features/legal/metinler.ts` dokunulmaz; grep onu hariç tutar. **F2 KVKK açıklaması
> düzeltildi:** "…"Veri paketi (KVKK)" bölümünden indirip…" → "…"Veri paketi (KVKK)" düğmesiyle indirip…" (ekranda
> bölüm değil, öğrenci kartının başındaki düğme).

> **İlk tur lider ölçümü (2026-11-30; işçi raporundan bağımsız):** `tsc` 0 hata · tam vitest 400 dosya / 7 374 test
> (F4'te silinen `mod="veli"` testi için −1) · lint temiz · build 249,61 KB · `check:headers` geçti · belge araçları
> (`tablo-tara`, `baglanti-tara`, `satir-atif-tara --belgeler`) üç belgede temiz · `teknik-mimari.md` §13 / §19'da fark
> yok · sayılar sözleşmesi lider ölçümüyle tuttu (sunucu programı 16, pgTAP 118, e2e 31, katalog 199 / 74 / 141, pano
> 12 blok; menü 21, "Yeni" 15, Ayarlar 8, yardım 47 sayım testleriyle) · F2 tablosunun 16 satırı ve koşu içi iki ek
> metin farkta birebir okundu. e2e, tarayıcı turu ve `ui:tara` ikinci turdan SONRA koşulur.
> **İkinci tur ONAYLANDI (kullanıcı, 2026-12-06: "Evet, ikinci tur") — F2b tablosu ve altındaki belge kalemleri; üç
> işçiye geri gönderim 1.** İlk sunuluş:
> **İkinci tur önerisi (kullanıcı onayına sunuldu — F2b):** işçilerin "kapsam dışı" bildirdiği, ilk tabloyla aynı
> türden bayatlıklar:
>
> | Yer | Bugünkü metin | Önerilen metin |
> |---|---|---|
> | Galeri › liste başlığı | "Sınıf Paylaşımları" | "Sınıf Fotoğraf ve Videoları" |
> | Galeri › silme | "Paylaşımı sil" · "Bu paylaşım silinsin mi? Bu işlem geri alınamaz." | "Kaydı sil" · "Bu kayıt silinsin mi? Bu işlem geri alınamaz." |
> | Galeri › rozet | "Özel paylaşım" | "Tek öğrenciye ait" |
> | Galeri › liste boşken | "Henüz paylaşım yok." | "Henüz fotoğraf ya da video yok." |
> | Galeri › hata | "Paylaşım bulunamadı." | "Kayıt bulunamadı." |
> | Günlük Akış › fotoğraf yokken | "Bu bültene fotoğraf ekleyerek paylaşabilirsiniz." | "Bu bültene fotoğraf ekleyebilirsiniz." |
> | Günlük Akış › rıza uyarısı | "…Rıza alınmadan fotoğraf paylaşılamaz." | "…Rıza alınmadan fotoğraf eklenemez." |
> | Duyurular › liste boşken | "İlk duyuru paylaşıldığında burada görünür." | "İlk duyuruyu eklediğinizde burada görünür." |
> | Ayarlar › Hesabım › Ad Soyad | "Adınız menüde, mesajlarda ve hazırladığınız belgelerin imza alanında görünür." | "Adınız menüde ve hazırladığınız belgelerin imza alanında görünür." |
> | Yardım › Galeri konusu | başlık "Sınıf fotoğraf ve videolarını paylaşma"; özet "…paylaşır, geçmiş paylaşımları görür…" | başlık "Sınıf fotoğraf ve videolarını ekleme"; özet "Sınıfların fotoğraf ve videolarını ekler, önceki kayıtları görür ve gerektiğinde silersiniz." |
> | Yardım › klasöre kaydetme adımları | "Sınıf Paylaşımları bölümündeki…" · "Dosyalar paylaşımın başlığı ve tarihiyle adlandırılır…" | "Sınıf Fotoğraf ve Videoları bölümündeki…" · "Dosyalar kaydın başlığı ve tarihiyle adlandırılır…" |
>
> Belgeler: `README.en.md` (İngilizce README; web dönemini anlatıyor, Türkçe README ona bağlanıyor) başına "güncel
> değil — geçiş durumu için Türkçe README'ye bakın" notu · `docs/route-redirects.md` `/settings` satırındaki öğretmen /
> muhasebe anlatımı · `teknik-mimari.md` §9.4 md. 13 – 15 (öğretmen örneği, veli alt gezinmesi), §5.1.1
> `resolve_kvkk_request` "owner-only" ifadesi, §11.1 #33 "Raporlar kategorisi".

## Silme listesi

Dosya silinmez. Kod bloğu / anahtar silinir (F4): iki metin anahtarı, `mod="veli"` dalı, belgeler modülündeki
`veliBaslik` ve o dalın testi, `DOM_TS` listesinden iki girdi. Yeni dosya (1): `docs/superpowers/specs/2026-11-30-y4-hazirlayan-envanteri.md`.

## Paketler arası arayüz (önceden sabit)

- P1 ‖ P2 ‖ P3 birlikte açılır. `teknik-mimari.md` yalnız P1'in; `README.md`, `docs/**` yalnız P2'nin;
  `apps/web/**` yalnız P3'ün. P1 ve P2 kod dosyasına, P3 belgeye dokunmaz.
- **Sayılar sözleşmesi (P1 ve P2 aynı sayıları yazar; her biri kendi ölçer, uyuşmazlıkta DURUR ve lidere yazar):**
  yönetici menüsü 21 öğe · pano 12 blok · "Yeni" menüsü 15 eylem · Ayarlar 8 sayfa · yardım 47 konu · tarama betiğinde
  50 yönetici rotası · sunucu programı 16 · public işlev 199 / tablo 74 / politika 141 · pgTAP 118 dosya · e2e 31 spec.
- Veritabanı komutu: yalnız P2, yalnız salt okunur katalog sorgusu (`docker exec supabase_db_anaokulu psql -U postgres
  -d postgres -Atc "select …"`; envanter için kolon listesi). `db reset`, `test db`, e2e'yi lider koşar.

## Paketler

### P1 — `teknik-mimari.md` §1 / §5 / §9.4 / §11 · efor `high`

**Dosya:** depo kökünde `teknik-mimari.md` (§13 ve §19 HARİÇ).

**İş:** F1. (1) §5'in başına "Y4 sonu durumu" özeti: uygulamaya yalnız kurucu ve yönetici girer (`RequireYonetim`);
öğretmen / muhasebe / veli üyelikleri veritabanında Y5'e dek yaşar ama kabuğa giremez; davet yok; Y5'e kalanlar. §5.1
tablosunda `teacher`, `parent`, `accounting` satırları bugünü anlatır ("arayüzü kaldırıldı — Y4-9a / Y4-9b"; "canlı"
iddiası kalmaz). §5.2 matrisine ve §5.3 giriş anlatımına aynı durum notu; davet akışı tarihçe olarak işaretlenir.
(2) §11'in başına "Y4 sonu durumu" özeti: yukarıdaki sayılar ve yaşayan ekran grupları (menü sırasıyla); §11.1 / §11.2
içinde yaşayan gibi anlatılan silinmiş ekran kalmaz. (3) §9.4 başlık kuralı maddesindeki menü anlatımı bugüne göre
düzelir (tek yönetici ağacı, 21 öğe; öğretmen / veli ağaçları "kaldırıldı — Y4-9a / Y4-9b"). (4) §1 aşama tablosunda
Y4 satırı "kod tarafı tamam (Y4-1 … Y4-11a); belgeler Y4-11b" durumunu taşır — ✅ işaretini lider kapanışta koyar.
Her sayı koddan / testten ölçülür (`graphify query`, `grep`, ilgili sayım testi); satır numaralı atıf yazılmaz; tablo
hücresindeki kod aralığında dikey çizgi `\|` yazılır. Dosya çok büyük — `grep -n` + `graphify section` + hedefli okuma.

**Kabul ölçütü (depo kökünde):**
- `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0 · `node .claude/araclar/satir-atif-tara.js --belgeler
  --ozet` → `isaretsiz` 0 · `node .claude/araclar/baglanti-tara.js teknik-mimari.md` çıkış 0 (araç bu kullanımı
  desteklemiyorsa raporla; kendi eklediğin bağlantıları elle doğrula).
- `grep -c "Y4 sonu durumu" teknik-mimari.md` → en az 2 (§5 ve §11).
- `grep -nE "11 alt-rota, canlı" teknik-mimari.md` → 0 satır.
- `git diff HEAD -- teknik-mimari.md` içinde §13 ve §19 satırı yok (rapor: değişen satır aralıklarının bölüm başlıkları).
- `apps/web` içinde `npx vitest run tests/satir-atif-bekcisi.test.ts` → 0 başarısız.
- Rapor: düzeltilen her bayat iddia için "önce → sonra" satırı ve dayandığı ölçüm (komut + sonuç); özetlerdeki her sayının
  kaynağı.

### P2 — README'ler + "hazırlayan" envanteri · efor `medium`

**Dosyalar:** `README.md`, `docs/README.md`, `docs/superpowers/README.md`, yeni
`docs/superpowers/specs/2026-11-30-y4-hazirlayan-envanteri.md`.

**İş:** F1, F5. README: başa kısa "Geçiş durumu" notu (ürün yerel tek-yöneticili Windows uygulamasına dönüşüyor; bugün
kod tek yönetici ekranlarında; veli portalı, öğretmen kabuğu, muhasebe rolü ekranları, mesajlaşma, gelişim raporu ve
davet kaldırıldı). Silinen yetenekleri anlatan bölümler ve "Roller ve yetkiler" tablosu bugüne göre yazılır (uygulamaya
kurucu ve yönetici girer). Yaşayan yetenekler doğrulanarak kalır; Y4'te eklenenler (Görüşme Notları, İlaç Kayıtları,
Mazeret Kayıtları, Belge ekle, çıktılar) anılır. Kurulum / yayım bölümleri "web dönemi — Y7 / Y8'de yeniden yazılır"
işaretini alır, içerikleri değişmez. İçindekiler ve bağlantılar tutarlı kalır. Dil sade, jargonsuz Türkçe; teknik terim
ilk geçişte bir cümleyle açıklanır. Envanter F5'teki sütunlarla yazılır; her satır dosya adı + simge adıyla kanıtlıdır.

**Kabul ölçütü (depo kökünde):**
- `grep -nEi "12 sayfalık|7 sekmeden|beş rol vardır|davetle açılır|Yalnız davetle|gerçek zamanlı mesajlaş" README.md`
  → 0 satır (taban: ölçüp rapora yaz).
- `grep -c "Geçiş durumu" README.md` → en az 1.
- `node .claude/araclar/baglanti-tara.js README.md` çıkış 0 (kullanım farklıysa aracın kendi yardımına göre; rapora komut).
- `node .claude/araclar/tablo-tara.js README.md` ve envanter dosyası için çıkış 0 · `node
  .claude/araclar/satir-atif-tara.js --belgeler --ozet` → `isaretsiz` 0.
- Envanter: en az şu kayıt türleri ölçülmüş olur (göstermiyorsa "gösterilmiyor" diye yazılır): yoklama, günlük rapor,
  günlük akış bülteni, duyuru, ilaç kaydı, sağlık notu, mazeret kaydı, görüşme notu, evrak / üretilen belge, resmî yazı,
  aidat belgesi ve tahsilat, gider, izin, hatırlatma günlüğü, kura tutanağı, rıza ve KVKK talebi, işlem kayıtları, veri
  paketi. Her satırda kolon adı katalogdan (`information_schema.columns`), gösterim yeri koddan doğrulanır.
- Rapor: README'de silinen / yeniden yazılan bölüm başlıkları; envanterde satır sayısı ve "öneri" dağılımı.

### P3 — Ekran metinleri + kullanılmayan anahtarlar + küçük kod kalıntıları · efor `medium` · `frontend-design` devrede

**Dosyalar:** `apps/web/src/features/` altında `absence/messages.ts`, `documents/messages.ts`, `media/messages.ts`,
`privacy/messages.ts`, `settings/messages.ts`, `attendance/messages.ts`, `reports/messages.ts`,
`bulletins/messages.ts`, `children/messages.ts`, `documents/components/uretilen-belgeler.tsx` ve onu `mod` ile çağıran
dosya(lar) (işçi ölçer, raporlar) · `apps/web/src/routes/dev/showcase/tokens-section.tsx` (yalnız "veli portalı
banner'ı" açıklaması) · `apps/web/vite.config.ts` (yalnız `DOM_TS` listesinden iki girdi) · `apps/web/eslint.config.js`
(yalnız yorum) · `apps/web/tests/kontrast.test.ts` (yalnız iki başlık eki) · testler (F8):
`tests/routes/attendance-index.test.tsx`, `tests/routes/gallery.test.tsx`,
`tests/features/distribution/taslak-listesi.test.tsx` ve metni iddia eden öbür testler.

**İş:** F2 (tablodaki metinler BİREBİR), F3, F4, F6. Metin koda gömülmez; anahtar adları değişmez (yalnız değer), böylece
tüketiciler dokunulmadan kalır. Metnin üstündeki yorum yeni metinle çelişiyorsa düzelir. Değişen her metnin testi önce
yeni değeri bekleyecek biçimde uyarlanır ve KIRMIZI görülür, sonra metin değişir.

**Kabul ölçütü (`apps/web` içinde, aksi yazılmadıkça):**
- `grep -rnE "veliye gösteril|Kimlerle paylaşılsın|Yeni Paylaşım|sınıf velileri|öğrencinin velisi|velilerine görünür|veli portalındaki|talebi oluşturduğunda|Veliye görünecek|veliye dönük|veli ekranlarında|Veli Portalı'ndaki|Okul İletişim kart|Atanmış sınıfınız yok|sınıfa atanmanız" src`
  → 0 satır (taban: ölçüp rapora yaz).
- `grep -rnE "BULTEN_METIN\.altbaslik|mod=\"veli\"|mod === 'veli'" src tests` → 0 satır (taban 6) ·
  `grep -rn "veliBaslik" src/features/documents` → 0 satır (taban 4) · `grep -nE "altbaslik:|^\s+veli: \{ baslik"
  src/features/bulletins/messages.ts` → 0 satır (taban 2) · `grep -nE "messages\.test\.ts|parent-portal-api" vite.config.ts`
  → 0 satır (taban 2) · `grep -c "use-messages-realtime" eslint.config.js` → 0 (taban 1).
- `npx tsc --noEmit` → 0 hata · `npx eslint src tests vite.config.ts eslint.config.js` → 0 hata.
- Tam `npx vitest run` (arka planda, çıktı ve çıkış kodu dosyaya) → 0 başarısız; test sayısı taban 400 / 7 375 ile aynı
  ya da F4 silmeleri kadar az (rapor: fark ve gerekçe).
- `npx vitest run tests/kontrast.test.ts` → test sayısı ve oranlar aynı.
- Rapor: F2 tablosundaki her satır için anahtar adı + dosya; F4'te her kalem için tüketici ölçümü; F8 ile dokunulan testler.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  F8 dışında başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read) — `sed` / betik YOK; yeni dosya Write ile.
- Commit, dal, push, `git stash`, `git checkout --`, `git restore`, `npm install`, `npm run build`, e2e, `db reset`,
  `test db`, `graphify update`, alt ajan / iş akışı / yeni oturum YOK.
- Kod sorusunda önce `graphify query "<soru>"` (depo kökünde; SQL grafikte yok — onlar için `grep`).
- Yoruma, test başlığına ve canlı belgeye satır numarası yazılmaz. İstenmemiş özellik / soyutlama / komşu "iyileştirme"
  yok. F7'de sayılanlara DOKUNULMAZ. Hedef kullanıcı teknik değil: ekran metni sade, jargonsuz Türkçe.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz; `.env` okunmaz.
- Rapor: değişen / yeni dosyalar (tam liste) · her kabul ölçütü için komut + çıktı özeti · F8 ile dokunulan liste dışı
  test dosyaları · kararlar ve varsayımlar · "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Belge yalan söylemesin:** özetlerdeki her sayı kodla tutsun → lider sayılar sözleşmesindeki on bir sayıyı kendi ölçer
   (sayım testleri, `ls`, katalog) ve P1 / P2 metinleriyle karşılaştırır.
2. **Yaşayan şey "kaldırıldı" yazılmasın:** aşırı düzeltme → lider P1 / P2'nin "önce → sonra" listesinden en az 15 satırı
   kodda doğrular.
3. **Metin tablosu birebir:** onaylanan metinle ekrandaki aynı olsun → lider F2'nin her satırını farkta okur + tarayıcı turu
   (KVKK ve Onaylar, Ayarlar › Okul Bilgileri, Galeri, Yoklama).
4. **Silinen anahtarın tüketicisi kalmasın:** `tsc` 0 hata + P3'ün grep ölçütleri.
5. **Envanter eksiksiz:** hesap adını gösteren bir yer atlanmasın → lider `full_name` okuyan 20 `api.ts` dosyasının her
   birinin envanterde karşılığı (ya da "gösterilmiyor" gerekçesi) olduğunu denetler.

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ üç paket listesi (yeni 1 belge; F8 dosyaları raporla birebir)
- [x] Review Focus 1, 2, 5 okuması · belge araçları (`tablo-tara`, `satir-atif-tara --belgeler`, `baglanti-tara`)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `db reset` → tam e2e (31 spec) → 0 failed (metin değişiklikleri e2e iddialarını etkileyebilir)
- [x] Tarayıcı turu (Review Focus 3) · `npm run ui:tara -- --rol=yonetici --w=375,1280` → taşma 0
- [x] `git diff --stat -- apps/web/package.json apps/web/package-lock.json .github supabase` → boş
- [x] Depo kökünde `graphify update .` · 5 satırlık özet → kullanıcı onayı → tek commit:
      `docs(yerel): Y4 sonu belgeleri, bayat ekran metinleri ve "hazırlayan" envanteri (Y4-11b)`

## Koşu kaydı (2026-11-30 → 2026-12-06)

**Kadro:** lider Fable 5.2 (`high`) · P1 Opus 5.5 (`high`) · P2 (`medium`) · P3 (`medium`); üçü birlikte. Geri gönderim:
her pakete 1 (ikinci tur — kullanıcı onaylı kapsam genişlemesi, işçi hatası değil). İşçilerin lidere sorusu: 1 (P3,
koşu içi düzeltme 1).

**Son hâl, lider ölçümü (işçi raporundan bağımsız):**

| Ölçüt | Sonuç |
|---|---|
| `tsc --noEmit` | 0 hata |
| Tam `vitest run` | **400 dosya / 7 374 test**, 0 başarısız (taban 7 375; F4'te silinen `mod="veli"` testi için −1) |
| `npm run lint` · `npm run build` + `check:bundle` + `check:headers` | temiz · 249,59 KB (bütçe 296 KB) · geçti |
| `db reset` → tam e2e | 31 spec, **60 / 60** |
| Belge araçları (`tablo-tara`, `baglanti-tara`) | `teknik-mimari.md`, `README.md`, `README.en.md`, `docs/route-redirects.md`, envanter — beşinde çıkış 0 |
| `satir-atif-tara --belgeler --ozet` | `isaretsiz` 0 |
| `teknik-mimari.md` §13 / §19 | fark yok (değişen hunk'ların hiçbiri bu iki bölümde değil); "Y4 sonu durumu" 2 yerde |
| Sayılar sözleşmesi (lider kendi ölçtü) | sunucu programı 16 · pgTAP 118 · e2e 31 · katalog işlev 199 / tablo 74 / politika 141 · pano 12 blok; menü 21, "Yeni" 15, Ayarlar 8, yardım 47 tam vitest'teki sayım testleriyle |
| Review Focus 2 (aşırı düzeltme) | P1'in 29 + 5 "önce → sonra" satırından örnek kodda doğrulandı: `RoleBadge` 0, `.channel(` 0, `invitations: []` 1, yardımda "Çözülmedi" kartı 0, rota kapısı `RequireYonetim` |
| Review Focus 3 (metin tablosu) | F2 (16 satır) + koşu içi 2 metin + F2b (15 satır) farkta birebir okundu; tarayıcıda görülenler: KVKK ve Onaylar (iki metin), Ayarlar › Okul Bilgileri (dört açıklama), Hesabım, Galeri (form, liste başlığı, boş durum); konsol hatası yok |
| Review Focus 5 (envanter) | hesap adı okuyan her dosyanın envanterde karşılığı var (betikle; eksik 0); 32 satır: ad görünen 12, kimlik numarası görünen 2, gösterilmeyen 18; öneri — hazırlayan alanı 5, gösterme 22, olduğu gibi 5 |
| `ui:tara` (yönetici, 375 + 1280) | 50 rota, taşma 0, h1≠1 0, kırpılan eylem 0, başlık atlaması 4 (eski dört rota) |
| `git diff --stat -- apps/web/package.json apps/web/package-lock.json .github supabase` | boş |

**Dosyalar:** değişen 29 · yeni 2 (envanter + bu kart). Belgeler: `teknik-mimari.md` (+163 / −91), `README.md`,
`README.en.md` (+3), `docs/README.md`, `docs/superpowers/README.md`, `docs/route-redirects.md`. Kod: on metin modülü,
`uretilen-belgeler.tsx` + çağıranı `cocuk-evrak-karti.tsx`, `medya-yukleme-karti.tsx` (yorum), iki showcase dosyası,
`help/icerik/konular-yonetici.ts`, `vite.config.ts`, `eslint.config.js`, beş test dosyası.

**Ölçülmeyenler:** mazeret reddetme, evrak düzeltme notu, kişi talebi reddetme ve KVKK sonuç penceresi metinleri ekranda
açılmadı (farkta doğrulandı) · "Henüz sınıf yok" durumu ekranda üretilmedi (demo okulda sınıf var) · envanterdeki
gösterim yerleri koddan izlendi; ekran / PDF açılmadı (P2 bildirdi) · README'de bu koşuda değişmeyen eski maddelerin
tamamı yeniden ölçülmedi · yeni metinleri sabit dizeyle iddia eden test yok (metinler modülden okunuyor) — yanlışlıkla
değişirlerse test yakalamaz.

**Lider kusurları:**
1. Kabul grep'inin tabanı sayıldı ama eşleşen DOSYALARA bakılmadı (4 satır liste dışıydı) → P3 durup sordu.
2. İlk metin tablosu Galeri'nin yalnız formunu kapsadı; liste, silme ve boş durum metinleri aynı ekranda eski dille
   kaldı → ikinci tur ve ek onay gerekti. Bir ekranın metni değişecekse o ekranın TÜM metinleri baştan okunmalıydı.
3. Önceki karttan devralınan "§9.4 '7 öğe'" maddesi dosyada yoktu (karta alınmadan önce yakalandı).
4. KVKK açıklamasında "bölümünden" yazıldı; ekranda düğmeydi (P3 doğrularken buldu, kullanıcı düzeltmeyi onayladı).

**Dersler (kart yazımı):** (a) grep ölçütünün tabanında sayı değil DOSYA LİSTESİ okunur ve paket listesiyle
karşılaştırılır; (b) ekran metni tablosu ekran ekran yazılır — bir ekrandan tek metin değişiyorsa o ekranın bütün
metinleri okunur; (c) ekrandaki bir öğeyi anan metin ("bölüm", "düğme", "sekme") yazılmadan önce öğenin türü kodda
doğrulanır; (d) yardım içeriği ekran metnini birebir andığı için (parite testi) metin değişikliği yardım konusunu da
kapsar.

**Kapsam dışı bulgular (dokunulmadı):**
- `README.md` KVKK bölümündeki "hukukçu incelemesine tabidir" notu K-YW-53 ile uyuşmuyor (hukuki nitelikte ifade —
  kullanıcı kararı ister).
- `BULTEN_METIN.veli` grubundaki "Bu tarihte paylaşılan bülten yok." ve `privacy/messages.ts` "…yöneticinize başvurun."
  metinlerinin ekranda ne zaman göründüğü ölçülmedi.
- `teknik-mimari.md` §11.2 #29 "Test" satırındaki test sayıları ölçülmedi; §19'da önceden var olan bir eksik tablo hücresi.
- Aynı tahsilat için makbuz PDF'i (`payments.received_by`) ile resmî yazı penceresindeki Aidat Makbuzu (oturumdaki
  hesap) farklı ad basabilir (envanter açık soru 6 — Y5).
- `bulletins`, `calendar`, `communication` `api.ts` dosyaları `createdBy` okuyor, bileşenlerde kullanımı bulunamadı
  (ölü okuma adayı — Y5).

> **Kapanış adımı 1 YAPILDI 2026-12-06 (kullanıcı onayı: "Evet, yap"):** CLAUDE.md dört yerde değişti (tasarım sistemi
> "3 durum + kilitli", GEÇİŞ takvim satırı, "Tek okul" üyelik notu, "Bu Projeye Özel" tek rol + hedef kullanıcı);
> `teknik-mimari.md` §1 Y4 ✅ ve §19 2026-12-06 satırı; yol haritası §1 / §2 (Y5 girdileri) / §6; aşama planı başlığı.
> Adım 4 (Y5 girdileri) yol haritası §2'ye yazıldı. Adım 3 (toplu push) ayrı onay bekliyor.

## Y4 kapanışı (lider; koşu commit'inden SONRA — her adım ayrıca onayla)

1. **CLAUDE.md kural commit'i (ayrı onay, tek commit):** "Her ekranda 4 durum: yükleniyor/boş/hata/yetkisiz" →
   "yükleniyor / boş / hata; sağlık ekranlarında ayrıca 'kilitli' (Y6'da bağlanır); sayfa içi 'yetkisiz' dalları Y5'te
   kalkar" · "Bu Projeye Özel" rol listesi → tek rol (ekranda "Yönetici"; veritabanı değerleri `owner` / `admin`, öbür
   roller Y5'e dek veritabanında) · GEÇİŞ bloğundaki takvim satırı ("4 durum … Y4'te" → kalktı, tarihiyle). Aynı
   commit'te `teknik-mimari.md` §1 Y4 ✅ ve §19 karar satırı (K-Y4-1 … K-Y4-11 özeti), yol haritası §1 / §2 / §6.
2. **Hafıza:** `yerel-windows-gecisi` + dizin satırı (Y4 KAPANDI).
3. **`dev`'e toplu push (ayrı onay):** yerel `dev` origin'in önündeki commit'ler; `main`'e birleştirme YOK. Push'tan sonra
   CI sonucu izlenmez / düzeltilmez (iş akışları Y0'da devre dışı bırakıldı — durum push sırasında ölçülür ve bildirilir).
4. **Y5 planı girdileri:** bu karttaki ve önceki kartlardaki "Y5" devirlerinin tek listesi (aşama planına ek).

## Sonraki kartlara devirler

- Y5: sayfa içi yetkisiz dalları ve metinleri (F3), "hazırlayan" alanı (envanter girdi), `_shared/hukuki-surum.ts`,
  yaşayan işlev gövdelerindeki yorumlar, Y4-10 / Y4-11a devirleri.
- Y6: "kilitli" çeşidinin sağlık ekranlarına bağlanması. Y7: giriş ekranı marka paneli, README kurulum bölümleri.
- Y10: belgelerin tam yeniden yazımı (K-YW-49), hukuki metinler (K-YW-53).

## Onay

- [x] (kullanıcı onayı 2026-11-30: "Onaylıyorum") Paket kartı (üç paket; F1 – F8 — F2 metin tablosu, F4 kod silme onayı ve F8 önceden onaylı istisna dahil; Y4
      kapanış adımları ayrıca onaylanır)
