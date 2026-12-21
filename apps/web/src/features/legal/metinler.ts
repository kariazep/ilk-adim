import type { HukukiMetinTuru } from './surumler';

// apps/web/src/features/legal/metinler.ts — G61 Dalga B. Bu dosyadaki
// gövdeler mevzuat aktarımına dayalı EN İYİ ÇABA ürünüdür, hukuki tavsiye
// DEĞİLDİR; yayın öncesi hukukçu incelemesi bekliyor (yol haritası U1).
// Sürüm `surumler.ts`'te; metin değişince sürüm yükselir, eski metin git
// geçmişindedir. Bu dosya YALNIZ `platform-metin-govdesi.tsx` tarafından
// statik import edilir (G108: `/hukuki/*` sayfası gövdeyi o ortak bileşenden
// alır; Y7-7: modal ve giriş ekranları kalktı) — `routes/hukuki/metin.tsx`
// içinden DOĞRUDAN import EDİLMEZ (bkz. tests/legal-lazy-guard.test.ts); metin gövdesi
// ayrı bir chunk'ta kalır.
//
// Metne okul adı, e-posta adresi, unvan veya adres GÖMÜLMEZ; işletmeci
// kimliği "işbu metnin üstünde belirtilen işletmeci" ifadesiyle anılır ve
// canlı sabitlerden (`URUN_ADI`, `DESTEK_EPOSTA`) ayrı bir blokta,
// `platform-metin-govdesi.tsx` tarafından (modal ve herkese açık `/hukuki/*`
// sayfası) gösterilir.
export const HUKUKI_METINLER: Record<HukukiMetinTuru, string> = {
  platform_aydinlatma: `VERİ SORUMLUSU

Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun 10'uncu maddesi ile Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ'in 5'inci maddesi uyarınca hazırlanmıştır. Bu aydınlatma metni kapsamında veri sorumlusu, işbu metnin üstünde belirtilen işletmecidir; işletmecinin kimlik ve iletişim bilgilerini bu metnin açıldığı ekranın üst kısmındaki bilgi bloğunda bulabilirsiniz. Bu metin yalnızca platformu işleten işletmecinin, platform hesabı sahiplerine ait verileri işlemesini kapsar. Bir okulun kayıtlı öğrencilerine ve velilerine ait veriler için ayrı bir aydınlatma çerçevesi geçerlidir; ayrıntı aşağıdaki "Çocuk ve Veli Verilerinde Sorumluluk" bölümündedir.

KİMİN VERİSİ İŞLENİYOR

Bu metin, platformda bir hesabı bulunan gerçek kişilerin verilerini kapsar: okulu platforma kaydeden kurucu, okul yönetiminde görevli yönetici, öğretmen ve muhasebe rolündeki personel hesapları ile veli hesapları. Bir okulun öğrencilerine ait kayıt, devamsızlık, sağlık ve benzeri veriler bu metnin kapsamı dışındadır; bu veriler için veri sorumlusu okuldur ve okul kendi aydınlatma metnini sağlar.

İŞLENEN VERİLER

Hesap açılışında ve kullanımı sırasında şu veri kategorileri işlenir: kimlik verisi (ad soyad), iletişim verisi (e-posta adresi), hesap güvenliği verisi (şifrenin okunabilir hâli hiçbir zaman saklanmaz; yalnızca tek yönlü bir özeti tutulur), oturum açma zamanı ve IP adresi kayıtları (kimlik doğrulama altyapısı tarafından güvenlik amacıyla tutulur), etkinleştirilmişse iki aşamalı doğrulama için gerekli sır ve kurtarma kodları, hesabın platform üzerinde gerçekleştirdiği önemli işlemlerin denetim kaydı ve bir destek talebi açıldığında paylaşılan mesaj içeriği. Yardım Merkezi'ne yazdığınız soru metni yalnızca yanıt üretmek için işlenir ve platformda saklanmaz.

GOOGLE İLE GİRİŞ

Hesabınızı Google hesabınızla açmayı ya da Google ile giriş yapmayı seçerseniz, Google'dan adınız, e-posta adresiniz, Google hesap tanımlayıcınız ve varsa profil fotoğrafınızın bağlantısı alınır; Google şifreniz platforma iletilmez ve bu yolla açılan hesapta platforma ait bir şifre özeti tutulmaz. Giriş sırasında Google'ın verdiği geçici erişim anahtarı yalnızca kullandığınız tarayıcıda, oturum bilgisiyle birlikte saklanır. Bu seçenek isteğe bağlıdır; e-posta ve şifreyle giriş her zaman kullanılabilir. Google, giriş sırasında kendi gizlilik politikasına göre ayrı bir veri sorumlusu olarak hareket eder ve platforma hangi tarihte giriş yapıldığı bilgisini kendi kayıtlarında tutabilir; bu, yurt dışına aktarım sayılabilir.

İŞLEME AMACI VE HUKUKİ SEBEP

Veriler öncelikle hesabın açılması ve hizmetin sözleşme kapsamında sunulabilmesi amacıyla işlenir; bu işlemenin hukuki sebebi Kanun'un 5'inci maddesinin ikinci fıkrasının (c) bendi uyarınca bir sözleşmenin kurulması veya ifasıyla doğrudan doğruya ilgili olmasıdır. Hesap güvenliğinin sağlanması, kötüye kullanımın önlenmesi ve denetim izinin tutulması, işletmecinin meşru menfaatine dayanır (aynı fıkranın (f) bendi). Mevzuattan doğan bir yükümlülüğün yerine getirilmesi gerektiğinde (aynı fıkranın (ç) bendi) ilgili veriler bu sebeple de işlenebilir.

AKTARIM

Hesap verileri, barındırma ve kimlik doğrulama hizmeti için kullanılan Supabase altyapısında, Avrupa Birliği sınırları içindeki bir veri merkezinde tutulur; bu, ilke olarak yurt dışına aktarım sayılabilir ve hizmet sağlayıcıyla yapılan sözleşme bu aktarımı güvence altına alır. Giriş ekranında robot doğrulaması etkinleştirilmişse, yalnızca etkin olduğu dönemlerde, Cloudflare Turnstile hizmeti kullanılır. Uygulama hatalarının teşhisi için Sentry hizmeti, yine Avrupa Birliği içinde, sınırlı ve teknik nitelikte hata kayıtları işler. Platformun Yardım Merkezi, uygulamanın kullanımına ilişkin sorularınızı yanıtlamak için Google'ın Gemini API üzerinden sunduğu Gemma yapay zekâ modelini kullanır; yazdığınız soru metni, kimlik numarası, telefon, IBAN ve e-posta gibi numaralar otomatik olarak gizlendikten sonra bu sağlayıcıya iletilir. Sağlayıcının ücretsiz hizmet katmanında iletilen metin, sağlayıcı tarafından hizmetlerinin geliştirilmesi amacıyla kullanılabilir ve insan incelemesinden geçebilir; bu nedenle sorularınıza kişisel bilgi yazmayınız. Bu, yurt dışına aktarım sayılabilir. Okulların personeline sunduğu yazı taslağı araçları okulun kendi aydınlatma metninin konusudur.

SAKLAMA SÜRESİ

Hesap verileri, hesap silinene kadar saklanır. Denetim kayıtları, ilgili okulun belirlediği süre boyunca veya mevzuatın öngördüğü asgari süre boyunca, hangisi daha uzunsa o esas alınarak tutulur. Hesabınızın veya verilerinizin silinmesini talep etmek için platformun destek başvuru kanalını kullanabilirsiniz; talebiniz Kanun'a uygun şekilde değerlendirilir ve sonuçlandırılır.

HAKLARINIZ VE BAŞVURU YOLU

Kanun'un 11'inci maddesi uyarınca; verilerinizin işlenip işlenmediğini öğrenme, işlenmişse buna ilişkin bilgi talep etme, işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme, yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini isteme, kanunda öngörülen şartlarda silinmesini veya yok edilmesini isteme, bu işlemlerin aktarıldığı üçüncü kişilere bildirilmesini isteme, işlenen verilerin münhasıran otomatik sistemlerle analiz edilmesi suretiyle aleyhinize bir sonucun ortaya çıkmasına itiraz etme ve kanuna aykırı işleme sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme haklarına sahipsiniz. Bu haklarınızı kullanmak için Tebliğ'e uygun biçimde yazılı olarak, platformun destek başvuru kanalı üzerinden işletmeciye ulaşabilirsiniz.

ÇOCUK VE VELİ VERİLERİNDE SORUMLULUK

Öğrencilere ve velilere ait kayıt, sağlık, iletişim ve benzeri veriler için veri sorumlusu, işbu platformu işleten taraf değil, o veriyi toplayan okuldur; bu veriler platform üzerinde okulun bir işleyeni sıfatıyla barındırılır. Bu verilere ilişkin aydınlatma ve açık rıza metinleri okul tarafından sağlanır ve veli portalındaki "Onaylarım" ekranından görüntülenebilir.

DEĞİŞİKLİK VE SÜRÜM

Bu metin güncellendiğinde sürüm numarası yükseltilir ve değişiklik tarihiyle birlikte yayımlanır; güncel sürüm bu ekranın üst kısmında gösterilir. Önceki sürümlerin metni, işletmecinin kayıtlarında saklı tutulur.`,
  kullanim_kosullari: `TARAFLAR VE KABUL

Bu kullanım koşulları, işbu metnin üstünde belirtilen işletmeci ile platformda hesap açan taraf arasında, hesabın oluşturulmasıyla birlikte yürürlüğe girer. Bir okulu temsilen hesap açan kurucu, bu koşulları okul adına kabul etmiş sayılır ve okul adına bağlayıcı taahhütte bulunma yetkisine sahip olduğunu beyan eder. Hesap açan veya bir davet üzerine platforma katılan her kullanıcı, bu koşulları kabul ederek platformu kullanmaya başlar.

HİZMETİN TANIMI

Platform, birden fazla okulun aynı altyapıyı ayrı ayrı ve birbirinden izole biçimde kullandığı, bulut tabanlı bir okul yönetim sistemidir. Hizmet kapsamında öğrenci kaydı ve kura süreçleri, devamsızlık takibi, veli iletişimi ve duyurular, personel ve muhasebe süreçleri, belge ve sözleşme takibi ile yapay zekâ destekli Yardım Merkezi ve isteğe bağlı yazı taslağı araçları gibi modüller yer alır; sunulan modüllerin kapsamı, okulun tercih ettiği pakete göre değişebilir. İşletmeci, hizmeti sürekli geliştirir; modüllerin işlevlerinde zaman içinde iyileştirme ve güncelleme yapılabilir, bu güncellemeler hizmetin temel niteliğini değiştirmediği sürece ayrıca bir onay gerektirmez.

HESAP VE GÜVENLİK

Hesap sahibi, kayıt sırasında verdiği bilgilerin doğru ve güncel olduğunu taahhüt eder ve bilgilerinde değişiklik olduğunda bunları platform üzerinden güncel tutar. Şifrenin gizliliğinden ve hesap üzerinden gerçekleştirilen işlemlerden hesap sahibi sorumludur; şifrenin üçüncü kişilerle paylaşılmaması, tahmin edilmesi güç bir şifre seçilmesi ve şüpheli bir erişim fark edildiğinde şifrenin derhâl değiştirilmesi gerekir. Platform iki aşamalı doğrulama seçeneği sunar; hassas roller (kurucu ve yönetici gibi geniş yetkili roller) için bu seçeneğin etkinleştirilmesi önerilir. Hesabın paylaşılan veya ortak kullanılan bir cihazdan açılması durumunda, işlem bitiminde oturumun kapatılması kullanıcının sorumluluğundadır. Okul, kendi personelinin rollerini ve yetkilerini güncel tutmak, görevi sona eren personelin hesabını zamanında devre dışı bırakmakla da yükümlüdür.

DENEME SÜRESİ VE ABONELİK

Yeni kaydolan okullara, kredi kartı bilgisi istenmeksizin otuz günlük ücretsiz bir deneme süresi tanınır. Deneme süresi sonunda hizmetin devamı için bir abonelik talebinin platform üzerinden iletilmesi gerekir; abonelik talebi işletmeci tarafından değerlendirilir ve onaylanmasıyla birlikte hizmet bedeli, ödeme dönemi ve fatura bilgileri ayrıca kararlaştırılır. Her paket, kullanıcı sayısı, öğrenci sayısı veya belirli modüllerin kullanımı bakımından sınırlara sahip olabilir; bu sınırlar paket açıklamasında belirtilir ve okul, seçtiği paketin sınırlarını aşan bir kullanım ihtiyacı duyduğunda paket yükseltme talebinde bulunabilir. Abonelik süresi sona erdiğinde veya yenilenmediğinde, hesap salt okunur duruma geçebilir ya da erişim askıya alınabilir; bu durumda veri kaybı yaşanmaz, yalnızca yeni kayıt girişi ve düzenleme geçici olarak kısıtlanır. Askıya alınan bir hesabın verileri, aşağıdaki "Verilerin İadesi ve Silinmesi" bölümünde belirtilen sürelerle saklanmaya devam eder.

OKULUN YÜKÜMLÜLÜKLERİ

Okul, öğrencilerine ve velilerine ait verilerin veri sorumlusu sıfatını taşır ve bu verilerin işlenmesi için gerekli aydınlatma ile açık rızaları kendisi temin etmekle yükümlüdür. Okul, platformu kullanırken yürürlükteki mevzuata, özellikle kişisel verilerin korunmasına ilişkin mevzuata uygun davranmayı ve kendi personeline verdiği yetkileri görev tanımıyla sınırlı tutmayı taahhüt eder. Okul, platforma girilen bilgilerin (öğrenci, veli, personel kayıtları dâhil) doğruluğundan ve güncelliğinden de sorumludur. Personelin platform üzerindeki yetkilerinin kötüye kullanılmasından doğan sonuçlardan okul sorumludur; bu sorumluluk, işletmecinin kendi yükümlülüklerini ayrıca ortadan kaldırmaz.

PLATFORMUN YÜKÜMLÜLÜKLERİ

İşletmeci, okulun verileri bakımından bir veri işleyen sıfatıyla hareket eder ve teknik ile idari güvenlik önlemlerini almakla yükümlüdür. Taraflar arasında ayrıca bir veri işleme sözleşmesi imzalanabilir; bu sözleşme, işletmecinin veri işleyen sıfatıyla üstlendiği yükümlülükleri ayrıntılandırır. İşletmeci, makul aralıklarla yedekleme yapar, erişim yetkilerini teknik olarak okul bazında izole eder ve hizmeti etkileyen önemli bir güvenlik olayı meydana geldiğinde ilgili okulu makul sürede bilgilendirir. İşletmeci, hizmetin sürekliliğini sağlamak için makul ölçüde çaba gösterir; planlı bakım çalışmaları mümkün olduğunca önceden duyurulur.

YASAK KULLANIMLAR

Platform; başka bir kişinin hesabına yetkisiz erişim sağlamak, sistemin işleyişini bozmaya yönelik teknik müdahalelerde bulunmak (aşırı otomatik istek göndermek, güvenlik açığı aramak gibi), verileri amacı dışında ve hukuka aykırı biçimde işlemek veya üçüncü kişilerle paylaşmak, kişilik haklarını ihlal eden veya yanıltıcı içerik yüklemek, platformu bir başka ürün veya hizmeti taklit etmek amacıyla kullanmak gibi amaçlarla kullanılamaz. Bu maddenin ihlali, ihlalin ağırlığına göre hesabın uyarılması, askıya alınması veya feshedilmesi sonucunu doğurabilir.

ASKIYA ALMA VE FESİH

İşletmeci; bu koşulların, ödeme yükümlülüklerinin veya mevzuatın açıkça ihlal edildiği durumlarda, önceden makul bir bildirimde bulunarak hesabı askıya alabilir veya feshedebilir. Okul, hesabını istediği zaman kapatabilir; kapatma talebi platformun destek başvuru kanalı üzerinden iletilir.

VERİLERİN İADESİ VE SİLİNMESİ

Okul, hesabı aktifken kendi verilerini dışa aktarabilir. Hesabın kapatılması talep edildiğinde, veriler mevzuatın izin verdiği ölçüde ve makul bir süre içinde silinir; Kanun kapsamındaki bir silme talebi, platformun ilgili talep akışı üzerinden değerlendirilir ve sonuçlandırılır.

SORUMLULUĞUN SINIRI

Platform "olduğu gibi" sunulur; işletmeci, planlı bakım dışında hizmetin kesintisiz olacağını taahhüt etmez, ancak makul özeni gösterir. İşletmecinin sorumluluğu, doğrudan ve kanıtlanabilir zararlarla sınırlıdır; dolaylı zararlar, kâr kaybı veya veri kaybından doğan dolaylı sonuçlar bu sorumluluğun dışındadır; bu sınırlama, emredici mevzuatın izin verdiği ölçüde uygulanır.

DEĞİŞİKLİKLER VE SÜRÜM

Bu koşullar zaman zaman güncellenebilir; güncelleme durumunda sürüm numarası yükseltilir ve güncel sürüm bu ekranın üst kısmında gösterilir. Önemli değişikliklerde kullanıcılar makul bir yöntemle bilgilendirilir.

UYGULANACAK HUKUK VE YETKİ

Bu koşulların yorumlanmasında ve uygulanmasında Türkiye Cumhuriyeti hukuku uygulanır; koşullardan doğabilecek uyuşmazlıklarda İstanbul mahkemeleri ve icra daireleri yetkilidir.

İLETİŞİM

Bu koşullara ilişkin sorularınız için platformun destek başvuru kanalını kullanabilirsiniz; iletişim bilgileri bu metnin görüntülendiği ekranın üst kısmındaki bilgi bloğunda yer alır.`,
};
