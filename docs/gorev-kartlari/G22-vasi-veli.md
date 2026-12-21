## G22 · Vasi / veli ilişki modeli

**TİP:** Uygulama · **Senin maddin:** 18 · **Bağımlılık:** G20 · **Oturum:** 2-3

```
GÖREV: Öğrenciye veli dışında vasi de eklenebilmesini sağla.

MODELLEME KARARI — buna aynen uy
Öğrenci tablosuna "vasi_ad" gibi kolonlar EKLEME. Bunun yerine öğrenci ile
yetişkin arasındaki ilişkiyi tutan ayrı bir tablo kur.
Neden: bir öğrencinin anne, baba, vasi, büyükanne gibi birden fazla ilgilisi
olabilir; her birinin farklı yetkileri vardır (bildirim alma, çocuğu teslim
alma, karar verme). Kolon eklersek her yeni ilişki tipi için tabloyu yeniden
değiştirmemiz gerekir.

ŞEMA
student_guardians tablosu:
- id, student_id, user_id (veya guardian_id), location_id
- iliski_tipi: anne | baba | vasi | büyükanne | büyükbaba | diğer
- birincil_mi (boolean) — okulun ilk arayacağı kişi
- yasal_temsilci_mi (boolean) — resmi belgeleri imzalama yetkisi
- teslim_alabilir_mi (boolean) — çocuğu okuldan teslim alma yetkisi
- bildirim_alir_mi (boolean)
- acil_durum_sirasi (integer)
- Vasi ise: mahkeme_karari_belge_url, karar_tarihi, karar_no, mahkeme_adi
- notlar, aktif, oluşturma/güncelleme

KURALLAR
- Her öğrencinin en az bir "birincil" ilgilisi olmalı
- Aynı anda birden fazla "birincil" olamaz
- "yasal_temsilci_mi" işaretli en az bir kayıt olmalı
- Vasi kaydında mahkeme kararı belgesi zorunlu olsun
- Bir yetişkin birden fazla öğrenciye bağlanabilmeli (kardeşler)
- Bir öğrenciye birden fazla yetişkin bağlanabilmeli

MEVCUT VERİNİN TAŞINMASI
Şu anki veli kayıtları bu tabloya taşınacak. Migration adımları:
1. student_guardians tablosunu oluştur
2. Mevcut veli kayıtlarını iliski_tipi='veli' (veya uygun değer),
   birincil_mi=true, yasal_temsilci_mi=true olarak aktar
3. Aktarım sonrası satır sayılarını karşılaştır ve raporla
4. Eski kolonları HEMEN SİLME — bir sürüm boyunca dursun, geri dönüş
   ihtiyacı olursa diye. Silme işini ayrı bir görev olarak planla.

ETKİLENEN YERLER — hepsini güncelle
- Öğrenci kayıt/başvuru formu
- Öğrenci detay sayfası (ilgililer listesi)
- Veli paneli: bir veli birden fazla çocuk görebilmeli, çocuk seçici gerekir
- Bildirim gönderimi: kime gideceği bildirim_alir_mi alanına göre belirlenir
- Teslim alma/çıkış kayıtları: teslim_alabilir_mi kontrolü
- Acil durum listesi ve yazdırılabilir acil durum formu
- Resmi yazılar: yasal_temsilci_mi olan kişiye gider
- RLS: bir yetişkin sadece bağlı olduğu öğrencilerin verisini görebilir

KABUL KRİTERLERİ
- [ ] Öğrenciye birden fazla ilgili eklenebiliyor
- [ ] İlişki tipi ve yetkiler ayrı ayrı ayarlanabiliyor
- [ ] Vasi kaydında mahkeme kararı belgesi zorunlu
- [ ] Birincil ilgili kuralı veritabanı seviyesinde korunuyor
- [ ] Mevcut veli kayıtları kayıpsız taşındı (satır sayısı doğrulandı)
- [ ] Veli paneli birden fazla çocuk destekliyor
- [ ] RLS: bir veli başka öğrencinin verisini göremiyor (test edildi)
- [ ] npm run build hatasız

YAPMA
- Öğrenci tablosuna vasi kolonları ekleme
- Eski veli kolonlarını bu görevde silme
- Bildirim gönderme mantığını bu görevde yazma (o G24'te)
- Veli panelinin tasarımını yeniden yapma
```
