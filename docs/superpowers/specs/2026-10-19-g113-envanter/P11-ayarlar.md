# P11 — Ayarlar: hub, Okul (bilgiler, hesaplar ve davetler, eğitim yılı devri), Kayıt ve Onaylar (KVKK, belge kataloğu + sözleşme ek maddeleri, ön kayıt ayarları), Günlük İşleyiş (günlük akış, devamsızlık uyarı ayarları), Hesabım (profil, giriş yöntemi, MFA); okul veri paketi, erişim kayıtları

> G113 keşif envanteri · 2026-10-19 · Sonnet 5.5 (max efor) salt-okuma denetimi, Opus 5.5 sentezi ayrı (tasarım belgesi §2.3). Okunan dosya: 112 · bakılan görüntü: 62 · ekran: 10 · bulgu: 66. Bu belge tarihli bir kayıttır (bulgular doğrulanmadan plana girmez; çürütme aşaması tasarım belgesinde).

## Ortak desenler

- (İYİ — korunacak) Tek kabuk ve tek sözleşme: her ayar sayfasında aynı yerleşim (breadcrumb → H1 → arama → grup şeridi → sayfa şeridi), konum URL'den türüyor; ayar-rotalari.ts rota/izin/yönlendirme/abonelik muafiyetini tek yerden veriyor; tek gruba erişen roller hub'ı görmeden ilk sayfaya düşüyor; mobilde '‹ Ayarlar' geri bağlantısı hub→sayfa akışını kuruyor; hub'ın iki sütunlu grup kartları (1/4 başlık + 3/4 satır) taranabilir ve mobilde tek sütuna iniyor.
- (İYİ) Dört durum disiplini her sayfada: yetkisiz → UnauthorizedState (sorgu atılmadan), yükleniyor → Skeleton, hata → EmptyState + 'Tekrar dene', boş → ekrana özgü metin; hata ve yetkisiz metinleri sade Türkçe. Yatay taşma 375 px'te hiçbir ayar sayfasında yok (tarama ölçümü).
- (İYİ) Veri güvenliği ve geri alınamazlık özeni: kaydedilmemiş değişiklikte useBlocker + beforeunload (yalnız pathname değişince sorar, çıpa atlaması sormaz); imha süresi ve 2FA kapatma gibi geri alınamaz işlemlerde ConfirmDialog (danger) ve yöne göre ayrışan düğme metinleri ('Süreyi Kaydet' / 'İmhayı Kapat'); hukuki metin ve sözleşme maddeleri değiştirilemez-sürümlü ve sürüm geçmişi görünür; okul veri paketi fail-closed (log önce, MFA, hassas veri onayı); kurtarma kodları tek seferlik, yazdırılabilir.
- (İYİ) Erişilebilir ad ve dil disiplini: satır alanlarında kaydın adını taşıyan aria-label ('Acil Durumlarda Başvuru Formu — zorunluluk'), role=alert hata satırları, aria-current, tutarlı odak halkası, tema radyoları adlı; denetim kaydı sözlüğü 145 işlemi sade Türkçe etiketliyor (ham enum ekrana çıkmıyor).
- (SORUN) İki katlı yatay sekme şeridi + H1 = grup adı (KARAR-018): dört sayfa aynı 'Okul' H1'ini, üç sayfa aynı 'Kayıt ve Onaylar' H1'ini taşıyor, sayfa adı yalnız şeritte; tarayıcı sekme başlığı her ayar sayfasında 'İLK ADIM PORTAL — Okul Yönetim Sistemi' (Playwright ile doğrulandı, sayfa başına başlık yönetimi yok). İçerik başlamadan önce ≈390–500 px üst gezinti katmanı (topbar + breadcrumb + H1 + arama + grup şeridi + sayfa şeridi + 'Bu sayfada'). Light temada grup şeridi zemini görünmez (natural-cream #FAF8F5 / sayfa #F4FAF6 = 1.00:1), koyuda 1.20:1: iki temada farklı görünüm. Tek öğeli şerit ve işlevsiz geri bağlantı (öğretmen/muhasebe/veli). Kararı değiştirmek kullanıcıya düşer.
- (SORUN) Karışık kaydetme modeli ve boş sayfa başlığı: Kaydet düğmeli formlar (Okul, Ön Kayıt, Günlük Akış, Hesabım), anında yazan alanlar (Logo, Tema, Evrak satırları — başarı bildirimi yok), onaylı yazımlar (Saklama), değiştirilemez sürüm yayınları (hukuki metin, sözleşme); aynı bölümde hangi değişikliğin kaydolduğu sayfadan sayfaya değişiyor. PageHeader'ın description ve actions alanları hiçbir ayar sayfasında kullanılmıyor: birincil eylem (Belge Ekle, Personel Davet Et, Yeni yıla devret) sayfanın başlığında değil, içeriğin ortasında/altında; kaydetme bölüm sonunda.
- (SORUN) Kontrast: form kontrollerinin sınırı natural-border #DCEAE0 = beyaz kartta 1.24:1, koyu kartta 1.20:1 — Input, Textarea, Select, Checkbox, Radio kenarı ve Switch KAPALI rayı (1.18–1.24:1) WCAG 1.4.11'in 3:1 eşiğinin çok altında; G101 yalnız düğmeyi düzeltti (natural-border-strong 3.66:1) ve alan kenarını bilerek bıraktı. Birincil düğme #12A150 / beyaz 3.37:1 (15px/600) bilinçli kabul edilmiş AA-altı; natural-accent #047857 dolgu aynı işi 5.48:1 ile yapıyor. İkisi de kullanıcı kararı.
- (SORUN) Hiyerarşi ve tipografi: bölüm başlıkları tutarsız (24px/600 'Uyarı kuralları' ve 'Belge Kataloğu' — H1 ile aynı boyut; 18px/600 'Üyeler', 'Devir geçmişi', 'İki Aşamalı Doğrulama'; Nunito 18px/700 CardTitle ve KatlanirBolum); yardım ve etiket metinleri 12px ve ekran öğelerinin ~%84'ü bu boyutta (evrak 1280: 225/269 düğüm) — geniş yaş aralığındaki okul personeli için küçük. Aynı sayfada Card, çıplak bölüm ve KatlanirBolum karışıyor (Hesabım, Devamsızlık); içerik genişliği sayfadan sayfaya max-w-lg / 2xl / 3xl / tam. Her kart aynı kenar + gölge + 2xl köşe: önemli ile ikincil ayrışmıyor.
- (SORUN) Katlı bölüm kullanımı: sık/birincil eylemler kapalı bölümlerin içinde saklanıyor (Personel davet formu 'Bekleyen Davetler' altında, Okul Veri Paketi, hukuki metin yayını); durum hatırlanmıyor; açılınca içerik başlığa yapışık (içerik alanında üst boşluk yok); 'Bu sayfada' çıpaları 12px düz metin, 768 px'te 17 px yüksekliğinde (md:min-h-0 varsayımı iPad dokunmatik için yanlış).
- (SORUN — uygulama geneli) Dialog bileşeni yükseklik sınırı ve kaydırma taşımıyor: 375×667'de 'Belge Ekle' diyaloğu 880 px, y=−107 px — başlık, kapat (X) ve 'Vazgeç / Kaydet' düğmeleri ekran dışında ve ulaşılamaz (Playwright ölçümü); DialogHeader ile gövde arasında boşluk yok. Ayarlar'da Belge Ekle, Talebi işle/reddet, Davet bağlantısı, Yeni kod üret diyaloglarını etkiliyor.
- (SORUN) Ayar araması ve genel arama: indeks elle yazılmış 44 kayıt (sayfa adları ve Okul Veri Paketi, Rıza tarihçesi, Verilerim, Ön kayıt kodu/dönem alanları kapsam dışı: 'evrak', 'veri paketi', 'excel', 'kurtarma', 'dönem', 'kod' → 0 sonuç; 'indir' → 'E-posta' gürültüsü); genel Ctrl+K ayarları hiç bulmuyor ('kvkk', 'saklama', 'şifre', 'tema', 'yıl devri' → boş); arama kutusuna yazınca sayfa içeriği sökülüyor ve alt bileşen formlarındaki kaydedilmemiş giriş sessizce kayboluyor (Devamsızlık eşik 77 → 5); arama sonuç sayısı duyurulmuyor.
- (SORUN) Metin tutarlılığı: hitap karışık ('sen': yayımlarsın, belirlersin, paylaştığın, 'İlk sürümü aşağıdan yayımla', 'Profilin güncellendi.' — 'siz': belirleyin, görebilirsiniz); '&' / 've' farkı ('KVKK & Onaylar' ↔ 'KVKK ve Onaylar', 'Hesaplar & Davetler' ↔ 'Hesaplar ve Davetler'); bayat yol adları ('Ayarlar > KVKK & Onaylar bölümünden', 'Profilim → Güvenlik bölümünden'); jargon ('MFA' / 'İki aşamalı doğrulama', 'İmha Kapalı', 'pasifleştir', 'Ayrılan çocuk' / 'Öğrenci', 'doğrulayıcı uygulama'); aynı etiket iki ekranda ('Evrak' hem sidebar'da evrak takibi hem ayarlarda belge kataloğu; 'Ön Kayıt' hem başvuru kuyruğu hem form ayarı); tema 'Gündüz/Gece' ↔ 'Açık/Koyu'; bir ekranın hata/yetkisiz metni başka ekrandan ödünç (Günlük Akış: 'Bülten yüklenemedi').
- (SORUN) Doğrulanan işlevsel kusurlar: Devamsızlık kural eşiği düzenlenemiyor (string/number uyuşmazlığı, İngilizce hata; test kapsamı yok); mükerrer kural hatası görünmüyor; Hesaplar listesine veli hesapları giriyor ve veli satırında 'Kurucu' seçeneği sunuluyor; Ön Kayıt durum rozeti kaydedilmemiş değeri gösteriyor; ConsentBadge kırmızı tam genişlik şeride dönüşüyor; yıl devrinde hedef yıl hiçbir adımda söylenmiyor, 375'te sınıf planı tablosu kullanılamıyor.
- (SORUN — mobil/tablet) 375'te sayfa şeridinde 4. sekme görünür alan dışında ve kaydırma ipucu yok (scrollWidth 498 > clientWidth 343, mask yok); Switch hedefi 44×24 px (min 44 standardı altında); tablo-içi giriş formları (sınıf planı) kart dönüşümü almıyor; 768'de Hesaplar tablosu sıkışıyor (işlem etiketleri 2–3 satıra sarıyor).
- (SORUN — kabuk, Ayarlar'ı etkileyen) Koyu temada kenar çubuğu yeşil→kahve dikey gradyanlı ve yaprak desenli, açık temada doygun yeşil; 12px etiket yoğunluğu ve hep aynı kart kalıbı birlikte 'iş aracı' yerine 'dekoratif şablon' izlenimi veriyor. Kabuk P01 kapsamında; burada yalnız Ayarlar'ı da etkilediği için not edildi.
- (Tutarlılık/i18n) Bileşen içine gömülü metinler: AdimPatikasi ('tamamlandı', 'sırada', 'bekliyor', '0/4 tamamlandı'); hesaplar.tsx yerel ROL_ETIKET kopyası; ayar-dizini.ts'te messages'tan elle kopyalanmış metinler (bayatlama riski ve 'sen/siz' sapması bu kopyalardan geliyor).

## Modül notu

Ayarlar bölümü yapısal olarak sağlam ve diğer modüllere göre disiplinli: tek kabuk (SettingsShell), tek rota sözleşmesi (ayar-rotalari.ts), her sayfada dört durum, kaydedilmemiş değişiklik koruması, sürümlü/değiştirilemez hukuki metin, fail-closed veri paketi, sade Türkçe denetim sözlüğü ve 375 px'te yatay taşma yok. Hub'ın iki sütunlu grup kartları ve çıpa/arama fikri korunmalı. Bu denetimde yerel dev sunucuda Playwright ile (yalnız okuma, hiçbir kayıt kaydedilmedi) hub görüntülerini, açılır bölümleri, sihirbaz adımlarını ve kritik akışları canlı doğruladım.  En büyük sorunlar (etki sırasıyla): (1) Devamsızlık kural eşiği düzenlenemiyor — string/number uyuşmazlığı İngilizce hata veriyor, mükerrer kural hatası ise hiç görünmüyor; (2) Hesaplar listesi veli hesaplarını karıştırıyor ve veli satırında 'Kurucu' seçeneği sunuyor, davet formu kapalı 'Bekleyen Davetler' bölümünde saklı; (3) Yıl devri sihirbazı hedef yılı hiç söylemiyor, 375'te plan tablosu kullanılamıyor; (4) KVKK sayfası dokuz işi tek sayfada topluyor, hukuki metin yayını onaysız ve etkisini söylemiyor, ConsentBadge kırmızı şeritlere dönüşüyor; (5) uygulama genelinde diyalog 375×667'de taşıyor (Belge Ekle'nin başlığı ve Kaydet düğmesi ulaşılamaz), form kenarı/anahtar kapalı konumu 1.24:1, ayar araması eksik kapsamlı ve alt formlarda veri kaybettiriyor.  Önerilen yön: ayarları iki yatay sekme şeridinden çıkarıp sol yan menülü iki sütunlu bir kabuğa taşı (H1 = sayfa adı, grup breadcrumb'da; <lg'de mevcut hub→sayfa akışı korunur; tek gruba erişen rollerde kabuk tamamen sadeleşir), tek kaydetme modeli (anında kaydeden satırlar 'Kaydedildi ✓' gösterir, çok alanlı formlar yapışkan kaydet çubuğuna kavuşur), ortak 'ayar satırı' bileşeni (etiket + sonucu anlatan açıklama solda, kontrol sağda), KVKK'yı 'Gizlilik ve Veri' grubunda beş sayfaya böl, hub satırlarına durum çipi ekle, aramayı sayfa/bölüm/alan adlarıyla genel Ctrl+K'ya bağla. Kullanıcıya düşen kararlar: KARAR-018 (H1 = grup adı), birincil düğme yeşili (#12A150 / beyaz 3.37:1, AA-altı bilinçli kabul), form alanı ve anahtar kenarının natural-border-strong'a taşınması (G101 yalnız düğmeyi kapsadı), Tema v2 paletinin kendisi. Tasarım eleştirisi: sayfalar aynı gölge/köşe/kenarlı kartlarla kuruluyor; hiyerarşi tipografi ve boşlukla değil kutularla sağlanıyor; modern B2B ayarlarında daha düz, hairline ile ayrılmış satırlar ve yalnız özet/tehlikeli işlem alanlarında kart kullanımı daha profesyonel okunur.

## Ekranlar

- /settings — Ayarlar (owner (Kurucu), admin (Yönetici), teacher / accounting: hub hiç görünmez, /settings/hesabim'e Navigate replace edilir, parent (Veli): /settings RequireStaff içinde olduğundan /portal/parent'a döner) · 3 eylem · 1 alan · 1 liste · 4 bulgu
- /settings/okul/bilgiler — Okul (owner (Kurucu), admin (Yönetici)) · 8 eylem · 5 alan · 0 liste · 4 bulgu
- /settings/okul/hesaplar — Okul (owner (Kurucu), admin (Yönetici; member.invite), teacher/accounting/parent: UnauthorizedState) · 12 eylem · 3 alan · 2 liste · 8 bulgu
- /settings/okul/egitim-yili — Okul (owner (Kurucu), admin (Yönetici; org.settings)) · 19 eylem · 9 alan · 3 liste · 7 bulgu
- /settings/kayit/kvkk — Kayıt ve Onaylar (owner (Kurucu): tüm bölümler, admin (Yönetici; org.privacy): sayfa açık; 'Okul Veri Paketi' ve 'İşlem ve Erişim Kayıtları' görünmez (org.audit yalnız owner), teacher / accounting / parent: UnauthorizedState) · 22 eylem · 11 alan · 6 liste · 12 bulgu
- /settings/kayit/evrak — Kayıt ve Onaylar (owner (Kurucu), admin (Yönetici; org.settings)) · 8 eylem · 11 alan · 2 liste · 8 bulgu
- /settings/kayit/on-kayit — Kayıt ve Onaylar (owner (Kurucu), admin (Yönetici; lottery.manage), Paket 'lottery' özelliği kapalıysa sayfa özellik-yok EmptyState'i gösterir) · 9 eylem · 3 alan · 0 liste · 5 bulgu
- /settings/isleyis/gunluk-akis — Günlük İşleyiş (owner (Kurucu), admin (Yönetici; org.settings)) · 9 eylem · 1 alan · 0 liste · 5 bulgu
- /settings/isleyis/devamsizlik — Günlük İşleyiş (owner (Kurucu), admin (Yönetici; org.settings)) · 12 eylem · 9 alan · 2 liste · 6 bulgu
- /settings/hesabim — Hesabım (owner (Kurucu), admin (Yönetici), teacher (Öğretmen), accounting (Muhasebe), parent (Veli) — sayfa RequireStaff dışında, abonelik muafiyetli; yetkisiz durumu yok) · 15 eylem · 8 alan · 3 liste · 7 bulgu

### /settings — Ayarlar

**Roller:** owner (Kurucu), admin (Yönetici), teacher / accounting: hub hiç görünmez, /settings/hesabim'e Navigate replace edilir, parent (Veli): /settings RequireStaff içinde olduğundan /portal/parent'a döner · **Amaç:** Okul yönetiminin bütün ayar sayfalarına beş grup kartıyla ve ayar araması üzerinden tek tıkla ulaşmayı sağlar.

**Dosyalar:** `apps/web/src/routes/router.tsx`, `apps/web/src/routes/settings/index.tsx`, `apps/web/src/features/settings/components/settings-shell.tsx`, `apps/web/src/features/settings/components/ayar-hub.tsx`, `apps/web/src/features/settings/ayar-gruplari.ts`, `apps/web/src/features/settings/ayar-rotalari.ts`, `apps/web/src/features/settings/ayar-dizini.ts`, `apps/web/src/features/settings/messages.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Hub'da breadcrumb ve şerit yok. Beş grup kartı (Okul · Kayıt ve Onaylar · Günlük İşleyiş · Abonelik ve Destek · Hesabım); her sayfa satırı doğrudan rota bağlantısı. Arama sonucu '#ayar-*' çıpasıyla ilgili sayfa bölümüne gider (kabuk kapalı bölümü açıp kaydırır). Grup kökleri (/settings/okul gibi) sayfa değildir, rolün ilk erişilebilir sayfasına yönlenir.

**Bölümler (sırayla):**

1. Arama kutusu (type=search, 'Ayar adı ya da açıklaması yaz')
2. Okul kartı: Okul Bilgileri · Kampüsler · Hesaplar ve Davetler · Eğitim Yılı
3. Kayıt ve Onaylar kartı: Ön Kayıt · Evrak · KVKK ve Onaylar
4. Günlük İşleyiş kartı: Günlük Akış · Devamsızlık
5. Abonelik ve Destek kartı: Abonelik (yalnız kurucu) · Destek
6. Hesabım kartı: Profilim
7. Arama sonuç listesi (arama doluyken kartların yerine geçer; satırda ad + açıklama + 'Grup › Sayfa')

**Eylemler:**

- **Ayarlarda ara** (arama alanı; Başlığın altı, solda (max-w-sm)): Yazdıkça sayfa içeriği yerine sonuç listesi gelir; ad + açıklamada Türkçe büyük/küçük harf duyarsız alt dize araması — koşul: Sonuçlar rolün iznine göre süzülür
- **Sayfa satırı (Okul Bilgileri, Kampüsler, Hesaplar ve Davetler, Eğitim Yılı, Ön Kayıt, Evrak, KVKK ve Onaylar, Günlük Akış, Devamsızlık, Abonelik, Destek, Profilim)** (link; Grup kartı, sağ sütun): İlgili ayar sayfasına gider (ad + açıklama + chevron) — koşul: Görünür sayfası olmayan grup hiç çizilmez; Abonelik yalnız owner
- **Arama sonucu satırı** (link; Arama sonuç listesi): Hedef sayfaya '#ayar-*' çıpasıyla gider; kabuk katlı bölümü açar, kaydırır, hedefe odak taşır (20 deneme × 200 ms) — koşul: Arama metni doluyken (ham <button>, design-guard istisnası 'Bölüm listesi')

**Veri giriş alanları:**

- Ayar araması › **Ayarlarda ara** (metin): Yok; boşluk kırpılır, boşken sonuç listesi kapanır — aria-label 'Ayarlarda ara'; 44 kayıtlık elle yazılmış indeks (AYAR_DIZINI); eşleşme ad + açıklama alt dizesi

**Listeler:**

- **Arama sonuçları** — sütunlar: Ayar adı, Açıklama, Konum (Grup › Sayfa); süzgeçler: Arama metni (ad + açıklama alt dizesi); sıralama: İndeks sırası; alaka sıralaması yok; sayfalama: Yok; kart dönüşümü: Zaten tek sütun satır listesi (mobilde de aynı); satır eylemleri: Satıra tıkla → sayfa + çıpa

**Dört durum:** yükleniyor — Yok: hub statik, izin süzmesi anlık (ağ çağrısı yok).; boş — Arama sonucu yoksa EmptyState 'Eşleşen ayar yok / Farklı bir kelimeyle yeniden deneyin.'; görünür sayfası kalmayan grup kartı hiç render edilmez.; hata — Yok (ağ çağrısı yok).; yetkisiz — Hub'ın kendi UnauthorizedState'i yok: tek gruba erişen roller (öğretmen, muhasebe) /settings/hesabim'e yönlendirilir, veli RequireStaff ile /portal/parent'a döner.

**Bulgular:**

- [orta · bilgi-mimarisi] Ayar araması kapsam dışı bırakıyor: indeks elle yazılmış 44 kayıt, sayfa adları ve bazı bölümler yok. Canlı ölçüm: 'evrak', 'veri paketi', 'excel', 'dışa aktar', 'kurtarma', 'kod', 'dönem', 'hesabım', 'profil' sorguları 0 sonuç döndürüyor; 'kvkk' yalnız 'KVKK aydınlatma onayı'nı getiriyor (KVKK ve Onaylar sayfasının kendisi yok); 'indir' alt dize olarak 'E-posta'yı ('adresindir') getiriyor. Okul Veri Paketi, Rıza tarihçesi, Güncel durum, Verilerim kartı ve Ön kayıt kodu/dönem/bilgi metni indekste hiç yok. Genel Ctrl+K da ayar sayfalarını bulmuyor ('kvkk', 'saklama', 'şifre', 'tema', 'yıl devri' boş; 'evrak' yalnız sidebar'daki evrak takibini döndürüyor). — kanıt: apps/web/src/features/settings/ayar-dizini.ts (AYAR_DIZINI, aramaEslesenler); apps/web/src/components/layout/komut-kutusu-mantik.ts (sayfalariSuz yalnız NavItem etiketi); canlı Playwright sorguları (scratchpad/p11-kirp/h-arama.cjs, g-komut.cjs) — öneri: İndeksi AYAR_ROTALARI + sayfa/bölüm/alan başlıklarından üret (sayfa adı, bölüm adı, alan adı dahil); eş anlamlılar ekle (evrak/belge, dışa aktar/indir/excel); eşleşen kelimeyi vurgula; sonuç sayısını role=status ile duyur; Ctrl+K 'Sayfalar' bölümüne ayar sayfalarını ve '#ayar-*' bölümlerini ekle.
- [düşük · ux] Hub salt bir bağlantı listesi; ayarın mevcut durumu hiçbir satırda görünmüyor (ön kayıt açık mı, iki aşamalı doğrulama etkin mi, saklama süresi tanımlı mı, abonelikte kaç gün kaldı). Kullanıcı 'neyi yapılandırmam gerekiyor' sorusunun yanıtını ayarların içine girmeden bulamıyor. — kanıt: apps/web/src/features/settings/components/ayar-hub.tsx (AyarHub satırı yalnız ad + açıklama + chevron); ayar-gruplari.ts — öneri: Satır sonuna Badge (5 tone) ile kısa durum çipi (Kapalı / Etkin değil / 12 gün kaldı); üstte yalnız eksik kritik ayarları sayan tek satırlık 'Kurulum önerileri' (okul telefonu girilmemiş, saklama süresi belirlenmemiş, 2FA etkin değil).
- [düşük · metin] Adlandırma tutarsız: 'Hesabım' grubunun tek sayfası hub'da 'Profilim' adını taşıyor, ama sayfanın H1'i 'Hesabım' ve sayfada 'Profilim' hiç geçmiyor; 'Günlük İşleyiş' grup açıklaması 'Modüllerin veliye dönük günlük davranışı' okul personeli için soyut; tek sayfalı 'Hesabım' için tam grup kartı (başlık + açıklama + tek satır) ağır. — kanıt: apps/web/src/features/settings/messages.ts (SETTINGS_METIN.gruplar.hesabim.sayfalar.profil, gruplar.isleyis.aciklama) — öneri: Hub satırı sayfa H1'iyle aynı ad olsun; açıklamayı eylem diliyle yaz ('Bültende ve devamsızlık bildirimlerinde veliye ne gideceğini seçin'); tek sayfalı grubu kişisel tek satır olarak göster.
- [düşük · erisilebilirlik] Arama sonuç sayısı ekran okuyucuya duyurulmuyor (sonuç listesinde aria-live yok); aynı sayfada beş nav landmark'ı birikiyor (Konum, Ayar grupları, Bu gruptaki sayfalar, Bu sayfada + kenar çubuğu), ekran okuyucu gezinmesi gürültülü. — kanıt: apps/web/src/features/settings/components/settings-shell.tsx (sonuç listesi), konum-cubugu.tsx, grup-seridi.tsx, sayfa-seridi.tsx, bu-sayfada.tsx — öneri: Sonuç sayısı için role=status; breadcrumb dışındaki iki şeridi tek landmark altında topla.

**Yeniden düzenleme fırsatları:**

- Hub'ı 'ayar paneli'ne çevir: her satırda durum çipi (mevcut Badge tone'ları) ve gerekiyorsa 'dikkat' sayacı; ≥lg'de kartları iki sütunlu ızgaraya al, tek sütun listesinin 1.100 px'e uzamasını ve sağ yarının boş kalmasını engelle.
- Arama kutusunu genel Ctrl+K paletine entegre et: sayfa adları, bölümler ve alanlar tek indekste; sonuçta eşleşen kelime vurgusu ve 'Grup › Sayfa' izi korunur.
- Üstte yalnız eksik kritik ayarları listeleyen sade bir 'Kurulum önerileri' satırı (telefon, saklama süresi, 2FA, ön kayıt kodu); tamamlanınca kendiliğinden kaybolur.
- Korunacak: kart içi iki sütun 'içindekiler' ritmi (1/4 başlık + 3/4 satırlar), tek tıkla hedef, başlık + tek cümle açıklama; mobilde tek sütun hâli zaten iyi.

**Görüntü notları:** Hub için hazır tarama görüntüsü yoktu; yerel dev sunucuda Playwright ile aldım (scratchpad/p11-kirp/hub-1280-acik.png, hub-1280-koyu.png, hub-375-acik.png, hub-arama-kvkk-1280.png, hub-arama-riza-1280.png). Beş grup kartı iki sütun (1/4 başlık + 3/4 satırlar), 375'te tek sütun; koyu tema tutarlı. H1 'Ayarlar' tek başına: açıklama ve eylem yok. Arama sonucu kartında ad + açıklama + 'Kayıt ve Onaylar › KVKK ve Onaylar' izi iyi okunuyor. Korunacaklar: kart ritmi, tek tıkla hedef, arama sonucundaki konum izi.

### /settings/okul/bilgiler — Okul

**Roller:** owner (Kurucu), admin (Yönetici) · **Amaç:** Okulun adını, şehrini, telefonunu, adresini ve logosunu günceller; bu bilgiler menüde, veli portalındaki Okul İletişim kartında ve resmî belgelerde görünür.

**Dosyalar:** `apps/web/src/routes/settings/okul/bilgiler.tsx`, `apps/web/src/features/settings/components/settings-shell.tsx`, `apps/web/src/features/settings/components/kaydedilmemis-uyari.tsx`, `apps/web/src/features/settings/api.ts`, `apps/web/src/features/settings/messages.ts`, `packages/shared/src/settings.ts`, `packages/shared/src/onboarding.ts`, `apps/web/src/components/ui/file-trigger.tsx`, `apps/web/src/components/ui/avatar.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Okul Bilgileri · Kampüsler · Hesaplar ve Davetler · Eğitim Yılı (SayfaSeridi); alt gezinme: Breadcrumb 'Ayarlar › Okul' (375'te yalnız '‹ Ayarlar'); md+ grup şeridi (Okul · Kayıt ve Onaylar · Günlük İşleyiş · Abonelik ve Destek · Hesabım, Okul aktif); altında alt çizgili sayfa şeridi. 375'te sayfa şeridi yatay kayar, 4. sekme (Eğitim Yılı) görünür alan dışında ve kaydırma ipucu yok.

**Bölümler (sırayla):**

1. Logo satırı: Avatar (okul adı baş harfleri yedeği) + 'Logo Yükle' + yardım metni ('PNG veya JPG; en fazla 2 MB…')
2. Form (max-w-lg): Okul Adı · Şehir · Telefon · Adres, her alanın altında sonucu anlatan açıklama + 'Kaydet'

**Eylemler:**

- **Ayarlar (breadcrumb / mobilde ‹ Ayarlar)** (link; Sayfa başı, H1 üstü): Hub'a döner
- **Ayarlarda ara** (arama alanı; H1 altı): Sayfa içeriğinin yerine sonuç listesi getirir
- **Grup şeridi: Okul · Kayıt ve Onaylar · Günlük İşleyiş · Abonelik ve Destek · Hesabım** (sekme; Arama altı (yalnız md+)): Grubun ilk görünür sayfasına gider; aktiflik URL'den — koşul: Gruplar izne göre süzülür
- **Sayfa şeridi: Okul Bilgileri · Kampüsler · Hesaplar ve Davetler · Eğitim Yılı** (sekme; Grup şeridi altı): Gruptaki sayfalara rota geçişi — koşul: Grupta birden çok görünür sayfa
- **Logo Yükle** (secondary; Logo satırı): PNG/JPEG seçer, org-logos kovasına yazar ve organizations.logo_url'u anında günceller (Kaydet'ten bağımsız); başarı/hata toast'ı — koşul: org.settings
- **Kaydet** (primary; Form sonu (sol)): updateOrganization; toast 'Okul bilgileri güncellendi.'; organizasyon ve üyelik önbelleği tazelenir (üst çubuktaki okul adı) — koşul: Pristine iken de etkin
- **Yine de ayrıl** (danger; KaydedilmemisUyari diyaloğu): Form kirliyken rota değişimini sürdürür (Vazgeç/ESC sayfada bırakır) — koşul: Form kirli ve pathname değişiyor
- **Tekrar dene** (primary; Hata EmptyState'i): Okul sorgusunu yeniden çeker — koşul: Yükleme hatası

**Veri giriş alanları:**

- Logo › **Logo** (dosya): image/png veya image/jpeg; en fazla 2 MB; hata: 'PNG veya JPEG seçin.' / 'Logo en fazla 2 MB olabilir.' — Kaydet'e bağlı değil, seçilir seçilmez yüklenir; kaldırma yok; önizleme/kırpma yok
- Okul bilgileri › **Okul Adı** (metin, zorunlu): trim, en az 3 karakter ('Okul adı en az 3 karakter olmalı') — Alt açıklama: menüde, veli ekranlarında ve resmî belgelerde görünür
- Okul bilgileri › **Şehir** (metin, zorunlu): trim, en az 2 karakter ('Şehir gerekli') — Serbest metin (il listesi yok); Veli Portalı Okul İletişim kartında görünür
- Okul bilgileri › **Telefon** (telefon): trim; isteğe bağlı; biçim doğrulaması yok — type=tel; boşsa null yazılır; veliler bu numarayı arayabilir
- Okul bilgileri › **Adres** (metin): trim; isteğe bağlı — Tek satırlık input (textarea değil); boşsa null

**Dört durum:** yükleniyor — Üç Skeleton (h-11, max-w-lg); logo satırı için iskelet yok.; boş — Yok: form her zaman çizilir, boş alanlar placeholder'sız (Telefon/Adres boş görünür).; hata — EmptyState 'Bilgiler yüklenemedi / Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene; kayıt hatasında toast 'Bir şeyler ters gitti. Lütfen tekrar deneyin.'; yetkisiz — UnauthorizedState 'Bu sayfayı görme yetkiniz yok / Bu ayarları yalnızca okulun kurucusu ya da yöneticisi görüntüleyebilir.' (sorgu hiç atılmaz).

**Bulgular:**

- [orta · bilgi-mimarisi] H1 'Okul' dört farklı sayfada (Okul Bilgileri, Kampüsler, Hesaplar ve Davetler, Eğitim Yılı) aynı; sayfanın adı yalnız alt çizgili şeritte yaşıyor. Tarayıcı sekme başlığı ve geçmiş girdisi de her ayar sayfasında 'İLK ADIM PORTAL — Okul Yönetim Sistemi' (canlı doğrulandı). Ekran okuyucu ve çoklu sekme kullanan kullanıcı hangi ayar sayfasında olduğunu başlıktan ayırt edemez. Bu bilinçli bir karar (KARAR-018); değiştirmek kullanıcıya düşer. — kanıt: apps/web/src/features/settings/components/settings-shell.tsx (PageHeader title = grup.ad); apps/web/index.html (<title>); docs/superpowers/specs/2026-09-06-g55-ayarlar-yeniden-tasarim-design.md KARAR-018 — öneri: H1'i sayfa adı yap (grup breadcrumb'da kalsın) ve sayfa başına document.title üret ('Okul Bilgileri · Ayarlar — İLK ADIM PORTAL').
- [orta · ux] Form kısa ve temiz ama veliye nasıl görüneceğini göstermiyor ve alanlar eksik: Adres tek satırlık Input (uzun adres okunmaz), Şehir serbest metin (İstanbul/istanbul/Ist. varyantları; il listesi yok), okul e-postası/web alanı yok — oysa hukuki metin modalındaki 'Veri Sorumlusu' bloğu yalnız ad + telefon + adres basıyor ve iletişim yoksa 'İletişim bilgisi okul tarafından girilmemiş' uyarısı çıkarıyor. — kanıt: apps/web/src/routes/settings/okul/bilgiler.tsx (Input adres/şehir); apps/web/src/features/privacy/components/hukuki-metin-modal.tsx (veriSorumlusuIletisimYok); packages/shared/src/onboarding.ts (organizationStepSchema) — öneri: Adres için 2 satırlık Textarea ya da il/ilçe seçici; okul e-postası ve web alanı; telefon için biçim ipucu (0 5xx xxx xx xx); sağda 'Veli portalında böyle görünür' canlı önizleme kartı.
- [düşük · islev] Logo yalnız değiştirilebiliyor, kaldırılamıyor; 'Kaydet'ten bağımsız anında yazıyor (aynı sayfada iki farklı kayıt modeli); yüklemeden önce önizleme/kırpma yok. Avatar baş harf yedeği açık temada zeminden ayırt edilemiyor (natural-cream #FAF8F5 / sayfa #F4FAF6 = 1.00:1). — kanıt: apps/web/src/features/settings/api.ts (uploadOrganizationLogo upsert, kaldırma işlevi yok); apps/web/src/components/ui/avatar.tsx (bg-natural-cream) — öneri: 'Logoyu kaldır' eylemi, yükleme öncesi önizleme ve kare/yuvarlak kırpma; avatar yedeğine natural-hover zemini.
- [düşük · ux] 'Kaydet' değişiklik yokken de etkin; hiçbir şey değiştirmeden basıldığında 'Okul bilgileri güncellendi.' toast'ı çıkıyor (yanıltıcı) ve gereksiz güncelleme yazılıyor. Sayfa 512 px'lik tek sütun; 1280'de sağ yarı boş. — kanıt: apps/web/src/routes/settings/okul/bilgiler.tsx (Button type=submit, isDirty'ye bağlı değil) — öneri: Kaydet'i yalnız kirliyken etkinleştir ya da kirliyken beliren yapışkan kaydet çubuğu kullan.

**Yeniden düzenleme fırsatları:**

- İki sütun: solda form, sağda canlı önizleme (Veli Portalı 'Okul İletişim' kartı + üst çubuktaki okul adı + belge anteti örneği); ad/logo değiştikçe güncellenir, 'Kaydet' sonrası değil.
- Logo alanı: sürükle-bırak + önizleme + 'Kaldır'; PNG/JPG sınırı ve önerilen boyut alanın içinde, 12px yardım metninden çıkarılır.
- Adres: Textarea + il/ilçe seçici; okul e-postası ve web; telefon maskesi. Alan altı 'sonucu anlatan' açıklamalar korunur (ör. 'Veliler bu numarayı… arayabilir').
- Yapışkan kaydet çubuğu (yalnız kirliyken): 'Kaydedilmemiş değişiklikler · Vazgeç · Kaydet'; KaydedilmemisUyari ile birleşir.

**Görüntü notları:** Görüntüler: tarama-acik/yonetici/settings_okul_bilgiler-1280, -375; tarama-koyu/yonetici/settings_okul_bilgiler-1280. 1280'de içerik ~390 px'te başlıyor (topbar + breadcrumb + H1 + arama + iki şerit); logo satırı ile form arasında geniş boşluk. Koyu temada alan sınırları neredeyse görünmüyor (#22302A / kart #16211B = 1.20:1). 375'te sayfa şeridi 'Hesaplar ve Da…' kesiliyor. Korunacaklar: alan altı sade açıklamalar, kaydedilmemiş uyarısı, dört durum, tek sütun odaklı form.

### /settings/okul/hesaplar — Okul

**Roller:** owner (Kurucu), admin (Yönetici; member.invite), teacher/accounting/parent: UnauthorizedState · **Amaç:** Okula bağlı hesapların rolünü, durumunu ve iki aşamalı doğrulamasını yönetir; personel davet bağlantısı üretir, bekleyen davetleri izler.

**Dosyalar:** `apps/web/src/routes/settings/okul/hesaplar.tsx`, `apps/web/src/features/staff/api.ts`, `apps/web/src/features/staff/messages.ts`, `apps/web/src/features/mfa/api.ts`, `apps/web/src/features/mfa/messages.ts`, `apps/web/src/features/settings/components/settings-shell.tsx`, `apps/web/src/features/settings/components/kaydedilmemis-uyari.tsx`, `apps/web/src/components/ui/katlanir-bolum.tsx`, `apps/web/src/components/ui/veri-tablosu.tsx`, `apps/web/src/components/ui/role-badge.tsx`, `packages/shared/src/staff.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Okul Bilgileri · Kampüsler · Hesaplar ve Davetler · Eğitim Yılı (SayfaSeridi); alt gezinme: Kabuk Okul sayfalarıyla aynı (breadcrumb + grup şeridi + sayfa şeridi). Sayfa içinde 'Üyeler' bölümü ve katlı 'Bekleyen Davetler' bölümü; 'Personel Davet Et' formu bu katlı bölümün içinde.

**Bölümler (sırayla):**

1. Üyeler: H2 + iki açıklama cümlesi (rol / askıya alma) → üye tablosu (≥768) ya da kart listesi (<768)
2. Bekleyen Davetler (KatlanirBolum, açıklama: 'Bağlantı paylaşılan kişi bu rolle katılır…'; bekleyen davet varsa AÇIK başlar ve 'N bekleyen davet' özeti görünür): davet formu Card'ı (E-posta + Rol + Davet Gönder) + davet tablosu/kartları
3. Davet Bağlantısı diyaloğu (davet/yeniden gönderme sonrası) ve ConfirmDialog'lar: rol değiştir, askıya al/aktif et, iki aşamalı doğrulamayı sıfırla, daveti iptal et

**Eylemler:**

- **Rolü Değiştir (Select: Kurucu / Yönetici / Öğretmen / Muhasebe)** (secondary; Üye satırı / kartı): Seçim ConfirmDialog 'Rolü değiştir' (Değiştir/Vazgeç) açar → changeMemberRole — koşul: Kendi satırında yok ('Siz'); admin→owner hedefte Select kilitli; veli satırında seçenek karşılığı yok (boş görünür)
- **Askıya Al / Aktif Et** (ghost; Üye satırı / kartı): ConfirmDialog (askıya alma danger 'Askıya Al'; aktif etme 'Aktif Et') → setMemberStatus — koşul: Kendi satırında yok; admin→owner satırında da etkin kalır (sunucu reddeder)
- **İki Aşamalı Doğrulamayı Sıfırla** (ghost; Üye satırı / kartı): ConfirmDialog danger 'Sıfırla' → manage-mfa admin-reset (oturumlar düşer) — koşul: Kendi satırında yok; member.invite
- **Personel Davet Et** (primary; Üye listesi boşken EmptyState eylemi (asChild link #ayar-davetler)): Davet formuna kaydırır — koşul: members.length === 0
- **Bekleyen Davetler (bölüm başlığı)** (menü öğesi; Katlı bölüm başlığı): Bölümü açar/kapatır; durum hatırlanmaz
- **Davet Gönder** (primary; Davet formu (satır içi, sağda)): inviteStaff → davet bağlantısı diyaloğu; toast 'Davet gönderildi.' (e-posta GİTMEZ, yalnız bağlantı üretilir) — koşul: E-posta + rol geçerli; abonelik/personel limiti/günlük 30 davet sınırı sunucu hatası olarak toast
- **Bağlantıyı Kopyala** (ghost; Davet satırı (kartta primary)): Davet bağlantısını panoya kopyalar; toast 'Bağlantı kopyalandı.'
- **Yeniden Gönder** (ghost; Davet satırı / kartı): resendInvitation → yeni bağlantı diyaloğu; toast 'Davet yenilendi.' — koşul: Satır bazlı loading
- **İptal Et** (ghost; Davet satırı / kartı): ConfirmDialog danger 'İptal Et' → daveti iptal eder (bağlantı geçersiz)
- **Kopyala** (primary; Davet Bağlantısı diyaloğu): Bağlantıyı panoya kopyalar; diyalogda 'E-posta gönderimi yakında; bağlantıyı kendiniz iletin.' — koşul: Davet/yeniden gönderme sonrası
- **Yine de ayrıl** (danger; KaydedilmemisUyari diyaloğu): Davet formu kirliyken çıkışı sürdürür — koşul: E-posta yazılmış, gönderilmemiş
- **Tekrar dene** (primary; Hata EmptyState'i): Üye ve davet sorgularını yeniden çeker — koşul: İki sorgudan biri hatalı

**Veri giriş alanları:**

- Personel Davet Et › **E-posta** (e-posta, zorunlu): trim + küçük harf + e-posta ('Geçerli bir e-posta adresi girin') — type=email; gönderim sonrası form sıfırlanır
- Personel Davet Et › **Rol** (select, zorunlu): enum admin/teacher/accounting ('Rol seç'); varsayılan Öğretmen — Seçeneklerde rol açıklaması yok; owner ve parent davet edilemez
- Üye satırı › **Rolü Değiştir** (select): Seçim onay diyaloğuna gider; sunucu kapıları (son_owner, kendi_rolu, yetkisiz) toast ile — ROL_SECENEKLERI parent içermez: veli üyede seçili değer görünmez

**Listeler:**

- **Üyeler** — sütunlar: Ad Soyad, Rol (RoleBadge), Durum (Aktif/Askıda Badge), İşlemler; süzgeçler: —; sıralama: Yok (sorguda ORDER BY yok; veritabanı sırası); sayfalama: Yok; kart dönüşümü: <768: VeriKarti (başlık ad, rozet rol+durum, işlemler: Select + iki ghost düğme); 768'de tablo sıkışıyor, işlem etiketleri 2-3 satıra sarıyor; satır eylemleri: Rolü Değiştir, Askıya Al / Aktif Et, İki Aşamalı Doğrulamayı Sıfırla, 'Siz' (kendi satırı: işlem yok)
- **Bekleyen Davetler** — sütunlar: E-posta, Rol, Son Geçerlilik (gg.aa.yyyy + 'Süresi Doldu' Badge), İşlemler; süzgeçler: —; sıralama: Oluşturulma tarihi (yeni → eski); sayfalama: Yok; kart dönüşümü: <768 VeriKarti (e-posta başlık, rol rozet, Son Geçerlilik alanı); satır eylemleri: Bağlantıyı Kopyala, Yeniden Gönder, İptal Et

**Dört durum:** yükleniyor — Üç Skeleton satırı (iki sorgudan biri bekliyorsa).; boş — Üye yok: EmptyState 'Henüz üye yok / Personel davet edildiğinde burada listelenir.' + 'Personel Davet Et' bağlantısı; davet yok: EmptyState 'Bekleyen davet yok / Tüm davetler kabul edildi ya da hiç davet gönderilmedi.' (iki boş durum bağımsız).; hata — EmptyState 'Personel bilgileri yüklenemedi / Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene; işlem hataları mapStaffError ile Türkçe toast.; yetkisiz — UnauthorizedState 'Bu sayfayı görüntüleme yetkiniz yok / Personeli yalnızca okulun kurucusu ya da yöneticisi görüntüleyebilir.' (sorgular atılmaz).

**Bulgular:**

- [yüksek · islev] Üye listesine veli (parent) hesapları da giriyor ve sayfa 'personel hesapları' diye anlatılıyor. Veli satırında rol Select'i boş görünüyor (parent seçeneği yok) ve açılınca Kurucu / Yönetici / Öğretmen / Muhasebe sunuyor: bir veliyi arayüzden Kurucu'ya terfi ettirme seçeneği gösteriliyor; oysa change_member_role parent için her zaman gecersiz_girdi döndürür — seçenek hiçbir zaman çalışmaz, kullanıcı onay diyaloğundan sonra genel bir hata toast'ı görür. Yüzlerce veli olan bir okulda liste personel yönetimini boğar. — kanıt: apps/web/src/features/staff/api.ts (fetchMembers rol süzgeci yok); routes/settings/okul/hesaplar.tsx (ROL_SECENEKLERI, Select value=member.role); scratchpad/p11-kirp/hesaplar-veli-rol-select-1280.png; supabase/migrations/20260808180000_muhasebe_davet.sql (change_member_role: parent üyelik → gecersiz_girdi) — öneri: Listeyi personel rolleriyle sınırla (veliler Veliler ekranında yönetilir) ya da ayrı 'Veli hesapları' sekmesi aç; parent satırında rol Select'i hiç çizme, yerine rol rozeti göster; admin'e Kurucu seçeneğini sunma.
- [yüksek · ux] Sayfanın asıl eylemi 'Personel Davet Et' formu, kapalı gelen ve adı 'Bekleyen Davetler' olan bir katlı bölümün içinde; başlık şeridinde hiç eylem yok. Davet göndermek isteyen kullanıcı formu bulmak için bekleyen davet listesini açmak zorunda; bölüm adı da eylemi tarif etmiyor. — kanıt: apps/web/src/routes/settings/okul/hesaplar.tsx (KatlanirBolum id=ayar-davetler, acikBaslangic={invitations.length > 0}; davet formu bölüm içinde); settings-shell.tsx (PageHeader actions kullanılmıyor) — öneri: Sayfa eylemi olarak 'Personel davet et' (primary) → Dialog/Sheet; davetleri ayrı 'Davetler (N)' sekmesi ya da üyelerin üstünde açık bir şerit yap.
- [orta · metin] 'Davet Gönder' düğmesi ve 'Davet gönderildi.' toast'ı e-posta gittiğini ima ediyor; oysa yalnız bağlantı üretiliyor (manage-staff e-posta göndermiyor) ve hemen ardından açılan diyalog 'E-posta gönderimi yakında; bağlantıyı kendiniz iletin.' diyor. Aynı akışta iki çelişkili mesaj. — kanıt: apps/web/src/features/staff/messages.ts (davetForm.gonder, davetForm.basarili, davetLinki.bilgi); supabase/functions/manage-staff (e-posta gönderimi yok) — öneri: Düğme 'Davet bağlantısı oluştur', toast 'Davet bağlantısı hazır'; e-posta gönderimi gelene kadar diyalogdaki açıklamayı birincil metin yap.
- [orta · ux] Satır eylemleri üç düz ghost düğme ('Askıya Al', 'İki Aşamalı Doğrulamayı Sıfırla' — 31 karakter) ve bir Select; yıkıcı eylemler görsel olarak ayrışmıyor, düğmeler düz yazı gibi okunuyor. 768 px'te tablo sıkışıp etiketler 2–3 satıra sarıyor ('Demo / Müdür' bile iki satır), satır yükseklikleri eşitsizleşiyor. — kanıt: apps/web/src/routes/settings/okul/hesaplar.tsx (Button variant=ghost size=md ×2); scratchpad/tarama-acik/yonetici/settings_okul_hesaplar-768.jpeg — öneri: Rol Select'i satırda kalsın; Askıya al / 2FA sıfırla / Daveti iptal gibi eylemleri '⋯' DropdownMenu'ya taşı, yıkıcı olanları danger tonla; tablo ≥1024'te, altında kart.
- [orta · ux] Üye listesinde sıralama, arama, süzgeç ve sayfalama yok; sorguda ORDER BY olmadığından satır sırası belirsiz (rol değişince satır yer değiştirebilir). 100+ hesaplı okulda kullanılamaz. — kanıt: apps/web/src/features/staff/api.ts (fetchMembers .order yok); routes/settings/okul/hesaplar.tsx (VeriTablosu) — öneri: Role göre + ada göre sırala, arama kutusu ve rol süzgeci ekle; liste uzadığında sayfalama.
- [düşük · islev] İstemci ön engeli yalnız rol Select'inde: admin oturumunda owner satırında Select kilitli ama 'Askıya Al' ve 'İki Aşamalı Doğrulamayı Sıfırla' düğmeleri etkin kalıyor (sunucu reddedip toast verir). Dosya yorumu 'admin owner'a rol/durum dokunamaz' diyor; durum eylemi bu ilkeye uymuyor. (Kod okuması; admin hesabıyla canlı denenmedi.) — kanıt: apps/web/src/routes/settings/okul/hesaplar.tsx (rolDisabled yalnız Select'te kullanılıyor) — öneri: rolDisabled'ı üç eyleme de uygula; kilitli eylemde 'Kurucu hesabı yalnız kurucu yönetir' ipucu göster.
- [düşük · tutarlilik] Aynı eylem iki vurguda: 'Bağlantıyı Kopyala' tabloda ghost, mobil kartta primary. Rol rozeti 'Öğretmen' (natural-accent) ile durum rozeti 'Aktif' (success) aynı yeşil ailede; kimlik ile durum ayrımı bulanıyor. Rol seçerken hangi rolün neleri görebildiğine dair açıklama yok. — kanıt: apps/web/src/routes/settings/okul/hesaplar.tsx (kartlar vs tablo Button variant); apps/web/src/components/ui/role-badge.tsx — öneri: Kopyalama eylemini her yerde secondary yap; rol Select'ine kısa açıklama (popover ya da Select öğesi altında tek satır) ekle.
- [düşük · bilgi-mimarisi] Kişi ekleme üç ayrı yerde yaşıyor ve birbirine bağlanmıyor: Ayarlar › Hesaplar ve Davetler (giriş hesabı + davet bağlantısı), sidebar 'Personel' (personel kaydı) ve 'Veliler'. Yeni bir öğretmen için hem personel kaydı hem hesap daveti gerekiyor; Personel ekranında hesap davetine, bu sayfada personel kaydına giden bir bağlantı ya da ipucu yok (kod taraması: routes/staff/index.tsx içinde ilgili bağlantı bulunmuyor). — kanıt: apps/web/src/routes/staff/index.tsx (okul/hesaplar bağlantısı yok); apps/web/src/routes/settings/okul/hesaplar.tsx — öneri: Personel ekranında satır başına hesap durumu çipi ('Hesap yok · Davet et') ve doğrudan davet eylemi; hesaplar sayfasında personel kaydı olmayan üyeler için 'Personel kaydı oluştur' bağlantısı.

**Yeniden düzenleme fırsatları:**

- Üstte arama + rol süzgeci (Tümü / Yönetim / Öğretmen / Muhasebe); sağda 'Personel davet et' birincil düğmesi; veli hesapları bu listeden çıkar.
- Satır: avatar + ad + e-posta + rol Select + durum çipi + '⋯' menüsü (Askıya al, İki aşamalı doğrulamayı sıfırla). Menü ögeleri danger tonda ve ConfirmDialog'lu kalır.
- Davetler ayrı sekme ('Davetler · 2'): bağlantı + kopyala birincil, son geçerlilik göreli ('3 gün kaldı'); e-posta gönderimi gelene kadar 'bağlantıyı kendiniz iletin' bilgisi sekme başında kalıcı.
- Rol seçiminde Select altında 'Bu rol neleri görür' tek cümle; davet diyaloğunda aynı bilgi.

**Görüntü notları:** Görüntüler: settings_okul_hesaplar-1280/375/768 (açık), -1280 (koyu), scratchpad/p11-kirp/hesaplar-davet-acik-1280.png, hesaplar-veli-rol-select-1280.png. 1280'de tablo temiz; 'Demo Veli' satırında rol Select'i boş. Üyeler başlığı ve iki açıklama cümlesi 12px; ghost düğmeler düz kalın yazı gibi. Davet bölümü kapalıyken sayfa yarım görünüyor; açıldığında form + büyük boş durum kutusu (bekleyen davet yok) görünüyor. Korunacaklar: 'Siz' etiketi, yıkıcı eylemlerde ConfirmDialog, davet bağlantısı diyaloğu, mobil kart dönüşümü.

### /settings/okul/egitim-yili — Okul

**Roller:** owner (Kurucu), admin (Yönetici; org.settings) · **Amaç:** Okulun cari eğitim yılını gösterir/değiştirir ve sınıfları + öğrencileri yeni eğitim yılına taşıyan dört adımlı devir sihirbazını çalıştırır; geçmiş devirleri listeler.

**Dosyalar:** `apps/web/src/routes/settings/okul/egitim-yili.tsx`, `apps/web/src/features/academic-year/components/cari-yil-karti.tsx`, `apps/web/src/features/academic-year/components/devir-sihirbazi.tsx`, `apps/web/src/features/academic-year/components/plan-adimi.tsx`, `apps/web/src/features/academic-year/components/karar-adimi.tsx`, `apps/web/src/features/academic-year/components/karar-satiri.tsx`, `apps/web/src/features/academic-year/components/onizleme-adimi.tsx`, `apps/web/src/features/academic-year/components/devir-sonuc-adimi.tsx`, `apps/web/src/features/academic-year/components/devir-gecmisi.tsx`, `apps/web/src/features/academic-year/use-devir.ts`, `apps/web/src/features/academic-year/use-cari-yil.ts`, `apps/web/src/features/academic-year/messages.ts`, `apps/web/src/features/academic-year/tipler.ts`, `apps/web/src/components/ui/adim-patikasi.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Okul Bilgileri · Kampüsler · Hesaplar ve Davetler · Eğitim Yılı (SayfaSeridi); alt gezinme: Kabuk Okul sayfalarıyla aynı. Sayfa içinde dört adımlı AdimPatikasi (Sınıf planı → Çocuk kararları → Önizleme → Sonuç) yalnız sihirbaz açıkken; sihirbaz sayfanın içinde, cari yıl kartının altında satır içi açılır.

**Bölümler (sırayla):**

1. Cari eğitim yılı Card'ı: yıl (title) + kaynak rozeti ('Ayardan' / 'Bugünün tarihinden türetildi') + 'Elle değiştir'
2. Yıl devri (başlıksız bölüm, çıpa #ayar-yil-devri): açıklama paragrafı + kilit/durum notu + 'Yeni yıla devret' / 'Taslaktan devam et' — açıkken DevirSihirbazi
3. Sihirbaz 1 · Sınıf planı: düzenlenebilir tablo (Ad, Kapasite, Yaş grubu, Kampüs, Vardiya, Kaynak, Sil) + Sınıf ekle + İleri
4. Sihirbaz 2 · Çocuk kararları: denge kuralları (3 checkbox + özel eğitim tavanı) + Öneri üret/Yeniden üret + sınıf kartları (öğrenci satırı + karar Select) + Mezun/Ayrıldı/Sınıfsız kartları + eylem çubuğu
5. Sihirbaz 3 · Önizleme: beş Stat kartı (Yeni sınıf, Terfi, Sınıfsız, Mezun, Ayrıldı) + uyarı kutusu + açık borç kutusu + 'Bu işlem geri alınamaz.' + Geri/Uygula
6. Sihirbaz 4 · Sonuç: özet cümlesi + gezinme düğmeleri
7. Devir geçmişi (çıpa #ayar-devir-gecmisi): son 10 kayıt kartı (A → B, tarih, özet, Taslak/Uygulandı Badge)

**Eylemler:**

- **Elle değiştir** (secondary; Cari yıl kartı, sağ): Kart içinde yıl girişi açar (Kaydet / Vazgeç) — koşul: Düzenleme kapalıyken
- **Kaydet (cari yıl)** (primary; Cari yıl kartı): ConfirmDialog 'Eğitim yılı değiştirilsin mi? — Cari eğitim yılı X yerine Y olacak.' (Değiştir) → saveOrganizationSettings — koşul: Giriş /^\d{4}-\d{4}$/ ise etkin
- **Vazgeç (cari yıl)** (secondary; Cari yıl kartı): Düzenlemeyi kapatır
- **Yeni yıla devret / Taslaktan devam et** (primary; Yıl devri bölümü): Sihirbazı açar; taslak varsa kayıtlı planı/kuralları/tohumu geri yükler — koşul: Bu yıl için uygulanmış devir varsa kilitli ('X için devir zaten uygulandı.')
- **Vazgeç (sihirbaz)** (ghost; Sihirbaz üst sağ): Sihirbazı kapatır, özet karta döner — koşul: Adım < 4
- **Sınıf ekle** (secondary; Plan adımı, tablo altı): Plana satır ekler
- **Sil** (ghost; Plan satırı sonu): Satırı plandan çıkarır (onaysız)
- **İleri (plan)** (primary; Plan adımı sonu): Plana göre öneri üretir ve adım 2'ye geçer ('Devam etmeden önce satırlardaki hataları düzeltin.') — koşul: Plan hatası yoksa etkin
- **Cinsiyet dengesi / Yaş dengesi / Kardeşler aynı sınıfta** (özel; Karar adımı, üst): Öneri algoritması kuralları (checkbox)
- **Öneri üret / Yeniden üret** (primary; Karar adımı, kural bloğu altı): Yeni tohumla öneri hesaplar (istemci tarafı, kayıt yazmaz) — koşul: Öneri yoksa 'Öneri üret' (primary), varsa 'Yeniden üret' (secondary)
- **Karar Select'i (sınıf / Sınıfsız / Mezun / Ayrıldı)** (secondary; Her öğrenci satırı): Çocuk kararını değiştirir; dolu/yaş uyumsuz sınıf seçeneği disabled + gerekçe ('Bu sınıfta yer yok.')
- **Plana dön** (ghost; Karar adımı eylem çubuğu): Plana döner; kirliyse ConfirmDialog ('Elle yaptığınız kaydedilmemiş kararlar kaybolur.' → Dön)
- **Taslağı kaydet** (secondary; Karar adımı eylem çubuğu): Planı, kuralları ve kararları taslak olarak saklar
- **İleri (karar)** (primary; Karar adımı eylem çubuğu): Önizlemeye geçer — koşul: Öneri üretilmişse ('Önce öneri üretin.')
- **Geri** (secondary; Önizleme adımı): Karar adımına döner
- **Uygula** (primary; Önizleme adımı): ConfirmDialog 'Yıl devredilsin mi?' (özet cümle + 'Bu işlem geri alınamaz.' → Devret) → apply_academic_year_rollover — koşul: Uygulama sürerken loading
- **Aidat ekranına git** (link; Açık borç uyarı kutusu): /fees'e gider — koşul: Mezun/ayrıldı kararlı çocuklarda açık fatura varsa
- **Sınıflara git · Şube dağıtımına git · Kura dönemini aç · Listeye dön · Yeni devir** (primary; Sonuç adımı): /classes · /branches (yalnız sınıfsız > 0) · /lottery/draw (lottery.manage + lottery özelliği) · /children · sihirbazı sıfırlar — koşul: Koşullar belirtildiği gibi; ilki primary, ikisi secondary, son ikisi ghost
- **Yine de ayrıl** (danger; KaydedilmemisUyari diyaloğu): Sihirbaz kirliyken rota değişimini sürdürür — koşul: Plan/karar elle değiştirilmiş ve kaydedilmemiş

**Veri giriş alanları:**

- Cari yıl kartı › **Cari eğitim yılı** (metin, zorunlu): /^[0-9]{4}-[0-9]{4}$/ ('Eğitim yılı 2026-2027 biçiminde olmalı'); ardışık yıl denetimi yok — Onay diyaloğundan sonra RPC'ye yazılır; sınıf/kura/ön kayıt varsayılanlarını etkiler
- Sınıf planı › **Ad** (metin, zorunlu): 'Sınıf adı gerekli.' / 'Bu ad başka bir satırda kullanılıyor.' — Satır başına aria-label '1. satır — Ad'
- Sınıf planı › **Kapasite** (sayı): 0–200 ('Kapasite 0-200 arasında olmalı.') — min=0; boş = sınırsız
- Sınıf planı › **Yaş grubu** (metin): '3-4 yaş' biçimi — Serbest metin; biçim ipucu hata mesajında
- Sınıf planı › **Kampüs** (select): Çok kampüslü okulda zorunlu ('Kampüs seçin.') — Belirtilmedi seçeneği
- Sınıf planı › **Vardiya** (select): Belirtilmedi / Sabah Grubu / Öğle Grubu — Kaynak sütunu salt okunur
- Çocuk kararları › **Cinsiyet dengesi · Yaş dengesi · Kardeşler aynı sınıfta** (checkbox): Yok — Üçü de varsayılan açık
- Çocuk kararları › **Sınıf başına en çok özel eğitim öğrencisi** (sayı): min 0; boş = 'Sınır yok' — Placeholder 'Sınır yok'
- Çocuk kararları › **Karar (öğrenci başına)** (select, zorunlu): Kapasite/yaş grubu kilidi: seçenek disabled + sebep metni — aria-label '{Ad Soyad} — karar'

**Listeler:**

- **Sınıf planı tablosu** — sütunlar: Ad, Kapasite, Yaş grubu, Kampüs, Vardiya, Kaynak, (Sil); süzgeçler: —; sıralama: Plan sırası; sayfalama: Yok; kart dönüşümü: YOK: 7 sütun overflow-x-auto içinde; 375'te Ad girişi ~25 px'e eziliyor; satır eylemleri: Sil
- **Çocuk kararları (sınıf kartları)** — sütunlar: Ad soyad + yaş + rozetler (Kardeş accent pill, Özel eğitim / İzinli Badge), Karar Select'i; süzgeçler: —; sıralama: Algoritma çıktısı; sayfalama: Yok (tüm öğrenciler tek sayfa); kart dönüşümü: Kartlar md'de 2 sütun, mobilde 1 sütun; satır eylemleri: Karar değiştir
- **Devir geçmişi** — sütunlar: A → B, Tarih + özet ('N terfi, N sınıfsız, N mezun, N ayrıldı'), Durum (Taslak/Uygulandı); süzgeçler: —; sıralama: Yeni → eski; sayfalama: Son 10 kayıt (fetchRollovers limit); kart dönüşümü: Zaten kart satırı; satır eylemleri: —

**Dört durum:** yükleniyor — Üç Skeleton (h-28, h-11, h-24); şekilleri gerçek içeriğe (kart + bölüm) benzemiyor.; boş — 'Bu eğitim yılında aktif ya da izinli öğrenci yok.' düz metin; devir geçmişi boşsa 'Henüz bir devir yapılmadı.'; plan boşsa 'Plan boş: yalnız mezun/ayrılış devri yapılabilir.'; hata — EmptyState 'Bilgiler yüklenemedi / Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene; RPC hataları mapRolloverError ile toast.; yetkisiz — UnauthorizedState 'Bu sayfayı görme yetkiniz yok / Yıl devrini yalnızca okulun kurucusu ya da yöneticisi yapabilir.' (sorgu atılmaz).

**Bulgular:**

- [yüksek · ux] Geri alınamaz bir işlem olan yıl devrinde hedef eğitim yılı hiçbir adımda yazmıyor: PlanAdimi toYear'ı alıyor ama göstermiyor, OnizlemeAdimi fromYear/toYear'ı alıyor ama göstermiyor, onay diyaloğu metni yıl içermiyor; yıl yalnız Sonuç adımında ('2027-2028 eğitim yılına devredildi') görünüyor. Kullanıcı yalnızca 'Cari eğitim yılı 2026-2027' kartını görüyor ve nereye devredildiğini uygulamadan öğrenemiyor. — kanıt: apps/web/src/features/academic-year/components/plan-adimi.tsx (toYear kullanılmıyor); onizleme-adimi.tsx (fromYear/toYear kullanılmıyor); messages.ts (onizleme.onay.aciklama yıl içermez); scratchpad/p11-kirp/devir-3-onizleme-1280.png — öneri: Sihirbaz başlığında kalıcı 'Devir: 2026-2027 → 2027-2028' şeridi; Önizleme başlığına ve onay diyaloğuna aynı bilgi.
- [yüksek · gorsel] 375 px'te sınıf planı tablosu kullanılamaz: Ad girişi ~25 px'e eziliyor (sınıf adı okunmuyor), Yaş grubu '5'e kesiliyor, Kampüs select'i taşıyor; Vardiya/Kaynak/Sil yatay kaydırma gerektiriyor. Diğer ayar tabloları mobilde kart oluyor, bu tablo olmuyor. — kanıt: apps/web/src/features/academic-year/components/plan-adimi.tsx (elle <table>, overflow-x-auto); scratchpad/p11-kirp/devir-1-plan-375.png — öneri: <md'de her plan satırını kart yap (Ad, Kapasite, Yaş grubu, Kampüs, Vardiya alanları yığılı; Sil kart sağ üst); ≥md tablo.
- [orta · ux] Karar adımı öğrenci sayısıyla doğrusal uzuyor (28 öğrenci: sayfa 1280'de 3.146 px, 375'te 4.119 px), arama/süzgeç yok, adım göstergesi kaydırınca ekran dışı kalıyor ve eylem çubuğu sayfanın en altında. Elle değiştirilen kararlar önerilenden ayırt edilmiyor; hangi sınıfta kimin uyarı taşıdığı (dolu sınıf, yaş uyumsuzluğu) yalnız önizlemede çıkıyor. — kanıt: apps/web/src/features/academic-year/components/karar-adimi.tsx; scratchpad/p11-kirp/devir-2-karar-1280.png, devir-2-karar-375.png — öneri: Yapışkan üst özet (adım + 'Yıldızlar 20/20 dolu' gibi uyarı sayacı) ve yapışkan alt eylem çubuğu; sınıf kartlarını katlanır yap; değişen kararları vurgula; 'yalnız uyarıları göster' süzgeci.
- [orta · islev] Cari yıl girişi yalnız ^\d{4}-\d{4}$ ile doğrulanıyor: '2026-2099' geçerli. Değer sınıf formu, şube dağıtımı ve kura varsayılanlarını belirlediğinden hatalı bir değer geniş etki yaratır (sunucu doğrulaması bu incelemede okunmadı). — kanıt: apps/web/src/features/academic-year/components/cari-yil-karti.tsx (YIL_DESENI) — öneri: İkinci yıl = birinci yıl + 1 denetimi ekle; seçim için iki yıllık açılır liste.
- [düşük · bilgi-mimarisi] 'Yıl devri' bölümünün başlığı yok: arama sonucu 'Yıl devri' ve çıpa #ayar-yil-devri düz bir paragrafa iniyor. Cari yıl kartı yıl ayarlanmamış durumu yalnız soluk bir 'Bugünün tarihinden türetildi' rozetiyle söylüyor ve bu durumu kalıcılaştıracak bir 'Kaydet' çağrısı sunmuyor; sayfa tek kart + serbest metinden oluşuyor. — kanıt: apps/web/src/routes/settings/okul/egitim-yili.tsx (div#ayar-yil-devri başlıksız); cari-yil-karti.tsx (kaynak rozeti) — öneri: Devri 'Yıl devri' başlıklı kart yap; türetilmiş yılda 'Bu yılı okulun ayarı olarak kaydet' birincil eylemi ve kısa açıklama ver.
- [düşük · ux] Plan adımında 'Kaynak' sütunu çoğu satırda Ad ile aynı metni tekrarlıyor (Lale/Lale); 'Sil' onaysız ve küçük ghost düğme. Önizlemede amber uyarı kutularının metni kırmızımsı okunuyor, 'Uygula' birincil yeşil: geri alınamaz işlemin vurgusu yalnız onay diyaloğuna bırakılmış. — kanıt: plan-adimi.tsx (Kaynak sütunu, Button variant=ghost size=sm); onizleme-adimi.tsx (UyariKutusu tone=warning) — öneri: Kaynak sütununu yalnız ad değiştiyse göster; satır silmeyi geri alınabilir yap ('Geri al' toast); Uygula için özet cümleli onay korunur, düğme etiketi 'Devret (2027-2028)'.
- [düşük · tutarlilik] AdimPatikasi görünür ve ekran okuyucu metinleri bileşenin içine gömülü ('tamamlandı', 'sırada', 'bekliyor', '0/4 tamamlandı'); proje kuralı arayüz metnini messages dosyasına koymayı gerektiriyor. Adım noktaları küçük (16 px), etiketler 12px ve 'Çocuk kararları' iki satıra sarıyor. — kanıt: apps/web/src/components/ui/adim-patikasi.tsx (DURUM_SOZCUGU, özet <p>) — öneri: Metinleri ui/messages.ts'e taşı; adım etiketlerini kısalt ('Kararlar').

**Yeniden düzenleme fırsatları:**

- Sihirbazı satır içi açılımdan çıkarıp tam genişlikli 'Yıl devri' çalışma alanına (ayrı rota ya da Sheet) taşı: üstte yapışkan başlık 'Devir: 2026-2027 → 2027-2028' + adım göstergesi + sağda 'Taslağı kaydet'; altta yapışkan eylem çubuğu.
- Karar adımında sınıf başına katlanır kart; kart başlığında doluluk çubuğu (IlerlemeCubugu) ve uyarı sayacı; değişen kararlar vurgulu, 'yalnız uyarılar' süzgeci.
- Plan adımı <md kart; ≥md tablo; her satırda kaynak sınıf adı yalnız değiştiyse.
- Önizlemede 'Neler değişecek' özeti (kaç öğrenci hangi sınıfa) ve 'Uygula' yerine 'Devret' etiketi + yıl bilgisi; geri alınamaz uyarısı UyariKutusu tone=warning üst sırada.
- Devir geçmişini tabloya çevir (yıl, tarih, kim yaptı, özet) ve uygulanmış devirde ayrıntı görünümü ekle.

**Görüntü notları:** Görüntüler: settings_okul_egitim-yili-1280/375 (açık), -1280 (koyu); scratchpad/p11-kirp/devir-1-plan-1280.png, devir-2-karar-1280.png, devir-3-onizleme-1280.png, devir-1-plan-375.png, devir-2-karar-375.png. Kapalı hâlde sayfa çok boş: bir kart, bir paragraf, bir düğme ve 'Devir geçmişi' başlığı. Sihirbaz açılınca AdimPatikasi küçük, 'Vazgeç' sağda ayrı duruyor. Önizlemedeki beş Stat kartı temiz okunuyor. 375'te plan tablosu bozuk, karar adımı çok uzun. Korunacaklar: dört adımlı patika, taslak kaydetme, kapasite/yaş kilitleri ve sebep metinleri, açık borç uyarısı, sonuç adımındaki yönlendirmeler.

### /settings/kayit/kvkk — Kayıt ve Onaylar

**Roller:** owner (Kurucu): tüm bölümler, admin (Yönetici; org.privacy): sayfa açık; 'Okul Veri Paketi' ve 'İşlem ve Erişim Kayıtları' görünmez (org.audit yalnız owner), teacher / accounting / parent: UnauthorizedState · **Amaç:** Okulun KVKK işlerini yönetir: öğrenci başına rıza durumu, veli silme/düzeltme talepleri, hukuki metin sürümleri, yeniden onay bekleyenler, saklama/imha süreleri, okul veri paketi indirme ve işlem/erişim kayıtları.

**Dosyalar:** `apps/web/src/routes/settings/kayit/kvkk.tsx`, `apps/web/src/features/privacy/api.ts`, `apps/web/src/features/privacy/messages.ts`, `apps/web/src/features/privacy/audit-etiketleri.ts`, `apps/web/src/features/privacy/components/erisim-kayitlari.tsx`, `apps/web/src/features/privacy/components/hukuki-metin-duzenleyici.tsx`, `apps/web/src/features/privacy/components/hukuki-metin-modal.tsx`, `apps/web/src/features/audit/etiketler.ts`, `apps/web/src/features/data-export/components/okul-veri-paketi-bolumu.tsx`, `apps/web/src/features/data-export/use-okul-paketi.ts`, `apps/web/src/features/data-export/messages.ts`, `apps/web/src/features/data-export/paketler.ts`, `apps/web/src/features/data-export/uret.ts`, `apps/web/src/features/settings/components/bu-sayfada.tsx`, `apps/web/src/components/ui/katlanir-bolum.tsx`, `apps/web/src/components/ui/consent-badge.tsx`, `apps/web/src/components/ui/veri-tablosu.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Ön Kayıt · Evrak · KVKK ve Onaylar (SayfaSeridi); alt gezinme: Kabuk + sayfa içi 'Bu sayfada:' çıpa bağlantıları (Güncel Durum, Veli Talepleri, Hukuki Metinler, Yeniden Onay Bekleyenler, Saklama ve İmha, Okul Veri Paketi*, İşlem ve Erişim Kayıtları*, Veri dışa aktarma ve silme talepleri; öğrenci seçilince 'Tarihçe' de) — *yalnız owner. Çıpa kapalı bölümü açıp kaydırır; katlı bölüm durumu hatırlanmaz.

**Bölümler (sırayla):**

1. Bu sayfada: çıpa bağlantıları (12px düz metin)
2. Güncel Durum (Card, açık): Öğrenci Select + seçili öğrenci için üç rıza satırı (Fotoğraf, Sağlık Verisi, KVKK Aydınlatma: açıklama + ConsentBadge + Rıza Ver / Geri Çek)
3. Tarihçe (KatlanirBolum; yalnız öğrenci seçilip rıza verisi yüklenince): rıza geçmişi tablosu/kartları
4. Veli Talepleri (Card, açık): silme/düzeltme talebi kartları (İşle · Reddet · Veli kaydını sil)
5. Hukuki Metinler (KatlanirBolum): üç düzenleyici alt alta (Fotoğraf, Sağlık Verisi, KVKK Aydınlatma): aktif sürüm + Metni Oku + Metin İçeriği + Sürüm Etiketi + Yeni Sürüm Yayınla + Sürüm Tarihçesi
6. Yeniden Onay Bekleyenler (KatlanirBolum; bekleyen varsa 'N bekliyor' özeti): bilgi amaçlı liste
7. Saklama ve İmha (KatlanirBolum): iki süre alanı + İmha Açık/Kapalı pill + sekiz sayaç + 'Bekleyen dosyaları sil' + statik kategori tablosu
8. Okul Veri Paketi (KatlanirBolum, yalnız owner): paket seçimi + hassas veriler + indirme
9. İşlem ve Erişim Kayıtları (KatlanirBolum, yalnız owner): filtre satırı + tablo + 'Daha eski kayıtlar'
10. Veri dışa aktarma ve silme talepleri (KatlanirBolum, açıklamasız): bilgi paragrafı
11. Diyaloglar: rıza ver / geri çek ConfirmDialog; talep işle/reddet Dialog (zorunlu sonuç notu); veli kaydı sil ConfirmDialog; saklama süresi ConfirmDialog ×2; 'Metni Oku' modalı

**Eylemler:**

- **Bu sayfada: Güncel Durum · Veli Talepleri · Hukuki Metinler · Yeniden Onay Bekleyenler · Saklama ve İmha · Okul Veri Paketi · İşlem ve Erişim Kayıtları · Veri dışa aktarma ve silme talepleri** (link; H1/şerit altı, düz metin satırı): Bölüme kaydırır, katlıysa açar, odak taşır — koşul: Okul Veri Paketi ve İşlem ve Erişim Kayıtları yalnız owner
- **Öğrenci (Select)** (secondary; Güncel Durum kartı): Rıza durumu gösterilecek öğrenciyi seçer; tek öğrenci varsa otomatik seçilir — koşul: Düz liste, arama yok
- **Rıza Ver** (primary; Her rıza satırı, sağ): ConfirmDialog 'Rıza ver' → set_consent(granted); toast 'Rıza kaydedildi.' — koşul: Rıza verilmemişse; kanal hep 'Panel'
- **Geri Çek** (dangerSecondary; Her rıza satırı, sağ): ConfirmDialog (danger) 'Rızayı geri çek' → set_consent(revoked); tarihçede kalır — koşul: Rıza verilmişse
- **Tarihçe (bölüm başlığı)** (menü öğesi; Güncel Durum altı): Rıza geçmişi bölümünü açar/kapatır — koşul: Öğrenci seçili ve rıza verisi yüklü
- **İşle** (primary; Bekleyen veli talebi satırı (sm)): Sonuç notu zorunlu Dialog açar → resolve_kvkk_request(islendi) — koşul: Talep durumu 'Bekliyor'
- **Reddet** (dangerSecondary; Bekleyen veli talebi satırı (sm)): Sonuç notu zorunlu Dialog açar; onay düğmesi danger 'Reddet' — koşul: Talep durumu 'Bekliyor'
- **Veli kaydını sil** (dangerSecondary; Bekleyen veli talebi satırı (sm)): ConfirmDialog danger 'Evet, sil' → soft_delete_guardian; ardından talep 'işlendi' yapılabilir — koşul: Yalnız 'silme' tipi + öğrencisiz (kendi-veri) talep
- **Vazgeç / İşle / Reddet (diyalog)** (secondary; Talep sonuç diyaloğu): Vazgeç kapatır; işle primary, reddet danger; sonuç notu boşken onay düğmesi disabled — koşul: Sonuç notu dolu
- **Metni Oku** (ghost; Hukuki metin tipi başlığı yanı (sm, FileText ikonu)): Aktif sürümü salt okunur modalda açar (veri sorumlusu kimliği + metin)
- **Yeni Sürüm Yayınla** (primary; Her hukuki metin düzenleyicisinin sağ altı (×3)): save_legal_text: değiştirilemez yeni sürüm yayımlar; ONAY İSTEMEZ — koşul: İçerik + sürüm etiketi geçerli
- **Kaydet (ayrılan çocuk saklama süresi)** (primary; Saklama bölümü, ilk satır sağı): ConfirmDialog (danger): 'Süreyi Kaydet' (açar) / 'İmhayı Kapat' (boşsa kapatır) → save_retention_policy — koşul: Süre boş veya 1–120 tam sayı
- **İşlem Kaydını Kaydet** (primary; Saklama bölümü, ikinci satır sağı): İşlem günlüğü (audit) saklama süresini aynı biçimde onaylı kaydeder — koşul: Süre boş veya 1–120 tam sayı
- **Bekleyen dosyaları sil** (secondary; Saklama bölümü, sayaçların altı (sm)): purge-storage Edge Function'ını çağırır; imha kuyruğundaki dosyaları siler; toast sonuç ('N dosya silindi, M bekliyor') — koşul: Kuyrukta bekleyen > 0 ve destek oturumu yok
- **Paket onay kutuları (Öğrenciler, Veliler, Sınıflar, Personel, Yoklama & Devamsızlık, Mali, Servis, Kayıt & Kura, İletişim, KVKK)** (özel; Okul Veri Paketi): İndirilecek Excel paketlerini seçer (varsayılan hepsi seçili) — koşul: Yalnız owner; en az bir paket
- **Hassas veriler: TCKN (veli, şoför) · Sağlık bilgileri · 'Bu hassas verileri indirmek istediğimi onaylıyorum'** (özel; Okul Veri Paketi, kırmızı UyariKutusu): Hassas sayfaları pakete ekler; biri açıksa onay kutusu belirir ve zorunlu olur — koşul: Varsayılan kapalı
- **Paketi indir** (primary; Okul Veri Paketi sonu): Fail-closed sıra: log_organization_export → okuma → Excel üretimi → indirme; ilerleme çubuğu — koşul: MFA 'hazır', ≥1 paket, hassas açıksa onay
- **İptal (indirme)** (secondary; İlerleme çubuğu altı): AbortController ile indirmeyi sessizce durdurur — koşul: İndirme sürerken
- **Doğrulama sayfasına git** (link; MFA uyarı kutusu): /settings/hesabim#ayar-guvenlik'e gider — koşul: Faktör var ama oturum aal2 değil
- **Filtreleri temizle** (secondary; Erişim kayıtları filtre satırı): Tarih ve işlem türü süzgeçlerini sıfırlar — koşul: Her zaman görünür (süzgeç yokken de)
- **Daha eski kayıtlar** (secondary; Erişim kayıtları tablo altı): İmleç tabanlı sonraki sayfayı listeye ekler — koşul: Sunucu daha_var = true
- **Yine de ayrıl** (danger; KaydedilmemisUyari diyaloğu): Hukuki metin düzenleyicileri kirliyken çıkışı sürdürür — koşul: Üç düzenleyiciden biri kirli

**Veri giriş alanları:**

- Güncel Durum › **Öğrenci** (select, zorunlu): Seçilmeden rıza satırları çizilmez ('Rıza kayıtlarını görüntülemek için bir öğrenci seçin.') — Düz Select; canlı veride 28 seçenek, arama yok
- Talep sonucu diyaloğu › **Sonuç notu** (textarea, zorunlu): trim boş olamaz (onay düğmesi disabled); RPC de boş notu reddeder — rows=3; veliye görünür ('Veliye görünecek bir sonuç notu yazın.')
- Hukuki metin (Fotoğraf / Sağlık Verisi / KVKK Aydınlatma) › **Metin İçeriği** (textarea, zorunlu): trim, 1–20000 karakter ('İçerik gerekli' / 'İçerik en fazla 20000 karakter olabilir') — rows=10; aktif metnin içeriğiyle dolu başlar; yayımlanmış metin düzenlenemez, her kayıt yeni sürüm
- Hukuki metin › **Sürüm Etiketi** (metin, zorunlu): trim, 1–40 karakter; aynı etiket 'Bu sürüm adı zaten kullanılmış. Farklı bir sürüm adı deneyin.' — Placeholder 'ör. v2 - 2026 güncellemesi'; her zaman boş başlar
- Saklama ve İmha › **Ayrılan çocuk kaydının saklanma süresi (ay)** (sayı): 1–120 tam sayı; boş = otomatik imha kapalı — Placeholder '1-120'; sistem değer önermez; Kaydet ConfirmDialog ister
- Saklama ve İmha › **İşlem kaydının (audit) saklanma süresi (ay)** (sayı): 1–120 tam sayı; boş = kapalı — Ayrı düğme ve ayrı onay
- Okul Veri Paketi › **Paketler (10 onay kutusu)** (checkbox, zorunlu): En az bir paket ('İndirmek için en az bir paket seçin.') — Varsayılan hepsi seçili; tümünü seç/kaldır yok
- Okul Veri Paketi › **TCKN (veli, şoför) · Sağlık bilgileri** (checkbox): Biri açıksa onay zorunlu — Varsayılan kapalı; kırmızı UyariKutusu içinde
- Okul Veri Paketi › **Bu hassas verileri indirmek istediğimi onaylıyorum** (checkbox, zorunlu): Hassas kutu açıkken zorunlu; kutular kapanınca sıfırlanır
- Erişim kayıtları filtreleri › **Başlangıç tarihi · Bitiş tarihi** (tarih): Yok (yerel date input; gg.aa.yyyy) — Değişince ek sayfalar sıfırlanır
- Erişim kayıtları filtreleri › **İşlem türü** (select): Tümü + 145 işlem etiketi (alfabetik) — Düz Select, gruplama yok

**Listeler:**

- **Veli Talepleri** — sütunlar: Özne ('Öğrenci: X' / 'Veli: Y') — Tür (Silme/Düzeltme), Tarih, Konu pill (İletişim/Kimlik/Sağlık/Diğer), Veli notu + sonuç notu, Durum Badge (Bekliyor/İşlendi/Reddedildi); süzgeçler: —; sıralama: Durum (bekleyenler önce) sonra yeni → eski; sayfalama: Yok; kart dönüşümü: Zaten kart listesi (tablo değil); satır eylemleri: İşle, Reddet, Veli kaydını sil (koşullu)
- **Rıza tarihçesi** — sütunlar: Tür, Durum (Verildi/Geri Çekildi), Metin Sürümü, Kanal (Panel/Kağıt), Tarih; süzgeçler: Seçili öğrenci; sıralama: Yeni → eski; sayfalama: Yok; kart dönüşümü: <768 VeriKarti (başlık tür, 4 alan); satır eylemleri: —
- **Yeniden onay bekleyenler** — sütunlar: Tür, Verildiği Sürüm, Aktif Sürüm, Verildiği Tarih; süzgeçler: —; sıralama: Sunucu sırası; sayfalama: Yok; kart dönüşümü: <768 VeriKarti; satır eylemleri: —
- **Saklama kategorileri (statik)** — sütunlar: Veri kategorisi, Saklama süresi; süzgeçler: —; sıralama: Sabit altı satır; sayfalama: Yok; kart dönüşümü: <768 VeriKarti (rozet + süre); satır eylemleri: —
- **İşlem ve erişim kayıtları** — sütunlar: Tarih, Kişi, İşlem, Kayıt türü, IP; süzgeçler: Başlangıç tarihi, Bitiş tarihi, İşlem türü (145 seçenek); sıralama: Yeni → eski; sayfalama: İmleç tabanlı ('Daha eski kayıtlar'); kart dönüşümü: <768 VeriKarti (başlık işlem, 4 alan); 50 kart ≈ 5.000 px; satır eylemleri: —
- **Hukuki metin sürüm tarihçesi** — sütunlar: Sürüm etiketi, Yayın tarihi; süzgeçler: —; sıralama: Yeni → eski; sayfalama: Yok; kart dönüşümü: Düz liste; satır eylemleri: —

**Dört durum:** yükleniyor — Öğrenci listesi yüklenirken sayfa düzeyinde iskelet (h-11 w-64 + 2×h-28); her bölüm ayrıca kendi iskeletini taşır (talepler 2×h-20, hukuki metinler 3×h-40, yeniden onay 2×h-16, saklama h-11+h-16, erişim kayıtları h-11+2×h-24).; boş — Öğrenci yok: 'Henüz öğrenci kaydı yok / Rıza kayıtlarını görebilmek için önce bir öğrenci eklenmeli.' (diğer bölümler yine görünür); öğrenci seçilmediyse 'Rıza kayıtlarını görüntülemek için bir öğrenci seçin.'; 'Henüz veli talebi yok'; 'Yeniden onay bekleyen yok'; 'Henüz bir erişim kaydı yok'; 'Bu öğrenci için henüz bir rıza kaydı yok.'; hata — Sayfa düzeyinde EmptyState 'Bilgiler yüklenemedi' + Tekrar dene (öğrenci listesi); her bölüm kendi hata EmptyState'ini taşır; işlem hataları mapPrivacyError / mapLegalTextError toast'ı.; yetkisiz — UnauthorizedState 'Bu sayfayı görme yetkiniz yok / Rıza kayıtlarını yalnızca okulun kurucusu görüntüleyebilir.' (sayfa kurucu + yöneticiye açık olduğundan metin yanlış); admin için Okul Veri Paketi ve Erişim Kayıtları hiç çizilmez (kilitli kutu yok).

**Bulgular:**

- [yüksek · bilgi-mimarisi] 'KVKK ve Onaylar' dokuz farklı işi tek sayfada topluyor: öğrenci başına rıza yönetimi, veli talepleri, hukuki metin yazarlığı, yeniden onay listesi, saklama/imha politikası, okul verisinin tam dışa aktarımı, denetim kaydı ve bilgi notu. Tüm bölümler açıkken sayfa 6.473 px; 'Bu sayfada' çıpaları 8 öğe. Okul Veri Paketi (tam veri indirme) ve İşlem ve Erişim Kayıtları (denetim) KVKK/onay arayan kullanıcının aramayacağı yerde; ayar aramasında da bulunmuyorlar. — kanıt: apps/web/src/routes/settings/kayit/kvkk.tsx (tek PrivacySettingsPage, KVKK_BU_SAYFADA_BOLUMLERI); scratchpad/p11-kirp/kvkk-hepsi-acik-1280.png (1280×6473) — öneri: Beş işe böl: 'Onaylar' (güncel durum + tarihçe + hukuki metinler + yeniden onay), 'Veli Talepleri' (sayı rozetli), 'Saklama ve İmha', 'Veri Dışa Aktarma' (okul veri paketi), 'Denetim Kayıtları' (yalnız kurucu); ayar menüsünde 'Gizlilik ve Veri' grubu altında. Uzun sayfa olmadığı için 'Bu sayfada' ihtiyacı da kalmaz.
- [yüksek · ux] 'Yeni Sürüm Yayınla' hiçbir onay ve sonuç önizlemesi olmadan geri alınamaz biçimde yayımlıyor (yayımlanmış metin değiştirilemez, her sürüm kalıcı). Yayının etkisi — mevcut rızaların 'Yeniden Onay Bekleyenler' listesine düşmesi — önceden gösterilmiyor. Sürüm etiketini kullanıcı elle uydurmak zorunda ('ör. v2 - 2026 güncellemesi'; aynı ad 'zaten kullanılmış' hatası veriyor). Önizleme ve eski sürümle fark yok; yasal metin için 10 satırlık textarea küçük; üç düzenleyici alt alta (~1.900 px) ve her biri kendi 'Yeni Sürüm Yayınla' düğmesini taşıyor. Sözleşme ek maddeleri kartında da aynı kalıp var. — kanıt: apps/web/src/features/privacy/components/hukuki-metin-duzenleyici.tsx (onSubmit doğrudan mutation, ConfirmDialog yok, Textarea rows=10, surum boş başlar); features/settings/components/sozlesme-ozel-hususlar-karti.tsx; scratchpad/p11-kirp/kvkk-hukuki-1280.png — öneri: Yayında ConfirmDialog: 'v4 yerine v5 yayımlanacak. Mevcut N rıza yeniden onay listesine düşer. Bu işlem geri alınamaz.'; sürüm etiketini otomatik öner (v5 · 2026-10) ve düzenlenebilir bırak; Fotoğraf/Sağlık/Aydınlatma için sekmeler (aynı anda tek düzenleyici); 'Metni Oku' yanında 'Aktif sürümle farkı göster'; metin alanı en az 20 satır ya da otomatik yükselen.
- [orta · gorsel] Güncel Durum satırlarında ConsentBadge ('Rıza yok') flex-col içinde tam genişliğe geriliyor: her rıza satırında açıklama metni kadar geniş kırmızı bir bant çıkıyor (Fotoğraf, Sağlık Verisi, KVKK Aydınlatma için üç kırmızı şerit). Rozet metnine sarılmalı; bu hâliyle bantlar satırın en baskın öğesi ve rızası olmayan her öğrencide ekran alarm görünümüne geçiyor. — kanıt: apps/web/src/routes/settings/kayit/kvkk.tsx (div.flex.flex-col.gap-1 içinde ConsentBadge, self-start/w-fit yok); apps/web/src/components/ui/badge.tsx (inline-flex); scratchpad/p11-kirp/kvkk-guncel-durum-1280.png — öneri: Rozet kabına items-start ekle (ya da Badge'e self-start/w-fit); 'Rıza yok' için danger yerine warning/neutral tone değerlendir (henüz verilmemiş bir hata değil).
- [orta · ux] Öğrenci seçici düz Radix Select: demo okulda 28 öğrenci tek listede, gerçek okulda yüzlerce; yazarak süzme yok. Okul genelinde 'rızası eksik olanlar' görünümü de yok: rıza durumu yalnız öğrenci başına bakılabiliyor, toplu takip imkânsız. — kanıt: apps/web/src/routes/settings/kayit/kvkk.tsx (Select #kvkk-cocuk-secici, children.map); canlı ölçüm: 28 seçenek — öneri: Aranabilir combobox; ayrıca öğrenci × üç rıza matrisi (aranabilir, 'rızası eksik' süzgeçli) toplu takip görünümü.
- [orta · islev] Personel adına 'Rıza Ver' tek tıkla kayıt oluşturuyor; kanal her zaman 'Panel', rızayı kimin ve hangi dayanakla verdiği (imzalı kâğıt form, sözlü) kaydedilmiyor; onay metni yalnız 'rıza kaydı oluşturulacak' diyor. Tarihçe sütunu 'Kağıt' kanalını tanıyor ama arayüzden seçilemiyor. Açık rızanın kanıt değeri bu kayıtla zayıf kalıyor. — kanıt: apps/web/src/features/privacy/api.ts (grantConsent → set_consent, kanal sabit 'panel'); features/privacy/messages.ts (kanal.paper var, arayüz yok; onayDialog.verAciklama) — öneri: 'Rıza ver' diyaloğuna Dayanak seçici (Kağıt form / Sözlü / Veli portalı), isteğe bağlı not ve rızayı veren veli seçimi; tarihçede dayanak görünsün.
- [orta · metin] Üç yerde yanlış ya da bayat metin: (1) yetkisiz ekran 'Rıza kayıtlarını yalnızca okulun kurucusu görüntüleyebilir' diyor, oysa sayfa kurucu + yöneticiye açık (yalnız denetim kayıtları kurucuya özel); (2) hukuki metin modalı boşken 'Ayarlar > KVKK & Onaylar bölümünden yayımlayabilirsiniz' diyor, gerçek yol Ayarlar › Kayıt ve Onaylar › KVKK ve Onaylar ('&' / 've' farkı da var); (3) 'Veri dışa aktarma ve silme talepleri' bölümü 'Personel verisi için dışa aktarma bu ekrandan henüz yapılamıyor' diyor, oysa personel kendi paketini Hesabım › Verilerim'den, yönetici /staff'tan indirebiliyor. — kanıt: apps/web/src/features/privacy/messages.ts (yetkisiz.aciklama, hukukiMetin.modal.bosAciklamaOwner, disaAktarmaSilme.aciklama); apps/web/src/features/data-export/components/personel-verilerim-karti.tsx — öneri: Metinleri gerçek duruma getir; yol adlarını SETTINGS_METIN.gruplar adlarından üret; 'Veri dışa aktarma ve silme talepleri' bölümünü kaldırıp bilgiyi Veli Talepleri yardım metnine taşı.
- [orta · ux] Saklama ve İmha zor okunuyor: 'İmha Kapalı' jargonu (kullanıcının dilinde 'otomatik silme kapalı'); boş bırakmanın 'süresiz saklama' demek olduğu yalnız küçük yardım cümlesinde; iki benzer alan farklı düğme adlarıyla ('Kaydet' / 'İşlem Kaydını Kaydet'); pill ve düğme satır içinde rastgele hizalı; sekiz sayaç düz bir <dl> içinde ve hangi politikaya ait olduğu etiketten çıkarılıyor; 'Ayrılan çocuk' (uygulamanın kalanı 'öğrenci' diyor). 375'te ilk alanın etiketi 4 satıra sıkışıyor ve iki alan farklı düzende (biri yan yana, biri alt alta). — kanıt: apps/web/src/routes/settings/kayit/kvkk.tsx (Saklama KatlanirBolum: flex-wrap items-end satırları, dl grid); features/privacy/messages.ts (saklama.kapaliRozet, sureEtiketi, islemKaydet); scratchpad/p11-kirp/kvkk-saklama-1280.png, kvkk-saklama-375.png — öneri: İki politika kartı (başlık + 'Otomatik silme' Switch + ay girişi + tek Kaydet) ve açık dille sonuç cümlesi ('Ayrılan öğrenci kayıtları ayrıldıktan 24 ay sonra silinir'); sayaçlar ilgili kartın içinde Stat olarak; statik kategori tablosu ayrı bilgi bloğu.
- [orta · ux] Erişim kayıtları denetim amacını tam karşılamıyor: açıklama 'hangi kayda eriştiğini' vaat ediyor ama 'Kayıt türü' yalnız tür gösteriyor ('Öğrenci') — hangi öğrenci olduğu yok; 'İşlem türü' süzgeci 145 seçenekli alfabetik düz Select; kişi/arama süzgeci yok; liste dışa aktarılamıyor (liste ekranı dışa aktarma kuralı DisaAktarMenusu); IP sütunu etiketsiz teknik veri; mobilde her satır dört satırlık kart (50 kart ≈ 5.000 px) ve sayfalama düğmesi en altta. — kanıt: apps/web/src/features/privacy/components/erisim-kayitlari.tsx (ISLEM_SECENEKLERI, kolonlar, VeriKarti); apps/web/src/features/audit/etiketler.ts (145 etiket); scratchpad/p11-kirp/kvkk-erisim-1280.png, kvkk-erisim-375.png — öneri: Kişi ve kayıt (öğrenci/veli adı) süzgeci + metin arama; işlem türünü gruplu seçici (Öğrenci, Mali, Güvenlik, Sağlık…); DisaAktarMenusu; satırda 'hangi kayıt' bilgisi (yetki varsa bağlantı); mobilde tek satırlık sıkı kart.
- [orta · islev] 'Yeniden Onay Bekleyenler' listesi 'yeniden onay alınması önerilir' diyor ama onay almak için hiçbir eylem sunmuyor (bildirim, hatırlatma, dışa aktarma yok); bölüm bilgi amaçlı bir çıkmaz sokak. Bekleyen sayısı yalnız kapalı başlıkta küçük özet olarak görünüyor. — kanıt: apps/web/src/routes/settings/kayit/kvkk.tsx (yenidenOnay bölümü yalnız VeriTablosu); features/privacy/messages.ts (hukukiMetin.yenidenOnay.aciklama) — öneri: Satır/toplu 'Veliye yeniden onay hatırlat' (veli portalı bildirimi) ve listeyi dışa aktarma; yayın diyaloğunda etkilenen rıza sayısı.
- [düşük · ux] Veli Talepleri satırları yalnız oluşturulma tarihini gösteriyor; bekleyen bir talebin kaç gündür beklediği ya da aciliyeti görünmüyor. Üç eylem (İşle, Reddet, Veli kaydını sil) aynı boyutta yan yana: 'Veli kaydını sil' gibi yıkıcı bir eylem 'İşle' ile aynı satırda. Sayfa açılışında bu kart boşken ~300 px yüksekliğinde tek satırlık boş durum kaplıyor. — kanıt: apps/web/src/routes/settings/kayit/kvkk.tsx (kvkkTalepleri li, üç Button size=sm; EmptyState py-12) — öneri: Bekleyen talebe 'N gündür bekliyor' Badge'i (hukuki süre iddiası yazmadan yalnız gün sayısı); yıkıcı eylemi '⋯' menüsüne al; bekleyen sayısını sayfa başlığı yanında rozetle göster; boş durumu satır içi küçük göster.
- [düşük · ux] Okul Veri Paketi: on paket varsayılan hepsi seçili, 'tümünü seç/kaldır' yok; paket içeriği, tahmini boyut ve son indirme bilgisi yok (geçmiş yalnız denetim logunda); iki hassas kutu kırmızı UyariKutusu içinde (seçim kutusu için 'hata' görünümü); 'MFA doğrulaması gerekiyor' / 'MFA kurarsanız…' jargon (başka yerde 'iki aşamalı doğrulama'); 'Doğrulama sayfasına git' bağlantısı Hesabım › İki Aşamalı Doğrulama bölümüne gidiyor, bir doğrulama sayfasına değil. — kanıt: apps/web/src/features/data-export/components/okul-veri-paketi-bolumu.tsx (MFA_YONLENDIRME_HEDEFI, UyariKutusu tone=danger); features/data-export/messages.ts (okulPaketi.mfa); scratchpad/p11-kirp/kvkk-veri-paketi-1280.png — öneri: Paketleri içerik özetiyle seçilebilir satırlar yap ('Öğrenciler · 142 kayıt'), 'Tümünü seç'; hassas veriler warning tonlu ayrı adım; 'Son indirme: tarih, kim'; metinlerde 'iki aşamalı doğrulama'.
- [düşük · gorsel] Boş durum kutuları (EmptyState py-12) kartların içinde ~300 px yer kaplıyor; açık KatlanirBolum içeriği başlığa yapışık (içerik alanında üst boşluk yok: 'Hukuki Metinler' altında 'Fotoğraf' başlığı doğrudan başlıyor); katlı bölümler yenilemede kapanıyor. 'Bu sayfada' bağlantıları 12px düz metin ve 768 px'te 17 px yüksekliğinde (md:min-h-0 varsayımı dokunmatik tablet için yanlış). — kanıt: apps/web/src/components/ui/empty-state.tsx, katlanir-bolum.tsx (px-6 pb-6), features/settings/components/bu-sayfada.tsx; tarama-acik/metrics.json (768 px: 'a 78x17' …) — öneri: Kart içi boş durum için kompakt varyant (py-6, ikonsuz); KatlanirBolum içeriğine pt-2; 'Bu sayfada' bağlantılarına min yükseklik (md:min-h-touch pointer-coarse ile).

**Yeniden düzenleme fırsatları:**

- Sayfayı beş sayfaya böl ('Onaylar', 'Veli Talepleri', 'Saklama ve İmha', 'Veri Dışa Aktarma', 'Denetim Kayıtları'); ayar menüsünde 'Gizlilik ve Veri' grubu. Böylece 6.400 px'lik tek sayfa ve 'Bu sayfada' şeridi gerekmez; kurucuya özel iki sayfa menüde kilit ikonuyla ayrışır.
- 'Onaylar' sayfası: üstte okul geneli özet (Stat: rızası eksik öğrenci, yeniden onay bekleyen, bekleyen talep) + öğrenci × rıza matrisi tablosu (aranabilir, süzgeçli); satıra tıklayınca yan Sheet'te rıza geçmişi ve dayanak seçimli 'Rıza ver / Geri çek'.
- Hukuki metinler: üç sekme (Fotoğraf · Sağlık Verisi · KVKK Aydınlatma); her sekmede solda aktif sürüm, sağda yeni sürüm taslağı + fark gösterimi; yayın onay diyaloğu etkilenen rıza sayısını söyler; sürüm etiketi otomatik önerilir.
- Saklama ve İmha: iki politika kartı (Switch + ay girişi + sonuç cümlesi), sayaçlar kartın içinde Stat; kategori tablosu 'Hangi veri ne kadar saklanır' bilgi bloğu.
- Denetim kayıtları: kişi / kayıt / işlem (gruplu) süzgeçleri, DisaAktarMenusu, satır tıklayınca ayrıntı çekmecesi; mobilde sıkı tek satırlık kartlar.
- Veli Talepleri: durum sekmeleri (Bekleyen · İşlenen · Reddedilen) + 'N gündür bekliyor' çipi; yıkıcı eylemler '⋯' menüsünde.

**Görüntü notları:** Görüntüler: settings_kayit_kvkk-1280/375 (açık), -1280 (koyu); scratchpad/p11-kirp: kvkk-hepsi-acik-1280 (6473 px), kvkk-hukuki-1280, kvkk-saklama-1280/-375, kvkk-veri-paketi-1280, kvkk-erisim-1280/-375, kvkk-guncel-durum-1280, kvkk-tarihce-1280. Açılışta yalnız iki açık kart (Güncel Durum, Veli Talepleri) ve altı katlı bölüm var; üst gezinti (breadcrumb + H1 + arama + iki şerit + 'Bu sayfada') içeriği ~460 px'e itiyor. Katlı bölümler tutarlı kart dili taşıyor, başlık + açıklama okunuyor; açık hâllerde içerik başlığa yapışık. Koyu temada kart/sayfa ayrımı çok ince (#16211B / #0E1512). Korunacaklar: katlı bölüm + özet sayacı ('N bekliyor'), çıpayla açılan bölümler, ConfirmDialog'lu imha ayarı ve yöne göre ayrışan düğme metinleri, sürümlü ve değiştirilemez hukuki metin, fail-closed veri paketi, 145 maddelik sade Türkçe denetim sözlüğü.

### /settings/kayit/evrak — Kayıt ve Onaylar

**Roller:** owner (Kurucu), admin (Yönetici; org.settings) · **Amaç:** Okulun kayıt belge kataloğunu (ad, zorunluluk, yenileme, son teslim günü, tarama izni, sıra) ve kayıt sözleşmesinin okula özel ek maddelerini yönetir.

**Dosyalar:** `apps/web/src/routes/settings/kayit/evrak.tsx`, `apps/web/src/features/settings/components/evrak-katalog-listesi.tsx`, `apps/web/src/features/settings/components/evrak-katalog-dialog.tsx`, `apps/web/src/features/settings/components/sozlesme-ozel-hususlar-karti.tsx`, `apps/web/src/features/settings/messages.ts`, `apps/web/src/features/documents/api.ts`, `apps/web/src/features/documents/messages.ts`, `apps/web/src/features/registration-forms/messages.ts`, `packages/shared/src/documents.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Ön Kayıt · Evrak · KVKK ve Onaylar (SayfaSeridi); alt gezinme: Kabuk (breadcrumb + grup şeridi + sayfa şeridi). Sayfa içi çıpalar yalnız aramadan: #ayar-belge-katalogu, #ayar-belge-zorunluluk, #ayar-belge-tarama-izni, #ayar-sozlesme-ozel-hususlar. 'Bu sayfada' şeridi yok.

**Bölümler (sırayla):**

1. Belge Kataloğu: H2 'Belge Kataloğu' + açıklama + 'Belge Ekle'
2. Açıklama listesi: 'Belge zorunluluğu' ve 'Tarama yükleme izni' (kontrolsüz bilgi blokları, arama çıpaları)
3. Belge satırı kartları (9 sistem türü): ad + zorunluluk pill + 'Sistem türü' + Düzenle/Kapat + ↑ ↓ (+ çöp kutusu yalnız okul türünde) + kapalıyken özet; açıkken form
4. Sözleşme Ek Maddeleri (Card): aktif sürüm kutusu + Sürüm etiketi + Ek maddeler + Yeni sürüm yayımla + sürüm geçmişi
5. 'Yeni belge türü' diyaloğu

**Eylemler:**

- **Belge Ekle** (secondary; Katalog başlık bloğu (başlık altı)): 'Yeni belge türü' diyaloğunu açar — koşul: org.settings
- **Düzenle / Kapat** (ghost; Satır sağ üst (sm)): Satır formunu açar/kapatır (aria-expanded); durum hatırlanmaz
- **Yukarı taşı · Aşağı taşı (ok ikonları)** (ikon; Satır sağ üst (ghost sm)): İki ardışık saveDocumentCatalog ile sıra takası; ilk/son satırda ve işlem sürerken disabled — koşul: İkinci çağrı başarısız olursa ilki geri alınmaz (sunucu sırası yeniden çekilir)
- **Sil (çöp kutusu ikonu)** (ikon; Satır sağ üst (ghost sm)): ConfirmDialog (danger) '"X" silinsin mi?' → Sil; geçmiş yüklemeler etkilenmez — koşul: Yalnız sistem türü olmayan satırlarda çizilir (dokuz varsayılanda yok)
- **Satır alanları (autosave)** (özel; Açık satır formu): Select/Switch değişince, Input odak kaybında (değişiklik varsa) hemen kaydeder; kaydetme sürerken alanlar disabled; başarı bildirimi YOK, hata toast'ı + yeniden çekme — koşul: Şema geçerliyse
- **Vazgeç · Kaydet** (primary; 'Yeni belge türü' diyaloğu alt sağ): Yeni okul türü ekler; belge kodu sunucuda üretilir; toast 'Belge türü eklendi.' — koşul: Vazgeç secondary; şema geçerli
- **Yeni sürüm yayımla** (primary; Sözleşme kartı sağ alt): saveContractTerms: değiştirilemez yeni sürüm yayımlar; ONAY İSTEMEZ; toast 'Yeni sürüm yayımlandı' — koşul: Sürüm etiketi + madde metni dolu
- **Tekrar dene** (primary; Hata EmptyState'i): Katalog sorgusunu yeniden çeker

**Veri giriş alanları:**

- Belge satırı (autosave) › **Belge adı** (metin, zorunlu): trim, 2–80 karakter ('Belge adı en az 2 karakter olmalı') — aria-label '{Ad} — belge adı'; blur'da kaydeder
- Belge satırı › **Kısa ad** (metin, zorunlu): 2–20 karakter (maxLength 20) — Evrak takibi tablosunda kolon başlığı olur
- Belge satırı › **Zorunluluk** (select, zorunlu): Zorunlu / Koşullu / İsteğe bağlı — Koşullu seçilince koşul sessizce 'Özel eğitim ihtiyacı' atanır
- Belge satırı › **Koşul** (select): Tek seçenek 'Özel eğitim ihtiyacı' — Yalnız Koşullu iken görünür
- Belge satırı › **Yenileme** (select, zorunlu): Tek seferlik / Yıllık
- Belge satırı › **Son teslim günü** (sayı, zorunlu): 0–365 tam sayı — 'Kayıt tarihinden itibaren kaç gün içinde teslim edilmeli'
- Belge satırı › **Tarama yüklenebilir** (switch): Yok — Sağlık verisi rızası gerektiren türlerde bilgi kutusu: 'Tarama yüklenirse sağlık verisi açık rızası aranır.'
- Belge satırı › **Aktif** (switch): Yok — Yalnız satır formunda; kapalı satırda görünmez
- Yeni belge türü › **Açıklama** (textarea): En çok 300 karakter — Yalnız diyalogda var; sonradan satırdan düzenlenemez
- Sözleşme ek maddeleri › **Sürüm etiketi** (metin, zorunlu): 1–40 karakter; aynı etiket 'Bu sürüm etiketi zaten kullanılmış; farklı bir etiket yazın.' — Placeholder 'ör. 2026-2027 v1'
- Sözleşme ek maddeleri › **Ek maddeler (her satır bir madde)** (textarea, zorunlu): 1–20000 karakter ('En az bir madde yazılmalı') — rows=8; aktif sürümün içeriğiyle dolu başlar

**Listeler:**

- **Belge kataloğu** — sütunlar: Belge adı + zorunluluk pill + 'Sistem türü', Özet: yenileme · son teslim günü · tarama açık/kapalı, Eylemler: Düzenle, ↑, ↓, (Sil); süzgeçler: —; sıralama: sira (elle ↑↓ ile); yeni tür en sona 10 fazlasıyla; sayfalama: Yok; kart dönüşümü: Zaten kart satırları (tablo değil); 375'te başlık, pill ve eylemler üç satıra yayılıyor; satır eylemleri: Düzenle, Yukarı taşı, Aşağı taşı, Sil (okul türleri)
- **Sözleşme sürüm geçmişi** — sütunlar: Sürüm etiketi, Yayın tarihi; süzgeçler: —; sıralama: Yeni → eski (aktif sürüm üstte kutuda); sayfalama: Yok; kart dönüşümü: Düz liste; satır eylemleri: —

**Dört durum:** yükleniyor — Üç büyük Skeleton (h-32, max-w-3xl); sözleşme kartı kendi h-32 iskeletini taşır.; boş — 'Henüz belge türü yok / İlk belge türü "Belge Ekle" ile oluşturulduğunda burada listelenir.' (dokuz varsayılan tür trigger'la tohumlandığından pratikte görülmez); sözleşmede 'Henüz ek madde yok / Sözleşme yalnız 19 resmî maddeyle basılır. İlk sürümü aşağıdan yayımla.'; hata — EmptyState 'Belge kataloğu yüklenemedi / Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene; sözleşme kartı kendi hata EmptyState'ini taşır; satır kayıt hatası toast + yeniden çekme.; yetkisiz — UnauthorizedState 'Bu sayfayı görme yetkiniz yok / Belge kataloğunu yalnızca okulun kurucusu ya da yöneticisi düzenleyebilir.'

**Bulgular:**

- [yüksek · islev] 'Belge Ekle' diyaloğu küçük telefonda kullanılamaz: DialogContent yükseklik sınırı ve kaydırma taşımıyor; 375×667'de diyalog 880 px, üstten −107 px'e taşıyor — başlık, kapat (X) ve 'Vazgeç / Kaydet' düğmeleri görünür alanın dışında kalıyor ve sayfa kaydırılarak ulaşılamıyor (fixed + overflow:visible). Yatay 667×375'te yalnız ortadaki üç-dört alan görünüyor. Bu bileşen uygulama genelinde ortak olduğundan Talebi işle/reddet, Davet bağlantısı ve Yeni kod üret diyaloglarını da etkiler; en kötü örnek bu diyalog. — kanıt: apps/web/src/components/ui/dialog.tsx (icerikBicim: fixed inset-x-4 top-1/2 -translate-y-1/2, max-h/overflow yok); evrak-katalog-dialog.tsx; scratchpad/p11-kirp/evrak-dialog-375x667.png, evrak-dialog-667x375.png (Playwright ölçümü y=−106.8, yükseklik 880.7) — öneri: DialogContent'e viewport'a bağlı yükseklik sınırı (max-h-dvh benzeri token'lı yardımcı) + overflow-y-auto ve yapışkan alt eylem çubuğu; <md'de uzun formlar için alttan Sheet; DialogHeader ile gövde arasına gap-4.
- [orta · ux] Satır alanları değiştikçe/odak kaybında OTOMATİK kaydediliyor ve hiçbir başarı geri bildirimi yok ('başarı toast'ı YOK' tasarım kararı); aynı Ayarlar bölümünün diğer sayfaları ise Kaydet düğmesiyle çalışıyor. Kullanıcı değişikliğin kaydolup kaydolmadığını göremiyor; yalnız hata olursa fark ediyor. Alan kaydetme sürerken disabled olduğundan yazarken odak kayboluyor. — kanıt: apps/web/src/features/settings/components/evrak-katalog-listesi.tsx (commit(), saveMutation yalnız onError toast; dosya başı yorum 'başarı toast'ı YOK') — öneri: Satırda 'Kaydediliyor… / Kaydedildi ✓' mikro durumu (aria-live) ya da sayfa genelinde tek kayıt modeli; kaydederken alanı disabled yapma.
- [orta · ux] Pasif (Aktif=kapalı) bir belge türü kapalı satırda hiçbir işaret taşımıyor (özet yalnız yenileme · gün · tarama); Aktif anahtarı yalnız satır açılınca görünüyor. Pasif belgeleri bir bakışta ayırt etmek imkânsız. Ayrıca sıra takası iki ardışık kayıt (atomik değil) ve her biri denetim kaydı yazıyor. — kanıt: evrak-katalog-listesi.tsx (EvrakKatalogSatir özet satırı, siraMutation iki saveDocumentCatalog) — öneri: Pasif satırı gri + 'Pasif' çipi; listeye Aktif/Pasif süzgeci; sıra için tek RPC (toplu sıra).
- [orta · bilgi-mimarisi] Aynı şey için üç ad: sekme 'Evrak', bölüm 'Belge Kataloğu', düğme 'Belge Ekle'. Üstelik sidebar'da zaten 'Evrak' adlı bir ekran var (evrak takibi, /documents) — iki farklı ekran aynı etiketi taşıyor. Ayar aramasında 'evrak' 0 sonuç veriyor (kayıtlar 'Belge …' diyor); genel Ctrl+K'de 'evrak' yalnız takip ekranını getiriyor. — kanıt: apps/web/src/features/settings/messages.ts (gruplar.kayit.sayfalar.evrak, evrak.baslik); components/layout/nav-items.ts ('Evrak'); canlı aramalar — öneri: Ayar sayfasını 'Belge Kataloğu' adlandır (sekme, H1/başlık ve hub satırı aynı); sidebar'daki 'Evrak' takip ekranı olarak kalsın.
- [orta · ux] Sözleşme ek maddeleri değiştirilemez sürüm olarak onaysız yayımlanıyor; sürüm etiketini elle yazmak gerekiyor; maddeler yayından önce önizlenmiyor ('her satır bir madde' ama numaralama/yerleşim görünmüyor); yönergeler 'sen' hitabında ('İlk sürümü aşağıdan yayımla'). — kanıt: apps/web/src/features/settings/components/sozlesme-ozel-hususlar-karti.tsx (onSubmit doğrudan mutation); features/registration-forms/messages.ts (ayar.bos.aciklama) — öneri: Yayın onayı + sözleşmede maddelerin nasıl basılacağını gösteren önizleme; sürüm etiketini otomatik öner; hitabı 'siz'e çevir.
- [düşük · ux] Sayfanın asıl eylemi 'Belge Ekle' ikincil düğme olarak başlık altında; sayfa başlığı şeridi boş. Başlığın altındaki 'Belge zorunluluğu' ve 'Tarama yükleme izni' iki blok kalın başlık gibi görünüyor ama altında kontrol yok (yalnız arama çıpası olsun diye var); kullanıcı bunları ayar sanıyor. H2 'Belge Kataloğu' 24px/600: H1 ('Kayıt ve Onaylar' 24px/700) ile görsel olarak aynı seviyede. — kanıt: evrak-katalog-listesi.tsx (dl#ayar-belge-zorunluluk / #ayar-belge-tarama-izni, h2.text-title); messages.ts (evrak.aciklamalar) — öneri: Belge Ekle'yi PageHeader eylemi (primary) yap; iki açıklama bloğunu tek yardım satırına indir ('Zorunluluk ve tarama izni her belge için ayrı belirlenir; tarama yüklenirse sağlık verisi açık rızası aranır'); arama çıpalarını satırlara bağla.
- [düşük · islev] Satır formunda 'Açıklama' alanı yok (yalnız ekleme diyaloğunda var): oluşturulduktan sonra açıklama düzenlenemiyor. 'Koşullu' seçilince koşul sessizce 'Özel eğitim ihtiyacı' atanıyor; yeni belge diyaloğunda koşul hiç görünmediğinden kullanıcı 'Koşullu'nun neye koşullu olduğunu bilmeden kaydediyor. — kanıt: evrak-katalog-listesi.tsx (rowToKatalogInput aciklama geçiriyor, alan yok); evrak-katalog-dialog.tsx (Zorunluluk onValueChange kosul=ozel_egitim) — öneri: Satır formuna açıklama ekle; 'Koşullu' seçilince 'Koşul: Özel eğitim ihtiyacı olan öğrenciler için' bilgi satırı göster.
- [düşük · gorsel] Dokuz kart aynı ağırlıkta ve aynı iç yoğunlukta: hangi belgelerin pasif/zorunlu olduğu bir bakışta okunmuyor; sıra okları 16 px ikon; katalog ve sözleşme max-w-3xl, diğer ayar sayfaları farklı genişlikte (max-w-lg / 2xl / tam). Açık satır formunda alanlar iki-üç sütun karışık. — kanıt: scratchpad/tarama-acik/yonetici/settings_kayit_evrak-1280.jpeg; evrak.tsx (max-w-3xl) — öneri: Kart yığını yerine yoğun tablo satırları; ayrıntılar yan Sheet'te.

**Yeniden düzenleme fırsatları:**

- Kataloğu tabloya çevir: sürükle-bırak tutamacı (klavye için ↑↓ korunur), Belge adı, Zorunluluk (pill), Yenileme, Son teslim, Tarama (switch), Aktif (switch); düzenleme satır içi, her satırda 'Kaydedildi ✓' mikro durumu; ayrıntılar (açıklama, koşul, kısa ad) sağ Sheet'te.
- 'Belge ekle' başlık şeridinde birincil; iki açıklama bloğu tek yardım satırına iner; pasif belgeler gri + 'Pasif' çipi, Aktif/Pasif süzgeci.
- Sözleşme ek maddelerini ayrı sekme yap ('Belge kataloğu' \| 'Sözleşme ek maddeleri'): madde madde düzenleyici (satır ekle/sırala), sözleşmenin ilgili kısmının canlı önizlemesi, yayın onayı, sürüm geçmişi listesi (eski sürüm 'Görüntüle').
- Diyalog: <md'de tam ekran Sheet, sabit alt eylem çubuğu; dialog.tsx yükseklik/kaydırma düzeltmesi uygulama geneline yarar.

**Görüntü notları:** Görüntüler: settings_kayit_evrak-1280/375 (açık), -1280 (koyu); scratchpad/p11-kirp/evrak-dialog-1280.png, evrak-satir-acik-1280.png, evrak-dialog-375x667.png, evrak-dialog-667x375.png. İçerik 1280'de 520 px civarında başlıyor; H2 'Belge Kataloğu' H1 kadar büyük; 'Belge zorunluluğu' / 'Tarama yükleme izni' kalın başlık + açıklama olarak ayar gibi duruyor. Satır kartları temiz ve okunur ama 375'te dokuz kart ≈1.550 px (toplam sayfa 3.133 px). 'Zorunlu' mavi, 'Koşullu' mor, 'İsteğe bağlı' açık mavi pill'leri hızlı taranabiliyor. Diyalogda başlık/açıklama ile ilk etiket arasında boşluk yok. Korunacaklar: satır başına anlatan aria-label'lar, sağlık rızası bilgi kutusu, sistem türünde silme düğmesinin hiç çizilmemesi, özet satırı ('Yıllık · 30 gün içinde teslim · Tarama: açık').

### /settings/kayit/on-kayit — Kayıt ve Onaylar

**Roller:** owner (Kurucu), admin (Yönetici; lottery.manage), Paket 'lottery' özelliği kapalıysa sayfa özellik-yok EmptyState'i gösterir · **Amaç:** Ailelerin doldurduğu halka açık ön kayıt formunu açıp kapatır; dönemini ve karşılama duyurusunu belirler; ön kayıt kodunu ve bağlantısını gösterir/yeniler.

**Dosyalar:** `apps/web/src/routes/settings/kayit/on-kayit.tsx`, `apps/web/src/features/lottery/api.ts`, `apps/web/src/features/lottery/messages.ts`, `apps/web/src/features/academic-year/use-cari-yil.ts`, `apps/web/src/features/fees/api.ts`, `packages/shared/src/prereg.ts`, `apps/web/src/components/ui/switch.tsx`, `apps/web/src/lib/clipboard.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Ön Kayıt · Evrak · KVKK ve Onaylar (SayfaSeridi); alt gezinme: Kabuk Kayıt ve Onaylar sayfalarıyla aynı. Başvuruların kendisi Ayarlar'da değil, sidebar'daki 'Ön Kayıt' (/lottery/prereg) ekranında; bu sayfadan o ekrana bağlantı yok.

**Bölümler (sırayla):**

1. Ön Kayıt Başvuruları Card'ı (max-w-2xl): başlık + durum Badge (Açık/Kapalı) + açıklama + form (switch, dönem Select, bilgi metni, Kaydet)
2. Kod ve bağlantı Card'ı (yalnız ön kayıt kodu varsa): Ön kayıt kodu + Kodu Kopyala + Yeni Kod Üret; Ön kayıt bağlantısı + Bağlantıyı Kopyala
3. 'Yeni ön kayıt kodu üret' onay diyaloğu

**Eylemler:**

- **Ön kayıt formu açık (Switch)** (özel; Form, ilk alan): Formu açık/kapalı yapar (kaydedilene kadar yalnız taslak) — koşul: Kapalı konumu açık temada 1.18–1.24:1 kontrast
- **Ön kayıt dönemi (Select)** (secondary; Form): Cari yıldan türeyen 3–4 dönem seçeneğinden birini seçer
- **Kaydet** (primary; Form sonu): savePreregSettings; toast 'Ön kayıt ayarları kaydedildi.' — koşul: lottery.manage + lottery özelliği
- **Kodu Kopyala** (secondary; Kod kartı (sm)): Ön kayıt kodunu panoya kopyalar — koşul: Kod varsa
- **Yeni Kod Üret** (secondary; Kod kartı (sm)): Onay diyaloğu açar; onaylanınca kod yenilenir, eski bağlantılar geçersiz olur — koşul: Kod varsa
- **Bağlantıyı Kopyala** (secondary; Kod kartı, bağlantı satırı (sm)): window.location.origin + /on-kayit?kod=… bağlantısını panoya kopyalar — koşul: Kod varsa
- **İptal · Evet, Yeni Kod Üret** (danger; Yeni kod diyaloğu alt sağ): İptal secondary; onay danger → kod yenilenir
- **Yine de ayrıl** (danger; KaydedilmemisUyari diyaloğu): Form kirliyken rota değişimini sürdürür — koşul: Form kirli
- **Tekrar dene** (primary; Hata EmptyState'leri (özellik ve ayar sorguları)): İlgili sorguyu yeniden çeker

**Veri giriş alanları:**

- Ön kayıt ayarları › **Ön kayıt formu açık** (switch): Yok — Alt açıklama: 'Açıkken aileler /on-kayit bağlantısından başvurabilir.' (ham rota); üstteki rozet kaydedilmemiş değeri izler
- Ön kayıt ayarları › **Ön kayıt dönemi** (select, zorunlu): /^\d{4}-\d{4}$/ ('Dönem YYYY-YYYY biçiminde olmalı') — Seçenekler cari eğitim yılından türer; kayıtlı dönem geçersizse cari+1'e düşer
- Ön kayıt ayarları › **Bilgi metni (isteğe bağlı)** (textarea): trim, en çok 500 karakter ('Bilgi metni en fazla 500 karakter olabilir') — rows=3; karakter sayacı yok; önizleme yok

**Dört durum:** yükleniyor — İki aşamalı: özellik sorgusu ve ayar sorgusu için iki ayrı üç-Skeleton bloğu (max-w-2xl).; boş — Paket özelliği kapalıysa EmptyState 'Kura modülü paketinizde açık değil. Açılması için bizimle iletişime geçin.' (yönlendirme bağlantısı yok); ayar satırı yoksa form varsayılanlarla açılır (Kapalı, cari yıl+1 dönemi, boş metin); kod yoksa kod kartı hiç çizilmez.; hata — EmptyState 'Ön kayıt ayarları yüklenemedi / Bağlantıda bir sorun oldu.' + Tekrar dene; kayıt hataları mapLotteryError toast.; yetkisiz — UnauthorizedState 'Bu sayfayı görme yetkiniz yok / Ön kayıt ayarlarını yalnızca okulun kurucusu ya da yöneticisi görüntüleyebilir.'

**Bulgular:**

- [orta · ux] Kart başlığındaki durum rozeti kaydedilmemiş form değerini yansıtıyor: anahtarı çevirir çevirmez 'Açık' rozeti çıkıyor (canlı doğrulandı), oysa kayıt yapılmadı ve form halka açık değil. Kullanıcı 'Kaydet'e basmadan sayfadan ayrılırsa 'Açık' gördüğünü sanabilir; yanlış güven. — kanıt: apps/web/src/routes/settings/kayit/on-kayit.tsx (isOpenGoruntu = form.watch('isOpen') → Badge); scratchpad/p11-kirp/on-kayit-switch-acik-1280.png — öneri: Rozet yalnız kaydedilmiş durumu (query.data.isOpen) göstersin; form değeri kirliyse 'Kaydedilmedi' ikincil notu.
- [orta · ux] Paylaşılacak şey (bağlantı) arka plana itilmiş: bağlantı/kod kartı yalnız kod varsa çiziliyor; ilk kurulumda ya da form kapalıyken kullanıcı bağlantıyı göremiyor ve yardım metni ham '/on-kayit' rotasını yazıyor (tam adres, 'yeni sekmede aç', QR yok). Hub 'Ön kayıt formunun durumu ve erişim kodu' diyor ama sayfa ilk açılışta kodu göstermiyor. — kanıt: on-kayit.tsx (kod ? <Card> : null, baglanti); features/lottery/messages.ts (ayarlar.alanlar.isOpen.aciklama); scratchpad/tarama-acik/yonetici/settings_kayit_on-kayit-1280.jpeg — öneri: Bağlantıyı kartın birinci öğesi yap (tam URL + Kopyala + Yeni sekmede aç + QR indir/yazdır); kod yoksa 'Kod oluştur' birincil eylemi.
- [düşük · bilgi-mimarisi] Kart başlığı 'Ön Kayıt Başvuruları' sidebar'daki 'Ön Kayıt' ekranının başvuru listesi başlığıyla aynı; burada ayar kartı olduğu halde kullanıcı başvuruları yönettiğini sanıyor. Sayfadan başvuru kuyruğuna bağlantı ve bekleyen başvuru sayısı yok. Paket özelliği kapalıysa 'Kura modülü paketinizde açık değil' dead-end: ön kayıt ayarı ile 'kura' kavramı karışmış, Abonelik sayfasına bağlantı yok. — kanıt: features/lottery/messages.ts (onKayit.baslik, ozellikYok.aciklama); routes/settings/kayit/on-kayit.tsx — öneri: Kart başlığı 'Ön kayıt formu'; üstte 'N bekleyen başvuru · Başvuruları gör' bağlantısı; özellik kapalıyken Abonelik sayfasına 'Paketi incele' eylemi.
- [düşük · gorsel] Anahtarın KAPALI konumu açık temada neredeyse görünmüyor (ray #DCEAE0, sayfa #F4FAF6 → 1.18:1; beyaz thumb ile 1.24:1), koyu temada koyu kart içinde koyu ray; formun asıl kontrolü ayırt edilemiyor. Bilgi metni için 500 karakter sınırı ve sayaç yok. — kanıt: apps/web/src/components/ui/switch.tsx (bg-natural-border); canlı hesaplanan stil rgb(220,234,224); scratchpad/p11-kirp ve tarama-koyu/yonetici/settings_kayit_on-kayit-1280.jpeg — öneri: Kapalı ray için natural-border-strong (3.66:1); metin alanına 'N/500' sayacı.
- [düşük · metin] 'Yeni Kod Üret' onayı 'ÇALIŞMAYACAK' sözcüğünü büyük harfle vurguluyor (bağırma tonu); uzun onay düğmesi 'Evet, Yeni Kod Üret'. Asıl sonuç — daha önce paylaşılan bağlantıların ve basılı afişlerin geçersiz olacağı — ikinci sırada. — kanıt: features/lottery/messages.ts (ayarlar.yeniKodDialog.aciklama, onayla) — öneri: 'Paylaştığınız bağlantı ve basılı afişler artık çalışmaz.' tek cümle, kalın; düğme 'Yeni kod üret'.

**Yeniden düzenleme fırsatları:**

- Üstte durum bandı yalnız kaydedilmiş durumdan: 'Ön kayıt AÇIK · 2027-2028 · 14 bekleyen başvuru' + 'Başvuruları gör' bağlantısı; kapalıyken 'Kapalı: aileler form açılış ekranında duyuruyu görür'.
- Paylaşım kartı: tam bağlantı + Kopyala + 'Yeni sekmede önizle' + QR (indirilebilir/yazdırılabilir afiş); ham kod ikincil; 'Yeni kod üret' tehlikeli işlem bölümünde.
- Form: ayar satırı kalıbı (etiket + açıklama solda, Switch sağda), dönem Select, bilgi metni sayaçlı + 'Ailelerin göreceği açılış ekranı' önizlemesi; Kaydet yalnız kirliyken.
- Özellik kapalıyken 'Kura modülü paketinizde açık değil' yerine ön kayıt diliyle 'Bu özellik paketinizde yok' + Abonelik sayfasına 'Paketi incele' bağlantısı.

**Görüntü notları:** Görüntüler: settings_kayit_on-kayit-1280/375 (açık), -1280 (koyu); scratchpad/p11-kirp/on-kayit-switch-acik-1280.png (anahtar kaydetmeden açıldı → rozet 'Açık'). Tek kart max-w-2xl, 1280'de sağ yarı boş; başlık sağında Badge, altında 15px açıklama (diğer sayfalardan büyük), anahtar altında 12px ham '/on-kayit' metni. Anahtar kapalı konumu açıkta neredeyse yok, koyu temada yok denecek kadar soluk. 375'te form temiz, düğme kart içinde. Kod/bağlantı kartı bu veride hiç çizilmedi (kod yok). Korunacaklar: 'Kaydet' sonrası bağlantı + kod kartı mantığı, 'Yeni kod üret' için onay, dönem seçeneklerinin cari yıla bağlanması, dört durum.

### /settings/isleyis/gunluk-akis — Günlük İşleyiş

**Roller:** owner (Kurucu), admin (Yönetici; org.settings) · **Amaç:** Günlük bültende hangi bölümlerin (etkinlikler, beslenme, uyku, ruh hâli, yarın için notlar, fotoğraflar) yer alacağını açıp kapatır.

**Dosyalar:** `apps/web/src/routes/settings/isleyis/gunluk-akis.tsx`, `apps/web/src/features/bulletins/api.ts`, `apps/web/src/features/bulletins/messages.ts`, `packages/shared/src/bulletins.ts`, `apps/web/src/features/settings/components/settings-shell.tsx`, `apps/web/src/features/settings/components/kaydedilmemis-uyari.tsx`, `apps/web/src/components/ui/switch.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Günlük Akış · Devamsızlık (SayfaSeridi); alt gezinme: Kabuk (breadcrumb 'Ayarlar › Günlük İşleyiş', grup şeridi, iki sayfalı sayfa şeridi). Sayfa içi çıpalar yalnız aramadan (#ayar-bulten-*); 'Bu sayfada' şeridi yok.

**Bölümler (sırayla):**

1. Tek form (max-w-lg): altı anahtar satırı — her satırda etiket üstte, anahtar altta, tek cümlelik açıklama en altta
2. Kaydet düğmesi (form sonu)

**Eylemler:**

- **Etkinlikler (anahtar)** (özel; Form, 1. satır): Bültende 'Etkinlikler' bölümünü açar/kapatır
- **Beslenme (anahtar)** (özel; Form, 2. satır): Bültende 'Beslenme' bölümünü açar/kapatır
- **Uyku (anahtar)** (özel; Form, 3. satır): Bültende 'Uyku' bölümünü açar/kapatır
- **Ruh Hâli (anahtar)** (özel; Form, 4. satır): Bültende 'Ruh Hâli' bölümünü açar/kapatır
- **Yarın İçin Notlar (anahtar)** (özel; Form, 5. satır): Bültende 'Yarın İçin Notlar' bölümünü açar/kapatır
- **Fotoğraflar (anahtar)** (özel; Form, 6. satır): Bültende 'Fotoğraflar' bölümünü açar/kapatır — koşul: Fotoğraf yükleme ayrıca öğrenci başına fotoğraf rızası ister
- **Kaydet** (primary; Form sonu (sol)): saveBulletinSettings; toast 'Ayarlar kaydedildi.' — koşul: org.settings; pristine iken de etkin
- **Yine de ayrıl** (danger; KaydedilmemisUyari diyaloğu): Form kirliyken rota değişimini sürdürür — koşul: Form kirli
- **Tekrar dene** (primary; Hata EmptyState'i): Ayar sorgusunu yeniden çeker

**Veri giriş alanları:**

- Günlük bülten bölümleri › **Etkinlikler · Beslenme · Uyku · Ruh Hâli · Yarın İçin Notlar · Fotoğraflar** (switch): Yok (altı boolean; varsayılan hepsi açık) — Her anahtarın altında 'Sınıfta yapılan etkinlikler bölümü.' gibi bölümü tekrarlayan açıklama; anahtarın sonucu (kapalıysa öğretmen formu/veli bülteni) anlatılmıyor

**Dört durum:** yükleniyor — Üç Skeleton (h-11, max-w-lg).; boş — Yok: ayar satırı yoksa tüm bölümler açık varsayılanla gelir.; hata — EmptyState 'Bülten yüklenemedi / Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene (metin bülten ekranından ödünç; ayar sayfasına özgü değil).; yetkisiz — UnauthorizedState 'Bu sayfayı görüntüleme yetkiniz yok / Günlük akış bültenine erişim için okul yönetimiyle iletişime geçin.' (bülten ekranının metni; ayar sayfası için yanlış bağlam).

**Bulgular:**

- [orta · metin] Açıklamalar totolojik ('Uyku durumu ve süresi bölümü.', 'Sınıf fotoğrafları bölümü.') ve anahtarın sonucunu söylemiyor: kapatınca öğretmen bülten formunda bu alanı mı göremez, veli bültende mi göremez? Sayfa başlığı/özeti de yok: BULTEN_METIN.ayarlar.aciklama ('Öğretmenlerin günlük bültende hangi bölümleri dolduracağını seçin.') tanımlı ama ekranda kullanılmıyor. — kanıt: apps/web/src/features/bulletins/messages.ts (ayarlar.bolumAciklamalari, ayarlar.aciklama kullanılmıyor); gunluk-akis.tsx — öneri: Sayfa açıklaması: 'Kapattığınız bölümü öğretmenler doldurmaz, veliler bültende görmez.'; satır açıklamaları somut ('Öğle ve ikindi porsiyonlarını da içerir') ve bu cümleyi başlık altına koy.
- [orta · erisilebilirlik] Anahtar hedefi 44×24 px (yükseklik 24): proje standardı olan 44 px dokunma hedefinin (min-h-touch) altında, telefonda parmakla vurması zor; anahtarın KAPALI konumu açıkta 1.18–1.24:1, koyuda 1.20:1 (WCAG 1.4.11 3:1 altı). Altı anahtar da varsayılan açık olduğundan sorun bu sayfada kapalı konumda görünmüyor ama bir bölüm kapatıldığında ayırt edilemez. — kanıt: apps/web/src/components/ui/switch.tsx (h-6 w-11, bg-natural-border); tarama-acik/metrics.json ('button 44x24'); canlı ölçüm w=44 h=24 — öneri: Satırın tamamını tıklanabilir etiket yap (label sarmalı, 44 px yükseklik); kapalı ray natural-border-strong.
- [düşük · gorsel] Satır düzeni form alanı kalıbını anahtarlara uyguluyor: etiket üstte, anahtar altta, açıklama en altta. Altı anahtar ~560 px dikey yer kaplıyor, anahtar etiketinden kopuk ve hangi açıklamanın hangi anahtara ait olduğu mesafeyle belirleniyor. Ayar anahtarları için standart satır kalıbı (etiket + açıklama solda, anahtar sağda, satırlar çizgiyle ayrılmış) kullanılmıyor. — kanıt: apps/web/src/routes/settings/isleyis/gunluk-akis.tsx (FormField + Switch, label üstte); scratchpad: tarama-acik/yonetici/settings_isleyis_gunluk-akis-1280.jpeg — öneri: Ortak 'ayar satırı' bileşeni: sol blok başlık + sonucu anlatan açıklama, sağda Switch; altı satır tek karta, hairline ayraçlı.
- [düşük · metin] Hata ve yetkisiz ekranlar bülten ekranının metinlerini ödünç alıyor: ayar yüklenemediğinde 'Bülten yüklenemedi', yetkisizde 'Günlük akış bültenine erişim için okul yönetimiyle iletişime geçin.' — kullanıcı ayar sayfasında olduğunu bilirken bülten erişimi anlatılıyor. — kanıt: apps/web/src/routes/settings/isleyis/gunluk-akis.tsx (BULTEN_METIN.hata / BULTEN_METIN.yetkisiz) — öneri: Ayar sayfasına özgü hata/yetkisiz metinleri ('Günlük akış ayarları yüklenemedi', 'Bu ayarları yalnızca kurucu ya da yönetici görüntüleyebilir').
- [düşük · ux] Değişikliğin bültende nasıl görüneceğine dair önizleme yok; 'Fotoğraflar' anahtarı açık olsa bile fotoğraf eklemenin öğrenci başına rıza istediği (riza_yok hatası başka ekranda çıkıyor) burada belirtilmiyor. 'Kaydet' pristine iken de etkin. — kanıt: gunluk-akis.tsx; features/bulletins/messages.ts (hatalar.riza_yok) — öneri: Fotoğraflar satırına 'Fotoğraf yükleme için öğrencinin fotoğraf rızası gerekir (KVKK ve Onaylar)' bağlantılı not.

**Yeniden düzenleme fırsatları:**

- Altı bölümü tek 'Bülten bölümleri' kartında ayar satırı kalıbıyla göster: solda bölüm adı + somut açıklama + (varsa) ilgili simge, sağda Switch; satırlar çizgiyle ayrılır, kart yüksekliği ~320 px'e iner.
- Sağda ya da altta canlı 'Veli bülteni böyle görünür' önizlemesi (kapalı bölümler soluk/gizli).
- Anahtarlar anında kaydedilir ve satırda 'Kaydedildi ✓' gösterir (tek kayıt modeli kararına bağlı) ya da yapışkan Kaydet çubuğu.
- Sayfa başlığı altında tek cümle: 'Kapattığınız bölümü öğretmenler doldurmaz, veliler bültende görmez.'

**Görüntü notları:** Görüntüler: settings_isleyis_gunluk-akis-1280/375 (açık), -1280 (koyu). Sayfa çok sade: iki şerit, altı anahtar, Kaydet; ~390 px'ten sonra ilk anahtar. 12px etiketler (anahtar adı da 12px/600) ve 12px açıklamalar; anahtarlar yeşil ve büyük, etiket küçük — görsel ağırlık yanlış tarafta. Hepsi açık olduğundan hangi bölümün kapalı olabileceği bu görüntüde hiç görülmüyor. 375'te taşma yok. Korunacaklar: sadelik, anahtar başına alt açıklama fikri, kaydedilmemiş uyarısı.

### /settings/isleyis/devamsizlik — Günlük İşleyiş

**Roller:** owner (Kurucu), admin (Yönetici; org.settings) · **Amaç:** Devamsızlık uyarı kurallarını (kaç gün, hangi sayım tipiyle, hangi kanaldan, hangi şablonla) ve SMS ile resmî yazı şablonlarını yönetir.

**Dosyalar:** `apps/web/src/routes/settings/isleyis/devamsizlik.tsx`, `apps/web/src/features/attendance-alerts/components/kural-listesi.tsx`, `apps/web/src/features/attendance-alerts/components/sablon-duzenleyici.tsx`, `apps/web/src/features/attendance-alerts/api.ts`, `apps/web/src/features/attendance-alerts/messages.ts`, `packages/shared/src/attendance-alerts.ts`, `apps/web/src/features/settings/components/bu-sayfada.tsx`, `apps/web/src/components/ui/katlanir-bolum.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Günlük Akış · Devamsızlık (SayfaSeridi); alt gezinme: Kabuk + 'Bu sayfada: Uyarı kuralları · SMS şablonu · Resmî yazı şablonu' çıpa şeridi; iki şablon katlı bölüm (varsayılan kapalı).

**Bölümler (sırayla):**

1. Uyarı kuralları (çıplak H2 24px + açıklama): Kampüs filtresi (yalnız çok kampüslü okul) + kural kartları + Kural ekle / Kaydet
2. SMS şablonu (KatlanirBolum): içerik + karakter/SMS sayacı + 'Kullanılabilecek değişkenler' (4) + Önizleme + Kaydet
3. Resmî yazı şablonu (KatlanirBolum): içerik + değişkenler (9) + Önizleme + Kaydet
4. 'Kuralları pasifleştir' ConfirmDialog'u

**Eylemler:**

- **Bu sayfada: Uyarı kuralları · SMS şablonu · Resmî yazı şablonu** (link; Şerit altı düz metin satırı): Bölüme kaydırır, katlıysa açar
- **Kampüs filtresi (Select)** (secondary; Kurallar başlığı altı): Listeyi kampüse göre daraltır (yalnız gösterim; kayıt her zaman tam listeyi gönderir) — koşul: Birden çok kampüs varsa
- **Kural alanları: Eşik (gün) · Sayım tipi · Kanal · Kampüs · Şablon · Aktif** (özel; Her kural kartı): Kuralı düzenler; Kanal'da E-posta ve Uygulama içi 'Yakında' (disabled) — koşul: Kampüs alanı çok kampüslü okulda
- **Kaldır** (secondary; Kural kartı sağ alt (sm)): Kayıtlı kuralı 'Kaldırılacak' olarak işaretler (kaydedince pasifleşir); kaydedilmemiş yeni kuralı siler
- **Geri al** (secondary; 'Kaldırılacak' soluk satır (sm)): Kaldırma işaretini geri alır — koşul: Satır işaretliyken
- **Kural ekle** (secondary; Liste altı, sol): Varsayılan kural ekler: eşik 1, Toplam, SMS, tüm kampüsler, SMS şablonu, aktif — koşul: En çok 50 kural
- **Kaydet (Kuralları kaydet)** (primary; Liste altı, sağ): Tam kural listesini kaydeder; kaldırılan varsa ConfirmDialog 'Kuralları pasifleştir' (danger 'Pasifleştir') — koşul: Şema geçerliyse; mükerrer anahtar yasak
- **SMS şablonu · Resmî yazı şablonu (bölüm başlığı)** (menü öğesi; Katlı bölüm başlığı): Şablon düzenleyicisini açar/kapatır
- **Kopyala** (ghost; Her değişken satırı (sm, kopya ikonu)): [Öğrenci Adı] gibi belirteci panoya kopyalar (imlece eklemez)
- **Kaydet (SMS şablonunu kaydet / Resmî yazı şablonunu kaydet)** (primary; Şablon kartı sağ alt): saveAlertTemplate; toast 'Şablon güncellendi.' — koşul: Bilinmeyen belirteç varsa disabled + kırmızı hata satırı
- **Yine de ayrıl** (danger; KaydedilmemisUyari diyaloğu): Üç formdan biri kirliyken çıkışı sürdürür — koşul: Kural/SMS/resmî yazı formlarından biri kirli
- **Tekrar dene** (primary; Hata EmptyState'i): Kural ve şablon sorgularını yeniden çeker

**Veri giriş alanları:**

- Uyarı kuralı › **Eşik (gün)** (sayı, zorunlu): 1–365 tam sayı ('Eşik gün sayısı 1-365 arasında olmalı'); z.number() — yazılan değer string kaldığından İngilizce 'Invalid input: expected number, received string' hatası veriyor — Alt açıklama 'Bu gün sayısına ulaşınca uyarı üretilir.'
- Uyarı kuralı › **Sayım tipi** (select, zorunlu): Ardışık / Toplam — Her kartta 'Ardışık = üst üste devamsızlık · Toplam = dönem içindeki toplam devamsızlık' satırı tekrarlanır
- Uyarı kuralı › **Kanal** (select, zorunlu): SMS / E-posta (Yakında, disabled) / Resmî Yazı / Uygulama içi (Yakında, disabled) — Seçilen kanal şablon tipini belirler (sms ↔ sms, resmi_yazi ↔ resmi_yazi)
- Uyarı kuralı › **Kampüs** (select): Tüm kampüsler (null) ya da bir kampüs — Yalnız birden çok kampüs varsa görünür
- Uyarı kuralı › **Şablon** (select, zorunlu): 'Seçilen şablonun tipi bildirim kanalıyla uyuşmuyor' — Seçenek metni 'SMS şablonu' / 'Resmî yazı şablonu' (zaten tek)
- Uyarı kuralı › **Aktif** (switch): Yok — 'Kaldır' ile aynı sonucu (pasife alma) doğuruyor
- Kural listesi › **Toplu kural kümesi** (özel): En çok 50 kural; aynı kampüs/kanal/eşik/sayım tipi tekrarlanamaz ('Aynı kampüs/kanal/eşik/sayım tipi kombinasyonu birden fazla kural içinde kullanılamaz') — Bu mükerrer hatası kural satırı düzeyinde olduğundan hiçbir alanın altında gösterilmiyor
- SMS şablonu › **SMS şablonu (içerik)** (textarea, zorunlu): trim, 1–500 karakter; bilinmeyen [belirteç] hatası ('Kaydet' disabled) — rows=4; 'Bu mesaj 103 karakter, yaklaşık 2 SMS olarak gönderilir.' sayacı; önizleme sabit örnek değerlerle
- Resmî yazı şablonu › **Resmî yazı şablonu (içerik)** (textarea, zorunlu): trim, 1–5000 karakter; bilinmeyen belirteç hatası — rows=10; 9 değişken

**Listeler:**

- **Uyarı kuralları** — sütunlar: Eşik (gün), Sayım tipi, Kanal, Kampüs, Şablon, Aktif, (Kaldır); süzgeçler: Kampüs filtresi (yalnız çok kampüslü); sıralama: Sunucu sırası (eşik sırası garanti değil); sayfalama: Yok (en çok 50 kural); kart dönüşümü: Zaten kart satırları; alanlar dar ekranda tek sütuna iner; satır eylemleri: Kaldır / Geri al, Aktif anahtarı
- **Kullanılabilecek değişkenler** — sütunlar: Belirteç ([Öğrenci Adı] …), Açıklama, Kopyala; süzgeçler: —; sıralama: Sabit (SMS 4, resmî yazı 9); sayfalama: Yok; kart dönüşümü: Düz liste; satır eylemleri: Kopyala

**Dört durum:** yükleniyor — İki sorgu (kurallar + şablonlar): Skeleton ×3 (h-11, h-11, h-32; max-w-2xl).; boş — Kural yok: EmptyState 'Henüz kural yok / Devamsızlık uyarısı üretmek için en az bir kural ekleyin.'; şablon boşsa alan boş gelir.; hata — EmptyState 'Bilgiler yüklenemedi / Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene (iki sorgu); kayıt hataları mapAttendanceAlertError toast.; yetkisiz — UnauthorizedState 'Bu sayfayı görme yetkiniz yok / Devamsızlık ayarlarını yalnızca okulun kurucusu ya da yöneticisi görüntüleyebilir.'

**Bulgular:**

- [KRİTİK · islev] Kural eşiği değiştirilemiyor: 'Eşik (gün)' alanına yazılan her değer form durumuna metin olarak giriyor, şema z.number() beklediğinden 'Kaydet' İngilizce teknik hata veriyor ('Invalid input: expected number, received string') ve kayıt engelleniyor. Canlı doğrulandı: hem yeni kuralda hem mevcut kuralın eşiğine yazınca aynı hata çıkıyor. Kullanıcı yalnızca varsayılan 1'i veya dokunmadığı mevcut eşiği kaydedebiliyor — sayfanın asıl parametresi düzenlenemez. Birim testleri yalnız render edilen değeri doğruluyor, düzenle-kaydet akışı test edilmiyor. — kanıt: apps/web/src/features/attendance-alerts/components/kural-listesi.tsx (KuralSatiri: Input onChange raw as unknown as number); packages/shared/src/attendance-alerts.ts (alertRuleSchema.esikGunSayisi z.number()); scratchpad/p11-kirp/devamsizlik-mukerrer-kural.png, devamsizlik-esik-duzenle.png; tests/routes/settings-attendance-alerts.test.tsx yalnız render — öneri: Alan değerini Number(raw)/valueAsNumber ile sayıya çevir (evrak sonTarihGunu örneği) ve düzenle-kaydet akışı için test ekle; zod varsayılan İngilizce mesajlarını Türkçe'ye çevir ('Eşik 1-365 arası bir sayı olmalı').
- [orta · islev] Mükerrer kural hatası hiçbir yerde görünmüyor: aynı kampüs/kanal/eşik/sayım tipine sahip iki kural eklenip Kaydet'e basılınca ne alan altı mesaj, ne uyarı, ne toast çıkıyor — düğme sessizce hiçbir şey yapmıyor (canlı doğrulandı). Hata kural satırı düzeyinde (rules.N) üretiliyor, FormField yalnız alan yolundaki hatayı çiziyor. — kanıt: packages/shared/src/attendance-alerts.ts (alertRulesPayloadSchema superRefine path ['rules', index]); kural-listesi.tsx (form.handleSubmit onInvalid yok); scratchpad/p11-kirp/devamsizlik-cift-kural.png — öneri: Satır düzeyi hataları kartın üstünde UyariKutusu (danger) olarak göster ve ilgili alanları vurgula; handleSubmit'e onInvalid ile ilk hataya odak taşı.
- [orta · islev] Ayarlarda arama kutusuna yazınca sayfa içeriği sökülüyor; alt bileşenin kendi formu (kural listesi, şablonlar, hukuki metin düzenleyicileri, sözleşme maddeleri) yeniden kurulduğunda kaydedilmemiş girişini kaybediyor. Canlı: eşik 77 yazıldı, aramaya 'sms' yazılıp silindi → değer 5'e döndü, uyarı çıkmadı. Sayfa düzeyindeki formlar (Okul Bilgileri) etkilenmiyor. — kanıt: apps/web/src/features/settings/components/settings-shell.tsx (aramada children render edilmiyor); scratchpad/p11-kirp/i-arama-veri-kaybi.cjs çıktısı — öneri: Sonuç listesini içeriğin yerine değil üstüne bindirilen açılır panelde göster (içerik sökülmesin) ya da children'ı gizle (hidden) ama unmount etme.
- [orta · ux] Kural kartları beş alanı alt alta yığıyor; kural bir cümle olarak okunmuyor ('5 gün toplam devamsızlıkta veliye SMS gider'). Kanal ile Şablon aynı bilgiyi iki kez soruyor (SMS kanalı → yalnız SMS şablonu seçilebilir); 'Ardışık = … Toplam = …' yardım satırı her kartta tekrarlanıyor; Kanal ve Şablon yarım genişlikte, Eşik/Sayım tipi ikili, düzen tutarsız. Aynı sonucu (pasife alma) iki yoldan veren 'Aktif' anahtarı ve 'Kaldır' düğmesi var; 'Kaldır' → 'Kaldırılacak' rozeti → 'Kuralları pasifleştir' onayı üç ayrı ad kullanıyor. — kanıt: kural-listesi.tsx (KuralSatiri, kaldirToggle, kaldirilacakRozeti); messages.ts (kurallar.kaldirButonu, pasifOnay.baslik, sayimTipiAciklamalari); scratchpad/tarama-acik/yonetici/settings_isleyis_devamsizlik-1280.jpeg — öneri: Kuralı tek satır cümle olarak göster ve düzenle: '[5] gün [toplam] devamsızlıkta [veliye SMS] gönder · Şablon: [SMS şablonu] · [Aktif]'; sayım tipi açıklamasını tek yerde tooltip/yardım; 'Kaldır' yerine yalnız 'Aktif' anahtarı + '⋯ Sil' (ayrı onay).
- [düşük · ux] Şablon düzenleyicide değişkenler yalnız 'Kopyala' ile alınıyor, imlece eklenmiyor; kullanıcı kopyalayıp metne elle yapıştırıyor. Önizleme sabit örnek değerlerle; üç ayrı 'Kaydet' (kurallar, SMS, resmî yazı) var ve üç uzun bölüm tek sayfada (açıldığında ~3.300 px). Kural listesinin Kaydet'i yalnız kural formunu kaydeder; kullanıcı SMS metnini değiştirip kural 'Kaydet'ine basarsa metin kaydolmaz. — kanıt: apps/web/src/features/attendance-alerts/components/sablon-duzenleyici.tsx (panoyaKopyala, ayrı mutation); devamsizlik.tsx (üç ayrı kirli bayrağı); scratchpad/p11-kirp/devamsizlik-sablon-acik-1280.png — öneri: Değişken çipleri (tıklayınca imleç konumuna ekler), yan yana canlı önizleme, örnek öğrenci seçici; üç alanı sekmeye ('Kurallar · SMS · Resmî yazı') al, tek yapışkan Kaydet çubuğu.
- [düşük · gorsel] Sayfada üç farklı bölüm dili var: 'Uyarı kuralları' çıplak H2 (24px/600, H1 ile aynı boyut, kart yok), iki şablon bölümü katlı kart; 'Bu sayfada' şeridi yalnız üç öğeyi listelemek için ekstra 40 px yer tutuyor. 'Kural ekle' ikincil solda, 'Kaydet' birincil sağda: kuralların kendisi kart kart uzarken eylem çubuğu sayfanın içinde yüzüyor. — kanıt: apps/web/src/routes/settings/isleyis/devamsizlik.tsx; kural-listesi.tsx (h2.text-title) — öneri: Üç bölümü aynı bölüm kalıbına getir; yapışkan eylem çubuğu.

**Yeniden düzenleme fırsatları:**

- Kuralları tek satırlık cümle düzenleyiciye çevir: '[5] gün [toplam ▾] devamsızlıkta [Veliye SMS ▾] gönder' + Şablon/Kampüs ikincil alanlar + Aktif anahtarı; tablo yoğunluğunda, 10 kural ekranı doldurmaz; 'Kural ekle' listenin sonunda satır olarak.
- Üç içeriği kart içi Tabs ile ayır: Kurallar · SMS şablonu · Resmî yazı şablonu; her sekmede tek düzenleyici, yanında canlı önizleme (iki sütun ≥lg).
- Şablon düzenleyici: değişken çipleri (tıkla → imlece ekle), karakter/SMS sayacı, örnek öğrenci seçici, bilinmeyen belirteç satır içi vurgu.
- Tek yapışkan 'Kaydet' çubuğu (kirliyken görünür): hangi parçanın kirli olduğunu söyler; satır düzeyi hatalar kartın üstünde UyariKutusu.

**Görüntü notları:** Görüntüler: settings_isleyis_devamsizlik-1280/375 (açık), -1280 (koyu); scratchpad/p11-kirp/devamsizlik-sablon-acik-1280.png, devamsizlik-mukerrer-kural.png, devamsizlik-cift-kural.png, devamsizlik-esik-duzenle.png. Her kural ~350 px yüksekliğinde bir kart; iki kural + üçüncü eklenince sayfa 2.200 px. Eşik alanı hata verdiğinde kırmızı İngilizce mesaj alan altında çıkıyor (devamsizlik-mukerrer-kural.png). Önizlemeler gerçekçi ('Sayın Fatma Yılmaz…'), SMS sayacı yararlı. 375'te alanlar tek sütun, düğmeler taşmıyor. Koyu temada alan/kart sınırları çok ince. Korunacaklar: SMS karakter sayacı, canlı önizleme, bilinmeyen belirtece karşı Kaydet kilidi, 'Yakında' kanallarının disabled gösterimi, tam liste sözleşmesi (kampüs filtresi kaydı daraltmaz) ve pasifleştirme onayı.

### /settings/hesabim — Hesabım

**Roller:** owner (Kurucu), admin (Yönetici), teacher (Öğretmen), accounting (Muhasebe), parent (Veli) — sayfa RequireStaff dışında, abonelik muafiyetli; yetkisiz durumu yok · **Amaç:** Kullanıcının kendi adını, temasını, giriş yöntemini ve şifresini, iki aşamalı doğrulamasını, oturumlarını ve kendi verilerini yönettiği kişisel hesap sayfası.

**Dosyalar:** `apps/web/src/routes/settings/hesabim/profil.tsx`, `apps/web/src/features/settings/api.ts`, `apps/web/src/features/settings/messages.ts`, `apps/web/src/features/auth/components/giris-yontemi-bolumu.tsx`, `apps/web/src/features/auth/components/sifre-alani.tsx`, `apps/web/src/features/mfa/components/guvenlik-bolumu.tsx`, `apps/web/src/features/mfa/components/kurulum-sihirbazi.tsx`, `apps/web/src/features/mfa/components/kurtarma-kodlari.tsx`, `apps/web/src/features/mfa/components/oturum-listesi.tsx`, `apps/web/src/features/mfa/messages.ts`, `apps/web/src/features/privacy/components/sistemdeki-verilerim.tsx`, `apps/web/src/features/data-export/components/personel-verilerim-karti.tsx`, `apps/web/src/features/data-export/use-personel-paketi.ts`, `apps/web/src/features/data-export/messages.ts`, `apps/web/src/lib/theme.ts`, `apps/web/src/components/ui/radio-group.tsx`, `packages/shared/src/settings.ts`, `packages/shared/src/auth.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Tek sayfalı grup: sayfa şeridi çizilmez. Breadcrumb 'Ayarlar › Hesabım' + grup şeridi (md+). Öğretmen/muhasebe/veli için grup şeridi yalnız 'Hesabım' tek öğesini taşır ve '‹ Ayarlar' bağlantısı öğretmende aynı sayfaya (yönlendirme döngüsü), velide /portal/parent'a götürür. Sayfa içi 'Bu sayfada:' çıpaları (Kişisel bilgiler, Giriş yöntemi, İki Aşamalı Doğrulama, Oturumlar, Sistemdeki Verilerim; kendi personel kaydı varsa 'Verilerim').

**Bölümler (sırayla):**

1. Kişisel bilgiler (Card, max-w-lg): Ad Soyad + E-posta (salt okunur) + Kaydet; ince ayırıcının altında Tema (Açık/Koyu, anında)
2. Giriş yöntemi (Card): açıklama + 'Bağlı yöntemler' (E-posta ve şifre / Google) + Yeni şifre + Yeni şifre (tekrar) + 'Şifreyi değiştir' / 'Şifre belirle'
3. İki Aşamalı Doğrulama (çıplak bölüm, Card değil): etkin değilken açıklama + etkinleştir; etkinken Etkin Badge + tarih + Kurtarma Kodlarını Yenile + Kapat; kurulum sihirbazı satır içi (QR → kod → kurtarma kodları)
4. Oturumlar (KatlanirBolum, kapalı): oturum kartları + Diğer Tüm Oturumları Sonlandır
5. Sistemdeki Verilerim (KatlanirBolum, kapalı): Profil · Üyelik · Personel Kaydı · İzin Taleplerim + not
6. Verilerim (Card, yalnız kendi personel kaydı varsa): Excel indir / JSON indir

**Eylemler:**

- **Bu sayfada: Kişisel bilgiler · Giriş yöntemi · İki Aşamalı Doğrulama · Oturumlar · Sistemdeki Verilerim · Verilerim** (link; Şerit altı): Bölüme kaydırır, katlıysa açar — koşul: 'Verilerim' yalnız personel kaydı varsa
- **Kaydet (profil)** (primary; Kişisel bilgiler kartı): updateProfile (ad soyad); toast 'Profilin güncellendi.'; üst çubuktaki ad tazelenir — koşul: Pristine iken de etkin
- **Tema: Açık / Koyu (radyo)** (özel; Kişisel bilgiler kartı alt bölümü): Temayı anında değiştirir; tarayıcıda saklanır (kenar çubuğu anahtarıyla aynı depo) — koşul: 'Sistem' seçeneği yok
- **Şifreyi göster/gizle (göz ikonu ×2)** (ikon; Şifre alanları): Parola alanını açık/gizli yapar
- **Şifreyi değiştir / Şifre belirle** (primary; Giriş yöntemi kartı sonu): updatePassword; toast 'Şifreniz güncellendi.'; Google ile açılmış hesaba e-posta+şifre ekler — koşul: E-posta kimliği varsa 'Şifreyi değiştir', yoksa 'Şifre belirle'; mevcut şifre sorulmaz
- **İki Aşamalı Doğrulamayı Etkinleştir** (primary; İki Aşamalı Doğrulama bölümü): Satır içi kurulum sihirbazını açar (enroll → QR) — koşul: Faktör yoksa
- **Devam Et · Doğrula · Geri · Vazgeç** (primary; Kurulum sihirbazı): QR adımından kod adımına geçer; 6 hane tamamlanınca kod otomatik doğrulanır; Geri QR'a döner; Vazgeç ghost sihirbazı kapatır
- **Anahtarı göster · Kopyala** (secondary; QR adımı, manuel giriş satırı (sm)): Gizli anahtarı gösterir / panoya kopyalar
- **Kopyala · Yazdır · İndir (.txt) · Kaydettim, Devam Et** (secondary; Kurtarma kodları ekranı): 10 kodu kopyalar/yazdırır/indirir; 'Kaydettim, Devam Et' (primary) ConfirmDialog'la bitirir (ekranın başka çıkışı yok) — koşul: Kodlar yalnız bir kez gösterilir
- **Kurtarma Kodlarını Yenile** (secondary; Etkin durum (sm)): ConfirmDialog 'Yenile' → 10 yeni kod; eskiler geçersiz — koşul: 2FA etkinken
- **Kapat (2FA)** (dangerSecondary; Etkin durum (sm)): Kod giriş alanını açar → Devam Et (dangerSecondary) / İptal (ghost) → ConfirmDialog danger 'Evet, Kapat' — koşul: 2FA etkinken; güncel TOTP kodu şart
- **Diğer Tüm Oturumları Sonlandır** (secondary; Oturumlar bölümü üst sağ (sm)): ConfirmDialog 'Sonlandır' → bu cihaz hariç tüm oturumlar kapanır — koşul: Birden fazla oturum varsa
- **Excel indir · JSON indir** (secondary; Verilerim kartı): Kendi personel veri paketini indirir — koşul: Kullanıcının kendi staff_members satırı varsa
- **Yine de ayrıl** (danger; KaydedilmemisUyari diyaloğu): Profil formu kirliyken çıkışı sürdürür — koşul: Ad değişmiş ve kaydedilmemiş
- **Tekrar dene** (primary; Profil sorgusu hata EmptyState'i): Profili yeniden çeker

**Veri giriş alanları:**

- Kişisel bilgiler › **Ad Soyad** (metin, zorunlu): trim, en az 3 karakter ('Ad Soyad en az 3 karakter olmalı') — Alt açıklama: 'Adınız menüde, mesajlarda ve hazırladığınız belgelerin imza alanında görünür.'
- Kişisel bilgiler › **E-posta** (e-posta): Salt okunur (disabled + readOnly) — 'Giriş adresindir; değiştirilemez.' — değiştirme yolu yok
- Kişisel bilgiler › **Tema** (radio): Açık / Koyu — Kaydet'e bağlı değil, anında; kenar çubuğunda aynı ayar 'Gündüz/Gece' adıyla
- Giriş yöntemi › **Yeni şifre** (özel, zorunlu): En az 10 karakter ('Şifre en az 10 karakter olmalı') — Göster/gizle; autocomplete=new-password; mevcut şifre alanı yok
- Giriş yöntemi › **Yeni şifre (tekrar)** (özel, zorunlu): Eşleşme ('Şifreler eşleşmiyor')
- 2FA kurulum › **Doğrulama Kodu** (sayı, zorunlu): 6 rakam; yalnız rakam kabul edilir, 6. hanede otomatik gönderilir — inputMode=numeric, autocomplete=one-time-code
- 2FA kurulum › **Anahtar** (metin): Salt okunur (varsayılan gizli parola alanı) — Manuel giriş için
- 2FA kapatma › **Doğrulama Kodu** (sayı, zorunlu): 6 rakam (Devam Et, 6 hane olmadan disabled) — Kapatma için parola değil güncel TOTP kodu istenir (açıklaması ekranda)

**Listeler:**

- **Oturumlar** — sütunlar: Tarayıcı · İşletim sistemi + aal Badge (Standart giriş / İki aşamalı doğrulama), IP, Giriş (+ Son etkinlik); süzgeçler: —; sıralama: Sunucu sırası; sayfalama: Yok (yerel veride 44 satır, sınırsız); kart dönüşümü: Zaten kart satırları; satır eylemleri: Yalnız toplu 'Diğer Tüm Oturumları Sonlandır' (tekil sonlandırma yok)
- **Sistemdeki Verilerim — izin talepleri** — sütunlar: Tür, Tarih aralığı, Durum; süzgeçler: —; sıralama: Başlangıç tarihi (yeni → eski); sayfalama: Yok; kart dönüşümü: Düz liste; satır eylemleri: —
- **Kurtarma kodları** — sütunlar: 10 kod (2 sütunlu ızgara, mono); süzgeçler: —; sıralama: Üretim sırası; sayfalama: Yok; kart dönüşümü: Aynı ızgara; satır eylemleri: Kopyala, Yazdır, İndir (.txt)

**Dört durum:** yükleniyor — Profil sorgusu için üç Skeleton (h-11, max-w-lg); bölümler kendi iskeletlerini taşır (2FA h-6 + h-11, Oturumlar 3 satır, Sistemdeki Verilerim 2 blok).; boş — Oturum yok: 'Aktif oturum bulunamadı'; izin yok: 'Henüz izin talebiniz yok.'; personel kaydı yok: 'Sistemde bir personel kaydınız yok.' (veli ve çoğu yönetici için sürekli görünür); hata — Sayfa düzeyi EmptyState 'Bilgiler yüklenemedi' + Tekrar dene; 2FA, oturum ve sistemdeki veriler bölümleri kendi hata EmptyState'lerini taşır.; yetkisiz — Yok: tüm roller kendi profilini görür (veli ve muhasebe dahil); sayfa abonelik süresi dolmuş okulda da açık kalır.

**Bulgular:**

- [orta · bilgi-mimarisi] Tek ayar sayfası olan roller (öğretmen, muhasebe, veli) için kabuk anlamsız: 'şerit' yalnız 'Hesabım' tek öğesinden oluşuyor, hub arama kutusu 7 kayıtlık bir sayfada duruyor, '‹ Ayarlar' geri bağlantısı öğretmende kendi sayfasına (/settings → /settings/hesabim yönlendirmesi, canlı doğrulandı), velide /portal/parent 'Bugün' ekranına gidiyor; etiketi gittiği yeri tarif etmiyor. — kanıt: apps/web/src/features/settings/components/settings-shell.tsx (gruplar.length<=1'de bile GrupSeridi/KonumCubugu); routes/settings/index.tsx; scratchpad/p11-kirp/d-hesabim.cjs çıktısı; tarama-acik/veli/settings_hesabim-1280.jpeg — öneri: Tek gruba erişen rollerde kabuğu sadeleştir: grup şeridi, arama ve 'Ayarlar' geri bağlantısı yok; breadcrumb 'Hesabım'. Kenar çubuğundan/avatar menüsünden 'Hesabım' olarak ulaşılan bağımsız bir sayfa gibi çiz.
- [orta · ux] 'Sistemdeki Verilerim' rolden bağımsız aynı bölümleri basıyor: veli 'Personel Kaydı — Sistemde bir personel kaydınız yok.' ve 'İzin Taleplerim — Henüz izin talebiniz yok.' görüyor (veliyle ilgisiz); okul yöneticisi de çoğu zaman aynı boşlukları görüyor. Yanında kendi personel kaydı olanlarda 'Verilerim' adlı ikinci bir kart ve çıpa var: 'Sistemdeki Verilerim' ile 'Verilerim' ad olarak neredeyse aynı, ikisi farklı iş (biri salt okunur bilgi, öteki indirme). — kanıt: apps/web/src/features/privacy/components/sistemdeki-verilerim.tsx (Personel/İzin bölümleri koşulsuz); routes/settings/hesabim/profil.tsx; scratchpad/p11-kirp/hesabim-sistemdeki-veli.png, ogretmen-hesabim-375.png — öneri: Bölümleri role göre çiz (veli: yalnız Profil + Üyelik + 'Veri paketim' veli portalı bağlantısı); iki kartı 'Verilerim' altında birleştir: bilgi özeti + indirme.
- [orta · ux] Şifre değiştirme mevcut şifre ya da yeniden doğrulama istemiyor: oturumu ele geçiren biri şifreyi tek adımda değiştirebilir (güvenlik duruşu 2FA kapatma akışındaki özenin gerisinde: orada güncel TOTP kodu isteniyor). — kanıt: apps/web/src/features/auth/components/giris-yontemi-bolumu.tsx (yalnız password + passwordConfirm); packages/shared/src/auth.ts (resetPasswordSchema) — öneri: Şifre değişikliğinde mevcut şifre (ya da son doğrulama süresi dolduysa yeniden giriş) iste; başarıdan sonra 'Diğer oturumlar kapatılsın mı?' sorusu.
- [düşük · ux] Oturum listesi güvenlik amacını tam karşılamıyor: 'Bu cihaz' işareti yok, tüm satırlar 'Chrome · Windows' aynı görünüyor (yerel veride 44 satır), liste sınırsız ve bölüm varsayılan kapalı; tekil oturum sonlandırılamıyor (yalnız 'Diğer Tüm Oturumları Sonlandır'); IP ham gösteriliyor, konum/cihaz adı yok. — kanıt: apps/web/src/features/mfa/components/oturum-listesi.tsx (OturumSatiri, rows.length>1 koşulu); scratchpad/p11-kirp/hesabim-oturumlar-mudur.png — öneri: En üste 'Bu cihaz' satırı + rozet; diğerleri cihaz + yaklaşık konum + son etkinlik göreli; ilk 5 + 'Daha fazla'; mümkünse tekil sonlandırma.
- [düşük · tutarlilik] Sayfa dört farklı bölüm kabı kullanıyor: Kişisel bilgiler ve Giriş yöntemi Card (Nunito bold başlık), İki Aşamalı Doğrulama çıplak bölüm (18px/600 başlık, kart yok), Oturumlar ve Sistemdeki Verilerim katlı kart. Görünür üç primary düğme yarışıyor (Kaydet, Şifreyi değiştir, İki Aşamalı Doğrulamayı Etkinleştir). 'Kaydet' düğmesinin altında hâlâ aynı kartta anında uygulanan Tema var: kullanıcı Kaydet'in temayı da kapsadığını sanabilir. İçerik 512 px sütunda, 1280'de sağ yarı boş. — kanıt: apps/web/src/routes/settings/hesabim/profil.tsx (Card ×2, div#ayar-guvenlik, KatlanirBolum ×2, Tema bloğu Card içinde); scratchpad: tarama-acik/yonetici/settings_hesabim-1280.jpeg — öneri: Beş bölüm aynı kalıpta (başlık + açıklama + içerik, hairline ayrımlı); Tema ayrı 'Görünüm' satırı (Kaydet dışında); güvenlik tek 'Giriş ve güvenlik' kartı altında: Şifre · İki aşamalı doğrulama · Bağlı yöntemler, her satırda durum Badge'i (Etkin / Etkin değil).
- [düşük · metin] Aynı ayar iki adla: kenar çubuğu anahtarı 'Gündüz / Gece', Hesabım 'Açık / Koyu'; 'Sistem' seçeneği yok. Yol adları bayat: kurtarma ve sıfırlama metinleri 'Profilim → Güvenlik bölümünden yeniden açabilirsiniz' diyor (sayfa artık 'Hesabım', bölüm 'İki Aşamalı Doğrulama'). 'Profilin güncellendi.' toast'ı 'sen' hitabında, sayfanın geri kalanı 'siz'. 'doğrulayıcı uygulama' ve 'Kapat' (neyi kapatıyor?) belirsiz. — kanıt: apps/web/src/components/layout/messages.ts (tema.etiketAcik 'Gündüz'); features/settings/messages.ts (profil.tema, profil.basarili); features/mfa/messages.ts (kodEkrani.kurtarmaAciklama, uyeSifirlama.onayAciklama, guvenlikBolumu.kapatBtn) — öneri: Her yerde 'Açık / Koyu / Sistem'; yol adlarını SETTINGS_METIN adlarından üret; 'Kapat' yerine 'İki aşamalı doğrulamayı kapat'; hitap 'siz'.
- [düşük · ux] 2FA kurulum sihirbazı satır içinde sayfanın akışını değiştiriyor ve üç adımlı olduğu halde adım göstergesi yok (başka yerde AdimPatikasi var); QR 192 px; iptal 'Vazgeç' ghost düğmesi sihirbazın altında. E-posta adresi değiştirilemiyor ve alternatif de gösterilmiyor; profil yalnız ad soyad + tema içeriyor (telefon, fotoğraf yok). — kanıt: apps/web/src/features/mfa/components/kurulum-sihirbazi.tsx; guvenlik-bolumu.tsx (sihirbazAcik dalı); settings/messages.ts (profil.alanlar.email) — öneri: Sihirbazı Dialog/Sheet içinde AdimPatikasi ile göster; e-posta değişimi için 'Destekle iletişime geç' yönlendirmesi ya da akış.

**Yeniden düzenleme fırsatları:**

- Hesabım'ı bağımsız, ayar kabuğundan ayrı bir sayfa yap (avatar menüsünden): solda kısa sayfa içi menü (Profil · Giriş ve güvenlik · Oturumlar · Verilerim), sağda tek sütun. Veli/öğretmen/muhasebe için 'Ayarlar' kavramı hiç görünmez.
- 'Giriş ve güvenlik' tek kart, üç satır: Şifre (son değişiklik tarihi + 'Değiştir' → mevcut şifre isteyen diyalog), İki aşamalı doğrulama (durum Badge + Etkinleştir/Kapat; kurulum Dialog içinde AdimPatikasi'yla), Bağlı yöntemler (E-posta, Google durum satırları).
- Oturumlar: 'Bu cihaz' rozetli ilk satır, cihaz + konum + son etkinlik; 'Tümünü sonlandır' birincil olmayan eylem; ilk 5 + 'Daha fazla'.
- Görünüm: 'Sistem / Açık / Koyu' segment kontrolü, kenar çubuğuyla aynı adlar, anında uygulanır ve 'Kaydet'ten ayrı satırda.
- Veriler: rol bazlı — personel için bilgi özeti + Excel/JSON indirme tek 'Verilerim' bölümünde; veli için veli portalındaki 'Verilerim (KVKK)' bağlantısı.

**Görüntü notları:** Görüntüler: settings_hesabim-1280/375/768 (açık yonetici), -1280/-375 (koyu yonetici), veli settings_hesabim-1280/375/768; scratchpad/p11-kirp/hesabim-hepsi-acik-1280.png, hesabim-oturumlar-mudur.png, hesabim-sistemdeki-veli.png, ogretmen-hesabim-375.png. Veli görüntüsünde grup şeridi tek 'Hesabım' pill'i; sidebar sade ama aynı yeşil/yaprak desenli. Giriş yöntemi kartında 'E-posta ve şifre' düz metin satırı (durum işareti yok) ve hemen şifre formu; İki Aşamalı Doğrulama kartsız başlık + iki paragraf; Oturumlar ve Sistemdeki Verilerim kapalı kart. Tema radyoları küçük (20 px) ama etiket sarmalı ve erişilebilir adlı (Playwright doğruladı). Koyu temada şifre alanlarının sınırı neredeyse görünmüyor. Korunacaklar: KatlanirBolum'la sayfayı kısaltma fikri, kurtarma kodlarının tek seferlik gösterimi + yazdır/indir, 2FA kapatmada TOTP doğrulaması, kimlik sağlayıcı satırı, oturum kartlarının sade okunurluğu, e-posta alanının 'değiştirilemez' açıklaması.

