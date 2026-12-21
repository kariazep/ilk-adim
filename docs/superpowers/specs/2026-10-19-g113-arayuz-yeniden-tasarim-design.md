# G113 — Arayüz yeniden düzenlemesi: kimlik aynen, düzen yeni — Tasarım

> Tarih: 2026-10-19 · Yazan: Fable 5.1 (ana oturum) · Durum: **ONAYLANDI 2026-10-19 (kullanıcı: "Onaylıyorum, G114 planına geç")** —
> yön kararları K-G113-1…4, keşif sonuçları §2.3, inşaatçı kontrolü §12 (13 soru, 15 düzeltme), K-G113-8…11 işlendi. Sıra:
> G114 planı → §9.0 kanıt turu → dalga 1 planı (her plan ayrıca onaylanır).
> Kaynak: kullanıcı talebi 2026-10-18 ("Uygulamayı baştan sona tarayarak tüm menüleri, alt menüleri, başlıkları,
> sayfaları, butonları, işlevleri ve veri giriş alanlarını en ince ayrıntısına kadar analiz edelim … modern ve estetik
> bir tema ve arayüzle yeniden ele alalım … en üst düzey yazılım ekiplerinin geliştirdiği kadar profesyonel …
> Şeytan ayrıntıda gizlidir.").
> Keşif: Fable'ın kod + belge okuması; dolu demo verisiyle 449 ekran görüntüsü (5 rol × 375/768/1280 açık, 3 rol ×
> 375/1280 koyu); liste ekranı ölçümleri (satır yüksekliği, düğme/rozet sayıları); 15 bölümlük envanter/denetim iş
> akışı `wf_1a6f6fcd-667` (Sonnet 5.5 ikişer paralel → Opus 5.5 sentez, çürütme, eksiklik eleştirisi — sonuçları §2.3);
> görsel yön sayfası https://claude.ai/artifact/RUGe23hsVN9F6wN6qA7Prq .
> Brainstorming sınıflandırması: **proje** (çok dalgalı program; yazılı tasarım + her dalga için ayrı plan ve koşu).
> İnşaatçı kontrolü: bu taslak kullanıcıya sunulmadan önce Opus 5.5 salt-okunur kontrolünden geçer (§12).

## 0. Özet (sade dil)

Uygulama işlevsel olarak olgun: 95'ten fazla ekran, dört rol, iki tema, erişilebilirlik altyapısı ve dört durum
altyapısı var (boşlukları §2.3.4). Sorun görsel kimlikte değil, **düzende**: her şey aynı kartın içinde duruyor, menü 32 öğeyle uzun, tablolar
sıkışıp satıra kırılıyor, her satırda kırmızı rozetler ve üç metin eylemi tekrarlanıyor, pano "bugün ne yapmalıyım"
sorusunu yanıtlamıyor. Bazı metin/zemin çiftleri de erişilebilirlik eşiğinin altında.

Kullanıcı kararıyla (K-G113-1 **C**) görsel kimlik olduğu gibi kalır: yeşil, dokulu menü; nane zemin; yastık köşeler;
Inter + Nunito; altın imza; hareket dili. Değişen şey **yerleşim ve disiplin**: alt sayfalar sekmeye inip menü 21
öğeye düşer; pano "bugün" odaklı yeniden kurulur; liste ekranları tek iskelet alır (KPI şeridi, araç çubuğu, yoğun
tablo, satır menüsü); satırda tek durum rozeti; formlar gruplu ve yapışkan kaydet çubuklu; mobilde veli "Bugün" ve
öğretmen yoklaması kompaktlaşır. Erişilebilirlik eşiğinin altındaki altı kalem, kimliğin kendi renkleriyle (aynı ton,
biraz koyu) kapatılır.

İş beş dalgada yürür: (1) temel — AA düzeltmeleri, yeni düzen bileşenleri, menü yapısı, bekçiler; (2) pano ve liste
ekranları; (3) formlar, detaylar, sihirbazlar, ayarlar; (4) veli ve öğretmen yüzeyleri; (5) kayıt-kura, açık
sayfalar, giriş, platform paneli. Her dalga ayrı planla, `fable-opus-sonnet` koşularıyla ve tam kapılarla ilerler.

Keşif iş akışı 1 058 bulgu çıkardı; Opus sentezi 70 öncelikli bulguyu seçti, ikinci bir Opus bunları kodda doğruladı
(45 tam, 5 kısmen, 0 çürütüldü; 6 yeni — §2.3). Dördü canlıda veri bozan ya da sızdıran kusur: Türkçe para girişi
yanlış okunuyor ("5.000" → ₺5), duyuru hedeflemesi sunucuda süzülmüyor (veli başka sınıfın duyurusunu görüyor),
mesaj akışında en yeni mesajlar görünmüyor, mutfak listesine sağlık notları basılıyor. Bunlar arayüz işi değildir:
**G114** olarak ayrı ve ÖNCE yapılmasına karar verildi (K-G113-8); öteki işlev eksikleri **G115** havuzunda dalga planlarıyla
sıralanır (§2.3.5).

## 1. Kararlar

### 1.1 Kullanıcı kararları (AskUserQuestion, 2026-10-19 — birebir)

| # | Soru | Yanıt |
|---|---|---|
| K-G113-1 | Görsel kimlik yönü | **"C · Kimlik aynen, yalnız düzen"** — parlak yeşil ve doku kalır; yalnız pano, listeler, bileşen yoğunluğu ve menü sadeleşir. (A "Sakin Zemin" ve B "Çam Rayı" REDDEDİLDİ — yeniden önerilmez.) |
| K-G113-2 | Erişilebilirlik kontrastı | **"AA zorunlu"** — 2026-08'de bilinçli kabul edilen AA-altı kalemler kapanır; kontrast testi tam kapı olur. |
| K-G113-3 | Menü yapısı | **"32 → 21 öğe"** — alt sayfalar ilgili sayfanın sekmesi olur; adresler değişmez. |
| K-G113-4 | Pano | **"'Bugün' odaklı yeniden kurgu"** — tek KPI şeridi, dikkat listesi, günün ajandası, sınıf bazlı yoklama, nakit özeti, ölçekli grafik; dört rol aynı iskelet. |
| K-G113-8 | Canlıda veri bozan / sızdıran altı kusur (KK3) | **"G114 ayrı iş, arayüzden önce"** — kendi planı, testleri ve yayınıyla hemen; dalga 1 ondan sonra; canlıdaki şüpheli küçük tahsilat kayıtlarının salt-okunur taraması ayrıca onayla. |
| K-G113-9 | Form kontrol sınırı (KK1; G101 md.15 değişir) | **"Evet, tüm form kontrolleri"** — metin alanı, seçim kutusu, tarih alanı, onay kutusu, radyo ve anahtar `natural-border-strong` (3,66 / 3,46 / koyu 3,54); kart ve tablo ayraçları aynen. |
| K-G113-10 | Metin boyutu (KK4 + KK5) | **"Evet, 15 px + telefonda 16 px"** — form etiketi, tablo hücresi, uyarı gövdesi, liste satırı 15 px; 12 px yalnız rozet, ipucu, meta; menü aynen; `pointer: coarse` cihazda alan ve seçim kutusu yazısı 16 px (ölçeğin tek istisnası). |
| K-G113-11 | Menü kategori yapısı (KK6) | **"Üçü 'YÖNETİM' altında birleşsin"** — Kayıt ve Kura · Raporlar · Ayarlar tek başlıkta; 7 kategori → 5. |
| K-G113-12 (2026-10-21, P16 U1) | Kabuk yapışkanlığı (KT-08) | **"(a) Kenar çubuğu yapışkan, üst çubuk aynen"** — masaüstünde menü ekran boyunda sabit, kendi içinde kayar; dalga 1 T9. |
| K-G113-13 (2026-10-21, P16 U7) | K-G113-7'ye dar istisnalar (KT-21, KT-22) | **"(a) Üçü de"** — okul adı ve sayfa adı ezilmez, telefonda aktif kampüs adı görünür, platform duyurusunun tam metni dokunmayla açılır; görünüm ve sıra aynen; dalga 1 T2. |
| K-G115-1 (2026-10-21, P16 U2) | Acil: veli Mesajlar kartı (KT-01, canlıda kritik) | **"Evet, önce G115-1"** — dalga 1'den önce tek commit; `sohbet-akisi.tsx` kök `min-h-0`, akış kabı kendi içinde kayar; yayın ayrı karar. |
| Plan onayı (2026-10-21) | Dalga 1 planı 184405ed | **"Onaylıyorum, koşuları başlat"** — §9.1 dosya listesini aşan kalemler (P16 §7) dahil. |

Varsayılan olarak bildirilen, itiraz gelmeyen kalemler: **K-G113-5** yazı tipi ve ölçek aynen (Inter 15 / Nunito;
kimlik kararının doğal sonucu) · **K-G113-6** beş dalga §9 sırasıyla · **K-G113-7** üst çubuk ve yardım düğmesi
aynen (G96/G101 kullanıcı kararları korunur).

Bu belge ve dalga 1 planı onaylanmadan kod yazılmaz.

### 1.2 Tasarım kararları (bu belgede alındı; itiraz yoksa uygulanır)

| # | Karar | Gerekçe |
|---|---|---|
| D1 | **Token adları ve değerleri korunur;** yalnız §3.2'deki altı AA düzeltmesi (aynı ton, biraz koyu) ve iki yeni ölçü token'ı (`spacing-icerik`, `spacing-satir`). | K-G113-1 C + K-G113-2 AA. 740 dosyadaki sınıf adları değişmez. |
| D2 | **Bileşen API'leri ve görünümleri korunur;** yeni düzen ihtiyaçları yeni bileşen olarak açılır (§7), ekranda `className` ile ezilmez (§9.4 md.4). | Kimlik aynen; dalga 2–5 yalnız yerleşim ve kalıp işi yapar. |
| D3 | **Kart disiplini:** `Card` yalnız gruplama birimi; sayfa bölümleri boşluk + başlıkla ayrılır; kart içinde kart yok; `Stat` tek başına kart olmaktan çıkar, **KPI şeridinin** hücresi olur (`KpiSeridi`, aynı kart dili: `rounded-2xl`, `border-natural-border-subtle`, `shadow-card`). | Kart enflasyonu hiyerarşiyi düzleştiriyor (G93 bulgusu da aynı yönde). |
| D4 | **Satır eylemleri tek menüde:** tablo/kart satırında birden çok eylem varsa `SatirMenusu` ("···", `DropdownMenu`, `secondary` ikon düğme — G101 md.15 ile uyumlu); satırda görünür tek eylem yalnız birincil akışta (yoklama segmenti, onay kuyruğu Onayla/Reddet çifti). Dolu kırmızı yalnız `ConfirmDialog` onayı (G93-B). | Aidatlar/Başvurular satırlarında 3–4 metin eylemi 115–173 px'lik satırlar üretiyor (§2.2 ölçüm). |
| D5 | **Durum rozeti satırda en çok bir tane ve bilgi taşır** ("44 gün gecikti", "Kısmi · 14 gün"); kategori/kimlik etiketleri accent pill (§9.4 md.7 aynen); boş değer "—"; her satırda tekrar eden olumsuz rozet (ör. "Rıza yok") sütun ikonuna + süzgece döner; `MuhurRozet` liste satırında kullanılmaz (kura/belge imza öğesi olarak kalır). | Her satırda kırmızı "Rıza yok" ve damga rozeti gerçek riski görünmez kılıyor (§2.2 sayımlar). |
| D6 | **Yoğunluk:** tablo satırı 44–48 px (`spacing-satir` 44; dokunmatikte 48), hücre dolgusu 12/16 px, rakamlar sağa yaslı `tabular-nums`, yapışkan başlık; içerik azami genişliği 1 320 px (`spacing-icerik`; `PageContainer` `max-w-6xl` → `max-w-icerik`). 1280 px'te içerik zaten kenar çubuğuyla 1 024 px'e sınırlı — kazanım 1 440 px ve üstünde. | 1280'de isimler ve plan adları üç satıra kırılıyor (Aidatlar satırı 115 px). |
| D7 | **Tipografi aynen** (15 / 12 / 18 / 24 / 30, Inter + Nunito, `tabular-nums` disiplini G93-B); büyük harf yalnız sidebar kategori başlıkları ve yazdırma anteti (bugünkü istisna, §9.4 md.14). Yeni kural: **`text-natural-sage` metin olarak yalnız beyaz kart üstünde** (4,60); nane zeminde metin için `text-natural-accent` (5,18). | AA: `natural-sage` nane zeminde 4,35. |
| D8 | **Kabuk görünümü aynen** (yeşil dokulu menü, büyük harf kategoriler, alt telif bloğu, G101 çerçeveli üst çubuk düğmeleri); değişen yalnız menünün **içeriği** (§5) ve aktif öğeye eklenen sol çubuk (AA 1.4.11 — §3.2). | K-G113-1 C, K-G113-7. |
| D9 | **Menü etiketi = sayfa H1 kuralı korunur;** sekmeli sayfalarda H1 grup adıdır (G55 KARAR-018 emsali), sekme adı `h2`; rota alt gezinmesi alt çizgi dilinde (`SayfaSeridi` genelleştirilir — §9.4 md.13 sekme dili kuralı aynen). Rota adresleri değişmez; eski menü hedefleri sekme olarak erişilir. **İstisna kuralı (eksiklik düzeltmesi):** menü öğesi bir `?sekme=` hedefine iniyorsa H1 kap sayfasının adıdır ("Öğretmen Odası") ve öğe etiketi = sekme adı (`h2`); bugün 6 öğe böyle (öğretmen Mesajlar, Galeri, Günlük Akış, İlaç Takibi, Gelişim; yönetici Günlük Akış) — `nav-items-ozet` bekçisi istisnayı sayar. | `h1-parite`, `nav-items-ozet` bekçileri ve derin bağlantılar bozulmaz. |
| D10 | **Pano iskeleti dört rolde aynı** (§6.1): başlık satırı (tarih + bağlam + rol eylemi) → KPI şeridi (3–4 hücre) → iki sütun (dikkat listesi + ajanda ‖ rolün "bugün" paneli + para/ilerleme) → alt sıra (grafik ‖ duyurular). `RolBanner` kalkar. Veri kaynakları bugünkü sorgular; yeni veri yalnız "sınıf bazlı bugünkü yoklama" (dalga 2 planı: `v_dashboard_stats` genişletmesi ya da mevcut `attendance` sorgusu). | K-G113-4; "1 sn" kabul bütçesi korunur. |
| D11 | **Mobil:** 768 px altı kart listesi mekanizması aynen; kartta en çok 4 alan + "···"; süzgeçler `Sheet` içinde; KPI şeridi 2×2; veli "Bugün"de çocuk seçici sayfa başlığının altında yapışkan satır (üst çubuk K-G113-7 gereği değişmez — Opus sentez notu); öğretmen yoklaması kompakt segment (`AttendanceToggle` `kompakt`: 36×34, dokunmatikte 44); öğretmen için alt gezinme (`AltGezinme` rol bazlı durak dizisi). | G93-C/F kazanımları üstüne yoğunluk ve eylem disiplini. |
| D12 | **Formlar:** alan grupları `FormBolumu` (başlık + açıklama + alanlar), geniş ekranda iki sütun ızgara, yapışkan `KaydetCubugu` (uzun formlarda), oto-taslak aynen. **Hata akışı (eksiklik eki):** gönderimde ilk hatalı alana odak + kaydırma; ≥ 3 hatada form başında bağlantılı hata özeti; sunucu hatası ilgili alana eşlenir, eşlenemeyen `ErrorState` satırında. | Kaydet düğmesi uzun formda ekran dışı; alanlar gruplanmamış; hata akışı yalnız giriş ailesinde sistemli. |
| D13 | **Ayarlar gezinmesi iki katmana iner:** sol sütunda grup/sayfa listesi (masaüstü, 220 px; mobilde `Select`), sağda sayfa; kırıntı ve grup segmenti kalkar, arama hub'da kalır. G55 rota yapısı, `ilkErisilebilirRota`, H1 = grup adı aynen. | Bugün içerikten önce dört gezinme katmanı. |
| D14 | **Giriş paketi bütçesi 260 KB korunur;** yeni bileşenler ilgili lazy chunk'ta; yeni npm bağımlılığı yok; ikon seti aynen. Taban 249,48 KB (2026-10-19 ölçüm). | §10.4b; G28 K4-C dersi. |
| D15 | **Platform paneli (/admin) aynı kalıpları 5. dalgada alır;** `AdminShell` görünümü aynen. | Operatör yüzeyi; sıra en sonda. |
| D16 | **Dekoratif ayraçlar kayıt olarak kalır:** koyu `sidebar-hover` ayrımı 1,22 ve `natural-border`'ın kart/tablo ayracı olarak kullanımı (WCAG 1.4.11 kapsamı dışı). **Düzeltme (çürütme C04):** `natural-border` aynı zamanda form kontrollerinin TEK sınırıdır (açık 1,24 / nane 1,18 / koyu 1,20) — bu kullanım dekoratif değildir; karar K-G113-9 (2026-10-19): kontrol sınırı `natural-border-strong`. | AA "zorunlu" metin ve bileşen sınırı için; ayraç kapsam dışı. |
| D17 | **Zil rozeti yalnız eylem bekleyen ve yeni kalemleri sayar** — `get_pending_counts`'un MEVCUT alanlarıyla (inşaatçı S4/H9; yeni RPC yok): kurucu/yönetici `mazeret`, `izin`, `uyari`, `dekont`, `on_kayit`, `destek_yaniti`, `destek_yazma_onayi`; öğretmen `mazeret`; muhasebe `dekont`; veli `okunmamis_mesaj`, `okunmamis_bulten`, `bekleyen_onay`. Süregelen durumlar (`eksik_evrak`, `geciken_fatura`, `bayat_riza`; öğretmende `uyari` bilgisi) zilden ve menüden çıkar, yalnız pano "Dikkat" bloğunda kendi sayacıyla durur. Kişi talebi ve şube taslağı sayaçları RPC alanı ister → G115. Zil ve pano tek satır kataloğundan beslenir (bugün ikiye kopyalanmış — C16). | Y4: rozet 43–52 arasında haftalarca kırmızı; tek bekleyen mazeret kalabalıkta kayboluyor (alarm yorgunluğu). |
| D18 | **Semantic ton = renk + ikon:** `Badge`'de `danger` ve `warning` tonları VARSAYILAN ikon çizer (`AlertCircle` / `AlertTriangle`, `aria-hidden`; `ikon={false}` ile kapatılır — inşaatçı S12: isteğe bağlı yuva WCAG 1.4.1 gerekçesini karşılamaz); `MuhurRozet` aynı kural; `SidebarBadge` sayı rozeti kapsam dışı; KPI ve `Alert` aynı ikonları kullanır; beş ton sınırı değişmez. ≈ 155 kullanımda rozet genişler → dalga 1 görsel tur. | KK2: #C62828 ile #BF360C açık temada aynı parlaklık (1,00); WCAG 1.4.1 yalnız renkle anlatım. Palet K-G113-1 gereği aynen. |
| D19 | **İniş sekmesi = rolün ilk erişilebilir sekmesi;** tek sekmeli rolde sekme satırı çizilmez; öğretmenin "Personel" öğesi `/leave`'e açılır (İzinler seçili, H1 "Personel"). Sekme kataloğu YALNIZ rol izniyle süzülür; paket (özellik) kapısı menüye ve sekmeye girmez (G111 D10 — ayrı iş), özelliği kapalı sekme görünür kalır ve hedefte bugünkü `ozellikYok` durumu, dalga 2/5'te `KapiEkrani` çıkar (D29) — inşaatçı S2. | KK7; menü etiketi = H1 kuralı ve adresler korunur. |
| D20 | **Veli menüsü üç grup:** Çocuğum (Günlük Akış, Gelişim Raporları, Devamsızlık & Mazeret, Sağlık) · Okul (Duyurular, Mesajlar, Galeri, Servis) · İşlemler (Ödemeler, Belgelerim, Onaylar); 13 adres ve etiket aynen; alt gezinme "Menü" çekmecesi aynı gruplar (dalga 4). | KK8; K-G113-3 veliyi kapsamıyordu. |
| D21 | **Terim sözlüğü:** "Şube" = sınıf (kampüs açıklaması "Kampüsler ve kampüse atanan personel" olur); personel yüzünde "Öğrenci", veli yüzünde "çocuğunuz"; platformda "Paket"; tek yazım "Güzergâh"; tek fiil "Arşivle" (Pasifleştir/Pasife al kalkar); hitap "siz" ya da hitapsız (G93). | KK19, C24. Adresler ve menü etiketleri değişmez. |
| D22 | **Onay = etki özeti:** geri alınamaz ya da başkasına görünen her eylem (yayın, onay, toplu değişiklik, silme, SMS, hukuki sürüm, bakım) etki özetli `ConfirmDialog` ile; onay düğmesi eylemi adlandırır ("Kurayı onayla", "8 raporu yayınla"), genel "Uygula" yok; yayındaki içeriği değiştiren düğme "Değişiklikleri yayınla" der, "Taslak Kaydet" yayındaki kaydı değiştiremez. | C09, E6–E8, E13, E20, Y2. |
| D23 | **"Bilinmiyor ≠ yok":** bilgi alınmamış, rızasız, girilmemiş ya da yüklenmemiş değer "Bilgi alınmadı" / "Belge girilmedi" / yükleniyor-hata durumuyla gösterilir; asla "Yok", "Normal", "Geçerli" ya da "Bekleyen bildirim yok" değil. Her veri bloğu kendi dört durumunu taşır. | C08, E15, E17; zil (Y4). |
| D24 | **Her rota adını söyler:** `document.title` = "{H1} · {okul adı} · İLK ADIM PORTAL" (`useDocumentTitle`; okulsuz rotalarda "{H1} · İLK ADIM PORTAL"); rota değişiminde odak H1'e; kök `errorElement` (Türkçe hata ekranı + "Yeniden yükle") ve tembel modül yükleme hatasında bir kez otomatik yenileme. **Ek (eksiklik):** `ScrollRestoration` (rota değişiminde başa, geri dönüşte liste konumu — EK4); giriş zincirinde (guard + tembel rota) tek `FullPageLoading` (art arda 2–3 yükleme ekranı ve yerleşim sıçraması kalkar). **Başlık kaynağı (inşaatçı S10):** `PageContainer`'a isteğe bağlı `belgeBasligi?: string`; `title` ReactNode ise zorunlu (bekçi); kişi detaylarında kişi adı YAZILMAZ ("Öğrenci · {okul} · İLK ADIM PORTAL" — §16 çocuk verisi, tarayıcı geçmişi); sekmeli gruplarda "{sekme} · {grup} · {okul} · İLK ADIM PORTAL"; `print.ts` geri yükleme korunur. **Tetikleme (S11):** odak H1'e ve kaydırma başa yalnız `pathname` değişip başka sayfa grubuna geçince; aynı grubun rota sekmeleri arasında odak tıklanan sekmede kalır (`aria-current`), kaydırma başa; yalnız `search`/`hash` değişiminde ikisi de değişmez (`ScrollRestoration getKey = pathname`, süzgeç yazımlarında `preventScrollReset`). | C17, C18 (WCAG 2.4.2), EK4. og:* önizlemesi istemciden düzelmez — kayıt. |
| D25 | **Liste standardı (§6.2'ye ek):** varsayılan sıra ada göre A→Z (tarihli kuyruklarda en yeni önce, onay kuyruklarında en eski önce); süzgeç, sıra ve seçim URL'de; canlı toplam sayaç; sayfalama ya da "Daha fazla" + tavan uyarısı (PostgREST 1 000 satır); toplu seçim yalnız toplu eylem olan listede; Veliler ekranı (`useImlecliListe` + `?veli=`) örnek. | C03, C12, E21. |
| D26 | **"Günün Akışı" sabit dilimleri panodan kalkar;** ajanda gerçek veriden (takvim etkinlikleri, yoklama durumu, izinler); okul günlük program ayarı ayrı iş (şimdi önerilmez). | E28: koda sabit 08:00–09:00 dilimleri ve sahte "ŞİMDİ" rozeti. |
| D27 | **Veri kaybı koruması standardı:** kirli form (sayfa, `Sheet`, `Dialog`, sihirbaz) rota değişiminde `KaydedilmemisUyari`; `Dialog`/`Sheet` kirliyken Escape ve dış tıklamada onay; sihirbaz adımı `?adim=` URL'de + oto-taslak; sınıf/tarih seçimi değişince sıfırlamadan önce uyarı; onboarding Geri'de veri korunur. | Eksiklik: uyarı 13 dosyada var; öğrenci formu, günlük rapor, duyuru, günlük akış, ön kayıt (7 adım bellekte), onboarding ve uzun diyaloglarda yok. |
| D28 | **Yüksek karşıtlık kipi:** `app.css` `@media (forced-colors: active)` — seçili segment, aktif sekme, rozet ve kart kenarlığı sistem renkleriyle (`CanvasText`, `Highlight`) ayrışır; yalnız zemin rengiyle anlatılan durum kalmaz. | Eksiklik: forced-colors hiç ele alınmamış; `AttendanceToggle`, `SekmeCubugu`, `Tabs`, `Badge` yalnız zemin rengine dayanıyor. |
| D29 | **Paket kapalı ekran = `KapiEkrani`:** menü öğesi görünür kalır (G111 D10); hedef ekran rolü bilen kapı (açıklama + iletişim; "paketi yükselt" yalnız kurucu); "bizimle iletişime geçin" çıkmaz sokağı kalkar. | Eksiklik: kilitli ekranlar çıkmaz sokak; abonelik kapısı rol ayrımı yapmıyor (C28). |

## 2. Bugünkü durum ve bulgular

### 2.1 Kanıt yöntemi

| Kanıt | Kapsam |
|---|---|
| Kod ve belge | `teknik-mimari.md` §9/§10/§11/§19; `apps/web/src` (497 tsx + 243 ts, 149 221 satır; 55 `messages.ts` / 17 293 satır); kabuk (`components/layout`, 24 dosya / 4 104 satır); bileşen kiti (`components/ui`, 45 bileşen); `nav-items.ts` dört rol ağacı (kurucu 32, öğretmen 19, muhasebe 8, veli 13 öğe); `app.css` 79 renk token'ı / 66 koyu override |
| Dolu demo verisi (yalnız yerel) | 28 öğrenci, 4 sınıf, 27 veli, 81 fatura, 42 ödeme, 5 duyuru, 8 etkinlik, 17 gider, 299 yoklama, 8 personel, 5 izin, 10 kura başvurusu (`scratchpad/zengin-seed.sql`; kampüs uuid'si sabit yazıldığı için `db reset` sonrası olduğu gibi çalışmaz — inşaatçı H5; alt sorgulu sürümü kanıt turunda `.claude/araclar/zengin-tohum.sql` olarak yazılır; `db reset` geri alır) |
| Ekran görüntüleri | `ui-tarama` türevi (oturum-yerel kopya `node_modules/.tarama/ui-tarama-tema.mjs`; depodaki `ui-tarama.mjs`'de `--tema` ve 320 px YOK — dalga 1 ölçüm altyapısı kartı ekler, inşaatçı H5): açık 5 rol × 375/768/1280 = 285 sayfa; koyu yönetici/öğretmen/veli × 375/1280 = 164 sayfa; yatay taşma 0, h1≠1 0, konsol hatası 0 |
| Liste ölçümü (yönetici, 1280) | `satir-olc.mjs` (oturum-yerel): içerik genişliği 1 024 px (kenar çubuğu 256 px); satır yüksekliği medyanı — Öğrenciler 80, Veliler 57, Aidatlar 115, Başvurular 173, Sağlık 98 (en çok 186), Evrak 69 (en çok 94); `main` içi düğme sayısı — Evrak 345, Veliler 107, Aidatlar 107, Sağlık 89; `h-6` rozet sayısı — Sağlık 93, Öğrenciler 75 (satır başına 3) |
| Giriş paketi | `check:bundle` 249,48 KB / 260 KB (taban) |
| Envanter/denetim iş akışı | `wf_1a6f6fcd-667`: 15 bölüm (P01 kabuk+pano … P15 tasarım sistemi), her ekran için başlık şeridi / sekmeler / bölümler / eylemler / veri giriş alanları / listeler / 4 durum / bulgular / yeniden tasarım fırsatları; Opus sentez + çürütme + eksiklik eleştirisi. Sonuçlar §2.3. |
| Sayımlar (kod; `apps/web/src` içinde `routes/dev` ve testler hariç — eksiklik eleştirisi tek yönteme bağladı) | ≈ 240 `<Card>` (144 dosya; `<Card*` alt bileşenleriyle 656 — inşaatçı H14), 59 `<Stat` (17 dosya), 239 `<Badge`, 331 `<EmptyState`, 508 `<Skeleton`; 19 ham `<table` dosyası + 31 `VeriTablosu` tüketicisi; 75 `DialogContent` (67 dosya), 14 `SheetContent`; 234 `size="sm"`; 72 `uppercase`; 15 `SekmeCubugu` tüketicisi; 2 `RolBanner` tüketicisi; 1 `animate-fadeIn` |

### 2.2 Fable gözlemleri (ekran görüntüleri, 1280 ve 375, iki tema)

**Kabuk.** Kurucu 32 menü öğesi (+ geliştirme bağlantısı) görür: 2 üst öğe + 7 kategori. Üst çubukta altı düğme,
"Sabah: 13 · Öğle: 14" sayaçları bağlamsız. (Görünüm K-G113-1 ile korunur; yalnız öğe sayısı ve sekmeleme değişir.)

**Pano.** Dekoratif karşılama şeridi; "Dikkat Gerektirenler" kartının içinde her satır ayrı çerçeveli kutu; "Raporu
yazılmamış sınıf: 4" ayrı kart; beş `Stat` kartı bağlamsız; yoklama çipleri kartların arasında serbest; "Gelir-Gider
(Son 12 Ay)" grafiği eksensiz, beş çubuk sağ köşeye sıkışmış; duyurular boşken de "Tümünü Gör". 1280 px'te ilk ekranda
~10 sayı, hiçbiri "şimdi ne yapmalıyım"ı söylemiyor.

**Listeler.** Öğrenciler: tablo düzgün ama 27 satırın hepsinde kırmızı "Rıza yok", satır başına 3 rozet, sıralama
yok. Aidatlar: 7 sütun + 3 metin eylem + belge ikonu; plan adı üç, isimler iki satıra kırılıyor; her satırda "BEKLEMEDE"
damgası; satır 115 px. Başvurular: satır başına 3 satırlık eylem yığını; satır 173 px. Evrak: 345 düğme; her satırda
uyarı ikonu + "Eksik Evrak Yazısı"; 6 düğmelik "HIZLI RAPORLAMA ARAÇLARI". Sağlık: her hücrede italik yer tutucu
("Alerji Yok/Bildirilmedi", "Normal Beslenme") + 93 rozet. Sınıflar: 310 px'lik kartlarda etiketsiz "8 / 20".

**Formlar ve ayarlar.** Ayarlar'da içerikten önce dört gezinme katmanı. Formlar tek sütun, yardım metinleri iyi;
kaydet düğmesi formun altında. Takvim açılışında "Günün Hatırlatıcısı" penceresi içeriğin önüne çıkıyor.

**Mobil (375).** Öğrenci listesi 6 614 px, aidat listesi 8 855 px; her kartta 5–6 etiket/değer satırı ve birincil
"Tahsilat Gir". Veli "Bugün": banner + büyük öğrenci seçici ilk 300 px; kart başlıkları büyük harf. Öğretmen yoklaması
(768): öğrenci başına dört tam genişlikli düğme + "Detay"; sekiz öğrenci 2 000 px.

**Koyu tema.** Her ekranda çalışıyor; açık temanın hiyerarşi sorunlarını aynen taşıyor.

**Korunacaklar.** Token disiplini, iki tema, odak halkaları, 44 px hedefler (yalnız `Button` ve veli alt
gezinmesinde — öteki hedefler bugün 17–37 px, eksiklik düzeltmesi; §3.6 kapısı), atlama bağlantısı, tek h1, dört
durum altyapısı (boşlukları D23), mobil kart dönüşümü, veli alt gezinme, sihirbazlar, yazdırma anteti, dışa aktarma menüsü, komut kutusu, rol bazlı
"+ Yeni", G93 metin tonu, marka dokusu ve hareket dili (K-G113-1).

### 2.3 Envanter/denetim iş akışı sonuçları (`wf_1a6f6fcd-667`, 2026-10-19)

**Sayılar.** 15 bölüm raporu (Sonnet 5.5 ikişer paralel, max efor, salt okuma; her bölüm kendi rota ve bileşen
dosyalarını, `messages.ts`'ini ve iki temanın ekran görüntülerini okudu): **153 ekran kaydı (151 tekil) · 1 010 eylem · 621
veri giriş alanı · 214 liste · 1 058 bulgu** (4 kritik, 161 yüksek, 622 orta, 271 düşük). Okunur envanter depoda:
`docs/superpowers/specs/2026-10-19-g113-envanter/` (README + P01…P15, ekran başına başlık şeridi / sekmeler /
bölümler / eylemler / alanlar / listeler / dört durum / bulgular / fırsatlar). Opus 5.5 sentezi 30 çapraz bulgu
(C01–C30), ekran bazlı 40 öncelikli bulgu (E1–E40), 19 karar sorusu (KK1–KK19) ve beş dalgalık program taslağı
üretti. İkinci bir Opus bu 50 bulguyu kodda çürütmeye çalıştı: **45 doğrulandı, 5 kısmen düzeltildi (C05, C09, C12,
C15, C19), 0 çürütüldü, 6 yeni bulgu (Y1–Y6)**. Üçüncü Opus eksiklik eleştirisi yaptı (§2.3.4).

"Nereye" sütunu her bulgunun kaderini söyler: **Dalga 1–5** = G113 programı (§9) · **G114** = canlıda veri bozan ya da
sızdıran kusur, ayrı ve önce (§2.3.5) · **G115** = işlev tamamlama havuzu, dalgalar arasında ayrı işler (§2.3.5) ·
**KKn** = kullanıcı kararı (§2.3.6) · **Kayıt** = yalnız kayıt, iş yok.

#### 2.3.1 Çapraz bulgular (C01–C30) — çürütme sonrası

| ID | Ciddiyet | Bulgu | Çürütme | Nereye |
|---|---|---|---|---|
| C01 | **kritik** (para) · yüksek (eşik) | Türkçe sayı ve para girişi ayrıştırılmıyor: 13 bileşen dosyasında sayısal alan forma ham metin giriyor, `z.coerce.number()` "5.000"ü 5 okuyor (sessiz, geri alınamaz tahsilat), "1250,50" İngilizce "Invalid input" veriyor; devamsızlık eşiği coerce'suz `z.number()` yüzünden hiç düzenlenemiyor; zod'un hazır `tr` yerel ayarı kullanılmıyor (bağımlılık gerekmez) | doğrulandı; sayı 8 → 13 dosya; tahsilat silinemediği için etki artıyor | **G114** (ayrıştırıcı + yerel ayar) · Dalga 1 (`ParaGirisi`/`SayiGirisi` sarmalayıcı) |
| C02 | **kritik** | Duyuru hedeflemesi erişim katmanında yok: `announcements_select` veli dalı yalnız üyelik + yayın tarihine bakıyor; sınıf hedefi hiçbir katmanda, personel hedefi yalnız istemcide süzülüyor; veli kampüs koşulundan da muaf. Lale velisi Papatya duyurusunu görüyor (görüntü kanıtı) | doğrulandı; "veliler" diye hedef yok (`all`/`classes`/`staff`) | **G114** |
| C03 | **kritik** (mesaj) · orta–yüksek (diğer) | Sessiz kırpma: mesaj akışı artan sırada en eski 100 (yeni mesajlar ve gönderenin kendi mesajı görünmez → mükerrer gönderim); duyuru panosu 20 (arama ve istatistik bu 20 üzerinde); veli 5 duyuru iki satır; "sınırsız" sorgular PostgREST `max_rows = 1000` tavanında sessizce kesiliyor | doğrulandı; `config.toml` tavanı eklendi; `useImlecliListe` kalıbı Veliler'de var | **G114** (mesaj sırası + sayfalama) · Dalga 2 (liste sayfalama, sunucu arama, "daha fazla") |
| C04 | yüksek | Form kontrol sınırı `natural-border`: beyazda 1,24, nanede 1,18, koyu kartta 1,20 (WCAG 1.4.11 eşiği 3,0); koyuda boş onay kutusu, radyo ve kapalı anahtar görünmüyor. md.15 bunu bilinçli bırakmıştı | doğrulandı; taslağın D16 gerekçesi ("dekoratif") yanlış — aynı token kontrol sınırı | **KK1** → Dalga 1 |
| C05 | yüksek | K-G113-2 listesi dışında AA-altı: koyuda kişinin kendi mesaj balonu 2,54 (`on-accent` koyu override yok); açıkta kenar çubuğundaki Öğretmen rozeti 1,18; veli Bugün başlığı açıkta 2,94–4,79, koyuda 1,67–2,20 (sage koyulaşınca 3,50); `::placeholder` 4,34 | kısmen: nane zemindeki sage kalemi D7'de zaten var | Dalga 1 (§3.2'ye eklendi; banner sage değişikliğiyle aynı koşuda) |
| C06 | yüksek | Dialog ve Sheet'te yükseklik sınırı ve iç kaydırma yok (75 `DialogContent` / 67 dosya, 14 `SheetContent`); 13 dosyada elle `max-h-[..vh]` yaması (rastgele ölçü); 375×667'de Belge Ekle başlığı ve Kapat ekran dışında, kaydırma kilidi yüzünden ulaşılamıyor | doğrulandı | Dalga 1 (Dialog v2 + Sheet sözleşmesi, yamalar aynı koşuda kalkar) |
| C07 | yüksek | DatePicker uzak tarihte kullanılamıyor: ay/yıl seçimi ve yazarak giriş yok; doğum tarihinde gelecek kapatılmamış; 6 dosyada yerel `type="date"` (ikinci tarih dili — kura meta ×3, denetim süzgeci ×2, okul açma, toplu diyaloglar, erişim kayıtları ×2, `kura-takip.tsx` herkese açık doğum tarihi; inşaatçı H11) | doğrulandı; react-day-picker ^10 açılır başlığı destekliyor | Dalga 1 (DatePicker v2) · tüketiciler dalga 3/5 |
| C08 | yüksek | "Bilinmiyor" ile "yok" aynı gösteriliyor: zil yüklenirken/hatada "Bekleyen bildirim yok"; beş tarihi boş şoför "Geçerli"; rızasız sağlık satırı "Normal Beslenme"; öğretmen her güzergâhta "Şoför atanmadı" (drivers RLS); Veliler süzgeçli boş ilk sayfada devam düğmesi çizilmiyor | doğrulandı; platform kuyruk kartı iddiası ayrıca doğrulanmadı | D23 ilkesi · Dalga 1 (zil) · Dalga 2 (şoför, sağlık, Veliler) · G115 (öğretmene şoför adı — RPC) |
| C09 | yüksek | Geri alınamaz ya da dışarıya görünen eylemlerde onay ve etki özeti yok: kura onayı, rapor yayını (boş kartlar dahil), yayındaki bültende "Taslak Kaydet", hukuki sürüm, teslim yetkili kişi onayı, platform bakım duyurusu, şube "Yeniden üret" | kısmen: toplu askıya alma ve SMS onaylı ama etki özeti ve eylem adı eksik; bakım etkisi büyütüldü (Y2) | D22 ilkesi · Dalga 3/4/5 ekranları · E6 RPC kısmı G115 |
| C10 | yüksek | 768–1230 px'te yoğun tablolar kabı aşıyor; eylem sütunu yalnız yatay kaydırmayla görünüyor, ipucu yok; yapışkan "Eylemler" sütunu belge sütununu örtüyor, düğme metni çerçeveden taşıyor; 1280'de hücreler 3–4 satıra kırılıyor | doğrulandı; "ulaşılamıyor" değil "keşfedilemiyor" | Dalga 1 (`VeriTablosu` v2) · Dalga 2 (ekranlar) |
| C11 | yüksek | Satırda 4–5 ghost düğme (Başvurular), sayfada birden çok birincil (öğrenci detayı 4 eşit düğme); `DropdownMenu` yalnız 7 dosyada | doğrulandı; taslağın D4'üyle aynı yön | Dalga 2 (D4 + yıkıcı eylem en altta, koşulu sağlanmayan gizli) |
| C12 | yüksek | Liste standardı yok: Öğrenciler kayıt tarihine göre, süzgeçler `useState`'te, İzinler karışık, Ön Kayıt tek parça (gizli 1 000 tavanı), Evrak/Sonuçlar'da toplu eylem yok, canlı sayaç yok | kısmen: Veliler zaten imleçli sayfalama + URL'de seçim + detay paneli (doğru örnek) | D25 · Dalga 2 (§6.2) |
| C13 | yüksek | Kayıt yaşam döngüsü yarım: personel yalnız oluşturuluyor (`save_staff_member` güncelleme dalı hazır), güzergâh düzenlenemiyor, duyuru güncellenemiyor, izin ve mazeret geri çekilemiyor, imzalı kopya yalnız modal akışında | doğrulandı; evrak matrisinden teslim işaretlenebiliyor (hafifletici) | Dalga 3 (personel/güzergâh düzenle) · KK10 (duyuru) · G115 (geri çekme RPC) |
| C14 | yüksek | Hesaplar ve kampüs personel atamasında veli hesapları personel listesine karışıyor; veli satırında boş rol `Select` (sunucu zaten reddediyor) | doğrulandı | Dalga 3 (Ayarlar) |
| C15 | yüksek | Çok kampüslü okulda personel ekleme/içe aktarma, başvuru sihirbazı ve kura oluşturma kampüs göndermiyor; sunucu bilinçli (fail-closed) reddediyor, kullanıcı genel hata görüyor | kısmen: ön kayıt kabulünde kampüs `Select` var, zorunlu değil; canlı sınanmadı | **KK17** → G114 |
| C16 | yüksek | Gösterge tutarsızlığı: Analitik "Kayıtlı çocuk" aslında öğrenci-gün; rapor oranı yayın/içerik süzgeci olmadığı için > %100; Aidatlar özeti kampüs ve süzgeçten bağımsız, tahsilattan sonra tazelenmiyor; öğrenci sayısı 27/28; "Geciken 12" panoda iki kez; zil ile pano aynı veriyi iki ayrı satır kopyasıyla gösteriyor | doğrulandı; veri kaynağı zaten tek (`get_pending_counts`), satır kataloğu çift | G115 (SQL) · Dalga 2 (metrik sözlüğü, tek satır kataloğu, özet tazeleme) |
| C17 | yüksek | Genel hata sınırı yok (`createBrowserRouter` `errorElement`siz); yeni sürümde açık sekmedeki tembel modül yüklemesi kırılıyor, yeniden deneme yok | doğrulandı | D24 · Dalga 1 |
| C18 | yüksek | WCAG A açıkları: `document.title` tek; veli yoklama şeridi yalnız renk (present/absent parlaklık oranı 1,08); `AttendanceToggle`'a ad geçirilmiyor; "Detay" her satırda aynı; Tooltip kullanılmıyor | doğrulandı; og:* önizlemesi istemciden değişmez (statik SPA) | D24 · Dalga 1 (başlık, erişilebilir ad tipte zorunlu) · Dalga 4 (şerit lejant/glif, Detay adı) · Kayıt (og:* derleme anı HTML — ayrı karar) |
| C19 | yüksek | İçe aktarmada tek hatalı satır hepsini kilitliyor; mükerrer gruptaki ilk satır da işaretleniyor; hata dosyası indirilemiyor | kısmen: "hepsi ya hiç" G64 K3 (a) kullanıcı kararı, pgTAP'la korunuyor — DEĞİŞMEZ | Dalga 3 (hata dosyası indirme, mükerrerde yalnız ikinci ve sonrası) |
| C20 | yüksek | Türkçe arama İ/ı eşlemiyor: `filterHealthRows`, `filterDocumentRows`, takvim, ilaç sekmesi düz `toLowerCase().includes()`; "İpek" aranınca "ipek" bulunmuyor (Node'da sınandı); `turkce-yerel-guard` bunu taramıyor | doğrulandı | Dalga 1 (`trIcerir` + 4 çağrı + bekçi) |
| C21 | yüksek | Metin düğümlerinin %73 (açık) / %76 (koyu) / veli %76,5'i 12 px; `Label` 12 px; 15 px alanlar iOS Safari'de yakınlaştırma tetikliyor | doğrulandı | **KK4** · **KK5** |
| C22 | orta | Kart enflasyonu (237 `<Card`, 146 dosya), başlık seviyesi atlaması (8 sayfa H1 → H3/H4), div başlıklar (veli kartları); md.14 büyük harf yasağı metin dizesiyle aşılıyor | doğrulandı; 72 uppercase sayımının bir kısmı izinli yazdırma/kenar çubuğu | Dalga 1 (başlık seviyesi ve `messages.ts` büyük harf bekçileri) · Dalga 2 (D3; Y3) |
| C23 | orta | Boş/hata dili dağınık: 48 dosyada 81 "Tekrar dene" kopyası, veli tarafında 8 "sayfayı yenileyip"; doğrulama → giriş geçişinde `Toaster` kabuk değiştiği için bildirim kaybolabilir | doğrulandı (toast kaybı çalışma zamanında sınanmadı) | Dalga 1 (`ErrorState`, tek metin `UI_METIN`) · Dalga 4 (veli metinleri) · Kayıt (toast) |
| C24 | orta | Hitap artıkları ("Aradığın sayfa", "Okulunu Kur", "Talebin alındı" …), "Güzergah" 14 / "Güzergâh" 3, "Arşivle" 22 / "Pasifleştir" 9 / "Pasife al" 10 | doğrulandı (sayımlar birebir) | her dalga kendi ekranlarının metin süpürmesi · D21 (KK19) |
| C25 | orta | Sekme dili dört bileşende; sayfa düzeyi `Tabs` URL'e yazmıyor (öğrenci detayı, okul detayı); `SekmeCubugu` ≈ 37 px (dokunmatik altı); K-G113-3 ile `/attendance/alerts` kendi `SekmeCubugu`'nun üstüne rota sekmesi alıp iki sekme sırası oluşturacak | doğrulandı; "dekont Bekleyen/Onaylanan" örneği geçersiz (sekme yok) | Dalga 1 (hiyerarşi kuralı, `min-h-11`; alerts çakışması §12) · Dalga 3 (öğrenci detayı `?sekme=`) |
| C26 | orta | Grafikler okunmuyor: Y ekseni tam ₺ biçimiyle kırpık ("300.000,00"), en büyük çubuk etiketsiz, "Eyl 2026" düşmüş, `monotone` eğri tepeyi aşıyor, mini grafikte değer yalnız `title`'da | doğrulandı | Dalga 2 (grafik sarmalayıcısı) |
| C27 | orta | G109 dışı dışa aktarma yüzeyleri: platform listeleri (Okullar, Talepler, Denetim), Analitik 4 ayrı Excel düğmesi, kart içi düğmeler (K-G109-4 ile bilinçli korunanlar) | doğrulandı; `useExcelAktar` 12 → 10 | **KK18** → Dalga 5 |
| C28 | orta | 12 platform sayfası `PageContainer` yerine kopya kap; giriş ailesi iki kabuk; abonelik kapısı kurucu dışındakine iletişim yolu sunmuyor ("bizimle" boşta) | doğrulandı; `DESTEK_EPOSTA` kişisel Gmail 🔒 bilinen kullanıcı adımı | Dalga 5 (`AdminSayfa`, `AuthShell`, `KapiEkrani`) |
| C29 | orta | `components/ui` içinde gömülü Türkçe: `RoleBadge`, `AdimPatikasi`, Dialog/Sheet "Kapat", DatePicker "Tarih seç", ayrıca yoklama, rıza ve duygu etiketleri; `hesaplar.tsx` yerel rol kopyası | doğrulandı; sayı bulgudan fazla; `UI_METIN` hazır | Dalga 1 (`UI_METIN`'e taşıma + bekçi) |
| C30 | orta | `profiles_select` ve `org_members_select` okulun tüm üyelerine (veli dahil) açık: ad, avatar, platform bayrağı, roller (telefon kolonu boş) | doğrulandı | **KK16** → G114 |

#### 2.3.2 Ekran bazlı öncelikli bulgular (E1–E40) — çürütme sonrası

| ID | Rota | Ciddiyet | Bulgu | Nereye |
|---|---|---|---|---|
| E1 | `/health` | **kritik** | Mutfak çıktısı (yazdırma + Excel) alerji ve diyetin yanında kronik rahatsızlık ve özel durum notunu da basıyor; rızadan bağımsız; alt bilgi panoya asmayı öneriyor; erişim kaydı yok (KVKK özel nitelikli veri) | **G114** |
| E2 | öğretmen/veli Mesajlar | **kritik** | = C03 mesaj akışı; 101. mesajı gönderen kendi mesajını göremiyor, "gitmedi" sanıp yeniden gönderiyor | **G114** |
| E3 | `/fees` Tahsilat Gir | **kritik** | = C01; "5.000" → ₺5 tahsilat kalıcı, veliye sahte borç | **G114** |
| E4 | `/settings/isleyis/devamsizlik` | yüksek (kritik → yüksek) | Eşik düzenlenemiyor (İngilizce hata; yeni kural yalnız varsayılan 1 ile); mükerrer kural hatası ekranda gösterilmiyor | **G114** (şema) · Dalga 3 (hata gösterimi, cümle biçimi) |
| E5 | `/announcements` → veli | yüksek | = C02; Analitik "Hedef" sayısı sınıf kesişimiyle hesaplandığı için ekranla tutarsız | **G114** |
| E6 | `/reports/new` | yüksek | "Kaydet ve Yayınla" boş kartları da yayınlıyor (`save_daily_reports` boş girdiyi atlamıyor); onay yok; "Taslak Kaydet" yayındaki raporu değiştiriyor; hiç kaydedilmemiş kart "Taslak" | G115 (RPC boş girdi) · Dalga 4 (onay, Yazılmadı/Taslak/Yayında) |
| E7 | öğretmen Günlük Akış | yüksek | Yayımlanmış bültende "Taslak Kaydet" anında veliye yansıyor; sınıf/tarih değişince form uyarısız sıfırlanıyor | Dalga 4 ("Değişiklikleri yayınla", `KaydedilmemisUyari`) |
| E8 | `/lottery/results` | yüksek | "Onayla" onaysız tutanak + durum geçişi; çekimden sonra komisyon yazım hatası düzeltilemiyor (`gecersiz_durum`) | Dalga 5 (onay + özet) · G115 (komisyon düzenleme) |
| E9 | `/lottery/results` | yüksek | Yer çıkmayan adaylar sonuçta görünmüyor; çekim `reserve` ile `waitlisted`'ı aynı duruma yazdığı için Başvurular'da yanıltıcı "Yedek" | G115 (durum ayrımı) · Dalga 5 ("Sırada kalanlar" bölümü) |
| E10 | `/kura/:kod` | yüksek | Sonuç araması tüm grupları süzüyor ama yalnız etkin sekme görünüyor; başka gruptaki numara "bulunamadı" | Dalga 5 |
| E11 | `/lottery/applications/yeni` | yüksek | Mükerrer başvuru denetimi yok (çapraz kaynak: elle giriş + ön kayıt) | G115 |
| E12 | `/lottery/draw` | yüksek | 23 alanlı modal Escape/dış tıklamada siliniyor, Vazgeç yok; "Kura Oluştur" dönemde etkin kura varken de görünüyor | Dalga 5 (tam sayfa akış, otomatik taslak, koşullu düğme) |
| E13 | `/settings/kayit/kvkk` | yüksek | "Yeni Sürüm Yayınla" onaysız; rızaların yeniden onaya düşeceği söylenmiyor, fark yok; sürüm etiketi her açılışta boş | Dalga 3 |
| E14 | `/settings/okul/egitim-yili` | yüksek | Devirde hedef yıl hiçbir adımda ve onayda yazmıyor (`toYear` prop'u kullanılmıyor); 375'te "Ad" alanı 25 px'e eziliyor | Dalga 3 |
| E15 | `/health` | yüksek | Bilgi alınmamış öğrenci "Kronik Rahatsızlık Yok / Normal Beslenme / Normal Rutin"; alerji notu tablo, kart, mutfak listesi ve Excel'de yok; `hasHealthIssue` alerji ve acil notunu saymıyor; notlar `max-w-40 truncate` | Dalga 2 (D23) |
| E16 | `/health` | yüksek | "Rıza yok" satırı çıkmaz sokak: modal olmayan bir kutuyu gösteriyor, öğretmene yol yok (`set_consent` yönetici yetkisi) | Dalga 2 |
| E17 | `/transport` Şoförler | yüksek | Beş belge tarihi boş şoför "Geçerli" (`soforBelgeOzeti` yorumu bunu açıkça yazıyor) | Dalga 2 (D23: "Belge girilmedi") |
| E18 | `/transport` Güzergahlar | yüksek | Öğretmen `drivers`'ı okuyamadığı için "Şoför atanmadı"; telefon `service_routes.phone` kopyası yalnız oluşturma anında | G115 (RPC / görünüm) |
| E19 | `/guardians` | yüksek | "Portala davet et" e-posta göndermiyor, bağlantıyı panoya kopyalıyor; etiket ve "Davet gönderildi" rozeti yanıltıcı; pano başarısızsa bağlantı kayboluyor; süresi dolmuş davet "davet yok" | Dalga 2 ("Davet bağlantısı oluştur", bağlantı diyaloğu, süre sonu) · **KK11** |
| E20 | `/guardians` Diğer kişiler | yüksek | Teslim yetkili kişi talebi tek tıkla onay (ret için diyalog var); talep eden veli ve tarih gösterilmiyor; zil satırı yok | Dalga 2 (D22) |
| E21 | `/guardians` | yüksek | "Davet gönderildi / yok / çok çocuklu" süzgeçleri istemcide 25 ham satıra; imleçle çelişiyor | G115 (sunucu süzgeci) · Dalga 2 |
| E22 | `/branches` | yüksek | Kayıtlı taslakta elle taşımalar kayboluyor (yalnız kriter + tohum yükleniyor, öneri yeniden üretiliyor) | G115 |
| E23 | `/children/:id/edit` | yüksek | Sağlık kartı ana formdan bağımsız; ana Kaydet sağlığı kaydetmiyor | Dalga 3 (tek kaydetme modeli ya da engelleyici uyarı) |
| E24 | `/attendance/history` | yüksek | Geçmiş gün bugünkü sınıf mevcuduyla kuruluyor; ayrılan/sınıf değiştiren çocuğun kaydı düşüyor | G115 (kayıt kaynağından kurulum) · Dalga 2 (Gün/Ay görünümü) |
| E25 | `/reports/analytics` | yüksek | "Kayıtlı çocuk" = öğrenci-gün (Lale 88 ↔ 8) — C16 | G115 (SQL) · Dalga 2 (etiket) |
| E26 | `/fees/plans` | yüksek | "Eğitim Yılı" serbest metin; indirim/ek kalem birebir metin eşleşmesiyle uygulanıyor | G115 (doğrulama) · Dalga 2 (`Select`) |
| E27 | `/documents` | yüksek | Eksik Evrak Yazısı koda gömülü "2026-2027"; çelişen iki süre | G115 |
| E28 | `/` yönetici | yüksek | "Günün Akışı" koda sabit program; "ŞİMDİ" rozeti gerçek değil | Dalga 2 (D26: kalkar) |
| E29 | `/fees` | yüksek | Tahsilat ile makbuz kopuk: "Makbuz PDF" yalnız öğrenci detayında; muhasebe satırdan ulaşamıyor | Dalga 2 (satır menüsü + tahsilat sonrası makbuz) |
| E30 | `/fees/receipts` | yüksek | Dekont kuyruğunda fatura ayı/vade yok (sorguda var, basılmıyor) | Dalga 2 |
| E31 | `/classes/:id` | yüksek | Mevcut öğrenci sınıfa atanamıyor, çıkarılamıyor, taşınamıyor; tek eylem sıfırdan "Öğrenci Ekle" | Dalga 3 (mevcut RPC ile; §12) |
| E32 | `/portal/parent` | yüksek | Bugün ekranı kimliği anlatıyor; künye 1280'de ilk ekranın yarısı; yapılacaklar ≈ 650 px aşağıda | Dalga 4 (D10) |
| E33 | `/portal/parent/*` | yüksek | Çok çocuklu ailede bağlam kayboluyor; seçici yapışkan değil; diyalog başlıklarında çocuk adı yok | Dalga 4 |
| E34 | `/portal/parent/devamsizlik` | yüksek | Son 30 gün şeridi yalnız renk; lejant ve tarih yok; `title` dokunmatikte çalışmıyor | Dalga 4 |
| E35 | `/portal/parent/duyurular` | yüksek | Duyuru iki satırda kesik; tam metin yok; Y1 okundu kaydı | Dalga 4 (tam metin `Sheet`) · Y1 G114 |
| E36 | `/kura/:kod/takip` | yüksek | Kişisel sorgulama sayfasına hiçbir yerden bağlantı yok | Dalga 5 |
| E37 | `/admin/organizations` | yüksek | İptal edilmiş okul yeşil (success) rozet; yalnız askıya alınan danger | Dalga 5 (durum ton sözlüğü) |
| E38 | `/admin/announcements` | yüksek | "Bakım" türü tüm okullarda yazmayı kilitliyor; form söylemiyor, onay yok; hedef alanı yok sayılıyor (= Y2) | Dalga 5 (etki metni + onay) · **KK20** (hedef kilidi) |
| E39 | `/no-organization` | yüksek | Davetli veli/öğretmen "Okulunu Kur"a yönlendiriliyor; davet ipucu en altta 12 px | Dalga 5 |
| E40 | `/attendance` | yüksek | 768'de öğrenci başına ≈ 180 px (üç satır); 20 öğrenci ≈ 3 600 px | Dalga 4 (D11 kompakt segment) |

#### 2.3.3 Çürütme turunun yeni bulguları (Y1–Y6)

| ID | Ciddiyet | Bulgu | Nereye |
|---|---|---|---|
| Y1 | yüksek | Veli duyuru listesinde sınır (5) süzgeçten ÖNCE uygulanıyor (personel duyurusu varsa veli 5'ten az görüyor); sayfalama yok; liste yüklenince 5 duyurunun hepsi `mark_announcements_read` ile "okundu" yazılıyor — G87 "okunma oranı" aslında "listelenme" oranı | **G114** (sunucu süzgeci C02 ile; okundu kaydı açılınca) · Dalga 4 |
| Y2 | yüksek | Platform "Bakım" duyurusu (`yayinda` varsayılanı true) başlangıç anından itibaren tüm okullarda yazmayı `bakim_modu` ile kilitliyor; formda açıklama ve onay yok (tersine "Bakımı şimdi bitir" onaylı); hedef (`tumu`/`personel`/`veli`) yok sayılıyor | Dalga 5 (etki metni + `ConfirmDialog`) · **KK20** |
| Y3 | orta | md.14 büyük harf yasağı `messages.ts` dizeleriyle aşılıyor ("GENEL EVRAK UYUM ORANI", "GIDA ALERJİSİ OLANLAR", "ŞİMDİ"); `design-guard` yalnız sınıf tarıyor; Evrak özetinde %1 uyum koşulsuz yeşil + "başarı" eki; veli Bugün kart başlıkları hâlâ `uppercase tracking-widest` | Dalga 1 (bekçi) · Dalga 2 (Evrak/Sağlık KPI etiketleri, oran tonu) · Dalga 4 (veli kart başlıkları) |
| Y4 | orta | Zil rozeti süregelen durumları sayıyor (eksik evrak 28 + geciken fatura 12 + mazeret 1 + izin 2 = 43); haftalarca kırmızı, tek bekleyen mazeret kalabalıkta kayboluyor | D17 · Dalga 1 |
| Y5 | düşük | Tahsilat ve dekont onay formları boş tarih ve boş tutarla açılıyor; her tahsilatta takvimden bugün + kalan tutar elle (C01'e kapı) | Dalga 2 (tarih bugün/dekont tarihi; tutar kalan; "Kalanın tamamı" çipi; veli beyanı yalnız öneri) |
| Y6 | düşük | İki tarih dili: 47 `DatePicker` + 6 dosyada yerel `type="date"` (kura meta ×3, denetim süzgeci ×2, okul açma, toplu diyaloglar, erişim kayıtları ×2, kura-takip doğum tarihi — herkese açık) | Dalga 1 (DatePicker v2) · Dalga 3/5 (tüketiciler) |

#### 2.3.4 Eksiklik eleştirisi (üçüncü Opus) — kanıt boşlukları, çelişkiler, ek bulgular

**Genel kanaat (özet).** 104 tekil rotanın tamamı envanterde (+ 17 kabuk yüzeyi, 20 bileşen ailesi, 10 alt yüzey);
sayılar bölüm JSON'larıyla birebir (iki mükerrer kayıt: `/settings/hesabim` P11 + P13, veli alt gezinme P01 + P13 →
**151 tekil ekran**). Kritik iddialar koda karşı doğrulanabiliyor. Eksikler üç kümede: (1) yönlendirme rotaları
envanterde yok; (2) kanıt tabanı tek yöne eğik — Vite geliştirme sunucusu, tek kampüs, tüm özellikler açık, zengin
tohum, çoğunlukla Kurucu rolü, neredeyse yalnız "dolu" durum; (3) bazı boyutlar hiç ele alınmadı. Opus önerisi:
dalga 1'den önce kısa bir **kanıt boşluğu turu** — kabul edildi (§9.0; Fable aracı, kod yok).

**Envanterde olmayan rotalar — 18 yönlendirme ("adresler değişmez" sözü bunları da kapsar):** `/assistant` →
`/help?sekme=taslak` (muhasebe `/`'e, veli portala düşer; öğretmende sessizce "sor" sekmesi açılır); dört ayar grup
kökü `/settings/okul|kayit|isleyis|abonelik` (`GrupYonlendirmesi`: rolün ilk erişilebilir sayfası, yoksa `/settings`;
öğretmende iki adımlı yönlendirme); `/settings/profile` → `/settings/hesabim` (herkes); personel dalının 12 eski ayar
yolu (`eskiRotaYonlendirmeleri('personel')`; search ve hash korunur). → Dalga 1 kabul ölçütü: 18 yönlendirme testle
korunur.

**Denetlenmeyen boyutlar ve kaderi:**

| Boyut | Karar |
|---|---|
| Gerçek klavye yürüyüşü (Tab sırası, koyu temada odak, Esc sonrası odak dönüşü, kabuktan içeriğe geçiş) | her dalga kapanış turuna **klavye turu** (Fable, Playwright `keyboard`; kabul ölçütü dalga planında) |
| Ekran okuyucu (NVDA / VoiceOver / TalkBack) | 🔒 kullanıcı adımı (gerçek cihaz); kod tarafı erişilebilir ad bekçileri + `axe` |
| Windows Yüksek Karşıtlık (`forced-colors`) | Dalga 1: `app.css` `@media (forced-colors: active)` kuralları (seçili segment, aktif sekme, rozet kenarlığı) — D28 |
| %200 yakınlaştırma, 320 px yeniden akış, metin aralığı (WCAG 1.4.4 / 1.4.10 / 1.4.12) | kanıt turu: `ui:tara` 320 px + %200 ölçümü; taşma 0 kapısı 320'ye genişler (dalga 1) |
| Performans (LCP / INP / CLS; yazı tipi yükü ≈ 257 KB woff2; görüntüler dev sunucuda) | kanıt turu üretim derlemesinde (`vite preview`); yazı tipi yükü `check:bundle` raporunda bilgi satırı (kapı değil); yedek yazı tipi metriği (`size-adjust`) dalga 1 — EK7 |
| Ölçek (300+ öğrenci, 1 000+ fatura, 100+ mesaj, 50+ duyuru) | kanıt turu: büyük tohumla 6 liste ekranı ölçümü; D25 sayfalama kapısı |
| Boş okul ve ilk gün (`/register` → doğrulama → `/onboarding` → boş pano → ilk sınıf/öğrenci/veli) | kanıt turu görüntüleri; Dalga 2: pano boş okul dalı "Başlarken" — EK9 |
| Oturum yaşam döngüsü (süre dolumu, başka cihazdan kapatma, paylaşılan okul tableti) | Dalga 5: "Oturumunuz sona erdi" kapı ekranı + oto-taslak temizliği — EK10; boşta oturum kapatma süresi 🔒 karar |
| Veri tazeliği ve eşzamanlı düzenleme | Dalga 2: pano / bekleyen mazeret / özetler 60 sn yenileme + "Güncellendi HH:MM" — EK8; eşzamanlı düzenleme (son yazan kazanır) kayıt, ürün kararı |
| Uygulama dışı temas noktaları (5 e-posta şablonu, sunucu PDF'leri, 10 yazdırma çıktısı) | Dalga 1: e-posta düğme rengi AA — EK5; kanıt turu: print emülasyonu görüntüleri; Dalga 2 kabul: yazdırma çıktıları görsel tur |
| Ana ekrana kurulum (manifest), push bildirimi, bildirim tercihleri | ürün kararı — KK24 (G113 dışı; şimdi sorulmaz) |
| Paket kademesi (özellik kapalıyken deneyim; menü süzülmüyor, kilitli ekran çıkmaz sokak) | D29: kilitli ekran `KapiEkrani` (rol + iletişim; "paketi yükselt" yalnız kurucu) — Dalga 2/5; kanıt turu: paket kapalı okul görüntüleri |
| Veri kaybı koruması (`KaydedilmemisUyari` 13 dosyada; öğrenci formu, günlük rapor, duyuru, günlük akış, ön kayıt 7 adım, onboarding Geri, uzun diyaloglar Esc) | D27 standardı — Dalga 3 / 4 / 5 |
| Geri tuşu (URL durumu 44 çağrının 42'sinde `replace`; sihirbaz adımı URL'de değil; diyalog geçmişe bağlı değil) | D25 notu: sekme ve süzgeç `replace` kalır (geri = sayfadan çık), sihirbaz adımı `?adim=` ile `push`; Android geri hareketiyle diyalog kapatma kayıt (Radix sınırı) |
| Kaydırma konumu (`ScrollRestoration` yok) | Dalga 1: `ScrollRestoration` + odak H1 — EK4, D24 |
| Form hata akışı (ilk hatalı alana odak ve kaydırma, hata özeti, sunucu hatasının alana eşlenmesi) | D12 eki; Dalga 3 kabul ölçütü |
| Rol ve kip kapsaması (Yönetici rolü görüntüsü yok — "yonetici" klasörü Kurucu; destek oturumu kipi; çift rol) | kanıt turu: Yönetici + destek oturumu kipi görüntüleri; çift rol kayıt |
| Kullanım verisi (hangi menü ne sıklıkla; ürün analitiği yok) | KVKK + yeni bağımlılık → KK26 (şimdi sorulmaz) |
| Yeniden tasarımın bağımlılık envanteri (Yardım Merkezi 83 konu / 81 adım, e2e etiketleri, komut kutusu, e-posta / PDF / yazdırma, zil derin bağlantıları, 18 eski yol) | Dalga 1 kartına yazıldı — EK1 + bekçi |

**Zayıf bölümler (kanıt eğikliği):** P14 platform (görüntü 0; üç özellik anahtarı etkisiz — EK3) · P12 giriş ailesi
(20 kaydın 13'ü görüntüsüz; koyu tema yok; Google / Turnstile kapalı) · P01 kabuk (7 açılır yüzey görüntüsüz;
Yönetici panosu yok; "menü etiketi = H1 tutuyor" iddiası iki öğeye bakılarak kurulmuş) · P13 veli (6 sayfa yalnız
boş hal) · P06 öğretmenin yazma yüzeyleri yönetici oturumuyla · P09 kura ve ön kayıt yalnız boş · P03 geçmiş ve
uyarılar boş · P02 detay sekmeleri ve diyaloglar görüntüsüz · P07 dekont kuyruğu boş · P05 çok kampüs canlı
görülmedi · P15 yazdırma ve açılır yüzeyler görüntüsüz · sentez güven düzeyi (koddan mı görüntüden mi) belirtmemiş
· yöntem: dört durumdan yalnız dolu / boş görüldü (hafıza `durum-tablosu-gorsel-oge-matrisi` dersine aykırı). →
Kanıt boşluğu turu (§9.0) bu listeyi kapatır; kapanmayan kalemler dalga planlarında "doğrulanacak" işaretiyle gider.

**Çelişkiler ve düzeltmeler:**

- **44 px dokunma hedefi "korunacak" DEĞİL:** yalnız `Button` (dokunmatikte `sm`) ve veli alt gezinmesinde
  sağlanıyor; `SekmeCubugu` ≈ 37, `Switch` 44×24, onay kutusu 20, çıpa 17, DatePicker gün hücresi 36; taramada
  375'te 32 px altı 294 hedef (gizli 1×1 alanlar dahil). → §2.2 düzeltildi; dalga 1 kabul ölçütü: `ui:tara` 375'te
  32 px altı etkileşimli hedef sayısı tabana göre azalır (plan tabanı ölçer).
- **"Her ekranda dört durum var" iddiası gevşetildi:** zil, platform Genel Bakış kartları ve 7 veli kartı boşluk
  taşıyor (D23). → §0 düzeltildi.
- **"Menü etiketi = H1" kuralı bugün de çiğneniyor:** `?sekme=` hedefli 6 menü öğesi (öğretmen Mesajlar, Galeri,
  Günlük Akış, İlaç Takibi, Gelişim; yönetici Günlük Akış) H1'i "Öğretmen Odası" olan sayfaya iniyor. → D9'a istisna
  kuralı yazıldı; `nav-items-ozet` bekçisi ölçer.
- **Dışa aktarma rolleri:** öğretmen `/children`, `/classes/:id`, `/calendar`, `/staff`, `/transport`'ta dışa
  aktarabiliyor (kod P02/P06/P08'i doğruluyor; P15 listesi eksik). KVKK açısından tek tabloda toplanır → KK25.
- **Yükleme iskeleti ilkesi yalnız sayfa içinde tutuyor:** tembel rota + guard zinciri art arda 2–3 `FullPageLoading`
  çiziyor (yerleşim sıçraması). → D24 eki: kabuk tek yükleme ekranı.
- **Sayım yöntemi tek tanıma bağlandı:** `apps/web/src` içinde `routes/dev` ve testler hariç — `DialogContent` 75 /
  67 dosya, `SheetContent` 14, `uppercase` 72 (§2.1 düzeltildi); 153 kayıt → 151 tekil ekran.
- **Bölüm önerileri ile kapanmış kararlar:** P01 "sakin kenar çubuğu", "ghost üst çubuk ikonları", "≈14 üst düzey
  bağlantı", "15 px menü yazısı"; P15 "Tema v3 — Sakin Profesyonel", "14/16 px ölçek", "açık yüzeyli sidebar" —
  K-G113-1/3/5/7 ile KAPANDI; envanter README'sine "yeniden önerilmez" notu düşüldü.

**Ek bulgular (EK1–EK12):**

| ID | Ciddiyet | Bulgu | Nereye |
|---|---|---|---|
| EK1 | yüksek | Menü dönüşümü (K-G113-3) Yardım Merkezi'nin 83 konusunu ve Gemma yanıtlarının dayanağını bayatlatır: 81 adım "Menüde … başlığı altından … ekranını açın" kalıbında, 64'ü kategori adı veriyor; yol geçerliliği testi hedefi değişen ≥ 15 konuyu kırar (iyi), adım metnindeki kategori adını hiçbir test denetlemiyor | Dalga 1 (bilgi mimarisi kartı: `supabase/functions/help-center/icerik/*` adım metinleri + `YolTarifi`; yeni bekçi "adımdaki kategori adı = `nav-items` kategori adı") |
| EK2 | orta | Öğretmen panosu "7 / 7 işaretlendi" derken Yoklama "İşaretlenmedi: 1": pano yalnız `active`, liste `active` + `on_leave` sayıyor (`v_dashboard_stats`); izinli çocuk işaretlenirse "8 / 7"; "İzinli" hem kayıt durumu `on_leave` hem yoklama `excused` | G115 (`v_dashboard_stats` paydası = yoklama kümesi) · KK21 (kayıt durumu etiketi) · C16 sözlüğü |
| EK3 | orta | Platform paket formunun 6 özellik anahtarından 3'ü (`parent_portal`, `excel_export`, `multi_branch`) hiçbir yerde denetlenmiyor; "Paketler" kartında her pakette "yok" görünüyor (yanıltıcı) | KK22 (uygula ya da kaldır) → Dalga 5 planı |
| EK4 | orta | Rota değişiminde kaydırma konumu yönetilmiyor (`ScrollRestoration` yok; `main#icerik` kaydırma kabı değil); 375'te 6 614 px listeden detaya geçince sayfa ortasına iniliyor, geri dönüşte liste konumu korunmuyor | Dalga 1 (D24) |
| EK5 | orta | 5 e-posta şablonunda düğme #12A150 üzerine beyaz (3,37) ve logo yerine yeşil karede "A" harfi; `trial-emails/sablon.ts` aynı tasarım (parite bekçisi); doğrulama e-postası G110'dan beri ilk temas | Dalga 1 (düğme rengi #0F8743, parite bekçisi) · logo 🔒 (barındırılan görsel alan adına bağlı) · canlı auth şablonu kopyası 🔒 |
| EK6 | orta | Veli Sözleşmesi girişinde ada sabit "'nın" eki ("Ali Şahin'nın"); metin EK-2'de "aynen kalır" kuralıyla kilitli; veli portalında "17 Kasım'e", "3 rızadan 0'i" | KK23 (sözleşme; hukuk teyidi) · Dalga 4 (Türkçe ek yardımcısı `packages/shared`; veli metinleri) |
| EK7 | orta | Yazı tipi yükü ≈ 257 KB woff2 (Inter 130 + Nunito 73 + JetBrains Mono 54; latin + latin-ext) JS giriş paketinden büyük; `check:bundle` saymıyor; yedek metrik (`size-adjust`) yok → CLS | Dalga 1 (ölçüm bilgi satırı + yedek metrik; kapı değil) · D14 notu |
| EK8 | orta | `refetchOnWindowFocus: false` + 30 sn `staleTime` (tablet gürültüsü gerekçesi); açık sekmede pano, bekleyen mazeretler ve özetler bayatlıyor; "son güncelleme" göstergesi yok | Dalga 2 (pano / mazeret / özet 60 sn + "Güncellendi HH:MM") |
| EK9 | orta | Yeni okul için "Başlarken" yolu yok; pano sıfırlarla iniyor; 30 günlük denemenin ilk izlenimi belirsiz | Dalga 2 (D10 boş okul dalı: sınıf ekle → öğrenci içe aktar → veli davet et → aidat planı) |
| EK10 | düşük | Oturum düşünce açıklamasız `/login`; oto-taslaklar yalnız Çıkış düğmesiyle siliniyor (paylaşılan cihazda KVKK verisi kalır) | Dalga 5 (`KapiEkrani` "Oturumunuz sona erdi" + `SIGNED_OUT`'ta taslak temizliği) · boşta kapatma 🔒 |
| EK11 | düşük | "Rıza yok" Öğrenciler'de danger, Sağlık'ta warning | Dalga 2 (D5: tek `ConsentBadge` tanımı) |
| EK12 | düşük | Muhasebe panosunda "Tahsilat Özeti (Son 12 Ay)" başlığı gider ve neti de kapsıyor; kırılımın dönemi yazmıyor | Dalga 2 (C16) |

#### 2.3.5 Kapsam dışı işlev ve güvenlik kusurları — G114 (acil) ve G115 (havuz)

G113 "yeniden düzenleme"dir: veri modeli, RLS, RPC ve Edge Function değişmez (§8). Keşif bunun dışında kalan gerçek
kusurlar buldu; hepsi kodda doğrulandı. Karar K-G113-8 (2026-10-19): **G114 ayrı ve ÖNCE** — kendi planı, pgTAP/vitest testleri,
yayını; G113 dalga 1 ondan sonra başlar (G114 `packages/shared` şemaları, 13 form bileşeni, `sohbet-akisi.tsx`, sağlık
çıktısı + `print-alanlari`, migration'lara dokunur; işler SIRALI olduğu için çakışma değil — dalga 1 tabanları G114
sonrasında alınır; inşaatçı H15).

**G114 — canlıda veri bozan ya da sızdıran kusurlar (hemen):**

1. **C01 / E3 / E4** — tr-TR sayı ayrıştırıcısı (`packages/shared`), zod `tr` yerel ayarı, 13 bileşende ham metin →
   sayı dönüşümü, `esikGunSayisi` coerce; vitest ("5.000" → 5000, "1.250,50" → 1250,5, "abc" → Türkçe hata; eşik "5"
   kaydedilir). Canlıda şüpheli küçük tutarlı tahsilat/plan/gider kayıtları için salt-okunur tarama (🔒 kullanıcı
   onayıyla).
2. **C02 / E5 / Y1** — `announcements_select` veli dalı: `audience = 'all'` ya da sınıf kesişimi + kampüs koşulu;
   `mark_announcements_read` yalnız açılan duyuru; veli listesi sunucuda süzülür ve sayfalanır; negatif pgTAP (başka
   sınıf, personel, başka kampüs).
3. **C03 / E2** — mesaj akışı en yeni N + imleçli "daha eski" yükleme; gönderim sonrası kendi mesajı görünür; vitest.
4. **E1** — mutfak çıktısı (yazdır + Excel) yalnız alerji ve diyet; rızası olmayan satır çıkmaz; `print-alanlari` bekçisi;
   çıktı erişim kaydı (`log_communication` ya da eşdeğeri — mevcut kalıpla).
5. **C30 / KK16** — `profiles_select` ve `org_members_select` daraltma (veli: kendisi, çocuklarının öğretmenleri, okul
   yönetimi); negatif pgTAP.
6. **C15 / KK17** — kampüs alanı zorunlu ve öntanımlı (≥ 2 aktif kampüs): personel formu/içe aktarma, başvuru sihirbazı,
   kura oluşturma, ön kayıt kabulü; "dönem başına tek kura" kuralı kalır.

**G115 — işlev tamamlama havuzu (dalgalar arasında ayrı işler; sırası dalga planlarıyla):** C13 izin/mazeret geri
çekme RPC'si · C16/E25 Analitik "Kayıtlı çocuk" SQL'i ve rapor oranı tavanı · E6 `save_daily_reports` boş girdi
atlama · E8 çekim sonrası komisyon düzenleme · E9 `reserve`/`waitlisted` durum ayrımı · E11 mükerrer başvuru denetimi
(sunucu + sihirbaz uyarısı) · E18 öğretmene şoför adı (RPC) ve telefon kopyası · E21 Veliler sunucu süzgeci · E22 şube
taslağının saklanan yerleşimden açılması · E24 yoklama geçmişinin kayıt kaynağından kurulması · E26 plan "Eğitim
Yılı" doğrulaması · E27 Eksik Evrak Yazısı dinamik yıl ve tek süre · KK10 duyuru düzenleme/yayından kaldırma · KK20
bakım hedef kilidi.

#### 2.3.6 Ek karar soruları (KK1–KK26) ve Fable önerileri

| KK | Konu | Fable önerisi | Karar yolu |
|---|---|---|---|
| KK1 | Form kontrol sınırı WCAG 1.4.11 (3:1) — md.15 kararı | **Evet:** yalnız form kontrolleri (`Input`, `Textarea`, `Select`, DatePicker tetiği, boş `Checkbox`/`Radio`, kapalı `Switch` izi) `natural-border-strong` (3,66 / 3,46 / koyu 3,54 — G101'in düğmelere verdiği ton); kart ve tablo ayraçları aynen; md.15 ve D16 güncellenir | **KARAR K-G113-9** |
| KK2 | Yeni hata rengi #C62828 açık temada uyarı #BF360C ile aynı parlaklık (1,00) | palet aynı (K-G113-1); `Badge`/KPI/`Alert` danger ve warning tonu ikon taşır (D18); beş ton sınırı değişmez; WCAG 1.4.1 | Fable varsayılanı |
| KK3 | Canlıda veri bozan/sızdıran kusurlar G113'ü beklesin mi | **Hayır:** G114 ayrı iş, G113 dalga 1'den ÖNCE (§2.3.5); canlıda şüpheli kayıt taraması salt-okunur ve onayla | **KARAR K-G113-8** |
| KK4 | Okunacak metinler 12 → 15 px (ölçek aynen, kullanım değişir) | **Evet:** form etiketi, tablo hücresi, uyarı gövdesi, liste satırı 15 px; 12 px yalnız rozet, ipucu, meta; menü aynen; yoğunluk D6 satır kuralıyla dengelenir | **KARAR K-G113-10** |
| KK5 | Dokunmatikte alan yazısı 16 px (iOS yakınlaştırma) | **Evet:** yalnız `pointer: coarse` + alan/seçim kutusu; §9.2'ye not; ölçeğin tek istisnası | **KARAR K-G113-10** |
| KK6 | Tek öğeli üç kategori (KAYIT, RAPORLAR, OKUL YÖNETİMİ) | **"YÖNETİM"** altında Kayıt ve Kura · Raporlar · Ayarlar; 7 kategori → 5 | **KARAR K-G113-11** |
| KK7 | Öğretmenin "Personel" öğesi hangi sekmeyle açılsın | `/leave` (İzinler seçili, H1 "Personel"); tek sekmeli rolde sekme satırı çizilmez (D19) | Fable varsayılanı |
| KK8 | Veli menüsü (13 düz öğe) gruplansın mı | üç başlık: Çocuğum (Günlük Akış, Gelişim, Devamsızlık, Sağlık) · Okul (Duyurular, Mesajlar, Galeri, Servis) · İşlemler (Ödemeler, Belgelerim, Onaylar); adresler aynen; alt gezinme "Menü" çekmecesi aynı gruplar (D20) | Fable varsayılanı (dalga 4) |
| KK9 | Giriş ekranı rol kartları | küçült: formun altında tek satırlık seçici; form en üstte | dalga 5 planı |
| KK10 | Duyuru düzenleme / taslak / yayından kaldırma | düzenleme ("düzenlendi" damgası) + geri alınabilir yayından kaldırma; zamanlı yayın ayrı iş | G115 (dalga 2 planıyla sorulur) |
| KK11 | WhatsApp / SMS / e-posta uygulamasını açan kısa yollar | Evet; durum "bağlantı oluşturuldu" (§19 sahte gönderim yasağı korunur); gerçek gönderim Resend + alan adı 🔒 sonrası | dalga 2 planı (kullanıcı) |
| KK12 | Okul ödeme bilgileri (IBAN) — migration | Evet: Ayarlar › Okul + veli Ödemeler'de kopyala düğmeli kart | dalga 4 planı |
| KK13 | MEB "Ertelenmiş" ve "Kayıt alanı önceliği" bayrakları | başvuruya iki bayrak (şema + sunucu), hukuk teyidiyle | dalga 5 planı |
| KK14 | QR kodu (yeni npm bağımlılığı) | Evet, yalnız tembel yüklenen pakette; aksi hâlde kısa bağlantı + kopyala | dalga 5 planı (bağımlılık — kullanıcı) |
| KK15 | Veli Bugün sorgu bütçesi (G30 P1: ≤ 4) | tek RPC "veli bugün özeti" (migration + pgTAP) | dalga 4 planı |
| KK16 | Profil ve üyelik satırları okulun tüm üyelerine açık | Evet, daralt; negatif pgTAP; G114 | **şimdi** (KK3 ile) |
| KK17 | Çok kampüslü okulda yazma akışları kampüs göndermiyor | kampüs zorunlu (≥ 2 aktif kampüs); kura okul başına kalır, ilk çok kampüslü müşteriyle yeniden bakılır; G114 | **şimdi** (KK3 ile) |
| KK18 | G109 dışı dışa aktarma yüzeyleri | yalnız platform listeleri tek menüye; kart içi düğmeler K-G109-4 ile aynı | dalga 5 planı |
| KK19 | Terimler: Şube, çocuğunuz/Öğrenci, Paket/Plan, Güzergâh | "Şube" = sınıf (kampüs açıklaması düzeltilir); veli yüzünde "çocuğunuz"; platformda "Paket"; tek yazım "Güzergâh" (D21) | Fable varsayılanı |
| KK20 (yeni, Y2) | Bakım duyurusu hedef kilidi | kilit yalnız hedefi "tümü" ya da "personel" olan bakım duyurusunda; "veli" hedefli bakım yazmayı kilitlemez | dalga 5 planı (G115) |
| KK21 (yeni, EK2) | "İzinli" iki kavrama ad: kayıt durumu `on_leave` ve yoklama `excused` | kayıt durumu etiketi "Ara verdi" (enum değişmez, etiket eşlemesi); yoklamada "İzinli" kalır; pano paydası yoklama kümesiyle eşitlenir (G115) | dalga 2 planı |
| KK22 (yeni, EK3) | Platform paketindeki etkisiz üç özellik anahtarı (Veli Portalı, Excel Dışa Aktarma, Çok Şube) | kaldır (dürüst arayüz); uygulanması istenirse ayrı iş | dalga 5 planı |
| KK23 (yeni, EK6) | Veli Sözleşmesi girişinde ada sabit "'nın" eki (EK-2 kilitli metin) | adı eksiz yerleştiren cümle yapısı ya da ses uyumu yardımcısı; hukuk teyidi | dalga 3 planı |
| KK24 (yeni) | Ana ekrana kurulum (manifest), push bildirimi, bildirim tercihleri | ürün kararı; G113 dışı; şimdi önerilmiyor | ayrı karar |
| KK25 (yeni) | Öğretmenin dışa aktarma yetkisi (`/children`, `/classes/:id`, `/calendar`, `/staff`, `/transport`'ta menü açık) | mevcut davranış korunur ve rol × liste tablosuyla belgelenir (teknik-mimari §10); KVKK açısından daraltma kullanıcıya | dalga 2 planı |
| KK26 (yeni) | Kullanım ölçümü (hangi menü / ekran ne sıklıkla; ürün analitiği yok) | Hayır varsayılanı (KVKK + bağımlılık); K-G113-3 envantere dayanıyor, kullanım verisine değil — kayıt | ayrı karar |

## 3. Tasarım dili (kimlik aynen + düzen)

### 3.1 İlkeler (her ekran bunlara karşı denetlenir)

1. **Kimlik sabit, düzen net.** Renk, yazı, köşe, doku ve hareket dili bugünkü gibi; önem sırası yerleşimle kurulur.
2. **Kart yalnız gruplamak için.** Bölümler boşluk + başlıkla ayrılır; kart içinde kart yok.
3. **Yoğunluk işe göre.** Tablolar yoğun ve hizalı; pano tek bakışta "bugün"; formlar gruplu ve nefesli.
4. **Durum dili tek.** Satırda tek rozet; rozet bilgi taşır; kategori accent pill; kırmızı yalnız risk.
5. **Erişilebilirlik varsayılan.** Metin ≥ 4,5:1, bileşen sınırı ≥ 3:1, hedef ≥ 44 px, odak görünür.
6. **Tek vurgu.** Her ekranda en çok bir birincil düğme.
7. **Onay = etki özeti.** Geri alınamaz ya da başkasına görünen eylem etki özetli, eylemi adlandıran onayla (D22).
8. **Bilinmiyor ≠ yok.** Alınmamış bilgi "Bilgi alınmadı"dır; her blok kendi dört durumunu taşır (D23).
9. **Liste standardı.** Sıra, süzgeç ve seçim URL'de; canlı sayaç; sayfalama ya da tavan uyarısı (D25).
10. **Her rota adını söyler.** Sekme başlığı, odak ve hata sınırı kabukta (D24).

### 3.2 Token değişiklikleri (yalnız AA düzeltmeleri + iki ölçü)

Ölçümler WCAG göreli parlaklıkla (scratchpad `kontrast-hesap*.js`); kabul `apps/web/tests/kontrast.test.ts`'te
(§10). Değişmeyen tüm token'lar `app.css`'te olduğu gibi kalır.

| Token | Bugün | Öneri | Ölçüm | Not |
|---|---|---|---|---|
| `natural-sage` (açık) | #12A150 — beyaz etiketle 3,37; beyaz kartta metin 3,37 | **#0F8743** (aynı ton, `sidebar` ile özdeş; ×0,84 kanal ölçeklemesi — G30 K1-istisna (a) emsali) | beyaz etiket 4,60 · beyaz kartta metin 4,60 · nane zeminde metin 4,35 → nane üstünde metin `natural-accent` kullanır (D7) | birincil düğme (`Button primary`), `bg-natural-sage` 27 kullanım, `text-natural-sage` 28 kullanım; logo/`sage-light` aynen |
| `semantic-danger` (açık) | #D32F2F — `danger-bg` ile 4,35 | **#C62828** | `danger-bg` #FDECEA ile 4,92 · beyaz 5,62 · nane 5,31 | `danger-solid` da #C62828 (beyazla 5,62); koyu tema aynen |
| `class-2` (açık) | #B45309 — %10 kompozitte 4,39 | **#92400E** (G17 T33 değeri geri gelir) | beyaz 7,09 · %10 kompozit 6,08 | koyu #FCA95C aynen |
| `sidebar-item-active` | #586B4D — `sidebar` ile 1,26 (bileşen sınırı) | değer aynen; aktif öğe **sol 3 px `sidebar-foreground` çubuğu** + `aria-current` (bileşen sınırı 4,60) | — | `sidebar.tsx` `PortalNavItem`/`KategoriNavItem`; `kontrast.test.ts` "kayıt amaçlı 1,26" satırı çubuk kuralına bağlanır |
| giriş paneli altın yıl etiketi | `natural-gold` doğrudan `sidebar` üstünde 1,92 (metin) | gold etiket **koyu plaka** üstünde: `bg-natural-overlay/70` benzeri koyu zemin #0A3B20 ≈ 5,30 (dalga 5'te ölçülür) ya da etiket metni `natural-on-accent` | ≥ 4,5 hedef | `routes/auth/login.tsx` `MarkaPaneli`; dalga 1'de ölçülür (§9.1) |
| giriş paneli çip ZEMİNİ | metin zaten solid `text-sidebar-foreground`; 3,89 beyaz metnin `bg-sidebar-foreground/10` zemini üstündeki oran (inşaatçı H2 düzeltmesi) | zemin opak koyu plaka (`sidebar-item-active` benzeri) ya da `/10` kaldırılır | ≥ 4,5 | aynı dosya |
| **bileşim çiftleri (inşaatçı S5/H3)** — tema düğmesi | `theme-toggle.tsx` etiketi `bg-sidebar-foreground/10` üstünde 3,89 (üzerine gelince 3,58) | opak zemin | ≥ 4,5 | `components/layout/theme-toggle.tsx` |
| — kenar çubuğu profil kartı | ad `bg-sidebar-foreground/5` üstünde 4,23 | solid `sidebar-foreground` metin + zemin düzeltmesi | ≥ 4,5 | `sidebar.tsx` alt profil kartı |
| — giriş paneli "nasıl çalışır" kartı | metin 4,01 (`bg-sidebar-foreground/8`), adım numaraları 2,88 (`bg-natural-overlay/32` + `natural-gold`) | koyu opak plaka | ≥ 4,5 | `login.tsx` `MarkaPaneli` |
| — sage/10 çipleri | `bg-natural-sage/10` üstünde `text-natural-sage` yeni değerle 4,04 | çip metni `natural-accent` ya da zemin `natural-mint` + metin `sidebar` | ≥ 4,5 | `gelisim-sekmesi.tsx`, `ilac-sekmesi.tsx`, `tebligat-modal.tsx`; `text-natural-sage` İKON kullanımlarında 3,0 yeterli (WCAG 1.4.11) |
| **`spacing-icerik` (yeni)** | — | 1 320 px | — | `PageContainer` `max-w-icerik` |
| **`spacing-satir` (yeni)** | — | 44 px | — | `TABLO_HUCRE` yüksekliği (bugün `h-11` = 44 px; token adıyla sabitlenir) |
| **`spacing-diyalog-azami` (yeni)** | — | dalga 1 planı belirler (`100dvh − 2 × gutter` eşdeğeri; §12) | — | Dialog v2 azami yükseklik; 13 `max-h-[..vh]` yaması kalkar (C06) |
| `natural-on-accent` (koyu) — C05 | `.dark` override yok; koyuda kişinin kendi mesaj balonu beyaz #10B981 üstünde 2,54 (zaman damgası `/70` daha düşük) | koyuda balon birincil düğme kalıbını alır (`bg-natural-sage` koyu #34D399 + koyu metin) ya da `on-accent` koyu override | ≥ 4,5 | `sohbet-akisi.tsx`; dalga 1 ölçer |
| `RoleBadge` teacher (açık) — C05 | `bg-natural-accent/10 text-natural-accent` kenar çubuğu üstünde 1,18 (koyuda 7,15) | opak zemin (`bg-natural-mint` + `text-sidebar` benzeri; dalga 1 ölçer) | ≥ 4,5 | `role-badge.tsx` `ROLE_CLASSES.teacher` |
| veli Bugün başlığı — C05 | `portal-banner` "bugun" kipinde h1 `natural-text-strong` gradyan üstünde: açık 2,94–4,79, koyu 1,67–2,20; sage koyulaşınca açık uç 3,50 | banner dalga 4'te kalkar (D10); dalga 1'de sage ile AYNI koşuda geçici düzeltme (başlık düz zemin plakası ya da `natural-on-accent` + koyu plaka) | ≥ 4,5 | `portal-banner.tsx`; `kontrast.test.ts` iki tema |
| `::placeholder` — C05 | `opacity: 0.9` → 4,34 | `opacity: 1` + `text-natural-text-secondary` | ≥ 4,5 | `app.css` global kural |
| `natural-border` form kontrol sınırı — C04 / KK1 | açık 1,24 / nane 1,18 / koyu 1,20 (WCAG 1.4.11 eşiği 3,0) | **K-G113-9 KARAR:** yalnız form kontrolleri `natural-border-strong` (açık 3,66 / nane 3,46 / koyu 3,54); kart ve tablo ayraçları `natural-border` kalır; md.15 + D16 güncellenir | ≥ 3,0 | `input`, `textarea`, `select`, `date-picker` tetiği, boş `checkbox`/`radio`, kapalı `switch` izi; karar 2026-10-19 |
| `semantic-warning` ↔ `semantic-danger` (açık) — KK2 | #BF360C ↔ #C62828 parlaklık oranı 1,00 (eskiden 1,13) | palet aynen; ton ikonla ayrışır (D18) | — | `badge.tsx` ikon yuvası |

`theme-init.js` / `index.html` `theme-color` senkronu değişmez (`sidebar` #0F8743 aynen). `natural-sage` koyu değeri
(#34D399) değişmez. Kapanan AA-altı kalemler: birincil düğme 3,37 → 4,60; `text-natural-sage` 3,37 → 4,60; `danger-bg`
4,35 → 4,92; `class-2` 4,39 → 6,08; aktif menü sınırı çubukla; altın yıl 1,92 → ≥ 4,5; çip 3,89 → 4,60; (C05) koyu
mesaj balonu 2,54 → ≥ 4,5, Öğretmen rozeti 1,18 → ≥ 4,5, veli Bugün başlığı → ≥ 4,5 iki temada, placeholder 4,34 →
≥ 4,5; (KK1) kontrol sınırı 1,24 → 3,66; (inşaatçı S5) bileşim çiftleri — tema düğmesi 3,89, profil kartı 4,23, giriş
kartı 4,01 ve adım numaraları 2,88, sage/10 çipleri 4,04 → hepsi ≥ 4,5. Kayıt olarak kalan (D16): koyu
`sidebar-hover` 1,22 (yeni kayıt satırı); `natural-border` kart/tablo ayracı olarak (dekoratif); mevcut dekoratif kayıt
satırları aynen — `natural-cream`/`natural-surface` 1,00, `natural-hover`/`natural-surface` 1,08, `path-idle`,
`path-done`/`path-idle` (inşaatçı H4); `sidebar-item-active` 1,26 çubuk kuralına, koyu `natural-border` KK1'e bağlı.

### 3.3 Tipografi

Ölçek ve aileler aynen (`--text-caption` 12 / `body` 15 / `subtitle` 18 / `title` 24 / `display` 30; Inter gövde,
Nunito başlık ve büyük sayı — G93-A D2). **K-G113-10:** okunacak metin 15 px (form etiketi, tablo hücresi, uyarı
gövdesi, liste satırı); 12 px yalnız rozet, ipucu ve meta bilgide; dokunmatikte (`pointer: coarse`) alan ve seçim
kutusu yazısı 16 px — ölçeğin tek istisnası, §9.2'ye not. Yeni disiplin: rakam taşıyan her hücre/etiket `tabular-nums`; KPI değeri
`text-title sm:text-display` (`Stat` kalıbı aynen); açıklama metinleri `max-w-prose`.

### 3.4 Boşluk, köşe, gölge, yoğunluk

- Boşluk ritmi §9.2 sözleşmesi aynen (`gap-6` / `gap-4` / `gap-2`); sayfa dolgusu `p-4 md:p-6` aynen; içerik azami
  genişliği `max-w-icerik` (1 320 px).
- Köşe/gölge aynen (`rounded-2xl` kart, `rounded-xl` düğme, `shadow-card`, hover-lift yalnız `interactive`).
- Tablo: satır `h-11` (44 px), dokunmatikte 48; başlık hücresi 40 px, yapışkan (`sticky top-0`) — `VeriTablosu`
  `Card overflow-x-auto` sarmalayıcısında yapışkan başlık için `max-h` + `overflow-y-auto` gerekir; dalga 1 planı
  ölçer (yapışkan başlık yalnız sayfa kaydırmasında çalışmıyorsa kaldırılır — kabul ölçütü değil, iyileştirme).
- Liste satırı (`DikkatGerektirenler` vb.) 9/16 px dolgu, ayraç `border-natural-border-subtle`, kart içinde kutu yok.

### 3.5 Hareket, doku, koyu tema

Aynen (`animate-fadeIn`, hover-lift, `marka-doku-yan`, `filiz-yan`, tören keyframe'leri; `.dark` bloğu). Yeni
bileşenler mevcut token/utility'lerle yazılır; `dark:` yasağı aynen.

### 3.6 Erişilebilirlik kapıları

- `kontrast.test.ts`: §3.2 çiftleri sayısal kapı; K1 gevşetmeleri (4,3 eşikleri) kalkar; "kayıt amaçlı" yalnız D16'nın
  dekoratif kalemi (`sidebar-hover`) ve mevcut dekoratif satırlar (H4); C05 dört kalem, KK1 sınırı ve bileşim çiftleri
  kapı. **Bileşim çiftleri (inşaatçı S5):** `kontrast.test.ts`'e mevcut `karisim` yardımcısıyla "bileşim çiftleri"
  bölümü (yarı saydam zemin + metin); `design-guard`'a iki desen yasağı — aynı öğede `text-sidebar-foreground` ile
  `bg-sidebar-foreground/N`, `text-natural-sage` ile `bg-natural-sage/N`; `axe` bağımlılığı AÇILMAZ.
- Dokunma hedefi ≥ 44 px (`pointer-coarse`), odak halkası kanonik dize, `aria-current`, `role="tablist"` aynen; yeni
  `SatirMenusu` tetiği `aria-label` = "{ad} için eylemler".
- `ui:tara`: taşma 0, h1 = 1, 12 px altı yazı 0 (kapı); yeni ölçüm: liste satır yüksekliği medyanı (Fable aracı,
  `satir-olc.mjs` oturum-yerel Fable aracıdır; dalga 1'de Sonnet `apps/web/scripts/satir-olc.mjs` olarak YENİDEN yazar —
  proje kodu, inşaatçı S7).

## 4. Kabuk

### 4.1 Menü

Görünüm aynen (yeşil zemin + doku, büyük harf kategori başlıkları, açılır-kapanır kategoriler ve `localStorage`
kalıcılığı, alt profil kartı + tema düğmesi + telif bloğu, geliştirme bağlantısı). Değişen: **öğe kataloğu ve
ağaçlar** (§5); aktif öğeye sol çubuk (§3.2); sayaç rozetleri (`SidebarBadge`) yalnız EYLEM bekleyen öğelerde — Yoklama
(bekleyen mazeret + onay bekleyen uyarı), Aidatlar (bekleyen dekont), Kayıt ve Kura (yeni ön kayıt), Öğretmen Odası
(okunmamış mesaj), veli Günlük Akış (okunmamış bülten); süregelen sayılar (eksik evrak, geciken fatura) menüde
GÖSTERİLMEZ (D17; alarm yorgunluğu zilden menüye taşınmaz — inşaatçı S9). Kaynak `get_pending_counts` (yeni RPC yok).
**Yeni yetenek (inşaatçı H10):** `KategoriNavItem` bugün rozet almıyor (yöneticinin `/attendance/alerts` rozeti
hesaplanıp hiç çizilmiyor); dalga 1'de kategori öğesine rozet prop'u eklenir, tek ton (mevcut kırmızı).

### 4.2 Üst çubuk

Aynen (G101 çerçeveli düğmeler, "+ Yeni" rol bazlı, yardım `?`, zil, profil, Sabah/Öğle sayaçları, kampüs seçici,
şeritler). K-G113-7.

### 4.3 Sayfa başlığı (`PageHeader`)

`h1` + açıklama + eylemler (en çok bir `primary`; "Dışa aktar" ve ikincil eylemler `secondary`) aynen; **yeni yuva:**
`sekmeler` (rota alt gezinmesi — `SayfaSekmeleri`, alt çizgi dili, `NavLink` + `aria-current`; `SayfaSeridi`
settings'ten `components/ui`'ye genelleştirilir) ve `baglam` (çipler: dönem, kampüs, tarih — yalnız yoklama; pano başlığı sayaç taşımaz, Sabah/Öğle üst çubukta —
inşaatçı H6).

### 4.4 Mobil kabuk

Aynen + öğretmen alt gezinmesi (Yoklama · Rapor · Mesajlar · Sınıfım · Menü; 768 px altı, `role === 'teacher'`; aynı
`AltGezinme` bileşeni, rol bazlı durak dizisi `features/teacher-portal/rotalar.ts`'ten — dalga 4).

### 4.5 Platform kabuğu

Aynen; dalga 5'te yalnız ekran kalıpları.

## 5. Bilgi mimarisi (K-G113-3)

Adresler değişmez; alt sayfalar hedef sayfanın sekmesi olur (rota alt gezinmesi, alt çizgi dili — §9.4 md.13);
H1 = grup adı (G55 KARAR-018 emsali), sekme adı `h2`; `nav-items.ts` öğe kataloğu ve `nav-items-ozet.test.ts`
güncellenir; `hizli-eylemler-katalog.ts` hedefleri aynen; komut kutusu "Sayfalar" bölümü sekme hedeflerini de listeler
(`tumOgeleriDuzlestir` + yeni sekme kataloğu).

### 5.1 Kurucu / yönetici — bugün 32, öneri 21

| Grup | Öğe (H1) | Sekmeler (h2) → adres | Bugünkü karşılığı |
|---|---|---|---|
| üst | Genel Durum | — | aynı |
| ÖĞRENCİ TAKİBİ | Yoklama | Bugün `/attendance` · Geçmiş `/attendance/history` (owner/admin) · Devamsızlık uyarıları `/attendance/alerts` (owner/admin) | 3 öğe → 1 |
| | Günlük Rapor | — | aynı |
| | Öğrenciler | — (`/children/import` başlık eylemi aynen) | aynı |
| | Veliler | Veliler · Diğer kişiler (mevcut) | aynı |
| | Sınıflar | — | aynı |
| | Sağlık | — | aynı |
| | Evrak | — | aynı |
| İLETİŞİM | Mesajlar | — | aynı |
| | Günlük Akış | — (`/portal/teacher?sekme=gunluk-akis` aynen) | aynı |
| | Duyurular | Pano · Oluştur · İncele · Analitik · Toplu İletişim (Yakında — G98 kararıyla kalır) (mevcut `SekmeCubugu`) | aynı |
| | Takvim | — | aynı |
| MUHASEBE | Aidatlar | Faturalar `/fees` · Planlar `/fees/plans` · Dekont onayları `/fees/receipts` · Hatırlatmalar `/reminders/manual` (`/reminders/rules` yönlendirmesi aynen) | 4 öğe → 1 |
| | Gelir-Gider | — | aynı |
| PERSONEL & SERVİS | Personel | Personel `/staff` · İzinler `/leave` | 2 öğe → 1 |
| | Öğretmen Odası | 7 sekme (mevcut) | aynı |
| | Servis | Şoförler · Güzergahlar (mevcut; varsayılan Güzergahlar KALIR — G100) | aynı |
| KAYIT | Kayıt ve Kura | Başvurular `/lottery/applications` · Ön kayıt `/lottery/prereg` · Kura `/lottery/draw` · Sonuçlar `/lottery/results` · Şube dağıtımı `/branches` | 4 öğe → 1 |
| OKUL YÖNETİMİ | Ayarlar | 5 grup (mevcut hub) | aynı |
| RAPORLAR | Raporlar | Analitik `/reports/analytics` · Öğretmen özeti `/ozet/ogretmen` · Veli özeti `/ozet/veli` | 3 öğe → 1 |
| üst | Yardım Merkezi | 3 sekme (mevcut) | aynı |

Sekme kapısı rolün iznine göre süzülür (ör. Devamsızlık uyarıları öğretmende görünmez — G98 Analitik emsali); sekmeli
sayfalarda alt rota ayrı sayfa (lazy chunk) olarak kalır, sekme satırı yalnız gezinme. "Kayıt ve Kura" grubu, dönem
kilidi ve `lottery` paket bayrağı davranışı aynen (menü öğesi görünür, paket kapalıysa hedef ekran boş durum — G111 D10).

Kategori yapısı (K-G113-11, KARAR 2026-10-19): tek öğeli KAYIT, OKUL YÖNETİMİ ve RAPORLAR kategorileri
**YÖNETİM** altında birleşir (Kayıt ve Kura · Raporlar · Ayarlar); 7 kategori → 5 (ÖĞRENCİ TAKİBİ · İLETİŞİM ·
MUHASEBE · PERSONEL & SERVİS · YÖNETİM). Sekme kataloğu yalnız rol izniyle süzülür (paket kapısı menüye girmez — G111 D10, inşaatçı S2); menü öğesi rolün
erişebildiği ilk sekmeye açılır; tek sekmeli rolde sekme satırı çizilmez (D19). `/reminders/rules` G15'ten beri
`/reminders/manual`'a yönlendirmedir (Yakında sayfası kullanıcı onayıyla silindi; `docs/route-redirects.md`); sekme
EKLENMEZ, yönlendirme kalır (inşaatçı S6/H1; teknik-mimari §9.7 ve §11.1 #25c'deki "KALICI Yakında" ifadeleri dalga 1
belge işinde düzeltilir). Komut kutusu "Sayfalar" bölümü sekme
hedeflerini, ayar sayfalarını ve Yardım konularını da indeksler; her menü öğesinin ikonu tekil (lucide, yeni
bağımlılık yok).

### 5.2 Öğretmen — bugün 19, öneri 16

Genel Durum · Öğretmen Odası · Yardım Merkezi | Yoklama · Günlük Rapor · Öğrenciler · Sınıflar · Sağlık · Evrak |
Mesajlar (→ `?sekme=mesajlar`) · Galeri (→ `?sekme=galeri`) · Günlük Akış · Duyurular · Takvim | Personel (İzinler · Personel; öğe
`/leave`'e açılır — D19/KK7) · Servis. İlaç Takibi ve Gelişim Öğretmen Odası sekmesi olarak kalır (menü öğesi düşer; `?sekme=` aynen).

### 5.3 Muhasebe — bugün 8, öneri 5

Genel Durum · Yardım Merkezi | Aidatlar (Faturalar · Planlar · Dekont onayları · Hatırlatmalar) · Gelir-Gider |
Öğrenciler.

### 5.4 Veli — 13 sayfa aynen

Alt çubuk 5 durak (G93-F `ALT_GEZINME_SLUGLARI`) aynen; menünün 13 adresi ve etiketi aynen, üç başlık altında
gruplanır (D20/KK8: Çocuğum · Okul · İşlemler) — dalga 4.

## 6. Ekran kalıpları

Her kalıp için dalga planında **durum tablosu** (satır = durum, sütun = görsel öğe) yazılır (hafıza
`durum-tablosu-gorsel-oge-matrisi`); burada yalnız iskelet.

### 6.1 Pano (dört rol, D10)

| Blok | Kurucu / yönetici | Öğretmen | Muhasebe |
|---|---|---|---|
| Başlık satırı | "Genel Durum" + "Pazartesi, 19 Ekim 2026 · 4 sınıf, 27 aktif öğrenci" + "Rapor Yaz" (Sabah/Öğle sayaçları yalnız üst çubukta — K-G113-7; inşaatçı H6) | aynı + sınıfları | aynı, sayaç yok |
| KPI şeridi | Bugün gelen (N/M + çubuk + kırılım) · Geciken fatura (N + ₺) · Bekleyen işler (N + kırılım) · Eksik evrakı olan öğrenci (N/M + uyum çubuğu) | Yoklama (işaretlenen/N) · Bugünkü rapor (N/M) · Bekleyen mazeret · Eksik evrak | Geciken (N + ₺) · Bu ay tahsilat (₺ + plan %) · Bekleyen (N + ₺) · Bekleyen dekont |
| Sol sütun | Dikkat gerektirenler (satırda alt bilgi: hangi sınıflar/kimler) · Bugün ve yakında (yoklama durumu, etkinlikler, raporsuz sınıflar) | Dikkat (2 satır) · Bugün (sınıfların yoklama/rapor durumu) | Geciken faturalar (ilk 5, ₺) · Bekleyen dekontlar |
| Sağ sütun | Sınıflar bugün (sınıf başına ilerleme + öğretmen) · Bu ay tahsilat (₺, plan, gecikmiş, dekont) | Sınıfım bugün · Hızlı eylemler | Tahsilat özeti (12 ay) |
| Alt sıra | Gelir ve gider 12 ay (ölçekli çubuk grafik, eksen) ‖ Son duyurular | Son duyurular | Gider kategori kırılımı ‖ Son duyurular |

Kaldırılanlar: `RolBanner` (2 tüketici), bağımsız `Stat` kartları, boşken "Tümünü Gör", `HizliBaglantilar` (muhasebe;
"+ Yeni" karşılıyor), sabit `GununAkisi` dilimleri (D26). **Rol blokları (inşaatçı S13):** kurucu ve yönetici aynı
iskelet ve aynı bloklar (fark yalnız izinden); `KuraDurumuSeridi` + `KuraHazirlikChecklist` dönem açıkken "Bugün ve
yakında" satırı; `GorevlerChecklist` Dikkat listesine; `ServisSeridi` ajandaya; `KampusKirilimi` "Sınıflar bugün"ün
kampüs kırılımına; abonelik şeridi başlığın altına; `GelirGiderMiniGrafik` alt sıra grafiğine. Silinecek bileşen
dosyaları dalga 2 planında listelenir ve kullanıcı onayı alınır (CLAUDE.md "silmeden önce sor"); bugünkü 12 `useQuery`
ve 1 sn bütçesi plan ölçümüyle korunur. Sayılar aynı sorgulardan
(`v_dashboard_stats`, `get_pending_counts`, `get_finance_summary`, duyurular, etkinlikler).

### 6.2 Liste ekranı

Başlık (+ en çok bir `primary`, "Dışa aktar" menüsü) → sekme satırı (varsa, §5) → KPI şeridi (yalnız özet taşıyan
ekranlar: Aidatlar, Evrak, Sağlık, Başvurular, Takvim) → **araç çubuğu** (`AracCubugu`: arama, 2–4 süzgeç, çip
süzgeçleri, sağda sayaç "81 kayıt · 12 gösteriliyor"; mobilde süzgeçler `Sheet`) → `VeriTablosu` (sıralanabilir
başlık `aria-sort`, sağa yaslı rakamlar, satırda tek rozet + `SatirMenusu`) → alt bilgi (mevcut "Daha fazla yükle" ya
da sayfalama). Boş durum: süzgeçsiz "Henüz … yok" + birincil eylem; süzgeçli "Süzgece uyan kayıt yok" + "Süzgeci
temizle" (G109 K-G109-10). Mobil kart: avatar/ad + 2 alan + rozet + "···".

Ekran özel kurallar: Öğrenciler — "Fotoğraf Rızası" sütunu ikon + süzgeç ("Rızası olmayanlar"), telefon maskesi
aynen (KVKK). Aidatlar — "Kalan" sütunu, durum rozeti gecikme gününü taşır, satır eylemleri menüde (Tahsilat gir ·
Kalemleri düzenle · Makbuz · Resmî yazı · İptal). Başvurular — Veli sütunu ad + telefon tek satır, eylemler menüde
(Düzenle · Aile grubu · Sınıf talepleri · Geri çek). Evrak — satır düğmesi menüye, hızlı raporlama araçları
"Dışa aktar" menüsüne taşınmaz (K-G109-4 kart içi düğmeler korunur) ama tek satıra iner. Sağlık — boş hücreler "—",
yer tutucu cümleler kalkar; rıza sütunu ikon.

### 6.3 Form ekranı

Tek sütun, azami 640 px; `FormBolumu` (başlık + açıklama + alanlar); geniş ekranda kısa alanlar iki sütun; yardım
metni alanın altında; hata satır içi `role="alert"` (mevcut); `KaydetCubugu` ("Kaydet" `primary` + "Vazgeç" `ghost` +
kaydedilmemiş değişiklik notu) uzun formlarda alt kenara yapışık; oto-taslak (§10.4) aynen.

### 6.4 Detay ekranı

Başlık kartı (avatar/ad/alt bilgi + durum rozeti + eylemler) → sekme satırı (mevcut Radix `Tabs`, kart içi segment —
§9.4 md.13) → sekme içeriği; künye alanları `BilgiSatiri` (iki sütun), boş değer "—".

### 6.5 Sihirbaz · 6.6 Ayarlar · 6.7 Veli ve öğretmen · 6.8 Kamu ve giriş · 6.9 Platform

- Sihirbaz: `AdimPatikasi` aynen; adım gövdesi 6.3; alt çubuk yapışkan.
- Ayarlar: D13 iki katman; `SettingsShell` görünümü değişir, rotalar aynen.
- Veli "Bugün": banner kalkar → çocuk seçici başlığın altında yapışkan satır; ilk kart bugünkü durum; "Yapılacaklar" (izin formu, geciken
  aidat, bekleyen onay — doğrudan eylem); günlük akış özeti; son 10 gün yoklama şeridi; son duyuru. Kişisel karşılama
  h1 istisnası (§9.4 md.11) → h1 "Bugün", karşılama alt başlık. Alt sayfalar: kompakt başlık aynen.
- Öğretmen yoklaması: D11; Öğretmen Odası sekme çubuğu aynen (`SekmeCubugu` dolu hap — kimlik); mesajlar mobilde tek
  panel aynen.
- Giriş paneli: §3.2 iki AA düzeltmesi; kura töreni/kamu sayfaları: yalnız 6.2/6.4 kalıpları (liste yoğunluğu).
- Platform: `AdminShell` aynen; 13 ekran 6.2/6.4 kalıpları; `AdminTablo` → `VeriTablosu` sözleşmesi aynen.

## 7. Bileşen kiti değişiklikleri (`components/ui`)

| Bileşen | Değişiklik |
|---|---|
| **`KpiSeridi` + `KpiHucre` (yeni)** | 2–4 hücreli tek kart (`rounded-2xl`, `border-natural-border-subtle`, `shadow-card`), hücreler `divide-x`; hücre: etiket (`text-caption text-natural-text-secondary`), değer (`Stat` kalıbı: `font-display text-title sm:text-display font-bold tabular-nums`, tone), alt bilgi, isteğe bağlı `IlerlemeCubugu`/`StatDelta`; mobilde 2×2. `Stat` API'si korunur (showcase + 59 tüketici kademeli taşınır; `Stat` tek başına kart olarak yalnız KPI şeridi gerekmeyen yerlerde kalır) |
| **`AracCubugu` (yeni)** | arama `Input` + süzgeç `Select`'ler + çip süzgeçleri (`Button secondary sm` / `aria-pressed`) + sağda sayaç; mobilde "Süzgeçler" `Sheet` tetiği; §10.2 URL param kuralı aynen (bileşen durum taşımaz) |
| **`SatirMenusu` (yeni)** | `DropdownMenu` sarmalayıcı; tetik `Button secondary size="sm"` ikon (`MoreHorizontal`), 44 px dokunmatik; `aria-label` sözleşmesi; `yikici` öğeler `dangerSecondary` metin tonu |
| **`SayfaSekmeleri` (yeni, `SayfaSeridi` genelleştirmesi)** | rota alt gezinmesi: `NavLink` + alt çizgi + `aria-current="page"`; taşmada yatay kaydırma; `settings/components/sayfa-seridi.tsx` bunu sarar |
| `PageHeader` | `sekmeler` ve `baglam` yuvaları (isteğe bağlı prop'lar; mevcut kullanımlar etkilenmez) |
| `VeriTablosu` | `TABLO_HUCRE` `h-11` → `h-satir` (token), `thead` yapışkan (ölçülerek), `hizala="sag"` aynen; kart modu aynen |
| **`FormBolumu`, `KaydetCubugu` (yeni)** | §6.3 |
| `AttendanceToggle` | `kompakt` varyantı (§6.7) |
| `AltGezinme` | rol bazlı durak dizisi prop'u (veli aynen, öğretmen yeni) |
| **Dialog v2 + Sheet boyut sözleşmesi** | azami yükseklik token'ı (`spacing-diyalog-azami`), `DialogBody` kayar, başlık ve altlık sabit; < 640 px'te alt sayfa davranışı (§12); `Sheet` sm/md/lg; 13 dosyadaki `max-h-[..vh]` yamaları aynı koşuda kalkar (C06) — dalga 1 |
| **DatePicker v2** | ay/yıl açılır başlık (`captionLayout`), "gg.aa.yyyy" yazarak giriş, bağlama göre `startMonth`/`endMonth` (doğum tarihinde gelecek kapalı), placeholder `UI_METIN`'den; yerel `type="date"` kullanımları (6 dosya, `kura-takip.tsx` dahil) buna geçer (C07, Y6); `TarihAraligiSecici` (izin) ve gün gezgini ("‹ Dün · Bugün ›") — dalga 1; tüketiciler 3/4/5 |
| **`ParaGirisi` / `SayiGirisi`** | G114'ün tr-TR ayrıştırıcısını sarar (`inputMode`, ₺ eki, Türkçe hata); `TelefonGirisi` (TR maske) dalga 3 — dalga 1 |
| **`ErrorState`, `KapiEkrani`** | danger ikon + "Tekrar dene" + destek kodu (tek metin); rol bilen kapı ekranı (eylem + iletişim) — C23, C28; dalga 1 / 5 |
| **`IconButton`** | `aria-label` + ipucu tek bileşende; `SatirMenusu` tetiği bunu kullanır — dalga 1 |
| **`CheckboxSatiri` / `SwitchSatiri`** | etiket sağda, tüm satır tıklanır, 44 px, açıklama satırı; hukuki onaylarda kart vurgusu — dalga 3 / 5 |
| **`TopluEylemCubugu`, `DetayPaneli`** | satır seçimi + yapışkan eylem çubuğu (`useSatirSecimi` okul tarafına genelleştirilir); satırdan sağa açılan `Sheet` önizleme (Sağlık, Evrak, Başvuru, Fatura, Personel) — dalga 2 |
| **Grafik sarmalayıcısı** | token'lı eksen/ızgara, kısa Türkçe ay, ölçekli Y ("₺180 B"), doğrudan etiket, "Tablo olarak göster"; lazy recharts chunk'ında (C26) — dalga 2 |
| **`AyTakvimi`, `Lightbox`, `Dropzone`** | takvim ay görünümü + veli devamsızlık takvimi (date-fns); galeri/bülten ortak görüntüleyici; `FileTrigger` sarmalayıcısı (içe aktarma, galeri, dekont) — dalga 2 / 3 / 4 |
| **`Combobox` (aramalı seçici)** | Popover + Input, bağımlılıksız; sınıfa öğrenci atama, okul seçici — dalga 3 |
| **`AuthShell` / `PublicKabuk` / `AdminSayfa`** | kopya kabukların tek tanımı + rota başına `document.title` + breadcrumb (C28) — dalga 5 |
| **`useDocumentTitle`, kök `errorElement`** | D24 — dalga 1 |
| `SekmeCubugu` | yalnız `min-h-11` (44 px dokunmatik); görünüm aynen (C25) |
| `Input` / `Textarea` / `Select` / `Checkbox` / `RadioGroup` / `Switch` / `Label` | yalnız sınır token'ı (KK1) ve `Label` 15 px (KK4); görünüm aynen |
| `EmptyState` | tonlu ikon varyantı (isteğe bağlı prop); mevcut kullanım aynen |
| `Badge` | 5 ton aynen; `danger`/`warning` tonlarına ikon yuvası (D18) |
| `Button`, `Card`, `Tabs`, `Skeleton`, `Toast` | **değişmez** (K-G113-1) |
| Showcase | yeni bileşenler için bölümler ("Düzen bileşenleri (G113)"); token dökümü üç değer değişikliğiyle (parite bekçisi) |

## 8. Yapılmayacaklar / değişmeyecekler

Görsel kimlik (palet, doku, yazı, köşe, hareket) K-G113-1 ile sabit; Yön A/B yeniden önerilmez · rota adresleri · veri
modeli, RLS, RPC, Edge Function · `messages.ts` anlamları (yalnız yeni menü/sekme/grup etiketleri) · Radix + cva +
forwardRef · Badge 5 tone · `dark:` yasağı · yeni npm bağımlılığı · bundle 260 KB · G100 Servis varsayılanı ·
`/reminders/rules` → Hatırlatmalar yönlendirmesi (G15; Yakında sayfası yok) · aidat kartı Eylül–Ağustos · QR kiosk · Gemma dışı AI · üst çubuk düğmeleri (G101) ·
e2e locator kuralı · yoruma satır numarası yazmama (G107) · G64 K3 "hepsi ya hiç" içe aktarma (C19) · Duyurular
"Toplu İletişim (Yakında)" sekmesi (G98) · veri modeli / RLS / RPC / Edge Function DAVRANIŞI (yalnız G114 ve
G115'te, ayrı planla). **İstisna (inşaatçı S3/H8):** Edge Function İÇERİK dosyaları — `supabase/functions/help-center/icerik/*`
adım metinleri ve `supabase/functions/trial-emails/sablon.ts` + `emails/*.html` şablon rengi — dalga 1'de değişir;
kart kabulüne Deno denetimi (`npx -y deno@2.9.6 check`), e2e öncesi edge runtime yeniden başlatma (hafıza
`edge-runtime-onbellek`) ve yardım / e-posta parite bekçileri yazılır; canlı Auth şablonu kopyası 🔒 kullanıcı adımı.

## 9. Program

**Sıra:** G114 (acil kusurlar, §2.3.5; K-G113-8) → kanıt boşluğu turu (§9.0; Fable aracı, kod yok) → G113 dalga 1 → 2 →
3 → 4 → 5. G115 kalemleri dalga planlarında
"önce/sonra" olarak yerleştirilir; dalga kartı işlev değişikliği yapmaz.

Her dalga: `writing-plans` planı (görev başına kabul ölçütü, taban ölçümleri, satır sonu beyanı, bekçi listesi,
etkilenen test/e2e grep listesi — G93 B-2 dersi) → `fable-opus-sonnet` koşuları (bir koşu ≈ 2 kart; dosya ayrıklığı)
→ Fable kapısı: `tsc`, tam `vitest`, `build`, `lint`, `check:bundle`, `ui:tara` (iki tema × 375/768/1280), e2e tam
kapı (`db reset → test db → e2e`) UI değişen her dalgada, görsel tur (iki tema, her durum) → yerel commit. Bir dalga
kabul edilmeden sonraki başlamaz. Push toplu-push politikasına tabi. Kapanışta `docs/audit/113-<dalga>.md`.

### 9.0 Kanıt boşluğu turu (Fable aracı, kod yok; dalga 1 planından önce)

Eksiklik eleştirisinin (§2.3.4) gösterdiği boşluklar kapatılır; çıktı
`docs/superpowers/specs/2026-10-19-g113-envanter/P16-kanit-turu.md` + görüntüler (scratchpad). Kapsam: (1) Yönetici
(admin) rolüyle tam tarama, iki tema; (2) platform paneli taraması (TOTP'li yerel platform girişi — hafıza
`yerel-platform-girisi-gorsel-dogrulama`); (3) boş okul yolculuğu (`/register` → Mailpit doğrulama → `/onboarding` →
boş pano → ilk sınıf / öğrenci / veli daveti); (4) iki kampüslü okul tohumu + personel ekleme ve başvuru denemesi
(C15 canlı doğrulama); (5) dört durum matrisi — yükleniyor / hata / yetkisiz (Playwright rota kesme) 12 ekranda;
(6) kabuk açılır yüzeyleri (zil paneli, "+ Yeni", komut kutusu, mobil çekmece, üç şerit); (7) öğretmen oturumuyla
yazma formları (ilaç, gelişim, galeri, mesaj); (8) dolu veli sayfaları (galeri, servis, sağlık, gelişim, mesajlar
tohumu) ve dolu kura / ön kayıt / dekont kuyruğu / yoklama geçmişi; (9) öğrenci detayı 7 sekme + diyaloglar; (10)
print emülasyonu 10 çıktı; (11) üretim derlemesi (`vite preview`) ölçümleri + 320 px + %200 yakınlaştırma + yatay
tablet 1024×768; (12) büyük tohum (300 öğrenci, 1 000 fatura, 120 mesajlı konuşma, 50 duyuru) 6 liste ekranı;
(13) paket kapalı okul (`fees` / `lottery` kapalı); (14) destek oturumu kipi. Sonuç dalga 1 ve 2 planlarına taban
ve "doğrulanacak" işaretleri olarak girer; yalnız koddan çıkarılmış bulgular burada görüntüyle teyit edilir ya da
düşer.

**Durum (2026-10-21):** tur yapıldı — `2026-10-19-g113-envanter/P16-kanit-turu.md` (14 maddenin 8'i kapandı, 6'sı
kısmen; 2 777 görüntü, 24 PDF, 1 629 ölçüm; 114 belge iddiası: teyit 59 · kısmen 41 · düşen 6 · ölçülemedi 8; 65 yeni
bulgu KT-01…65, 30 belge düzeltmesi P16 §6, dalga 1 planı yamaları P16 §7, kullanıcı kararları P16 §9). Bu belgedeki
ilgili cümleler P16 §6'ya göre ayrı bir belge commit'inde düzeltilir; o güne dek çelişen yerlerde P16 §6 geçerlidir.
Kalan boşluklar "Kanıt turu 2" olarak dalga 2–5 planlarından önce kapatılır (P16 §8 son satır, §10).

### 9.1 Dalga 1 — Temel: AA, ortak bileşenler, menü yapısı, kabuk altyapısı, bekçiler (4–6 koşu)

**Kapsam.** `app.css` (üç AA değeri + C05 kalemleri + KK1 sınır + `spacing-icerik`/`spacing-satir`/diyalog azami
yükseklik token'ı) · `components/ui` değişen: `input`, `textarea`, `select`, `checkbox`, `radio-group`, `switch`
(sınır — K-G113-9), `date-picker` (v2), `dialog`, `sheet` (v2), `sekme-cubugu` (`min-h-11`), `role-badge` (opak zemin),
`veri-tablosu` (v2), `page-header` (yuvalar), `empty-state` (ikon varyantı), `attendance-toggle` (erişilebilir ad
tipte zorunlu), `adim-patikasi`, `badge` (ikon yuvası — D18), `label` (K-G113-10), `messages.ts` (`UI_METIN`) ·
`components/ui` yeni: `kpi-seridi`, `arac-cubugu`, `satir-menusu` + `icon-button`, `sayfa-sekmeleri`, `form-bolumu`,
`kaydet-cubugu`, `error-state`, `para-girisi`/`sayi-girisi` (G114 ayrıştırıcısını sarar) · `components/layout`:
`sidebar` (aktif çubuk + `aria-current`), `nav-items` (21 / 16 / 5 / 13; K-G113-11 "YÖNETİM"; D19), `nav-aktiflik`,
`komut-kutusu-mantik` (sekme kataloğu + ayar sayfaları), `notification-bell` (D17 tanımı + yükleniyor/hata), `page-
container` (`max-w-icerik` + `useDocumentTitle`) · `routes/router.tsx` (kök `errorElement`, tembel modül hatasında bir
kez yenileme) · `routes/auth/login.tsx` (altın yıl etiketi, çip) · `portal-banner.tsx` (h1 rengi — sage ile aynı
koşu) · `sohbet-akisi.tsx` (koyu balon) · `packages/shared/src/turkish-search.ts` `trIcerir` + 4 çağrı yeri · sekme
satırı alan beş grup sayfasının başlığı (H1 = grup adı): Yoklama (`attendance/index`, `history`, `alerts`), Aidatlar
(`fees/index`, `plans`, `receipts`, `reminders/manual`; `/reminders/rules` yönlendirmesi aynen — sekme yok, inşaatçı
S6), Personel (`staff` + `leave`), Kayıt ve Kura
(`lottery/*` + `branches`), Raporlar (`reports/analytics` + `ozet/*`) · Duyurular'daki "Toplu İletişim (Yakında)"
sekmesi G98 kararıyla kalır (§5.1'e eklendi) · `routes/dev/showcase` yeni bölümler · `tests/**` bekçileri (§10) ·
**ölçüm altyapısı kartı (Sonnet; inşaatçı S7):** `ui-tarama.mjs`'e `--tema=acik|koyu` + 320 px; yeni
`apps/web/scripts/satir-olc.mjs` (main içindeki `tbody tr` ve `role=listitem` yükseklik medyanı; sabit rota listesi;
yönetici; 1280); zengin demo tohumu Fable aracı olarak `.claude/araclar/zengin-tohum.sql` (kampüs alt sorguyla) ·
teknik-mimari §9.2, §9.3, §9.4 (md.8, md.13, md.14, md.15), §9.7, §10.3, §11.1, §19 ·
**Eksiklik ekleri:** `supabase/functions/help-center/icerik/*` adım metinleri ve `YolTarifi` (EK1) + yeni bekçi;
`ScrollRestoration` + tek `FullPageLoading` (EK4, D24); `@media (forced-colors: active)` (D28); `emails/*.html` +
`supabase/functions/trial-emails/sablon.ts` düğme rengi (EK5; parite bekçisi); yedek yazı tipi metriği + `check:bundle`
bilgi satırı (EK7); 18 eski yol yönlendirmesi testi; `Label` 15 px ve dokunmatikte alan yazısı 16 px (K-G113-10).

**Koşu sırası.** (1a) token'lar + AA + kontrast kapısı (+ banner/balon/rozet/placeholder aynı koşuda) · (1b) temel
bileşenler (Dialog v2 + 13 yama temizliği, DatePicker v2, VeriTablosu v2, SekmeCubugu, AttendanceToggle tipi) · (1c)
düzen bileşenleri + showcase + `UI_METIN` taşıması · (1d) bilgi mimarisi (ağaçlar, sekme kataloğu, beş grup sayfası
başlığı, komut kutusu) · (1e) kabuk altyapısı (`errorElement`, `useDocumentTitle`, zil D17, `trIcerir`) · (1f)
bekçiler + belge. Her koşuda en çok iki kart; dosyalar koşular arasında çakışmaz.

**Kabul.** `kontrast.test.ts`: beyaz/`natural-sage` ≥ 4,5 (4,60); `danger`/`danger-bg` ≥ 4,5 (4,92); `class-2`
kompozit ≥ 4,5 (6,08); K-G113-9 kontrol sınırı beyazda ve nanede ≥ 3,0; koyuda kendi balon metni, kenar çubuğu Öğretmen
rozeti, placeholder ve iki temada veli Bugün başlığı ≥ 4,5; "≥ 4,3" gevşetmesi 0 · `design-guard`: metin olarak
`text-natural-sage` 0 (gerekçeli beyaz kart istisnası dışında); `ui/*.tsx` Türkçe dize 0; md.14 izin listesi dışında
`uppercase`/`tracking-widest` 0; `messages.ts` büyük harf etiket 0 · `nav-items-ozet`: 21 / 16 / 5 / 13; menüden düşen 13 öğenin başlığı (Yoklama Geçmişi, Devamsızlık Uyarıları, Hatırlatmalar, Aidat Planları,
Dekont Onayları, İzinler, Başvurular, Kura, Ön Kayıt, Şube Dağıtımı, Analitik, Öğretmen Özeti, Veli Özeti) + yeni "Kura
Sonuçları" sekmesi komut kutusu "Sayfalar"da bulunur (inşaatçı H12: 32 − 13 + 2 = 21); `/lottery/results` açıkken "Kayıt ve Kura" aktif · 375×667 ve
768×1024'te "Belge Ekle", 20 öğrencili "Fatura Üret" ve şoför formu diyaloglarının başlığı ve birincil düğmesi
görünür alanda (YENİ e2e spec `diyalog-boyut.spec.ts`; 20 satırlık durum spec içinde fikstürle; Sonnet'e koşma izni
kartta açıkça — inşaatçı S8; "Kura Oluştur" dalga 5'te tam sayfa olacağı için ölçülmez); iç içe kaydırma 0 · DatePicker: 4 yıl önceki doğum tarihi ≤ 3 etkileşim ve
"gg.aa.yyyy" yazılarak; doğum tarihinde gelecek gün seçilemez · tembel modül hatasında Türkçe hata ekranı + "Yeniden
yükle" (router vitest) · her `PageContainer` rotasında `document.title` "{H1} · {okul adı} · İLK ADIM PORTAL" · zil
yükleniyor/hata durumunda "Bekleyen bir bildirim yok" göstermez; rozet yalnız D17 kalemlerini sayar · "ipek", "ırmak",
"ışıl" dört ekranda eşleşir · `check:bundle` ≤ 260 KB · `ui:tara` iki tema × 4 genişlikte (320 dahil) taşma 0, h1≠1 0; 375'te 32 px altı
etkileşimli hedef sayısı tabana göre azalır (plan tabanı ölçer) · Yardım Merkezi: `yardim-icerik` yol geçerliliği
yeşil, adım metnindeki kategori adı `nav-items` ile eşleşir (yeni bekçi) · 18 yönlendirme testi yeşil · rota
değişiminde kaydırma başa, geri dönüşte liste konumu korunur (vitest) · giriş zincirinde art arda ≤ 1 tam sayfa
yükleme ekranı · e-posta şablonlarında `#12A150` 0 · e2e tam kapı yeşil (nav etiketleri ve H1'ler değişti).

**Risk.** En geniş etki alanı: sage değişikliği 17 `bg-` + 28 `text-` kullanım ve banner; banner aynı koşuda
düzeltilmezse dalga 4'e kadar AA gerilemesi · Dialog v2 75 diyaloğu etkiler, 13 yama aynı koşuda kalkmazsa çift
kaydırma · giriş paketine girenler (inşaatçı H13): kök `errorElement` + yeniden yükleme mantığı ve eager yüklenen
Login / guards / AuthLayout'un ithal ettiği `ui` modülleri — C29'daki `UI_METIN` taşıması `Button` üzerinden giriş
paketine girer, ölçülür; `AppShell` lazy olduğu için kabuk ve `PageContainer` giriş yüküne girmez — pay ≈ 10 KB.

### 9.2 Dalga 2 — Pano ve liste ekranları (6–8 koşu)

**Kapsam.** `routes/dashboard.tsx` + `features/dashboard/**` (RolBanner kalkar; `gunun-akisi` sabit dilimleri kalkar
— D26; `dikkat-gerektirenler` zil ile tek satır kataloğu; `finans-bloklari`; muhasebe "Tümünü Gör" döngüsü) ·
Öğrenci ve aile: `/children`, `/guardians` (2 sekme), `/classes` · Finans: `/fees`, `/fees/plans`, `/fees/receipts`,
`/reminders/manual`, `/finance/analytics` · Personel ve servis: `/staff`, `/leave`, `/transport` (2 sekme) · Sağlık ve
evrak: `/health`, `/documents` · İletişim: `/calendar`, `/announcements`, `/messages` · Yoklama ve raporlar:
`/attendance/history`, `/attendance/alerts`, `/reports/analytics`, `/ozet/*` · ilgili `features/*/api.ts` (sıralama,
sayım), `disa-aktarim.ts`, `messages.ts` · yeni: `TopluEylemCubugu`, `DetayPaneli`, grafik sarmalayıcısı, `AyTakvimi`.

**İş.** Pano (D10) dört rolde aynı iskelet; her blok kendi dört durumu; grafik eksenli ve ölçekli (C26); Sabah/Öğle
sayaçları üst çubukta kalır, panoda tekrarlanmaz · her liste §6.2 + D25 iskeleti (`AracCubugu` URL'de, sayaçlı çip,
canlı toplam, sıralanabilir başlık, tek rozet, `SatirMenusu`, `DetayPaneli`, tablet bandı kuralları — C10/C11/C12)
· Öğrenciler A→Z + `?q&sinif&durum`; "Fotoğraf Rızası" sütunu ikon + süzgeç · Veliler: boş süzgeçli ilk sayfada devam
(C08); "Davet bağlantısı oluştur" + bağlantı diyaloğu + süre sonu (E19; KK11); kişi talebi onay kartı (talep eden,
tarih, `ConfirmDialog`) + zil satırı (E20) · Aidatlar: Kalan sütunu, gecikme günü taşıyan rozet, satır menüsünde
"Makbuz PDF" + tahsilat sonrası makbuz bağlantısı (E29), tahsilat/dekont formu varsayılanları (Y5), Planlar "Eğitim
Yılı" `Select` (E26 UI), Dekont'ta fatura ayı (E30); Aidatlar özeti kampüs/süzgeç + tazeleme (C16) · Gelir-Gider
grafikleri (C26) · İzinler varsayılan "Beklemede", geçmiş tarihli talep "Süresi geçti" · Servis: "Belge girilmedi"
durumu (E17, D23) · Sağlık: "Bilgi alınmadı" ayrımı, alerji ve acil notu tüm görünümlerde, satır → `Sheet`, rızasız
satırda "Rıza bekleniyor" eylemi/yol (E15, E16) · Evrak: toplu teslim, "Yenilenmeli" durumu, KPI etiketleri küçük
harf + oran tonu (Y3) · Takvim Ay/Ajanda, açılış hatırlatıcı penceresi kalkar · Duyurular sayfalama + sunucu arama +
ayrı sayım · Mesajlar: yönetici için Öğretmen Odası konuşma bileşeni salt-okunur · Yoklama Geçmişi Gün/Ay · Uyarılar
toplu gönderim + SMS önizlemesi · Analitik etiketleri ve Öğretmen/Veli Özeti dili (C16 UI kısmı) · metin süpürmesi
(C24, D21) bu ekranlarda · boş okul dalı "Başlarken" (EK9) · pano / bekleyen mazeret / özetler 60 sn yenileme +
"Güncellendi HH:MM" (EK8) · tek `ConsentBadge` tonu (EK11) · muhasebe "Tahsilat Özeti" başlığı ve kırılım dönemi
(EK12) · kilitli ekranlar `KapiEkrani` (D29) · yazdırma çıktıları görsel tur (print emülasyonu).

**Kabul.** Pano: dört rolde 3–4 hücreli KPI şeridi; `DASHBOARD_METIN.yonetici.akis.dilimler` 0; `RolBanner` 0
tüketici; grafikte ay etiketi + eksen; 375'te ilk ekranda KPI şeridi + dikkat listesinin ilk satırı; tek bloğun hatası
panoyu düşürmez (vitest) · her liste ekranında `AracCubugu` + `SatirMenusu`; satır başına ≤ 1 `Badge`; 1280'de satır
yüksekliği medyanı ≤ 56 px (`satir-olc`); 768 ve 1024'te satır eylem tetiği görünür alanda (Playwright) · süzgeç ve
sıra URL'de; geri tuşu ve yenileme sonrası aynı liste (e2e: Öğrenciler, Veliler, Aidatlar) · Veliler: ilk sayfada
eşleşme yokken devam sayfalarına ulaşılır; kaynakta "Davet gönderildi" 0 · Şoförler: tarihi girilmemiş belge "Eksik"
· Sağlık: bilgisi alınmamış öğrencide "Kronik Rahatsızlık Yok"/"Normal Beslenme" 0; mutfak çıktısı sınırı
(`print-alanlari`, G114'ün bekçisi) korunur · kaynakta Analitik "Kayıtlı çocuk" 0 · tam vitest + tam e2e yeşil ·
`check:bundle` ≤ 260 KB.

**Risk.** En çok e2e bu dalgada kırılır (satır eylemleri `menuitem` oldu, düğme adları değişti) · pano "sınıf bazlı
yoklama" sorgusu 1 sn bütçesini aşabilir (`v_dashboard_stats` genişletmesi migration ister — plan ölçer) · Veliler ve
Duyurular sunucu süzgeci/sayfalama G115 kalemleriyle sıralanır · mutfak çıktısı G114'te değişti, yazdırma bekçisi
yeniden doğrulanır.

### 9.3 Dalga 3 — Formlar, detaylar, sihirbazlar, ayarlar (6–8 koşu)

**Kapsam.** `routes/children/form.tsx` + `features/children/components` (child-form, health-card, guardians-form) ·
`routes/children/detail.tsx` (Kişiler, kayıt formu modalı) · `routes/classes/detail.tsx` · `children/import`,
`staff/import` · `routes/branches` + `features/distribution` · personel, servis, izin, takvim, duyuru formları
(Sheet/Dialog) · `resmi-yazi-modal` · `routes/settings/**` + `features/settings` (`SettingsShell` D13), academic-year,
privacy (KVKK), evrak kataloğu, ön kayıt ayarları, günlük akış ve devamsızlık ayarları, Hesabım, Abonelik, Destek ·
yeni: `CheckboxSatiri`/`SwitchSatiri`, `Combobox`, `TelefonGirisi`, `Dropzone`.

**İş.** Form kalıbı (D12): her uzun formda `FormBolumu` + `KaydetCubugu` + `KaydedilmemisUyari` (D27) + hata akışı (ilk
hatalı alana odak, hata özeti — D12); sözleşme ek uyumu KK23; `ParaGirisi`/
`SayiGirisi`/DatePicker v2 tüketicileri · Öğrenci formu tek kaydetme modeli (sağlık ayrı sekme ya da tek Kaydet; E23);
yeni kayıtta sağlık kartı yerine not; "Yasal Temsilci" akıllı varsayılan + hata satırına kaydırma · Öğrenci detayı:
profil başlığı (yaş, sınıf, kritik çipler, birincil veli), tek birincil + "···", "Nakil et" yalnız ≥ 2 kampüs,
`?sekme=` yazımı (C25), "Bilgi yok" ≠ "yok", kayıt formu teslim durumu belge kaydına bağlı (C13) · Sınıf detayı: H1
metin + bağlam satırı + geri; "Öğrenci ata" (Combobox) ve satır menüsüyle taşı/çıkar — mevcut RPC ile (E31, §12) ·
İçe aktarma: hatalı satırları indir, mükerrerde yalnız ikinci ve sonrası, Dropzone; "hepsi ya hiç" K3 KALIR (C19) ·
Şube Dağıtımı: "Yeniden üret" onaylı ve geri alınabilir, havuz özeti, birimli satırlar, kompakt adım göstergesi
(saklanan yerleşim G115) · Personel ve güzergâh "Düzenle" (sunucu hazır — C13); personel formunda kampüs alanı (G114
sonrası) · Ayarlar: D13 iki katman; Hesaplar'da veli süzülür, "Personel davet et" birincil (C14); Eğitim Yılı "Devir:
X → Y" şeridi + 375 kart görünümü + onayda yıl (E14); KVKK sayfası beşli grup sınırında bölünür, "Yeni Sürüm Yayınla"
etki özetli onay + sürüm etiketi önerisi (E13, D22); evrak kataloğu tablo; devamsızlık kuralları cümle biçimi + Türkçe
hata + mükerrer hatası görünür (E4 UI); ön kayıtta paylaşım kartı (QR KK14 dalga 5'te); Hesabım güvenlik tek kart;
Abonelik/Destek fiyat hiyerarşisi + talep zaman çizgisi.

**Kabul.** Öğrenci düzenlemede sağlık değişikliğinden sonra ana Kaydet ya ikisini kaydeder ya engelleyici uyarı verir
(vitest + e2e) · uzun formların hepsinde `FormBolumu` + `KaydetCubugu`; 1280 ve 375'te Kaydet görünür alanda · sınıf
detayında mevcut öğrenci atanır ve taşınır (e2e) · içe aktarma: 1 hatalı + 9 geçerli satırlı dosyada hata dosyası
indirilir, hiçbir satır aktarılmaz (K3) · Ayarlarda içerikten önce gezinme katmanı ≤ 2; Hesaplar listesinde parent 0;
yıl devri onay metninde hedef yıl; hukuki sürüm `ConfirmDialog` ile · tam vitest + e2e yeşil; `check:bundle` ≤ 260 KB.

**Risk.** Öğrenci formu kayıt sürecinin merkezi; tek kaydetme modeli sağlık RPC'si ile çocuk RPC'sinin sırasını
değiştirir → regresyon testi şart · KVKK sayfası yayın akışına dokunur; sürümlü yapı korunur · yıl devri geri alınamaz;
yalnız gösterim değişir · ayarlar derin bağlantıları ve e2e.

### 9.4 Dalga 4 — Veli ve öğretmen yüzeyleri (4–6 koşu)

**Kapsam.** `routes/portal/parent/**` + `features/parent-portal/**` (layout, portal-banner, cocuk-secici, bugun,
kunye-karti, duyurular-karti, yoklama-seridi, aidat-karti, dekont-yukle, galeri-karti, mazeret-dialog,
kvkk-talep-dialog, riza-ozeti) · `components/layout/alt-gezinme.tsx` (veli < 1024 px; öğretmen rol bazlı duraklar) ·
`routes/portal/teacher.tsx` + `features/teacher-portal/**` (sekme etiketleri, mesajlar, sohbet-akisi, ilaç, gelişim,
şube taslakları) · `features/bulletins` · `routes/attendance/index.tsx` + `features/attendance` · `routes/reports/new`,
`view` + `features/reports` · `/settings/hesabim` (veli görünümü) · yeni: `Lightbox`.

**İş.** Veli Bugün (D10, E32): banner kalkar; H1 "Bugün", karşılama alt başlıkta (§9.4 md.11 istisnası kapanır); çocuk
seçici sayfa başlığının altında yapışkan satır (üst çubuk K-G113-7 gereği değişmez); sıra: "Bugün" bloğu (yoklama,
karne özeti, öğretmen notu, fotoğraf) → çocuk adlı "Yapılacaklar" → "Yaklaşan"; G112 Mazeret `?ekle=1` korunur; sorgu
bütçesi KK15 · veli alt sayfaları: duyuru tam metni `Sheet` (E35); devamsızlık ay takvimi + lejant + glif (E34);
ödemeler özet şeridi + KK12 kartı; galeri `Lightbox`; Onaylar 3 sekme; "Sayfayı yenileyin" → `ErrorState`; çocuğa bağlı
her diyalog başlığında çocuk adı (E33); menü gruplaması D20; alt gezinme 768–1023'e uzar; kart başlıkları büyük
harften çıkar (Y3) · Türkçe ek uyumu yardımcısı (`packages/shared`) ile veli metinleri (EK6) · D27 (günlük rapor,
günlük akış) · Öğretmen yoklaması (E40, D11): kompakt segment, < lg tek satır, sınıf ve tarih URL'de, "‹ Dün ·
Bugün ›", yapışkan "İşaretlenen 7/8", her radiogroup'ta öğrenci adı (C18), mazeret onayından önce özet · Günlük Rapor:
master-detail + yapışkan çubuk; durum üçlüsü; yayından önce etki özetli onay (D22); `KaydedilmemisUyari`; boş
girdiler istemcide atlanır (sunucu G115) · Öğretmen Odası: sekme etiketleri kısalır (7 sekme görünür), Şube Taslakları
rozet + zil satırı, ilaç geçmişinde tarih + "Bugün ilaç panosu", bülten yayımlanmışken "Değişiklikleri yayınla" (E7),
mesajlar gelen kutusu düzeni · öğretmen alt gezinmesi.

**Kabul.** Veli 375: ilk 400 px içinde bugünkü durum kartı · çok çocuklu ailede seçili çocuk her sayfada ve çocuğa
bağlı her diyalog başlığında (vitest + e2e) · yoklama takviminde her gün glif + lejant; gri tonlu görüntüde durum
okunur · duyuru tam metni `Sheet`'te; `line-clamp` yalnız önizlemede · öğretmen yoklaması 768'de 8 öğrenci ≤ 900 px,
375'te öğrenci başına ≤ 96 px; her radiogroup adı öğrenci adını içerir · Günlük Rapor: boş kart istemciden gönderilmez;
yayından önce onay; yayınlanmış kartta "Değişiklikleri yayınla"; kirli formdan çıkışta uyarı · Öğretmen Odası 1280'de
7 sekme kaydırmasız · `veli-portal.spec`, `temel-akis.spec`, tam e2e yeşil; `check:bundle` ≤ 260 KB.

**Risk.** Veli Bugün sorgu bütçesi (KK15: tek RPC migration) · yoklama ve günlük rapor öğretmenin günlük işi;
regresyon okulun operasyonunu durdurur → e2e + gerçek tablette görsel tur.

### 9.5 Dalga 5 — Kayıt-kura, açık sayfalar, giriş akışları, platform paneli (5–7 koşu)

**Kapsam.** `routes/lottery/**` + `features/lottery` · `kura.tsx`, `kura-takip.tsx`, `dogrula.tsx`, `on-kayit/**`,
`features/kura-public`, `features/prereg` · `routes/hukuki` + `features/legal` · `routes/auth/**`, `onboarding`,
`no-organization`, `subscription-expired`, `organization-suspended`, guard ekranları; `auth-layout`,
`auth-split-layout` → `AuthShell` · `routes/admin/**`, `features/platform-admin`, `admin-shell`, `admin-nav-items` ·
yeni: `AuthShell`, `PublicKabuk`, `AdminSayfa`, `KapiEkrani`.

**İş.** Kayıt-kura: Başvurular sütun düzeni + `SatirMenusu` + detay `Sheet` + toplu işlem; sihirbazda yaş çipi,
mükerrer uyarısı (G115 denetimiyle), kampüs alanı (G114), MEB katmanları KK13, tek sayfa düzenleme kipi; Kura:
"Kura Oluştur" kura varken gizli, tam sayfa akış + otomatik taslak + aşama göstergesi (E12); Sonuçlar: Onayla için
etki özetli onay (E8, D22), "Sırada kalanlar" bölümü (E9 durumu G115), toplu kayıt; Ön Kayıt gelen kutusu düzeni ·
Açık sayfalar: `PublicKabuk` + rota başına `document.title`; `/kura`'ya "Başvurumu sorgula" (E36); sonuç araması
doğru gruba geçer + "Sıraya kaldı" (E10); takip sonucu büyük kart, olumsuz sonuç açıklamalı; sahne perde düzeni +
final özeti (sahne ölçüsü token'ı); ön kayıt formu DatePicker v2 + `CheckboxSatiri` + 6. adım h1; hukuki metin
yapılandırılmış belge (işletmeci kartı 🔒) · Giriş: tüm ön-giriş ekranları `AuthShell`; rol kartları KK9; kayıt
formuna "okul sahipleri içindir"; davet ekranında baştan görünen "Hesabım var"; no-organization iki seçenek (E39);
onboarding çıkış + özet + Geri'de veri korunur; subscription-expired role göre eylem + iletişim (C28); `KapiEkrani`;
2FA kurtarma bilgisi kalıcı; hitap artıkları (C24); "Oturumunuz sona erdi" kapı ekranı + `SIGNED_OUT`'ta oto-taslak
temizliği (EK10); paket kapalı ekranlar `KapiEkrani` (D29); özellik anahtarları KK22; D27 (ön kayıt 7 adım, onboarding
Geri, kura formu) · Platform: okul durumu ton sözlüğü (E37), toplu askıya alma danger
tonlu etki özetli onay, bakım türünde etki metni + yayın onayı (Y2; hedef kilidi KK20), "Okul kartı", `AdminSayfa`
(PageContainer, breadcrumb, document.title), "Oturumlar" → "Destek Oturumları", kategori pilleri accent pill, dışa
aktarma KK18, tüm diyaloglarda "Vazgeç", Uzat diyaloğunda mevcut bitiş + hızlı seçimler.

**Kabul.** `/kura/:kod` her fazda "Başvurumu sorgula"; ön kayıt metinlerinde "Takip bölümü" 0; takip `?kod=` ile ön
dolu · sonuç araması başka gruptaki numarayı o gruba geçerek gösterir; yer çıkmayan aday "Sıraya kaldı" (vitest +
`kura-kabul.spec`) · "Onayla", toplu askıya alma ve bakım yayını danger tonlu etki özetli `ConfirmDialog` ile · iptal
edilmiş okul hiçbir yüzeyde success tonu almaz (3 durum × 3 yüzey) · dönemde etkin kura varken başlıkta "Kura Oluştur"
yok; kirli kura formu Escape'te onay ister · tüm ön-giriş ekranları tek `AuthShell`, `auth-h1-sozlesmesi` yeşil;
subscription-expired'da kurucu dışı rol için ≥ 1 iletişim eylemi · her `/admin` rotasında `document.title` +
breadcrumb; "Destek Oturumları" etiketi H1 ile aynı · `kura-kabul.spec`, giriş e2e'leri (G108/G110, Mailpit),
platform e2e, tam e2e yeşil; `check:bundle` ≤ 260 KB.

**Risk.** Kura töreni hukuki süreç; onay ve sonuç ekranı değişiklikleri tören gününden önce yerelde prova · `AuthShell`
Google ile giriş, Turnstile ve e-posta doğrulama akışlarını etkiler · platform panelinin ekran görüntüsü yok (P14 kod
üzerinden) — dalganın ilk işi görsel tur · KK14 yeni bağımlılık.

Toplam tahmin: 25–35 koşu, 5 plan, 5 kapanış raporu; teknik-mimari revizyonları dalga kapanışlarında. G114 ve G115
bunun dışında kendi planlarıyla.

## 10. Bekçi ve test etkileri (dalga 1 planına birebir taşınır)

| Bekçi | Etki |
|---|---|
| `tests/kontrast.test.ts` | K1 gevşetmeleri (4,3 eşikleri, "kayıt amaçlı" satırlar) kalkar; §3.2 çiftleri (altı ana düzeltme + C05 dört kalem + KK1 sınır) kapı; yalnız gerçekten dekoratif ayraç (`sidebar-hover` 1,22) kayıt |
| `tests/tokens.test.ts` | `natural-sage` / `semantic-danger` / `class-2` hex kilitleri; `theme-color` senkronu aynen; `spacing-icerik`/`spacing-satir`/diyalog azami yükseklik iddiaları; `natural-on-accent` koyu override (C05) |
| `tests/token-showcase-paritesi.test.ts` | `tokens-section.tsx` değişen değerler |
| `tests/design-guard.test.ts` | yeni kurallar: metin olarak `text-natural-sage` yasağı (gerekçeli istisna listesi), md.14 için `uppercase`/`tracking-widest` izin listesi (yazdırma + sidebar), `ui/*.tsx` içinde Türkçe dize yasağı, `messages.ts` büyük harf etiket yasağı (Y3), yeni bileşenlerin showcase kaydı; `[1320px]` gibi rastgele ölçü yazılmaz (token); `max-h-[..vh]` yasağı (C06) |
| `tests/nav-items-ozet.test.ts`, `tests/ui/sidebar.test.tsx`, `tests/ui/layout.test.tsx`, `tests/components/app-shell.test.tsx`, `tests/components/hizli-eylemler-katalog.test.ts` | yeni ağaçlar (21 / 16 / 5 / 13), KK6 kategori yapısı, sekme kataloğu, aktif çubuk + `aria-current`, Yardım konumu, "+ Yeni" hedefleri aynen |
| `tests/h1-parite-guard.test.ts`, `tests/features/kart-basligi-paritesi.test.ts`, `tests/features/veli-kart-basligi.test.ts` | sekmeli beş sayfada H1 = grup adı; eski H1 metinleri sekme adı olarak `messages.ts`'te kalır (§12); veli Bugün h1 istisnası kalkar (dalga 4) |
| `tests/turkce-yerel-guard.test.ts` | arama kuralı: düz `toLowerCase().includes()` süzgeçleri yasak, `trIcerir` zorunlu (C20) |
| `tests/appshell-lazy-guard.test.ts` | kök `errorElement` + tembel yükleme hatası deseni (C17) |
| yeni: başlık seviyesi bekçisi (`ui:tara` metrikleri) | H1 → H3/H4 atlaması 0 (C22) |
| `print-alanlari` (G114'te güncellenir) | mutfak çıktısı sütun sınırı dalga 2'de korunur |
| `tests/functions/yardim-icerik.test.ts` | yol geçerliliği (≥ 15 konu hedefi değişir) + yeni "adımdaki kategori adı = `nav-items` kategori adı" iddiası (EK1) |
| yeni: eski yol yönlendirme testi | 18 yönlendirme (`/assistant`, 4 grup kökü, `/settings/profile`, 12 personel yolu) hedef ve search/hash korunumu |
| e-posta parite bekçisi (`trial-emails`) | düğme rengi #0F8743; `emails/*.html` ile `sablon.ts` paritesi aynen |
| `ui:tara` 320 px + hedef sayımı | taşma 0 kapısı 320'ye genişler; 375'te 32 px altı hedef tabanı |
| e2e | nav etiketleri (`getByRole('link', { name })`), sekme adları, H1 metinleri, satır eylemleri (`menuitem`); her dalga planı etkilenen spec'leri grep'le listeler (G93 B-2); dalga 1'de tek yeni spec: `diyalog-boyut.spec.ts` (inşaatçı S8) |
| `scripts/check-bundle-budget.mjs` | 260 KB; taban 249,48 |
| `ui:tara`, `ui:dugme` | aynen; `satir-olc` eklenir; `ui:dugme` tabanı dalga 2'de güncellenir |

## 11. Riskler

- **Görsel geri bildirim:** düzen taslaktan onaylanır, gerçek ekranda beğenilmeyebilir → dalga 1 ve 2 kapanışında
  kullanıcıya 12 rota görüntüsü; itiraz varsa kalıp düzeyinde düzeltme.
- **Test kırılganlığı:** nav etiketleri, sekme adları, H1 metinleri, satır eylemleri değişince e2e/vitest eşleşmeleri
  kırılır → her plan etkilenen testleri grep'le listeler.
- **Bütçe:** `AppShell` lazy — kabuk giriş yüküne girmez (inşaatçı H13); giriş paketine kök `errorElement`, `UI_METIN`
  (`Button` üzerinden) ve eager giriş ekranlarının `ui` modülleri girer → her koşuda `check:bundle`; `KpiSeridi` vb.
  yalnız sayfa chunk'larında; pay ≈ 10 KB.
- **Kapsam kayması:** "yeniden düzenleme" işlev değişikliğine dönebilir → dalga kartları yalnız kalıp uygulaması;
  işlev ve sunucu değişikliği G114/G115'te ayrı kart.
- **G114 öncelik:** canlıdaki kusurlar G113'ü beklerse zarar sürer; G114 önce yapılırsa dalga 1 birkaç gün kayar
  (KK3 kararı).
- **AA gerilemesi:** sage koyulaşınca veli Bugün başlığı 3,50'ye düşer → aynı koşuda düzeltme (C05).
- **Dialog v2:** 75 diyalog etkilenir; 13 yerel yama aynı koşuda kalkmazsa çift kaydırma → tek kart, Playwright
  `boundingBox` ölçütü.
- **Yapışkan tablo başlığı:** `Card overflow-x-auto` içinde `sticky` sayfa kaydırmasında çalışmaz → dalga 1'de
  ölçülür; çalışmıyorsa kaldırılır (kabul ölçütü değil).
- **Pano sorgu bütçesi:** sınıf bazlı yoklama bloğu 1 sn'yi aşabilir → dalga 2 planı ölçer; gerekirse
  `v_dashboard_stats` genişletmesi (migration) G115'e.
- **Kanıt eğikliği (eksiklik eleştirisi):** platform paneli, giriş ailesi, Yönetici rolü, kabuk açılır yüzeyleri,
  veli / kura dolu halleri ve yükleniyor / hata / yetkisiz durumları tarayıcıda görülmedi; yalnız koddan çıkarılmış
  bulgular yanlış olabilir → §9.0 kanıt turu dalga 1 planından önce; doğrulanamayan bulgu kabul ölçütü olmaz.
- **Yardım Merkezi bayatlaması:** menü dönüşümü 81 adım metnini ve Gemma yanıt kataloğunu etkiler → dalga 1
  kartında içerik güncellemesi + bekçi; unutulursa veliye yanlış yol tarif edilir.

## 12. İnşaatçı kontrolü için açık sorular (Opus salt-okunur; yanıtlar bu belgeye işlenir)

1. `text-natural-sage` 28 kullanımının kaçı nane zemin üstünde (kart dışı)? Hepsi karta mı taşınır, yoksa token
   değeri kart/zemin fark etmeden AA olacak biçimde (#0C7A3C?) mi seçilir?
2. `Stat` → `KpiHucre` geçişinde 59 tüketicinin kaçı tek başına kart olarak kalmalı (ör. Evrak özet şeridi zaten 4'lü)?
3. "Sınıflar bugün" bloğu için mevcut `v_dashboard_stats` yeterli mi, yoksa `attendance` + `classes` iki sorgu mu?
4. Sekme satırı kazanan 5 sayfada H1 = grup adı olunca `tests/h1-parite-guard.test.ts` ve `nav-items-ozet` hangi
   iddiaları yeniden yazar; eski H1 metinleri (ör. "Yoklama Geçmişi") sekme adı olarak `messages.ts`'te kalır mı?
5. `VeriTablosu` yapışkan başlığı için `Card overflow-x-auto` sarmalayıcısı değişmeli mi (overflow yalnız `x` ise
   `sticky` çalışır mı)?
6. `/attendance/alerts` bugün kendi `SekmeCubugu`'nu taşıyor (C25): Yoklama grubunun "Devamsızlık uyarıları" rota
   sekmesi altında bu iç sekmeler üçüncü düzey (`SekmeCubugu`) olarak mı kalır, yoksa rota sekmelerine mi açılır?
   İç sekmelerin adları ve sayısı nedir?
7. Sınıf detayında "Öğrenci ata" / "Sınıfa taşı" / "Sınıftan çıkar" için mevcut çocuk güncelleme RPC'si (sınıf
   alanı) yeterli mi, yoksa yeni RPC (G115) gerekir mi?
8. Dialog v2 azami yükseklik token'ı hangi değeri alır (`100dvh - 2 × gutter`?) ve `<640 px`'te "alt sayfa" davranışı
   Radix Dialog ile mi, yoksa `Sheet side="bottom"` ile mi kurulur? 13 `max-h-[..vh]` yamasının listesi (dosya) nedir?
9. `useDocumentTitle` için okul adı hangi kaynaktan gelir (`useOrganization` bağlamı) ve açık/kamu rotalarında (okul
   yok) başlık biçimi ne olur?
10. KK1 "Evet" olursa `natural-border-strong` form kontrollerinde hover/odak durumlarıyla nasıl ayrışır (odak halkası
    kanonik dize aynen); `kontrast.test.ts`'teki "3:1 kapısı KALDIRILDI" kaydı hangi iddiaya döner?
11. Zil D17 tanımı: `get_pending_counts` bugün hangi alanları döndürür; "eylem bekleyen" kümesi (mazeret, izin, dekont,
    kişi talebi, destek yanıtı, yeni ön kayıt, şube taslağı) bu alanlarla kurulabilir mi, eksik alan var mı?
12. Yardım Merkezi adım metinleri ("Menüde … başlığı altından … ekranını açın") yeni yapıda nasıl yazılır (sekme
    dili: "Menüde Yoklama'yı açın, Geçmiş sekmesine geçin"); `konu-sec.ts` kataloğu ve Gemma seçimi adım metnine
    bağlı mı; dört rol dosyasında kaç konu değişir?
13. `ScrollRestoration` data router (`createBrowserRouter`) ile belge kaydırmasında çalışır mı; `getKey` ile liste
    konumu geri dönüşte korunur mu; `AppShell`'de `main#icerik` kaydırma kabı olmadığı için ek bir şey gerekir mi?
14. `@media (forced-colors: active)` için hangi bileşenler yalnız zemin rengine dayanıyor (`AttendanceToggle`,
    `SekmeCubugu`, `Tabs`, `Badge`, `Switch`)? `design-guard` bu kipi ölçebilir mi (vitest ile CSS okunur mu)?

**İnşaatçı kontrolü sonucu (Opus 5.5, `wf_bd5cd4ae-f62`, 2026-10-19 — 13 soru, 15 belge hatası, "önemli bir şey
kalmadı: hayır"):** kullanıcıya giden tek grup bekleyen KK kararları (S1 → KK1, KK3, KK4+KK5, KK6) — 2026-10-19'da yanıtlandı (K-G113-8…11). Fable kararları
ve işlendiği yer: S2 paket bayrağı süzmesi YOK (D19, §5.1) · S3 Edge Function içerik istisnası (§8) · S4 zil kümesi
mevcut RPC alanları (D17) · S5 bileşim çiftleri AA kapsamında, `axe` yok (§3.2, §3.6) · S6 `/reminders/rules` sekme
yok (§5.1, §5.3, §8, §9.1) · S7 ölçüm altyapısı kartı Sonnet'e (§9.1, §2.1, §3.6) · S8 tek yeni e2e spec (§9.1, §10)
· S9 kategori rozeti yeni yetenek, süregelenler menüde yok (§4.1) · S10 `belgeBasligi`, kişi adı yok (D24) · S11
odak/kaydırma yalnız sayfa grubu değişince (D24) · S12 Badge varsayılan ikon (D18) · S13 kurucu = yönetici panosu,
blok yerleşimi (§6.1) · H2 çip zemini, H4 kayıt satırları, H6 Sabah/Öğle, H11 6 dosya, H12 13 + 1 başlık, H13 bütçe
(`AppShell` lazy), H14 `<Card>` 240, H15 sıralı çalışma — ilgili bölümlerde. Yukarıdaki 1–14 numaralı sorulardan 9
(S10), 11 (S4) ve 13 (S11) yanıtlandı; 1–8, 10, 12 ve 14 dalga 1 planında Opus bölmesine taşınır.
