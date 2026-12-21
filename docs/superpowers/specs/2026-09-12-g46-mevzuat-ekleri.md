# G46 — Mevzuat Ekleri (EK-1 · EK-2) — Kopya Kaynağı

**Kaynak:** Millî Eğitim Bakanlığı Okul Öncesi Eğitim ve İlköğretim Kurumları Yönetmeliği, Ekler bölümü.
EK-1 ve EK-2 son hâli: **Değişik: RG-14/10/2023-32339.** Metinler 2026-09-12'de kullanıcı tarafından
resmî kaynaktan (yönetmeliğin ekler dosyası) sağlandı; Fable bu dosyaya yalnız biçim temizliği
(markdown kaçış karakterleri, tablo hücreleri) uygulayarak aktardı. **İçerik birebir korunur** — imla,
noktalama ve madde numaraları dâhil. Bu dosya G46 spec'inin (`2026-09-12-g46-belge-uretimi-design.md`)
§5.1 ve §5.3 bölümlerinin tek metin kaynağıdır; kodda `features/registration-forms/messages.ts`
içindeki `EK1_*` ve `SOZLESME_*` sabitleri BURADAN kopyalanır, elle yeniden yazılmaz.

> Hukuki tavsiye değildir. EK-2, yönetmeliğin **resmî okul öncesi kurumlar** için verdiği sözleşme
> örneğidir ("İl Millî Eğitim Müdürlüğü Tespit Komisyonu tarafından belirlenen aylık katkı payı").
> Özel Öğretim Kurumları Yönetmeliği kapsamındaki kurumlar için Bakanlığın ayrı standart formu vardır;
> kullanıcı 2026-09-12 kararıyla ürünün sözleşme metnini **EK-2** olarak belirledi. Hukukçu incelemesi
> önerisi (G30/G45) bu metinler için de geçerlidir.

Yönetmelikteki diğer ekler (EK-3 … EK-17: öğrenim belgesi, davranış puanı, takdir/teşekkür, defter
listesi, öğrenci belgesi vb.) G46 kapsamı dışındadır ve buraya alınmadı.

---

## EK-1 (Değişik: RG-14/10/2023-32339) — ACİL DURUMLARDA BAŞVURU FORMU

Resmî ekin yapısı (satır sırası ve etiketler birebir; noktalı alanlar doldurulacak boşluklardır):

```
ACİL DURUMLARDA BAŞVURU FORMU

ÇOCUĞUN
  Adı    : ……………………………
  Soyadı : ……………………………

ACİL DURUMLARDA BAŞVURULACAK ADRES VE TELEFONLAR

ÇOCUĞUN ANNESİ                                   | AÇIKLAMALAR | FOTOĞRAF
  Adı Soyadı   : ……………………………
  Cep Telefonu : ……………………………
  Ev Adresi    : ……………………………
  Ev Telefonu  : ……………………………
  İş Adresi    : ……………………………
  İş Telefonu  : ……………………………

ÇOCUĞUN BABASI                                   | AÇIKLAMALAR | FOTOĞRAF
  Adı Soyadı   : ……………………………
  Cep Telefonu : ……………………………
  Ev Adresi    : ……………………………
  Ev Telefonu  : ……………………………
  İş Adresi    : ……………………………
  İş Telefonu  : ……………………………

ANNE-BABA DIŞINDA ARANILACAK ÜÇÜNCÜ ŞAHIS         | AÇIKLAMALAR | FOTOĞRAF
  Adı Soyadı        : ……………………………
  Cep Telefonu      : ……………………………
  Yakınlık Derecesi : ……………………………
  Ev Adresi         : ……………………………
  Ev Telefonu       : ……………………………
  İş Adresi         : ……………………………
  İş Telefonu       : ……………………………

ÇOCUĞUN OKULA GELİŞ VE DÖNÜŞ DURUMU              | AÇIKLAMALAR | FOTOĞRAF
  Aile   : ……………………………
  Servis : ……………………………
  Diğer  : ……………………………
           ……………………………

…../…../……
Velinin İmzası
Adı – Soyadı
```

Her kişi bloğunun sağında resmî formda iki sütun vardır: **AÇIKLAMALAR** (boş, elle doldurulur) ve
**FOTOĞRAF** (boş kutu, elle yapıştırılır). Sistem bu iki sütunu **boş** basar (E8: resmî formun biçimi
korunur; sistem fotoğraf basmaz — `photo_consent` ayrı akış).

### EK-1 alan eşlemesi (sistem → form)

| Form alanı | Kaynak | Yoksa |
|---|---|---|
| Çocuğun Adı / Soyadı | `children.first_name` / `last_name` | — |
| Anne bloğu | `child_guardians.relation = 'anne'` olan veli (`guardians`) | blok boş çizgilerle basılır |
| Baba bloğu | `relation = 'baba'` | blok boş çizgilerle basılır |
| Adı Soyadı | `guardians.full_name` | boş çizgi |
| Cep Telefonu | `guardians.phone` | boş çizgi |
| Ev Adresi | `guardians.address` | boş çizgi |
| Ev Telefonu · İş Adresi · İş Telefonu | sistemde YOK | boş çizgi (toplanmaz; kâğıtta elle) |
| Üçüncü şahıs | sırayla: anne/baba dışı `is_emergency_contact` velisi (`emergency_priority` en küçük) → yoksa ilk onaylı `child_contacts` (`status='approved'`, `can_pickup` öncelikli) → yoksa boş | blok boş |
| Yakınlık Derecesi | `child_guardians.relation` (label map) ya da `child_contacts.relationship` | boş çizgi |
| Aile / Servis / Diğer | `children.service_route_id` dolu → "Servis" satırına güzergâh adı (`service_routes.name`); boş → "Aile" satırına "✓"; "Diğer" her zaman boş | — |
| Tarih | üretim tarihi (gg.aa.yyyy) | — |
| Velinin İmzası / Adı – Soyadı | birincil veli adı (`is_primary`) — imza boş | boş çizgi |

Anne/baba dışındaki yakınlık değerleri (`anneanne`, `babaanne`, `dede`, `vasi`, `diger`) anne/baba
bloklarına YAZILMAZ; yasal temsilci (`is_legal_representative`) anne/baba değilse "Üçüncü şahıs"
bloğuna öncelikle o yazılır (yakınlık etiketiyle). `RELATIONS` sabiti kapalı listedir
(`packages/shared/src/children.ts:10`), serbest metin değildir.

---

## EK-2 (Değişik: RG-14/10/2023-32339) — OKUL ÖNCESİ VELİ SÖZLEŞME ÖRNEĞİ

Aşağıdaki metin **birebir** resmî ektir. Köşeli parantez içindeki büyük harfli etiketler
(`[OKUL_ADI]` vb.) resmî metindeki noktalı boşlukların yerini gösterir; kodda bu etiketler sistem
verisiyle doldurulur, veri yoksa noktalı boşluk basılır. Etiket dışındaki her karakter aynen kalır.

```
OKUL ÖNCESİ VELİ SÖZLEŞME ÖRNEĞİ

İş bu sözleşme, [OKUL_ADI] okulu müdürlüğü ile [COCUK_ADI_SOYADI]'nın velisi olan
[VELI_ADI_SOYADI]'nın arasında okul öncesi eğitim alacak çocuğun eğitimine yönelik olarak
karşılıklı yükümlülükleri belirlemek amacıyla düzenlenmiştir.

1-[IL] İl Millî Eğitim Müdürlüğü Tespit Komisyonu tarafından [EGITIM_YILI] eğitim-öğretim yılı için
belirlenen aylık katkı payı [AYLIK_KATKI_PAYI] TL dir.
2-Veli belirlenen katkı payını her ayın 15 ini takip eden ilk üç iş günü içinde öder.
3- Veli, okul yönetimince belirlenen eğitim şekline uymak zorundadır.
4- Eylül ayı ile yarıyıl tatilinde aylık katkı payı tam olarak tahsil edilir.
5-Haziran ayı ile 15 günden fazla rapora dayalı devamsızlık durumunda ise katkı payı alınmaz.
6-Yönetmeliğin 7 nci maddesinde belirtilen durumlara istinaden bir seferde 15 günden fazla süre ile
eğitim-öğretime ara verilmesi durumlarında, alınan katkı payı bir sonraki ayın katkı payına sayılır.
7- Çocuğu okula kayıt yaptırdığı halde hiçbir hizmet almadan kayıttan vazgeçilmesi halinde alınan
katkı payı iade edilir.
8-Çocukların devamsızlığından okul yönetimi haberdar edilir. Bulaşıcı bir hastalık nedeniyle okula
gelmeyen çocuklar, hastalık sonrasında "okula devamında sakınca olmadığına dair sağlık
kuruluşlarından alınan tabip raporu getirmek zorundadır. Çocukların kullandıkları ilaçların takibi
veli tarafından yapılmak zorundadır. Bu konuda okul yönetiminden ve öğretmenden talepte bulunulamaz.
9- Devamsızlık yapan çocukla ilgili olarak bu Yönetmeliğin 18 inci maddesinin ikinci fıkrasının (b)
bendi gereği işlem yapılır. Hizmet aldığı halde katkı payı ödemeyen veliler için, alacağın tahsiline
yönelik genel hükümler çerçevesinde işlem yapılır.
10-Okul Öncesi Eğitim Programı gereğince yapılması gereken ve okulun bulunduğu belediye hudutları
içerisinde gerçekleştirilecek müze ziyareti, tiyatro ve benzeri sosyal etkinlikler ilgili mevzuatına
göre yapılır.
11-Okul yönetimince gerekli görülerek yakın çevre inceleme gezisi, tiyatro ve benzeri eğitim
etkinliklerinin ücreti veli tarafından ayrıca karşılanır.
12-Çocuklara maddi değeri yüksek olan kolye, küpe ve benzeri süs eşyaları takılmaz. Üzerinde isim
yazılmayan çocuğa ait eşyanın ve izinsiz takılan süs eşyalarının kaybolması durumunda, öğretmen ya da
okul yönetimi sorumlu değildir.
13- Veli, okul yönetimi ve öğretmenin izni olmadan etkinlik sınıflarına giremez. Ancak, istekli olması
durumunda önceden belirlenecek bir program doğrultusunda eğitim etkinliklerine katılabilir.
14-Veli okul yönetimi ve grup öğretmenlerinin düzenlediği toplantılara katılmak zorundadır.
15-Veli çocuğunu zamanında okula getirmek ve eğitim bitiminde okuldan almakla yükümlüdür.
16-Okul yönetimi çocukları, sadece Yönetmeliğin ekinde yer alan EK-1 Acil Durumlarda Başvuru
Formunda belirtilen kişilere teslim eder. Zorunlu hâllerde çocukların, EK-1 de belirtilen kişiler
dışındaki şahıslar tarafından teslim alınması istenmesi durumunda, velinin okul yönetimine yazılı
beyanda bulunması zorunludur.
17-Veli, okul yönetiminin gerekli gördüğü durumlarda, çocuğunun sağlık taramasını, gerekirse
tedavisini yaptırmak zorundadır.
18-Bu sözleşmede belirtilmeyen hususlarda yönetmelik hükümleri uygulanır.
19-Sözleşmede belirtilen hususlarla ilgili yaşanacak uyuşmazlık halinde [IL] ilindeki mahkemeler
yetkilidir.

İş bu sözleşme [MADDE_SAYISI] madde olup [TARIH] tarihinde iki nüsha olarak düzenlenmiş ve taraflarca
imza edilmiştir.

Öğrenci Velisi                          Okul Müdürü
Adı Soyadı:                             Adı Soyadı:
İmzası:                                 İmzası

* Bu sözleşmeye Yönetmelik maddelerine aykırı olmamak kaydıyla okul yönetimince gerektiğinde madde
eklenebilir.
```

Not: 8. maddedeki açılan ve kapanmayan tırnak işareti (`"okula devamında …`) resmî metinde bu hâliyle
yer alır; **düzeltilmez** (birebir kopya kuralı).

### EK-2 alan eşlemesi (sistem → sözleşme)

| Etiket | Kaynak | Yoksa |
|---|---|---|
| `[OKUL_ADI]` | `organizations.name` (+ kampüs etiketi varsa parantez içinde — `kampusCiktiEtiketi`) | — |
| `[COCUK_ADI_SOYADI]` | `children.first_name + last_name` | — |
| `[VELI_ADI_SOYADI]` | birincil veli (`is_primary`), yoksa yasal temsilci, yoksa ilk veli — `guardians.full_name` | noktalı boşluk |
| `[IL]` (madde 1 ve 19) | `organizations.city` | noktalı boşluk |
| `[EGITIM_YILI]` | `aktif_egitim_yili()` → "2026/2027" biçimi (resmî metin `……/……` yazar; tire yerine bölü) | — |
| `[AYLIK_KATKI_PAYI]` | ücret planı **aylık** ise (`fee_plans.period = 'monthly'`) `amount`; dönemlik/yıllık planda ya da plan yoksa noktalı boşluk (okul elle yazar) | noktalı boşluk |
| `[MADDE_SAYISI]` | 19 + okulun ek madde sayısı (`contract_terms` aktif sürümündeki madde sayısı; bkz. spec E13) | 19 |
| `[TARIH]` | üretim tarihi (gg.aa.yyyy) | — |
| Öğrenci Velisi / Adı Soyadı | `[VELI_ADI_SOYADI]` ile aynı kişi; imza boş | noktalı boşluk |
| Okul Müdürü / Adı Soyadı | sistemde "müdür" alanı YOK → noktalı boşluk (elle) | noktalı boşluk |

**Okulun ek maddeleri:** Ekin son satırındaki yıldızlı not, okul yönetimine yönetmeliğe aykırı olmamak
kaydıyla madde ekleme yetkisi verir. G46'da okul metni (`contract_terms`, K-G46-2 "Özel Hususlar")
tam da bu yetkinin ürünüdür: 19. maddeden sonra **20, 21, …** numarasıyla basılır, "İş bu sözleşme N
madde olup" cümlesindeki N buna göre hesaplanır. Yıldızlı not sözleşmenin parçası olduğu için her
çıktıda aynen basılır.

**Ödeme planı tablosu (K-G46-3):** Resmî metinde tek bir "aylık katkı payı" boşluğu vardır; taksit
takvimi ve elle alanlar (indirim, yemek, servis, ek not) resmî maddelere DOKUNMADAN, **1. maddenin
hemen altında** "Ödeme planı" başlıklı girintili bir tablo olarak basılır (spec E13). Tablo bilgi
amaçlıdır; sözleşmenin hükmü resmî maddelerdir.
