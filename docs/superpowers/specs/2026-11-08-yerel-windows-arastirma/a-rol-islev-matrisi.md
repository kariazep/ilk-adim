# Görev A — Rol işlev matrisi (öğretmen · muhasebe · veli → tek yönetici)

| | |
|---|---|
| **Tarih** | 2026-11-08 |
| **Depo / dal / HEAD** | `E:/Proje/Kayıt` · `dev` · `d6b4f2c3a5d6fac8e48987dcdad5ca64b2764d6e` |
| **Statü** | **YALNIZ ARAŞTIRMA — depo salt-okunur kaldı.** Depoda hiçbir dosya değiştirilmedi ya da oluşturulmadı; `npm install`, build, `db reset`, `vitest`, `tsc` koşulmadı (çalışma sonunda `git status --porcelain` boş). |
| **Okur** | Ürün sahibi (teknik olmayan) + sonraki planlama turunda raporu okuyacak teknik ajanlar |
| **İçerik kuralı** | Her iddianın yanında dosya yolu + simge adı (fonksiyon / sabit / rota / test başlığı); ölçülen her sayının komutu §8'de; emin olunmayan her şey **DOĞRULANMALI** etiketli |

> **Karar bağlamı (kullanıcı kararı 2026-11-08):** Uygulama, veriyi yalnız kişisel bilgisayarda tutan, tamamen yerel çalışan, indirilebilir ve tek tıkla güncellenebilen bir Windows masaüstü uygulamasına dönüşecek. Web barındırma ve yalnız web için yazılmış her şey kalkacak; abonelik tamamen kalkacak; roller **tek bir YÖNETİCİ rolüne** inecek: öğretmen, muhasebe ve veli rollerindeki işlevlerden yönetici için işe yarayanlar yöneticiye taşınacak, mevcut yönetici (kurucu + yönetici) işlevleri **aynen** kalacak. Tek bilgisayar, tek kullanıcı. Bu rapor yalnız **rol işlevlerini** inceler.

## Bölüm haritası

| Bölüm | İçerik |
|---|---|
| §0 | Tek bakışta: sayılar, en önemli bulgular, sözlük |
| §1 | İzin matrisi (33 anahtar × 5 rol), kurucu-yönetici farkları, matris-dışı rol kapıları |
| §2 | ÖĞRETMEN işlevleri (39 satır) |
| §3 | MUHASEBE işlevleri (24 satır) |
| §4 | VELİ işlevleri (48 satır) + "veliye giden her şey yöneticide nasıl yaşar" (16 konu) |
| §5 | Rol altyapısı (25 parça) ve kaba uygulama sırası |
| §6 | Tek yönetici için önerilen birleşik menü / pano / hızlı eylem taslağı |
| §7 | Sizin kararınıza bağlı 12 soru |
| §8 | Kanıt ekleri: komutlar, sayımlar, sınırlar |

## 0. Tek bakışta

### 0.1 İşlev sayıları (111 işlev satırı; sayım betikle yapıldı: `araclar/say.js`)

Bir "işlev" = rolün kullanabildiği ekran, alt rota, sekme, pano bloğu, eylem, yazma yolu (RPC/EF), bildirim/rozet, özet raporu, ayar, dışa aktarma, komut kutusu ve hızlı eylem kayıtlarından biri. Satırlar §2, §3, §4 tablolarındadır.

| Rol | Toplam işlev | **Yöneticide zaten var** | **Taşınmalı** (yöneticiye açılmalı) | **Dönüştürülmeli** (anlam değiştirir) | **Anlamsızlaşıyor** (kalkar) | **Kullanıcı kararı** (doğrudan) |
|---|---|---|---|---|---|---|
| Öğretmen | 39 | 24 | 4 | 5 | 5 | 1 |
| Muhasebe | 24 | 14 | 3 | 1 | 6 | 0 |
| Veli | 48 | 13 | 1 | 12 | 21 | 1 |
| **Toplam** | **111** | **51** | **8** | **18** | **32** | **2** |

Etiketlerin anlamı: **ZATEN VAR** = yöneticide aynısı çalışıyor, iş gerekmez · **TAŞI** = yalnız o role açık, yöneticiye açılmalı · **DÖNÜŞTÜR** = işlev yaşar ama anlamı/biçimi değişir (ör. veli yazışması "Görüşme Notları"na, veli dekontu "tahsilata belge ekine" döner) · **KALDIR** = rol ya da web kalkınca anlamını yitirir · **KULLANICI KARARI** = sizin cevabınıza bağlı.

Okuma notu: "Kullanıcı kararı" kolonu yalnız tek başına karara bağlı 2 satırı sayar (Ö-38, V-38). Bunların dışında 18 **DÖNÜŞTÜR** satırının son biçimi §7'deki Karar-1…Karar-6'nın cevabına göre şekillenir (ör. Karar-1 hangi çıktının yapılacağını, Karar-5 dekontun kaderini belirler); önerilen varsayılanlar §7'de yazılıdır.

### 0.2 En önemli bulgular

1. **İzin düzeyinde yapılacak iş yok.** Öğretmenin 8 ve muhasebenin 4 izin anahtarının tamamı yöneticide zaten var (`permissions.ts › PERMISSIONS`: kurucu 33/33, yönetici 31/33, yalnız `org.subscription` ve `org.audit` kurucuya özel). Taşınacak şey izin değil, **yazar-rolü sapmaları** (aşağıda 2) ve ekran/pano parçalarıdır.
2. **Gerçek boşluk dar ve küçük: 8 "TAŞI" satırı.** Yönetici bugün şu işlemlerden **açıkça reddediliyor**: ilaç kaydı (`log_medication`), gelişim raporu yaz/yayınla (`save_development_report`, `publish_development_report`) ve yapay zekâ gelişim taslağı (EF `ai-assistant` `development-report`) — hepsi "yalnız öğretmen". Bunlara üç pano bloğu (Yoklama eylem kartı, Tahsilat özeti, Gider kategori kırılımı), öğretmen hızlı eylemleri, muhasebenin "Gelir Ekle" kısayolu ve çocuk veri paketi eklenince liste tamamdır (§2-§4'te **TAŞI** satırları).
3. **Veli rolü bir izin kümesi değil velilik bağıdır.** Kodda 10 veli yazma yolu var (dokümandaki 8 doğrulandı, 2 tane daha bulundu: duyuru-okundu, veri paketi izi; ayrıca tüm rollere ortak hukuki onay yolu); bunların **9'unda yönetici açıkça reddediliyor** (ör. `v_role <> 'parent'`; yalnız davet kabulü her davetli için çalışır). Yerelde karşılıkları "veli adına kayıt" olmalı: mazeret kaydı ekle, rıza kaydı, KVKK talebi kaydı, tahsilata belge eki, görüşme notu (12 **DÖNÜŞTÜR** satırı; §4.2'de 16 konunun somut çıktı önerisi).
4. **En büyük risk silmek değil, bağımlılıktır.** Yönetici menüsünün iki öğesi (Öğretmen Odası, Günlük Akış) ve komut kutusunun "Sayfalar" bölümü bugün `/portal/teacher?sekme=…` adreslerine bağlıdır; yöneticiye taşınacak üç öğretmen hızlı eylemi (Günlük Akış, Fotoğraf Paylaş, İlaç Kaydı) de aynı adreslere işaret eder. "Öğretmen Odası" önce **dağıtılmadan** silinirse yönetici menüsü kırılır (§6.1, §5.0).
5. **Öğretmen/veli kimliği veride hesaba bağlı.** `class_teachers.user_id`, `staff_members.user_id`, `guardians.user_id`; 44 migration dosyasında 69 `references auth.users`. Sınıf–öğretmen ataması hesaptan **personel kaydına** taşınmalıdır (Ö-37); aksi hâlde öğretmen hesabı olmadan sınıfa öğretmen atanamaz.
6. **Kurucu ≠ yönetici panosu.** Bugün iki ayrı pano varyantı var (`routes/dashboard.tsx`); tek yönetici ikisinin birleşimini alır → 12 bloklu pano (kalabalık riski, Karar-11).
7. **Yönetici ekranlarında veli-portalı artıkları var** (V-39…V-48): Veliler ekranı portal durumu/davet, öğrenci içe aktarma "veli davet" adımı, Mesaj Merkezi, Veli Özeti okuma blokları, Analitik "İletişim" bloğu. Bunlar kalkar, ekranların geri kalanı yaşar.
8. **Rol sadeleştirmesi iki dalgada yapılmalı.** Dalga A: arayüz + iş mantığı (bu rapordaki satırlar). Dalga B: veritabanı kapıları ve politikaları (214 politika, `current_role(` 176 migration dosyasında, `usePermission` 71 arayüz dosyasında) — kimlik ve çok-kiracılık kararıyla birlikte (§5.0).
9. **Güvenlik modeli kaybı.** G34 denetimi (2026-08-24) "rol silinmez" sonucuna varmıştı (en-az-yetki: ör. muhasebeci sağlık verisini göremez). Tek rol bu korumayı kaldırır. Bilgisayarı gerçekte kaç kişinin kullanacağı sorusu bu yüzden sorulur (Karar-8).
10. **Bulut bağımlılıkları rol matrisini dolaylı etkiler:** yapay zekâ (`ai-assistant`, `help-center`), sunucu tarafı PDF (`document-pdf`), e-posta, depolama. Yerelde karşılıkları başka görevlerin konusudur; burada yalnız rol etkisi işaretlendi (Karar-10, Ö-16, Ö-33, M-09, M-12).

### 0.3 Sözlük (ilk geçişte bir cümle)

- **RLS (satır bazlı erişim kontrolü):** Veritabanında her tablonun hangi kullanıcıya hangi satırları gösterdiğini belirleyen kurallar; bu uygulamada kimin kimin verisini göreceğinin asıl güvencesi.
- **RPC:** Veritabanında çalışan, adı olan hazır işlem; uygulama "şunu yap" diye çağırır (ör. `save_attendance`).
- **Edge Function (EF):** Sunucuda çalışan küçük program (dosya yükleme, yapay zekâ çağrısı, PDF üretme gibi işler).
- **Guard (rota koruyucusu):** Bir sayfaya girmeden önce "bu kişi girebilir mi" diye bakan kontrol (`routes/guards.tsx`).
- **Migration:** Veritabanı yapısını değiştiren, sürümlü komut dosyası (`supabase/migrations/`).
- **Kiracı:** Çok okullu sistemde her bir okul; bugünkü sistem hepsini tek veritabanında tutar.
- **pgTAP / vitest / e2e:** Üç tür otomatik test (veritabanı, arayüz birimi, tarayıcıdan uçtan uca).
- **Bekçi testi:** Bir kuralın (ör. "menü ile router aynı olsun") bozulmasını yakalayan test.
- **aal2 / MFA:** İkinci doğrulama adımı (ör. telefondaki doğrulama kodu).
- **DOĞRULANMALI:** Kodda ya da belgede gördüğüm ama kesinleştiremediğim iddia; ayrıca teyit gerekir.


## 1. İzin matrisi (anahtar × rol), owner-only kapılar ve platform_admin bayrağı

Bu bölüm "kim neyi yapabilir" kuralının üç aynalı kaynağını toplar: arayüz (`packages/shared/src/permissions.ts › PERMISSIONS`, 33 anahtar), veritabanı (`public.role_can`, en güncel tanım `supabase/migrations/20260924110000_g87_analytics_a.sql`, 32 `when` dalı) ve Edge Function tarafı (`supabase/functions/_shared/roller.ts › ROL_KUMELERI`, 3 küme). İki kaynak arasındaki tek fark: `summaries.view` yalnız arayüzdedir (SQL karşılığı yok; "K3: yalnız UI kapısı" notu `permissions.ts` içinde).

> Okuma kılavuzu. "Kapı" = bir işlemin yapılıp yapılamayacağını denetleyen kontrol noktası. Sağdaki sayılar o anahtarın kaç yerde kapı olarak kullanıldığını gösterir (SQL işlev = anahtarın geçtiği son-tanımlı veritabanı işlemi sayısı, RLS = satır bazlı erişim politikası sayısı, UI = arayüz dosyası sayısı). RLS ve işlev sayıları migration dosyalarından betikle çıkarıldı (basit ayrıştırıcı; **DOĞRULANMALI**: canlı veritabanında `pg_policies` ve `pg_proc` ile teyit edilmeli). Komutlar §8'de.

### 1.1 Tam tablo (33 anahtar × 5 rol)

`Evet` = rol bu anahtardan geçer, `–` = geçemez.

| Anahtar | Kurucu (owner) | Yönetici (admin) | Öğretmen | Veli | Muhasebe | Kapı olarak kullanım (SQL işlev / RLS / UI) | Tek yönetici modelinde kaderi |
|---|---|---|---|---|---|---|---|
| `org.settings` | Evet | Evet | – | – | – | 15 / 11 / 9 (okul bilgisi, bülten ayarı, uyarı kuralı, destek talebi) | KALIR (destek talebi kısmı gider) |
| `org.subscription` | Evet | – | – | – | – | 2 / 1 / 5 (abonelik ekranı, abonelik talebi) | SİLİNİR (abonelik sistemi kalkıyor) |
| `org.privacy` | Evet | Evet | – | – | – | 3 / 3 / 4 (hukuki metin, saklama/imha, KVKK sayfası) | KALIR |
| `org.audit` | Evet | – | – | – | – | 1 / 1 / 5 (`get_audit_entries`, "İşlem ve Erişim Kayıtları") | KARAR (Karar-7) |
| `member.invite` | Evet | Evet | – | – | – | 6 / 1 / 3 (davet, rol değiştirme, üye durumu) | SİLİNİR (üye/davet yok) |
| `child.create` | Evet | Evet | – | – | – | 9 / 13 / 11 (öğrenci/veli kaydı, içe aktarma) | KALIR |
| `class.manage` | Evet | Evet | – | – | – | 3 / 6 / 5 (sınıf, şube dağıtımı) | KALIR |
| `attendance.take` | Evet | Evet | Evet | – | – | 1 / 0 / 3 (`save_attendance`) | KALIR |
| `attendance.history` | Evet | Evet | – | – | – | 0 / 0 / 2 (yalnız ekran/sekme kapısı; SQL'de çağrılmıyor, G34 F8 notu) | KALIR |
| `report.write` | Evet | Evet | Evet | – | – | 1 / 0 / 3 (`save_daily_reports`) | KALIR |
| `announcement.publish` | Evet | Evet | Evet | – | – | 0 / 3 / 2 (duyuru ekleme politikası) | KALIR (çıktı biçimi değişir) |
| `fees.manage` | Evet | Evet | – | – | Evet | 9 / 7 / 7 (plan, fatura, tahsilat, dekont) | KALIR |
| `lottery.manage` | Evet | Evet | – | – | – | 22 / 14 / 12 (kura ve başvuru işlemleri) | KALIR |
| `assistant.use` | Evet | Evet | – | – | – | 0 / 0 / 2 (Yardım Merkezi "Yazı taslağı" sekmesi) | KARAR (Karar-10: bulut yapay zekâ) |
| `messages.center` | Evet | Evet | – | – | – | 0 / 1 / 2 (Mesaj Merkezi, salt-okunur) | SİLİNİR / DÖNÜŞÜR (Görüşme Notları) |
| `calendar.manage` | Evet | Evet | – | – | – | 1 / 3 / 2 (etkinlik CRUD, MEB aktarma) | KALIR |
| `health.manage` | Evet | Evet | Evet | – | – | 3 / 0 / 2 (`save_health_profile`) | KALIR |
| `documents.manage` | Evet | Evet | Evet | – | – | 4 / 1 / 2 (evrak işaretleme, uyum özeti) | KALIR |
| `absence.resolve` | Evet | Evet | Evet | – | – | 1 / 0 / 1 (`resolve_absence_notice`) | KALIR |
| `contacts.approve` | Evet | Evet | – | – | – | 4 / 1 / 1 (teslim kişisi ekle/onayla/düzenle/sil) | KALIR (onay kuyruğu gider, ekle/düzenle kalır) |
| `staff.manage` | Evet | Evet | – | – | – | 6 / 1 / 4 (personel kaydı, içe aktarma) | KALIR |
| `leave.manage` | Evet | Evet | – | – | – | 1 / 1 / 1 (`resolve_staff_leave`) | KALIR |
| `transport.manage` | Evet | Evet | – | – | – | 10 / 4 / 1 (güzergah, şoför, atama) | KALIR |
| `expense.manage` | Evet | Evet | – | – | Evet | 6 / 3 / 3 (gider, gelir, finans özeti) | KALIR |
| `reminders.use` | Evet | Evet | – | – | Evet | 1 / 1 / 1 (`log_communication`, hatırlatma günlüğü) | KALIR |
| `org.admin` | Evet | Evet | – | – | – | 11 / 31 / 4 (genel "yönetim" kapısı; en yaygın kapı) | KALIR (fiilen her şeyin kapısı) |
| `org.staff` | Evet | Evet | Evet | – | – | 6 / 2 / 2 (genel "personel" kapısı) | KALIR |
| `children.finance` | Evet | Evet | – | – | Evet | 2 / 0 / 0 (`accounting_children_list` dar liste) | SİLİNİR (muhasebe dar listesi gider) |
| `locations.manage` | Evet | Evet | – | – | – | 0 / 5 / 2 (kampüs ve kampüs-personel ataması) | KARAR (Karar-12: kampüs yapısı) |
| `bulletin.write` | Evet | Evet | Evet | – | – | 4 / 0 / 4 (günlük akış bülteni) | KALIR |
| `attendance.alerts` | Evet | Evet | – | – | – | 1 / 3 / 3 (devamsızlık uyarı kuyruğu) | KALIR |
| `summaries.view` | Evet | Evet | – | – | – | yalnız arayüz: `/ozet/ogretmen`, `/ozet/veli` | KALIR (içerik dönüşür, bkz. Ö-35, V-43) |
| `analytics.view` | Evet | Evet | – | – | – | 5 / 0 / 6 (`analytics_*` raporları) | KALIR (İletişim bloğu gider) |

### 1.2 Sayımlar (rol başına kaç anahtardan geçiyor)

| Rol | Geçtiği anahtar sayısı | Yöneticide olmayan anahtar |
|---|---|---|
| Kurucu (owner) | 33 / 33 | – |
| Yönetici (admin) | 31 / 33 | `org.subscription`, `org.audit` (yalnız owner) |
| Öğretmen | 8 | **0** (sekizinin hepsi yöneticide var) |
| Muhasebe | 4 | **0** (dördünün hepsi yöneticide var) |
| Veli | 0 | – (veli yetkisi anahtardan değil velilik bağından gelir) |

Komut: `node araclar/izin-matrisi.js packages/shared/src/permissions.ts` (araç scratchpad'dedir; salt-okunur ayrıştırma). **Sonuç: öğretmen ve muhasebe izin anahtarlarının tamamı yöneticide zaten vardır** — taşınacak şey izin anahtarı değil, "yazar-rolü sapmaları" (§1.4) ve ekran/pano bileşenleridir.

### 1.3 Yalnız-kurucu (owner-only) kapılar ve kurucu–yönetici farkları

Tek yönetici modelinde "kurucu" ile "yönetici" birleştiği için aşağıdakilerin her biri ya kalkar ya birleştirilir. Kaynak: `teknik-mimari.md` §5.1.1, `docs/audit/34-rol-sistemi.md` §1, kod.

| # | Kapı | Nerede | Tek yöneticide |
|---|---|---|---|
| 1 | `org.subscription` (abonelik ekranı) | `permissions.ts`, `role_can`, `routes/settings/abonelik/plan` | SİL |
| 2 | `org.audit` (denetim izi bölümü + `invoices_kisit_kapisi` / `payments_kisit_kapisi` / `invoice_items_kisit_kapisi` kısıtlayıcı politikalar) | `20260908100000_g55_org_audit.sql`, `routes/settings/kayit/kvkk.tsx › denetimYetkili` | KARAR-7 (gerekçe "denetlenen kişi kendi izini görmesin" tek kullanıcıda anlamsız; ama KVKK erişim kaydı yasal gereklilik olabilir) |
| 3 | `request_subscription_upgrade` / `create_subscription_request` | `20260828140000` ve sonrası | SİL |
| 4 | Owner rolünü yalnız owner atar; admin owner'a dokunamaz; son owner silinemez | `change_member_role`, `routes/settings/okul/hesaplar.tsx › rolDisabled` | SİL (rol atama yok) |
| 5 | Kampüs görünürlüğü: owner tüm kampüsleri atamasız görür, admin `user_locations` ile sınırlı | `current_location_ids` (`20260811100000_g20_lokasyon_temel.sql`) | Tek yönetici = hepsini görür; `user_locations` ataması SİLİNİR |
| 6 | `manage-bulletin-photos` kampüs muafiyeti (owner için kampüs kısıtı yok) | `supabase/functions/manage-bulletin-photos/index.ts › assertBulletinAccess` | Kısıt kalkar |
| 7 | Pano farkı: owner = Kurucu başlığı + `KuraDurumuSeridi` + `GelirGiderMiniGrafik` + tıklanır sayaçlar; admin = `GorevlerChecklist` + `GununAkisi` + `KuraHazirlikChecklist` + `ServisSeridi` | `routes/dashboard.tsx` (`role === 'owner'` / `role === 'admin'` dalları) | İkisi BİRLEŞİR (union); bkz. §5 ve §6 |
| 8 | Abonelik yenileme şeridi yalnız owner'a "Aboneliği gör" düğmesi | `routes/dashboard.tsx › abonelikSeridi` | SİL |
| 9 | Aboneliği görme (`aboneligiGorebilir`) | `routes/subscription-expired.tsx` | SİL |

### 1.4 Matris dışı rol kapıları ("yazar-rolü sapmaları" ve rol-özel RPC'ler)

İzin tablosu "hangi rol kümesi" der; ama aşağıdaki işlemler kümeyi daha da daraltır ya da yönetici rolünü açıkça dışlar. Tek yönetici modelinde bunların hepsinin yeniden ele alınması gerekir. Kaynak: son-tanımlı fonksiyon gövdelerinin taranması (`araclar/rol-satirlari.js`) + EF kaynak kodu.

**A. Yalnız veli çağırabilir (yönetici REDDEDİLİR) — 10 yol**

| İşlem | Kapı | Not |
|---|---|---|
| `create_absence_notice` | `if v_role <> 'parent'` (20260807130000_mazeret_tz.sql) | Mazeret bildirimi (V-15) |
| `request_child_contact` | `v_role <> 'parent'` (20260806120000) | Teslim kişisi önerisi (V-28) |
| `submit_payment_receipt` (EF `manage-payment-receipts`) | `v_role <> 'parent'` (20260825130000) | Dekont yükleme (V-18) |
| `mark_bulletin_read` | `v_role <> 'parent'` (20260815130000) | Bülten okundu |
| `mark_announcements_read` | `<> 'parent'` (20261020103000) | Duyuru okundu (G87) |
| `get_guardian_documents` | `<> 'parent'` (20260905100000) | Veli evrak özeti |
| `set_own_consent` | velilik kimliği + aal2 (20260909150000) | Rıza ver/geri çek (V-25) |
| `create_kvkk_request` | velilik kimliği (20260821110000) | KVKK talebi (V-26) |
| `log_data_export` | velilik kimliği (20260909100000) | Kendi veri paketi indirme izi (V-27) |
| `bulletin_unread_summary` | parent değilse 0 döner | Okunmamış bülten rozeti |

Ayrıca EF `manage-child-documents` mazeret-belgesi (absence-notice) yükleme kapsamı yalnız `parent`'a açıktır (`allowedRoles = ['parent']`, dosya başı yetki matrisi yorumu).

**B. Yalnız öğretmen çağırabilir (yönetici REDDEDİLİR) — 4 yol**

| İşlem | Kapı | Not |
|---|---|---|
| `log_medication` | `if v_role <> 'teacher'` (20260805190000_ilac_sema.sql) | İlaç kaydı (Ö-15) |
| `save_development_report` | `v_role <> 'teacher'` (20260812140000) | Gelişim raporu yaz (Ö-16) |
| `publish_development_report` | `v_role <> 'teacher'` (20260812140000) | Gelişim raporu yayınla (Ö-16) |
| EF `ai-assistant` `development-report` | Kapı 1a "yalnız teacher (owner/admin BİLE giremez)" | Yapay zekâ taslağı (Ö-16) |

**C. Öğretmen + veli çağırabilir (yönetici REDDEDİLİR)**: `send_message` (`v_role not in ('teacher','parent')` → `yetkisiz`); `mark_thread_read` ve `unread_summary` (öğretmen/veli dalları, yönetici için `yetkisiz`/0 satır). → Ö-12, V-10.

**D. Öğretmene "kendi sınıfı" daraltması uygulayan, yöneticiye uygulamayan yollar (yöneticide zaten geniş)**: `save_daily_bulletin`, `publish_bulletin`, `delete_bulletin`, `save_health_profile`, `set_child_document`, `resolve_absence_notice`, `create_staff_leave` (öğretmen yalnız kendi köprülü personel kaydı), `get_development_stats`, `get_document_compliance`, `get_missing_photo_consents`, `get_registration_form_data`, `get_child_health_summary`; EF `manage-media` (`teacherOwnsClass`), `manage-bulletin-photos`, `manage-child-documents` (child-document kapsamı); RLS `attendance_insert/update`, `daily_reports_insert/update`, `report_photos_*` (storage). Tek yönetici için bu daraltmalar anlamsızdır (Ö-34).

**E. Muhasebeye özgü dar yol**: `accounting_children_list` (`children.finance` kapısı, KVKK dar liste: ad-soyad + sınıf + birincil veli iletişimi). `children`/`classes` tablolarına muhasebeye doğrudan SELECT verilmez (RLS'te `accounting` geçen politika sayısı: **0**, komut §8). → M-14, M-15.

**F. EF rol kümeleri** (`ROL_KUMELERI`): `adminler` (owner, admin) · `personel` (owner, admin, teacher) · `adminlerVeMuhasebe` (owner, admin, accounting). Kullanım: `ai-assistant` (chat = adminler; finance-reminder = adminlerVeMuhasebe; development-report = yalnız teacher; official-letter = personel), `manage-media` / `manage-bulletin-photos` / `manage-child-documents` (personel), `manage-finance-documents` (adminlerVeMuhasebe), `manage-guardian-documents` / `manage-driver-documents` / `manage-attendance-alerts` (adminler).

### 1.5 Üç yönlü satır erişim deseni (RLS)

Veritabanı, bir tabloda üç ayrı SELECT politikası ailesi kullanır: yönetici/personel (`*_staff_select`, `*_admin_select`), öğretmen (`*_teacher_select`), veli (`*_guardian_select`, `*_parent_select`). Betikle sayım (yaklaşık; **DOĞRULANMALI**):

| Aile | Politika sayısı | Tablolar |
|---|---|---|
| veli (`*_guardian_select` / `*_parent_select`) | 20 | kvkk_requests, invoices, payments, consents, message_threads, media_items, classes, medication_logs, development_reports, absence_notices, child_contacts, service_routes, class_memberships, daily_bulletins, bulletin_child_notes, bulletin_reads, bulletin_photos, payment_receipts, invoice_items, generated_documents |
| öğretmen (`*_teacher_select`) | 18 | message_threads, child_health_profiles, child_documents, child_contacts, staff_leaves, media_items, medication_logs, development_reports, absence_notices, staff_members, service_routes, communication_logs, class_memberships, daily_bulletins, bulletin_child_notes, bulletin_reads, bulletin_photos, generated_documents |
| yönetici/personel (`*_staff_select` / `*_admin_select`) | 34 | (yönetici tarafı) |
| toplam canlı politika (yaklaşık) | 214, 91 tabloda | – |

Ek: `children_select`, `attendance_select`, `daily_reports_select`, `guardians_select`, `announcements_select`, `profiles_select` gibi tek politikalar içinde de `current_guardian_child_ids()` / `current_teacher_class_ids()` dalları vardır (28 politika veli bağı, 33 politika öğretmen sınıf bağı kullanır).

### 1.6 `platform_admin` bayrağı (rol değil)

`profiles.is_platform_admin` (boolean). `organization_members.role` içinde yoktur, `role_can`'da geçmez. Yetki yolu: `admin_*` DEFINER RPC'ler (benim ayrıştırıcımla **47** canlı işlev; belgede 45, fark **DOĞRULANMALI**) + EF `platform-admin` + `manage-support` + `/admin` rota ağacı (13 sayfa, `AdminShell`) + destek oturumu (impersonation: `support_sessions`, etkin rol sabit `owner`, `destek_yazma_bekci` 66 tabloda statement trigger). Tek yerel yönetici için hepsi anlamsızdır (ürün sahibi paneli, çok okul, abonelik, destek). Kader: **SİL** (ayrıntı §5-15).


## 2. ÖĞRETMEN işlevleri (teacher → tek yönetici)

Okuma kılavuzu: yollar `apps/web/src/` köküne göredir (`routes/…` = sayfalar, `features/…` = özellik modülleri); `SQL:` ile başlayanlar `supabase/migrations/` altındadır; `EF:` = `supabase/functions/`. "Karar" kolonundaki etiketler: **ZATEN VAR** (yöneticide aynısı var), **TAŞI** (öğretmene özgü, yöneticiye açılmalı), **DÖNÜŞTÜR** (anlamı değişerek yaşar), **KALDIR** (rol/web kalkınca anlamsız), **KULLANICI KARARI** (sizin kararınıza bağlı).

Öğretmenin resmî yardım içeriği 19 konudur (EF `help-center/icerik/konular-ogretmen.ts`: genel durum, öğretmen odası, yoklama, günlük rapor, öğrenciler, sınıflar, sağlık, ilaç takibi, gelişim raporu, evrak, mesajlar, galeri, günlük akış, duyurular, takvim, izinler, personel, servis, hesabım). Aşağıdaki tablo bu listeyle ve kodla çapraz kontrol edilerek çıkarıldı.

| ID | İşlev | Nerede (rota / bileşen / RPC / EF) | Ne yapar | Veri | Yöneticide karşılığı var mı (nerede) | Karar | Not |
|---|---|---|---|---|---|---|---|
| Ö-01 | Pano — öğretmen varyantı | `/` · `routes/dashboard.tsx › DashboardPage` (`isTeacher` dalları: `RolBanner` doğal-yeşil, "Sınıflarım" başlığı, yoklama çipleri, öğrenci/sınıf sayacı, "Bugünkü rapor" sayacı) | Kendi sınıflarının günlük özetini gösterir | RPC `get_pending_counts`, pano istatistikleri (öğretmene sınıf-daraltmalı) | Evet: aynı sayfanın owner/admin varyantı (çipler + sayaçlar + raporsuz-sınıf uyarısı) | **ZATEN VAR** | "Sınıflarım" başlığı ve sınıf daraltması gereksiz olur; "bugünkü rapor" sayacı yöneticide yok (yerine raporsuz sınıf uyarısı var), küçük ekleme düşünülebilir |
| Ö-02 | Yoklama eylem kartı | `features/dashboard/components/yoklama-eylem-karti.tsx › YoklamaEylemKarti` (yalnız `isTeacher`) | "Bugünkü yoklama N / M — Yoklama al" büyük eylem kartı; sabah rutinini görünür kılar | `gosterilenStats` (todayPresent+Absent+Late+Excused, activeChildren) | Yok: yönetici panosunda yalnız çipler var, "yoklamayı al" çağrısı yok | **TAŞI** | Tek yöneticinin sabah rutini bu karttır; yeni sorgu gerekmez (aynı istatistik); birleşik panoya eklenir |
| Ö-03 | "Dikkat Gerektirenler" öğretmen satırları | `features/dashboard/components/dikkat-gerektirenler.tsx › OGRETMEN_SATIRLARI` (mazeret, uyarı, eksik evrak) | Bekleyen işleri sayı rozetiyle listeler | RPC `get_pending_counts` | Evet: `KURUCU_SATIRLARI` (6 satır) bu 3'ünü de içerir | **ZATEN VAR** | Yönetici listesinde ayrıca izin talebi, geciken fatura, bayat rıza var |
| Ö-04 | Öğretmen menü ağacı (16 öğe) | `components/layout/nav-items.ts › OGRETMEN_KATEGORILER`, `OGRETMEN_PORTAL_OGELERI`; `sekme-katalogu.ts › GRUP_ROLLERI` | Yoklama, Günlük Rapor, Öğrenciler, Sınıflar, Sağlık, Evrak, Mesajlar, Galeri, Günlük Akış, Duyurular, Takvim, Personel(→/leave), Servis, Öğretmen Odası, Yardım | – | Evet: 15 öğe yönetici ağacında da var; yönetici ağacında yalnız "Galeri" menü kısayolu yok | **ZATEN VAR** | Galeri kısayolu birleşik menüye eklenir (§6); öğretmen ağacı tümden kalkar |
| Ö-05 | Hızlı eylemler (6) | `components/layout/hizli-eylemler-katalog.ts › OGRETMEN_HIZLI_EYLEMLER`: Yoklama Al, Günlük Rapor Ekle, Günlük Akış, Fotoğraf Paylaş, İlaç Kaydı, Duyuru Ekle | Üst çubuk "Yeni" menüsü + komut kutusu "Hızlı eylemler" | izinler: `attendance.take`, `report.write`, `bulletin.write`, `org.staff`, `health.manage`, `announcement.publish` | Kısmen: `YONETICI_HIZLI_EYLEMLER` (7) yalnız "Duyuru Ekle"yi paylaşır; diğer 5'i yok | **TAŞI** | 5 eylemin izni owner/admin'de zaten var, yalnız listeye eklenmeli; "İlaç Kaydı" `log_medication` kapısı değişmeden çalışmaz (Ö-15) |
| Ö-06 | Komut kutusu (⌘K) | `components/layout/komut-kutusu.tsx`, `komut-arama-api.ts › fetchKomutArama` (RPC `search_komut_kutusu`), `sekme-katalogu.ts › tumSekmeHedefleri` | Öğrenci/sınıf/duyuru arama + sayfa kısayolları + hızlı eylemler | RPC rol dalı: parent boş döner; `role_can(child.create)` veli bölümü, `role_can(staff.manage)` personel bölümü | Evet (yönetici daha geniş: veli ve personel aramaları da var) | **ZATEN VAR** | Hızlı eylem bölümü Ö-05 ile birleşir |
| Ö-07 | Bildirim zili — öğretmen satırları | `features/notifications/satir-katalogu.ts › satirTanimlariniOlustur('teacher')`: mazeret (eylem), uyarı (süregelen), eksik evrak (süregelen) | Zil rozeti + liste | RPC `get_pending_counts` (teacher dalı) | Evet: owner/admin dalı bu satırların tamamını içerir | **ZATEN VAR** | – |
| Ö-08 | Kenar çubuğu "okunmamış mesaj" rozeti | `components/layout/sidebar.tsx`, `hooks/use-okunmamis-rozet.ts` (`enabled` yalnız teacher/parent), RPC `unread_summary` | `/portal/teacher` öğesine okunmamış mesaj sayısı basar | `message_threads.teacher_last_read_at` | Yok (yönetici için rozet çıkmaz) | **KALDIR** | Mesaj gönderen kalmayınca rozet anlamsız |
| Ö-09 | Üst çubuk Sabah/Öğle sayaçları | `components/layout/topbar.tsx › sayacGorunur` (owner/admin/teacher), `components/layout/use-shift-counts.ts` | Servis/vardiya sayacı | `useShiftCounts` | Evet (aynı koşul yöneticide de açık) | **ZATEN VAR** | – |
| Ö-10 | Öğretmen Odası ekranı (kabuk) | `/portal/teacher` · `routes/portal/teacher.tsx › TeacherPortalPage` (`?sekme=` ile 7 sekme; muhasebe için `yetkisiz`) | Öğretmenin tek sayfalık çalışma alanı | – | Evet: yönetici menüsünde "Öğretmen Odası" (`OGRETMEN_ODASI`) ve ayrıca Günlük Akış menü öğesi (`GUNLUK_AKIS_YONETICI`) bu sayfanın `?sekme=` adreslerine bağlı; taşınacak 3 öğretmen hızlı eylemi (Ö-05) de aynı adreslere işaret eder | **DÖNÜŞTÜR** | Ekran DAĞITILIR (§6): sekmeler ilgili menüye taşınır; eski adres yönlendirilmezse yönetici menüsü ve komut kutusu kırılır |
| Ö-11 | Sekme: Günlük Yoklama | `features/teacher-portal/components/yoklama-yonlendirme-karti.tsx › YoklamaYonlendirmeKarti` | `/attendance`'a yönlendiren kart | – | Gereksiz: yönetici doğrudan menüden gider | **KALDIR** | Yalnız yönlendirme kartıdır, veri/işlem içermez |
| Ö-12 | Sekme: Mesajlar (veli ile yazışma) | `features/teacher-portal/components/mesajlar-sekmesi.tsx`, `konusma-listesi.tsx`, `sohbet-akisi.tsx`; RPC `send_message` (yalnız teacher/parent), `mark_thread_read`, `unread_summary`; `features/messages/use-messages-realtime.ts` | Çocuk başına konuşma, mesaj gönder/oku, canlı güncelleme | `message_threads`, `messages` | Kısmen: yönetici bu sekmeyi salt-okunur görür (`saltOkunurNot`), `/messages` Mesaj Merkezi (V-42) | **DÖNÜŞTÜR** | "Veli Görüşme Notları": yönetici veliyle telefon/yüz yüze/WhatsApp görüşmesini çocuk bazında not eder (tarih, kanal, özet, takip günü). Geçmiş mesajlar arşivlenir (Karar-9). Bkz. V-10 |
| Ö-13 | Sekme: Foto & Video Galerisi | `features/teacher-portal/components/galeri-sekmesi.tsx`, `medya-yukleme-karti.tsx`; EF `manage-media` (request-upload, finalize, sign-view, delete; `ROL_KUMELERI.personel`, öğretmen için `teacherOwnsClass`) | Sınıfa/çocuğa fotoğraf-video yükler, listeler, siler | `media_items`, depolama kovası; foto rızası kapısı | Evet: yönetici her sınıfa yükler ve siler (`rolOwnerAdmin`) | **ZATEN VAR** | Menüde ayrı kısayol yok → birleşik menüye "Galeri" eklenir; veliye paylaşım anlamı değişir (V-30) |
| Ö-14 | Sekme: Günlük Akış (bülten) | `features/bulletins/components/gunluk-akis-sekmesi.tsx`, `bulten-formu.tsx`, `bulten-foto-bolumu.tsx`; RPC `save_daily_bulletin`, `publish_bulletin`, `delete_bulletin`, `get_missing_photo_consents`, `save_bulletin_settings`; EF `manage-bulletin-photos` | Sınıf başına günlük akış bülteni yazar, fotoğraf ekler, yayınlar | `daily_bulletins`, `bulletin_child_notes`, `bulletin_photos` | Evet: `bulletin.write` owner/admin'de var; menüde `GUNLUK_AKIS_YONETICI` | **ZATEN VAR** | "Yayınla" kavramı anlam değiştirir (Karar-3); çıktı biçimi V-09 |
| Ö-15 | Sekme: İlaç Takibi | `features/teacher-portal/components/ilac-sekmesi.tsx › IlacSekmesi` (`verebilir` yalnız teacher); RPC `log_medication` (`if v_role <> 'teacher'` → `yetkisiz`; ayrıca `health_data` rıza kapısı); `features/medication/api.ts` | Öğrenciye verilen ilacı kaydeder; bugünkü + geçmiş kayıtlar | `medication_logs`; rıza `consents` (health_data) | Kısmen: yönetici kayıtları OKUR (salt-okunur not), YAZAMAZ | **TAŞI** | Tek yönetici ilacı kendisi verir/kaydeder. SQL kapısı `teacher` → `health.manage` (owner/admin/teacher) olmalı; arayüzde `ilacVerebilir`; ilgili pgTAP + vitest güncellenir. Rıza kapısı kalır |
| Ö-16 | Sekme: Gelişim Raporu (+ yapay zekâ taslağı) | `features/teacher-portal/components/gelisim-sekmesi.tsx › GelisimSekmesi` (`yazabilir` yalnız teacher); RPC `save_development_report`, `publish_development_report` (`v_role <> 'teacher'`), `get_development_stats` (`org.staff`); EF `ai-assistant` `development-report` (Kapı 1a yalnız teacher) | Dönem raporu: istatistik önizleme → AI taslak → düzenle → kaydet/yayınla; geçmiş listesi | `development_reports` | Kısmen: yönetici raporları OKUR, YAZAMAZ ve AI'yi KULLANAMAZ | **TAŞI** | SQL ve EF kapıları `teacher` → personel kümesi; "yayınla" yazdır/PDF çıktısına dönüşür (Karar-1, Karar-3); yapay zekâ bulut bağımlı (Karar-10) |
| Ö-17 | Sekme: Şube Taslakları | `features/teacher-portal/components/sube-taslaklari-sekmesi.tsx`; `features/teacher-portal/api.ts › fetchSharedDistributions` (RPC `get_shared_distributions`); yönetici tarafı `share_distribution` | Yöneticinin paylaştığı şube dağıtım taslaklarını öğretmene salt-okunur gösterir | `distributions` | Gereksiz: yönetici taslağın sahibidir (`/branches` Şube Dağıtımı) | **KALDIR** | `share_distribution` düğmesi ve `get_shared_distributions` da kalkar |
| Ö-18 | Yoklama alma | `/attendance` · `routes/attendance/index.tsx` (`can('attendance.take')`); RPC `save_attendance`; RLS `attendance_insert/update` (öğretmen sınıf kapsamı) | Sınıf bazlı günlük yoklama | `attendance` (`recorded_by` hesaba bağlı) | Evet | **ZATEN VAR** | `recorded_by` izi için Ö-38 |
| Ö-19 | "Bekleyen Mazeretler" paneli | `features/attendance/components/bekleyen-mazeretler.tsx › BekleyenMazeretler` (`can('absence.resolve')`); RPC `resolve_absence_notice` | Veli mazeret bildirimini onaylar/reddeder; onayda yoklamaya "mazeretli" yazar | `absence_notices`, `attendance` | Evet | **ZATEN VAR** | Kuyruğu dolduran veli bildirimi kalkar → V-15 |
| Ö-20 | Günlük rapor yazma | `/reports/new` · `routes/reports/new.tsx` (`can('report.write')`); RPC `save_daily_reports`; depolama `report-photos` | Çocuk başına ruh hâli, öğün, uyku, etkinlik, not; "Taslak kaydet" / "Kaydet ve yayınla" | `daily_reports` (`published_at` boş = taslak) | Evet | **ZATEN VAR** | "Yayınla" = veliye görünür kuralı anlamsızlaşır (Karar-3) |
| Ö-21 | Günlük rapor görüntüleme | `/reports/:childId/:date` · `routes/reports/view.tsx` | Tek çocuğun günlük raporunu gösterir | `daily_reports` | Evet | **ZATEN VAR** | Yazdır/PDF çıktısı bkz. V-20 |
| Ö-22 | Öğrenci listesi + detay (salt-okunur, kendi sınıfı) | `/children`, `/children/:childId` · `routes/children/index.tsx`, `detail.tsx` | Kendi sınıfının çocuklarını görür | `children` (RLS: `current_teacher_child_ids`) | Evet (yönetici ekleme, düzenleme, içe aktarma ve tüm sınıflar) | **ZATEN VAR** | – |
| Ö-23 | Sınıf listesi + detay (salt-okunur) | `/classes`, `/classes/:classId` · `routes/classes/index.tsx`, `detail.tsx` | Kendi sınıflarını görür | `classes`, `class_memberships` | Evet | **ZATEN VAR** | Sınıf–öğretmen ataması ayrı satır: Ö-37 |
| Ö-24 | Sağlık ekranı | `/health` · `routes/health/index.tsx`; RPC `save_health_profile` (`health.manage`), `get_org_health_roster`, `log_health_export`; "Yemekhane & Revir" / "Sağlık Kartı" yazdırma | Alerji, kan grubu, ilaç planı kaydı; özel durum listeleri | `child_health_profiles` | Evet (yönetici tüm okul) | **ZATEN VAR** | – |
| Ö-25 | Evrak ekranı | `/documents` · `routes/documents/index.tsx`; RPC `set_child_document`, `get_document_compliance`; EF `manage-child-documents` (child-document kapsamı, personel) | Evrak teslim işareti ve tarama yükleme, uyum özeti, tebligat | `child_documents` | Evet | **ZATEN VAR** | – |
| Ö-26 | Duyuru yayınlama | `/announcements`, `/announcements/new` · `routes/announcements/*`; RLS `announcements_insert` (`announcement.publish`) | Duyuru yazar; hedef: tümü / sınıflar / personel | `announcements` | Evet (tümüne ve herhangi sınıfa) | **ZATEN VAR** | Öğretmenin "kendi sınıfı" hedefi DB insert politikasında ayrıca kısıtlanmıyor, arayüz seçeneklerle sınırlıyor (**DOĞRULANMALI**); çıktı biçimi V-11 |
| Ö-27 | Takvim (salt-okunur) | `/calendar` · `routes/calendar/index.tsx` | Etkinlikleri görür | `events` | Evet (yönetici CRUD + MEB aktarma) | **ZATEN VAR** | – |
| Ö-28 | İzin talebi (kendi kaydı) | `/leave` · `routes/leave/index.tsx`; RPC `create_staff_leave` (öğretmen yalnız `staff_members.user_id = auth.uid()` köprülü kaydı) | Kendi izin talebini açar | `staff_leaves` | Evet (yönetici herkes adına açar + `resolve_staff_leave` ile onaylar) | **ZATEN VAR** | Köprü (`staff_members.user_id`) kalkar (Ö-37) |
| Ö-29 | Personel & Vardiya (salt-okunur) | `/staff` · `routes/staff/index.tsx` | Personel listesi ve vardiya çizelgesini görür | `staff_members` | Evet (yönetici ekle/arşivle/içe aktar) | **ZATEN VAR** | – |
| Ö-30 | Servis & Taşıma (salt-okunur) | `/transport` · `routes/transport/index.tsx` | Güzergah listesi ve atanmış öğrenciler | `service_routes` | Evet (yönetici + Şoförler sekmesi) | **ZATEN VAR** | – |
| Ö-31 | Yardım Merkezi — öğretmen içeriği | EF `help-center/icerik/konular-ogretmen.ts` (306 satır, 19 konu); `mantik.ts › GUNLUK_HAK.teacher = 20` | Rol bazlı yardım konuları ve yapay zekâ sohbeti (günlük hak) | – | Evet: yönetici kataloğu 656 satır / 43 konu; öğretmene özgü ilaç, gelişim, mesaj, galeri konuları yok | **DÖNÜŞTÜR** | Tek yönetici kataloğunda birleşir; mesaj konusu "Görüşme Notları"na döner (Karar-2) |
| Ö-32 | Hesabım (profil, şifre, MFA, oturumlar) | `/settings/hesabim` · `routes/settings/hesabim/profil.tsx` | Kişisel bilgi, giriş yöntemi, güvenlik, "Sistemdeki Verilerim" | `profiles` | Evet (tüm rollere ortak sayfa) | **ZATEN VAR** | Kimlik doğrulama modeli ayrı görev; sayfa içeriği sadeleşir |
| Ö-33 | Resmî yazı hazırlama (AI) | `features/official-letter/*`; EF `ai-assistant` `official-letter` (`ROL_KUMELERI.personel`) | Çocuk bazlı resmî yazı taslağı üretir, yazdırır | – (içerik üretimi) | Evet (yönetici de personel kümesinde) | **ZATEN VAR** | Bulut yapay zekâ bağımlılığı: Karar-10 |
| Ö-34 | Sınıf kapsamı daraltması ("yalnız kendi sınıfım") | SQL: `current_teacher_class_ids`, `current_teacher_child_ids` (`20261015100000`); 18 `*_teacher_select` politikası; yaklaşık 12 RPC/EF dalı (§1.4-D) | Öğretmenin göreceği/yazacağı satırları kendi sınıflarıyla sınırlar | – | Gereksiz: yönetici hep tüm okulu görür | **KALDIR** | Politika/işlev sadeleştirmesi (ayrı veritabanı görevi); testlerde 106 pgTAP dosyası `teacher` içerir |
| Ö-35 | "Öğretmen Özeti" raporu | `/ozet/ogretmen` · `routes/ozet/ogretmen.tsx`; `features/summaries/api.ts › fetchOgretmenOzetiKadro, fetchBugunkuYoklama, fetchBugunkuRaporlar, fetchBekleyenMazeretSayisi`; `summaries.view` | Bugünün kadro, katılım, rapor ve bekleyen mazeret özeti (yönetici raporu) | `staff_members`, `staff_leaves`, `attendance`, `daily_reports`, `absence_notices` | Evet: zaten yöneticiye aittir | **DÖNÜŞTÜR** | Adı "Personel ve Sınıf Özeti"; kadro `staff_members` (rol "ogretmen") kaydından beslenir, hesap gerektirmez; Raporlar grubunda kalır |
| Ö-36 | Öğretmen olarak davetle giriş / hesap açma | RPC `create_staff_invitation` (rol `teacher`), `/invite/:token`, EF `accept-invite`, `routes/settings/okul/hesaplar.tsx`, onboarding "davet" adımı | Öğretmene davet bağlantısı gönderir, hesap oluşturur | `invitations`, `organization_members` | Yönetici davet eder (aynı akış) | **KALDIR** | Öğretmen artık kullanıcı değil, personel kaydıdır |
| Ö-37 | Sınıf–öğretmen ataması | `/classes/:classId` "Öğretmenler" seçici (`features/classes/api.ts › fetchTeacherOptions`: `organization_members` rolü `teacher`); tablo `class_teachers.user_id → auth.users`; RLS `class_teachers_insert/delete` | Hangi öğretmenin hangi sınıfta olduğunu tutar (sınıf kartı, veli çıktıları, raporlar) | `class_teachers` | Evet (yönetici atar) ama hesaba bağlı | **DÖNÜŞTÜR** | Atama hesaptan `staff_members` kaydına (rol "ogretmen") taşınmalı; aksi halde öğretmen hesabı olmadan atama yapılamaz. `import_teachers_to_staff` köprüsü ve `staff_members.user_id` de kalkar |
| Ö-38 | "İşlemi yapan öğretmen" izi | `attendance.recorded_by`, `daily_reports.created_by`, `medication_logs.given_by`, `audit_log.actor_id` (hepsi `auth.users`'a bağlı; 44 migration'da 69 `references auth.users`) | Kayıtların altında "kim yaptı" bilgisi | – | Yönetici de iz bırakır | **KULLANICI KARARI** | Tek yönetici her şeyi girse de kayıtta gerçek öğretmenin adı görünsün mü? (Karar-4) |
| Ö-39 | Liste dışa aktarma menüleri (öğretmenin eriştiği listeler) | `components/ui/disa-aktar-menusu.tsx`; `features/children/disa-aktarim.ts` (öğrenci listesi + Acil Durum Listesi), `features/classes/disa-aktarim.ts`, `features/calendar/disa-aktarim.ts`, `features/leave/disa-aktarim.ts`, `features/staff-members/disa-aktarim.ts`, `features/transport/disa-aktarim.ts` | Excel / CSV / PDF raporu (tek tanımdan, G109) | liste verisi (öğretmende kendi sınıfına daralmış) | Evet (yönetici tüm okul + yoklama geçmişi, fatura, gider, veli listeleri ek) | **ZATEN VAR** | Yerelde dosya kaydetme penceresi başka görevde ele alınır |


## 3. MUHASEBE işlevleri (accounting → tek yönetici)

Muhasebe rolü yetki fazlası değil **erişim azlığı** için vardır (G34 denetimi, `docs/audit/34-rol-sistemi.md` §1): yalnız dört izin anahtarı (`fees.manage`, `expense.manage`, `reminders.use`, `children.finance`) ve dördü de yöneticide de vardır. Çocuk kaydına doğrudan erişemez; yalnız `accounting_children_list` dar listesini görür. Bu yüzden muhasebe işlevlerinin neredeyse tamamı yöneticide hazırdır; gerçek iş, muhasebe rolünü yalnız "kısıtlamak" için yazılmış kodu **silmek** ve üç pano bloğunu taşımaktır.

Resmî yardım içeriği 8 konudur (EF `help-center/icerik/konular-muhasebe.ts`, 137 satır): genel durum, aidatlar, hatırlatmalar, gelir-gider, aidat planları, dekont onayları, öğrenciler, hesabım. Yollar ve etiketler Bölüm 2'deki kılavuzla aynıdır.

| ID | İşlev | Nerede (rota / bileşen / RPC / EF) | Ne yapar | Veri | Yöneticide karşılığı var mı (nerede) | Karar | Not |
|---|---|---|---|---|---|---|---|
| M-01 | Pano — muhasebe varyantı | `/` · `routes/dashboard.tsx › DashboardPage` (`isAccounting` dalları: `RolBanner` mavi, öğrenci istatistikleri gizli, `fees` kartları, 4 muhasebe bloğu) | Tahsilat odaklı özet pano | `get_finance_summary`, dekont kuyruğu | Evet: yönetici panosu (aidat 2 kartı `canFees` ile zaten var) | **ZATEN VAR** | Pano kural olarak `/` rotası `RequireStaff` altında; muhasebe için daraltılmış içerik gösterir (`teknik-mimari.md` §11.1 #6) |
| M-02 | "Tahsilat Özeti (Son 12 Ay)" bloğu | `features/dashboard/components/finans-bloklari.tsx › TahsilatOzeti` | Toplam gelir, toplam gider, net, tahsilat oranı (4 kart) | RPC `get_finance_summary` (`FinanceSummary`) | Yok: owner'da yalnız `GelirGiderMiniGrafik` (aylık çubuk grafik) var, admin'de hiçbiri | **TAŞI** | Tek yönetici panosuna "Finans" özet şeridi olarak eklenir; veri kaynağı aynı |
| M-03 | "Gider Kategori Kırılımı" bloğu | `finans-bloklari.tsx › KategoriKirilimi` | Gider kategorilerine göre yatay çubuklar | `FinanceSummary.kategori_dagilimi` | Yok (Gelir-Gider ekranı ayrıntıyı verir ama panoda blok yok) | **TAŞI** | Birleşik panoda katlanır bölüm olarak (pano kalabalığı için Karar-11) |
| M-04 | "Hızlı Bağlantılar" bloğu | `features/dashboard/components/muhasebeci-bloklari.tsx › HizliBaglantilar` | Aidatlar, Gelir-Gider, Hatırlatmalar için 3 bağlantı | – | Yönetici menüsünde üçü de zaten ayrı öğe/sekme | **KALDIR** | Muhasebenin dar menüsü için yazılmış kısayol; yönetici menüsüyle çiftleşir |
| M-05 | "Bekleyen Dekontlar" bloğu | `muhasebeci-bloklari.tsx › BekleyenDekontlar` (`feeKeys.receiptQueue`, `fetchReceiptQueue`) | Onay bekleyen dekont sayısı + kuyruğa bağlantı | `payment_receipts` (durum bekliyor) | Yönetici kuyruğa `/fees/receipts` ile ulaşır | **KALDIR** | Dekontu yükleyen veli kalkınca kuyruk hep boş kalır (V-18, M-08) |
| M-06 | Aidatlar — Faturalar | `/fees` · `routes/fees/index.tsx`; EF `manage-fees` (`generate-invoices`, `record-payment`, `cancel-invoice`, `save-adjustment` vb.); RPC `generate_invoices`, `record_payment`, `cancel_invoice`, `save_fee_adjustment`, `update_invoice_items` | Fatura üretme (dry-run önizleme), tahsilat, iptal, indirim/ek kalem | `invoices`, `payments`, `invoice_items`, `fee_adjustments` | Evet (`fees.manage`, owner/admin) | **ZATEN VAR** | Yönetici ek olarak "resmî yazı hazırla" satır eylemini (`org.staff`) görür |
| M-07 | Aidatlar — Planlar | `/fees/plans` · `routes/fees/plans.tsx`; RPC `save_fee_plan` | Aidat planı tanımı | `fee_plans` | Evet | **ZATEN VAR** | – |
| M-08 | Aidatlar — Dekont Onayları | `/fees/receipts` · `routes/fees/receipts.tsx`; RPC `resolve_payment_receipt`; `payment_receipts` | Velinin yüklediği dekontu onaylar/reddeder; onayda ödeme kaydı oluşturur | `payment_receipts` | Evet (yönetici de onaylar) | **DÖNÜŞTÜR** | Yükleyen veli kalkınca sekme boş kalır. Önerilen: sekme kalkar, yerine tahsilat kaydına isteğe bağlı "belge ekle" (dekont/makbuz fotoğrafı) gelir (Karar-5). Bkz. V-18 |
| M-09 | Aidatlar — Hatırlatmalar | `/reminders/manual` · `routes/reminders/manual.tsx`; EF `ai-assistant` `finance-reminder` (`adminlerVeMuhasebe`); RPC `log_communication` | Gecikmiş aidat için AI taslak üretir; kopyala / yazdır-PDF; geçmiş günlüğü | `communication_logs` | Evet (`reminders.use`) | **ZATEN VAR** | SMS / WhatsApp düğmeleri bugün "Yakında" (devre dışı); yerelde WhatsApp'a tek tıkla hazır mesaj açma olasılığı Karar-1. Taslak üretimi bulut AI (Karar-10) |
| M-10 | Gelir-Gider analizi | `/finance/analytics` · `routes/finance/analytics.tsx`; RPC `save_expense`, `delete_expense`, `save_income`, `delete_income`, `get_finance_summary`; recharts grafikleri | Gelir/gider kaydı, dönem seçici, kalem kataloğu, defter süzgeci, Excel defteri | `expenses`, `incomes`, `finance_items` | Evet (`expense.manage`) | **ZATEN VAR** | – |
| M-11 | Gelir/gider belge dosyaları | EF `manage-finance-documents` (4 aksiyon, `adminlerVeMuhasebe`) | Gelir-gider kalemine belge/fatura dosyası ekler | depolama kovası | Evet | **ZATEN VAR** | Sunucu depolaması yerelde dosya sistemine döner (başka görev) |
| M-12 | Tahsilat kaydı + makbuz PDF | RPC `record_payment`; EF `document-pdf` (`receipt`, `sign-view`) | Ödemeyi kaydeder, makbuz PDF üretir | `payments`, `generated_documents` | Evet | **ZATEN VAR** | PDF'i sunucu (EF) üretiyor; Windows uygulamasında yerel PDF üretimi gerekir (**DOĞRULANMALI**, başka görev) |
| M-13 | Ücret kalemleri / indirim yönetimi (G89) | `features/fees/components/*` (`fee-adjustments-karti`), RPC `save_fee_adjustment`, `delete_fee_adjustment`, `update_invoice_items` | Çocuk bazlı indirim/ek kalem tanımı, fatura kalemleri | `fee_adjustments`, `invoice_items` | Evet | **ZATEN VAR** | – |
| M-14 | Öğrenciler — muhasebe dar listesi | `/children` içindeki `MuhasebeCocukListesi` (`routes/children/index.tsx › isAccounting` dalı); RPC `accounting_children_list` (`children.finance`) | Ad-soyad, sınıf, birincil veli iletişimi (detay linki ve "Öğrenci ekle" yok) | `children` (KVKK dar kapsam) | Yönetici tam listeyi (detay, ekleme, içe aktarma) görür | **KALDIR** | Yalnız muhasebeyi kısıtlamak için vardı |
| M-15 | Muhasebe için özel sorgu stratejisi (fatura listesi / sınıf süzgeci) | `features/fees/api.ts` (`INVOICE_LIST_SELECT` / `INVOICE_LIST_SELECT_INNER` ayrımı, `useMuhasebeOgrencileri`, `fetchInvoices`'ın `isAccounting` dalı), `routes/fees/index.tsx › rosterQuery` | `children`/`classes` tablosu muhasebeye kapalı olduğundan sınıf süzgeci RPC listesinden yapılır | `accounting_children_list` | Yönetici standart `!inner` birleşimi kullanır | **KALDIR** | Kodda yaygın `isAccounting` dalları sökülür (`fees/index.tsx` 7 yerde) |
| M-16 | Hızlı eylemler (3) | `hizli-eylemler-katalog.ts › MUHASEBE_HIZLI_EYLEMLER`: Gider Ekle, Fatura Üret, Gelir Ekle | "Yeni" menüsü + komut kutusu | `expense.manage`, `fees.manage` | Kısmen: yönetici dizisinde Gider Ekle, Fatura Üret var; **Gelir Ekle yok** ("aidat dışı gelir nadir" notu) | **TAŞI** | Tek yönetici için "Gelir Ekle" birleşik diziye girer |
| M-17 | Komut kutusu (muhasebe) | `komut-kutusu.tsx`; `search_komut_kutusu` öğrenci/sınıf/duyuru aramaları (muhasebe için erişim sınırlı) | Arama + kısayol | – | Evet (yönetici daha geniş) | **ZATEN VAR** | – |
| M-18 | Bildirim zili — muhasebe satırları | `satir-katalogu.ts › satirTanimlariniOlustur('accounting')`: geciken fatura (süregelen), dekont (eylem) | Zil rozeti | `get_pending_counts` (accounting dalı) | Evet (owner/admin dalı ikisini de içerir) | **ZATEN VAR** | Dekont satırı kalkar (M-05) |
| M-19 | Muhasebe menü ağacı (5 öğe) | `nav-items.ts › MUHASEBE_KATEGORILER`, `MUHASEBE_PORTAL_OGELERI` | Genel Durum, Yardım, Aidatlar, Gelir-Gider, Öğrenciler | – | Evet: `MUHASEBE_KATEGORI` nesnesi yönetici ağacında da AYNIDIR | **ZATEN VAR** | Muhasebe ağacı tümden kalkar |
| M-20 | Muhasebeyi dışlayan guard ve sayfa-içi `yetkisiz` dalları | `routes/guards.tsx › RequireNotAccounting` (router'da 46 statik rotayı sarar; ayrıca ayar grup kökleri ve 11 eski personel yolu yönlendirmesi; komut: RequireNotAccounting bloğundaki `path:` satırlarının sayımı) + 10 sayfada `role === 'accounting'` kontrolü (`children/detail`, `classes/index`, `classes/detail`, `calendar`, `documents`, `health`, `leave`, `staff`, `transport`, `portal/teacher`) | Muhasebenin personel sayfalarına girmesini engeller | – | Gereksiz | **KALDIR** | `RequireStaff` yalnız veliyi eler; ikisi birlikte sökülür (§5) |
| M-21 | Yardım Merkezi — muhasebe içeriği | EF `help-center/icerik/konular-muhasebe.ts` (8 konu), `GUNLUK_HAK.accounting = 20` | Muhasebe için rol bazlı yardım | – | Evet: yönetici kataloğunda aidat, hatırlatma, gelir-gider, aidat planı, dekont konuları var | **ZATEN VAR** | "Veli dekontlarını onaylama" konusu anlamını yitirir (M-08) |
| M-22 | Muhasebe daveti ve koltuk sayımı | RPC `create_staff_invitation` (rol `accounting`), `change_member_role`, `v_dashboard_stats`, `fetchUsage` ve plan `max_staff` karşılaştırması (5 yerde `accounting` sayılır); `@shared/staff.ts › STAFF_ROLES` | Muhasebeciyi davetle sisteme alır, koltuk kotasında sayar | `invitations`, `organization_members` | Yönetici davet eder | **KALDIR** | Hesap ve koltuk kotası yok; muhasebeci de "personel" kaydı olarak kalabilir (rol `idari`) |
| M-23 | Liste dışa aktarımları (fatura, gider, öğrenci) | `features/fees/disa-aktarim.ts`, `features/finance/disa-aktarim.ts`, `components/ui/disa-aktar-menusu.tsx` | Excel / CSV / PDF raporu | – | Evet | **ZATEN VAR** | Yerelde dosya kaydetme penceresi (başka görev) |
| M-24 | Hesabım (profil, şifre, güvenlik) | `/settings/hesabim` · `routes/settings/hesabim/profil.tsx` (muhasebe için ayar menüsünde başka sayfa yoktur: `ayar-rotalari.ts` yalnız `hesabim/profil` `herkes: true`) | Kişisel bilgi, giriş yöntemi, oturumlar | `profiles` | Evet (ortak sayfa) | **ZATEN VAR** | Kimlik modeli ayrı görevde sadeleşir |


## 4. VELİ işlevleri (parent → tek yönetici)

Veli, öbür üç rolden farklı olarak bir "yetki kümesi" değil **velilik bağıdır**: veritabanında veli erişimi rol anahtarından değil `guardians.user_id` + `child_guardians` bağından (`current_guardian_child_ids()`) gelir; 20 tabloda ayrı `*_guardian_select` politikası vardır (§1.5). Veli portalı ayrı rota ağacında yaşar (`/portal/parent`, 11 alt rota + "Bugün" ana sayfası), kendi menüsü (13 öğe), kendi mobil alt gezinmesi, kendi bildirim zili ve kendi yardım içeriği vardır.

Yerel tek-yönetici uygulamasında **veli kullanıcı olarak yoktur**; ama velinin gördüğü her bilgi hâlâ okulun elinde kayıtlıdır ve veliye aktarılması gerekir (yazdır, dışa aktar, WhatsApp'a kopyala). Bu bölüm iki ayrı iş çıkarır: (a) velinin **ekranları ve yazma yolları** (V-01…V-38), (b) **yönetici ekranlarında kalan veli-portalı artıkları** (V-39…V-48). Veliye gönderilen her şeyin yöneticide nasıl yaşayacağının somut önerisi §4.2'dedir.

Kod, dokümandaki "8 veli yazma yolu" iddiasını doğrular ve iki yol daha (artı tüm rollere ortak bir hukuki onay yolu) gösterir; ilk 10 satır veli yollarıdır ve davet kabulü dışındaki 9'unda yönetici açıkça reddedilir:

| # | Veli yazma yolu | RPC / EF | Tablo | Bu raporda |
|---|---|---|---|---|
| 1 | Mazeret bildirimi | `create_absence_notice` + EF `manage-child-documents` (absence-notice) | `absence_notices` | V-15 |
| 2 | Dekont yükleme/silme | EF `manage-payment-receipts` → `submit_payment_receipt` | `payment_receipts` | V-18 |
| 3 | Rıza ver / geri çek | `set_own_consent` (aal2 kapılı) | `consents` | V-25 |
| 4 | KVKK talebi (silme/düzeltme) | `create_kvkk_request` | `kvkk_requests` | V-26 |
| 5 | Mesaj gönder / okundu | `send_message`, `mark_thread_read` | `messages`, `message_threads` | V-10 |
| 6 | Bülten okundu | `mark_bulletin_read` | `bulletin_reads` | V-09 |
| 7 | Teslim kişisi önerisi | `request_child_contact` | `child_contacts` | V-28 |
| 8 | Davet kabulü / hesap açma | `accept_invitation` + EF `accept-invite` | `guardians.user_id`, `organization_members` | V-34 |
| 9 | Duyuru okundu *(dokümanda yok, G87)* | `mark_announcements_read` | `announcement_reads` | V-11 |
| 10 | Veri paketi indirme izi *(dokümanda yok, G57)* | `log_data_export` | `audit_log` | V-27 |
| 11 | Hukuki metin onayı (tüm roller ortak) | `hukuki_onay_ver` | `user_legal_acceptances` | §5 |

Kod tabanında veli portalı: `features/parent-portal` 6403 satır, `routes/portal/parent` 489 satır, bunlara bağlı vitest dosyaları (ör. `tests/routes/parent-portal*.test.tsx`, `veli-rota-senkron.test.tsx`) ve e2e `veli-portal.spec.ts` (komutlar §8).

### 4.1 Veli işlev tablosu

| ID | İşlev | Nerede (rota / bileşen / RPC / EF) | Ne yapar | Veri | Yöneticide karşılığı var mı (nerede) | Karar | Not |
|---|---|---|---|---|---|---|---|
| V-01 | Veli portalı kabuğu | `/portal/parent` · `routes/portal/parent/layout.tsx › VeliPortalLayout`; `features/parent-portal/components/portal-banner.tsx` | Banner + çocuk seçici + yükleniyor/boş/hata/içerik durumları | `useVeliCocuklari` (`child_guardians` → `children`) | Yok | **KALDIR** | Router'da `RequireStaff` veliyi buraya yönlendirir; ikisi birlikte söküldüğünde yönlendirme de kalkar |
| V-02 | Çok çocuklu seçici | `features/parent-portal/selected-child-context.tsx › SeciliCocukProvider`, `components/cocuk-secici.tsx` | Kardeşler arasında seçim | – | Gereksiz: yönetici çocuğu listeden seçer | **KALDIR** | – |
| V-03 | Bugün — Künye kartı | `components/kunye-karti.tsx › KunyeKarti` (ad, yaş, cinsiyet, sınıf, öğretmen adları, "özel durum" maskeli özeti `get_child_health_summary`) | Çocuğun kimlik özeti | `children`, `class_teachers`, `child_health_profiles` | Evet: Çocuk detay › Genel sekmesi | **ZATEN VAR** | – |
| V-04 | Bugün — Eylem şeridi | `components/bugun-ozeti.tsx › BugunOzeti` (`get_pending_counts` veli dalı: okunmamış mesaj, okunmamış bülten, bekleyen onay, eksik evrak) | Velinin yapması gereken işleri sayıyla gösterir | `get_pending_counts` | Yalnız "eksik evrak" yönetici panosunda (Dikkat Gerektirenler) var | **KALDIR** | Üç sayaç (mesaj, bülten, onay) anlamsız |
| V-05 | Bugün — "Mazeret Bildir" çağrı kartı | `routes/portal/parent/bugun.tsx` (`data-testid="bugun-mazeret-karti"`) | Mazeret formuna kısayol | – | – | **KALDIR** | İşlevin kendisi V-15'te yaşar |
| V-06 | Bugün — Günlük akış özeti | `bugun.tsx` (`data-testid="bugun-akis-karti"`, `fetchParentBulletins`, `bugunTarihIstanbul`) | "Bugün N bülten yayımlandı" | `daily_bulletins` | – | **KALDIR** | – |
| V-07 | Bugün — Son duyuru kartı | `bugun.tsx` (`useVeliDuyurular`) | En son duyuruyu gösterir | `announcements` | Yönetici panosunda "Duyurular" bloğu var | **KALDIR** | – |
| V-08 | Bugün — Okul iletişim kartı | `components/okul-iletisim-karti.tsx › OkulIletisimKarti`, `fetchOkulIletisim` | Okul telefonu ve adresi | `organizations` | Gereksiz | **KALDIR** | Okul bilgileri Ayarlar › Okul bilgileri'nde duruyor |
| V-09 | Günlük Akış (bülten okuma + okundu işareti) | `/portal/parent/gunluk-akis` · `routes/portal/parent/gunluk-akis.tsx`, `features/bulletins/components/gunluk-akis-karti.tsx › GunlukAkisKarti`; `fetchParentBulletins`, `markBulletinRead` (RPC `mark_bulletin_read`, yalnız parent); `signBulletinPhotos` | Yayımlanmış bülten + fotoğraflar; açılınca okundu yazar | `daily_bulletins`, `bulletin_photos`, `bulletin_reads` | Kısmen: yönetici bülteni yazar (Ö-14), okuma/okundu yoktur | **DÖNÜŞTÜR** | Bülten çıktısı: A4 yazdır/PDF + panoya kopyala (§4.2-2). Okundu işareti ve rozet KALDIR (V-45) |
| V-10 | Mesajlar (veli↔öğretmen yazışma) | `/portal/parent/mesajlar` · `routes/portal/parent/mesajlar.tsx`, `components/mesajlar-karti.tsx › MesajlarKarti` (+ `SohbetAkisi`); RPC `send_message`, `mark_thread_read`, `unread_summary`; `features/messages/use-messages-realtime.ts` | Çocuk başına sohbet, canlı güncelleme | `message_threads`, `messages` | Salt-okunur izleme var (V-42); yazma yok | **DÖNÜŞTÜR** | "Veli Görüşme Notları" (Ö-12 ile aynı özellik). Geçmiş yazışma arşivlenir (Karar-9) |
| V-11 | Duyurular (hedefli duyuru okuma) | `/portal/parent/duyurular` · `components/duyurular-karti.tsx › DuyurularKarti`; `useVeliDuyurular`, `markAnnouncementsRead` (RPC `mark_announcements_read`); RLS `announcements_select` veli dalı (G114: audience `all`/`classes` + çocuğun kampüsü) | Yayımlanmış duyurular, "Devamını oku", okundu | `announcements`, `announcement_reads` | Kısmen: yönetici duyuruyu yazar (Ö-26); yazdırma önizlemesi var (`features/announcements/components/yazdir-onizleme.tsx`) | **DÖNÜŞTÜR** | Çıktı: yazdır / panoya kopyala / sınıf telefon listesi (§4.2-1). "Personel" hedef kitlesi (`staff`) anlamını yitirir → iç not panosuna dönüşebilir |
| V-12 | Etkinlikler kartı | `components/etkinlikler-karti.tsx › EtkinliklerKarti` (`useEtkinlikler`) | Bugünden itibaren ilk 5 etkinlik | `events` | Evet: Takvim ekranı + `features/calendar/disa-aktarim.ts` (Excel/CSV/PDF) | **ZATEN VAR** | – |
| V-13 | Devamsızlık özet şeridi | `components/devamsizlik-karti.tsx › DevamsizlikKarti`; RPC `devamsizlik_sayisi` (`toplam` dalı) | "Bu eğitim yılında N gün devamsız" | `attendance` | Evet: Çocuk detay › Devam sekmesi; Yoklama › Devamsızlık Uyarıları | **ZATEN VAR** | – |
| V-14 | Yoklama şeridi | `components/yoklama-seridi.tsx › YoklamaSeridi`; `fetchVeliYoklamaListesi` | Aylık renkli yoklama kutuları | `attendance` | Evet: Çocuk detay › Devam; Yoklama geçmişi | **ZATEN VAR** | – |
| V-15 | Mazeret bildirimi (yazma yolu #1) | `components/mazeret-dialog.tsx`; `features/absence/api.ts › createAbsenceNotice, requestAbsenceDocumentUpload, finalizeAbsenceDocument, uploadAbsenceDocumentFile`; RPC `create_absence_notice` (`v_role <> 'parent'` → yetkisiz); EF `manage-child-documents` absence-notice kapsamı (yükleme yalnız parent) | Tarih aralığı + neden + açıklama + isteğe bağlı belge | `absence_notices` | Kısmen: onay/ret var (Ö-19); **oluşturma yok** (yönetici veli adına açamaz) | **DÖNÜŞTÜR** | "Mazeret kaydı ekle": yönetici veli bildirimini (telefon/WhatsApp/belge fotoğrafı) kendisi girer, tek adımda onaylı olur ve yoklamaya "mazeretli" yazılır. RPC kapısı `parent` → `org.admin`; EF absence-notice kapsamı yönetici için açılır |
| V-16 | Mazeret "Taleplerim" listesi | `components/mazeret-karti.tsx › MazeretKarti`; `fetchMyAbsenceNotices` | Velinin kendi bildirimleri ve durumları | `absence_notices` | Evet: "Bekleyen Mazeretler" paneli ve geçmiş | **KALDIR** | – |
| V-17 | Ödemeler — Aidat kartı | `/portal/parent/odemeler` · `components/aidat-karti.tsx › AidatKarti` (Eylül–Ağustos 12 ay ızgarası, fatura kalemleri); `fetchVeliAidat` | Faturalar ve ödeme durumu | `invoices`, `invoice_items`, `payments` | Evet: Çocuk detay › Aidat sekmesi; `/fees` | **ZATEN VAR** | Aidat takvimi Eylül–Ağustos KALIR (kullanıcı kararı G80 D-1) |
| V-18 | Dekont yükleme/silme (yazma yolu #2) | `components/dekont-yukle.tsx › DekontYukle`; `requestReceiptUpload, finalizeReceiptUpload, deleteReceipt, uploadReceiptFile`; EF `manage-payment-receipts` (`request-upload`, `finalize`, `sign-view`, `delete`); RPC `submit_payment_receipt` (yalnız parent) | Havale dekontunu faturaya bağlı yükler; yönetici onaylar | `payment_receipts`, depolama kovası | Evet ama ters yön: yönetici onay kuyruğu (M-08) | **DÖNÜŞTÜR** | Tahsilat kaydına isteğe bağlı "belge ekle" (dekont/makbuz fotoğrafı); onay kuyruğu kalkar (Karar-5) |
| V-19 | Gelişim — yayımlanmış gelişim raporları | `/portal/parent/gelisim` · `components/gelisim-karti.tsx › GelisimKarti`; `fetchDevelopmentReports` (RLS: yalnız yayımlanmış) | Dönem raporlarını okur, yazdırır | `development_reports` | Kısmen: yönetici raporları Öğretmen Odası › Gelişim sekmesinde OKUR | **DÖNÜŞTÜR** | Rapor kaydı yöneticide (Ö-16); veliye çıktı: imza alanlı yazdır/PDF. "Yayımlandı" kavramı Karar-3 |
| V-20 | Karne — günlük rapor görüntüleme | `components/karne-karti.tsx › KarneKarti`; `useVeliKarne`, `fetchVeliKarne`, `fetchVeliKarneListesi` | Tarih seçerek günlük raporu görür | `daily_reports` (yalnız `published_at` dolu) | Evet: `/reports/:childId/:date` | **DÖNÜŞTÜR** | Çıktı: çocuk/gün ya da dönem özeti yazdır-PDF-kopyala (§4.2-6) |
| V-21 | Sağlık — ilaç kaydı (salt-okunur) | `/portal/parent/saglik` · `components/ilac-karti.tsx › IlacKarti`; `fetchMedicationLogs` | Çocuğa verilen ilaçların dökümü | `medication_logs` | Evet: Öğretmen Odası › İlaç Takibi (geçmiş kayıtlar) ve Sağlık | **ZATEN VAR** | İlaç yazma yolu Ö-15 ile yönetici'ye taşınır |
| V-22 | Evraklar — evrak listesi | `/portal/parent/evraklar` · `features/documents/components/veli-evrak-listesi.tsx › VeliEvrakListesi`; `fetchGuardianDocuments` (RPC `get_guardian_documents`, yalnız parent) | Teslim edilen / eksik belgeler | `child_documents`, `document_catalog` | Evet: `/documents` evrak matrisi, tebligat modalı | **ZATEN VAR** | Eksik evrak listesi yazdırma `tebligat-modal.tsx` ile mevcut |
| V-23 | Evraklar — üretilen belgeler | `features/documents/components/uretilen-belgeler.tsx › UretilenBelgeler` (`mod="veli"`); EF `document-pdf` `sign-view`; RLS `generated_documents_guardian_select` | Okulun ürettiği PDF'lerin (kayıt formu, makbuz) listesi | `generated_documents` | Evet: aynı bileşen `mod="personel"` ile Çocuk detay › Evraklar | **ZATEN VAR** | PDF üretimi sunucuda; yerelde değişir (**DOĞRULANMALI**) |
| V-24 | Onaylar — "Bilgilerim" kartı | `components/bilgilerim-karti.tsx › BilgilerimKarti`; `fetchVeliKendiBilgileri` | Velinin kendi kaydı (ad, telefon, e-posta, adres) | `guardians` | Evet: Veliler ekranı (düzenleme dahil) | **ZATEN VAR** | – |
| V-25 | Onaylar — Rıza özeti ver/geri çek (yazma yolu #3) | `components/riza-ozeti.tsx › RizaOzeti`; `grantOwnConsent`, `revokeOwnConsent` (RPC `set_own_consent`: velilik kimliği, aal2, IP + metin sürümü kanıtı) | Fotoğraf, sağlık verisi, aydınlatma rızaları | `consents` (kim, ne zaman, hangi metin sürümü, hangi kanal) | Kısmen: yönetici `set_consent` (`org.admin`) ile veli adına kaydeder (KVKK sayfası "Güncel Durum") | **DÖNÜŞTÜR** | Rıza **ıslak imzalı form** üzerinden alınır, yönetici kaydeder; formun taraması kanıt olarak eklenebilir; veli IP/aal2 kanıtı kalkar. Hukuki geçerlilik **DOĞRULANMALI** (Karar-6) |
| V-26 | Onaylar — KVKK talebi (yazma yolu #4) | `components/kvkk-talep-dialog.tsx`, `kvkk-talep-gecmisi.tsx`; `createKvkkRequest` (RPC `create_kvkk_request`), `fetchVeliTalepler` | Silme / düzeltme talebi açar ve izler | `kvkk_requests` | Kısmen: çözme var (V-46); **oluşturma yok** | **DÖNÜŞTÜR** | "Talep kaydet": yönetici velinin sözlü/yazılı talebini kaydeder, çözer (`resolve_kvkk_request`). Kodda talep için süre sayacı bulunamadı (KVKK başvuru yanıt süresi 30 gündür, hukukçuyla **DOĞRULANMALI**); yönetici hatırlatması eklenebilir |
| V-27 | Onaylar — Veri paketi indirme | `components/kvkk-karti.tsx` → `veriPaketiIndir`, `veriPaketiExcelIndir` (`features/parent-portal/api.ts`, 15 sayfalık paket); RPC `log_data_export` (yalnız velilik kimliği) | Çocuğun tüm verisini JSON/Excel indirir (KVKK erişim hakkı) | karne, yoklama, fatura, rıza, sağlık, mesaj, medya, kişiler, servis, gelişim, mazeret | Kısmen: yönetici org düzeyinde dışa aktarma yapar (`features/data-export`, G69); **çocuk/veli bazlı paket yok** | **TAŞI** | Veli talep edince yönetici "çocuk dosyasını" üretir; üretici `veriPaketiOlustur` velilik kimliğine bağlı (`userId`, `fetchVeliKendiBilgileri`), yönetici için uyarlanmalı (**DOĞRULANMALI**) |
| V-28 | Onaylar — Acil / teslim kişileri (yazma yolu #7: öneri) | `components/kisiler-karti.tsx › KisilerKarti`; `requestChildContact` (RPC `request_child_contact`, yalnız parent) | Onaylı kişiler listesi + "Yeni kişi öner" + Taleplerim | `child_contacts` (pending/approved/rejected) | Evet: Çocuk detay › Kişiler; `add_child_contact`, `update_child_contact`, `delete_child_contact` (`contacts.approve`) | **ZATEN VAR** | Öneri → onay adımı kalkar (V-47); kişi doğrudan eklenir; "teslim yetkili kişiler" yazdırılabilir liste önerilir |
| V-29 | Servis kartı | `/portal/parent/servis` · `components/servis-karti.tsx › ServisKarti`; RPC `get_child_route_info` | Güzergah, durak, şoför, telefon (pasif banner) | `service_routes`, `drivers` | Evet: `/transport` (atama + güzergah) | **ZATEN VAR** | Çocuk bazlı servis bilgi kartı yazdırma eklenebilir |
| V-30 | Galeri | `/portal/parent/galeri` · `components/galeri-karti.tsx › GaleriKarti`; `features/media/api.ts › useMedyaListesi`; EF `manage-media` `sign-view`; RLS `media_items_guardian_select` ("size özel" rozeti) | Sınıf ve çocuğa özel foto-video | `media_items` | Kısmen: yönetici yükler/siler (Ö-13) ama paylaşım çıktısı yok | **DÖNÜŞTÜR** | Okul foto arşivi: sınıf/çocuk klasörü olarak dışa aktar (ZIP); foto rızası kapısı kalır (§4.2-4) |
| V-31 | Veli menüsü + mobil alt gezinme | `components/layout/nav-items.ts › VELI_OGELERI` (13 öğe), `components/layout/alt-gezinme.tsx › AltGezinme` (Bugün + Günlük Akış/Mesajlar/Ödemeler + Menü), `parent-portal/rotalar.ts › VELI_ALT_ROTALAR`, `ALT_GEZINME_SLUGLARI` | Veli gezinme çubuğu | – | Yok | **KALDIR** | `tests/features/veli-rota-senkron.test.tsx`, `nav-items-ozet.test.ts` güncellenir |
| V-32 | Veli bildirim zili + kenar çubuğu rozetleri | `features/notifications/satir-katalogu.ts › satirTanimlariniOlustur('parent')` (okunmamış mesaj, okunmamış bülten, bekleyen onay, eksik evrak); `sidebar.tsx` (RPC `bulletin_unread_summary`, `unread_summary`) | Veli sayaçları | `get_pending_counts` (parent dalı) | Yok | **KALDIR** | – |
| V-33 | Veli yardım içeriği + destek metni | EF `help-center/icerik/konular-veli.ts` (192 satır, 13 konu), `GUNLUK_HAK.parent = 10`; `features/help/components/yan-sutun.tsx › destekMetni` | Veli için yardım sohbeti | – | Yok | **KALDIR** | – |
| V-34 | Davet kabulü / veli hesabı açma (yazma yolu #8) | `/invite/:token` · `routes/auth/invite.tsx`; EF `accept-invite`; RPC `accept_invitation` (`v_inv.role = 'parent' and v_inv.guardian_id is not null` → `guardians.user_id` bağlar), `get_invitation_preview`; `legal` onay kutuları | Veli e-posta+şifre ya da Google ile hesap açar | `invitations`, `guardians.user_id`, `organization_members` | – | **KALDIR** | Veli hesabı yok |
| V-35 | Veli "Hesabım" | `/settings/hesabim` (ortak sayfa) | Profil, giriş yöntemi, güvenlik | `profiles` | Evet (ortak) | **ZATEN VAR** | – |
| V-36 | Eski çıpa köprüsü | `parent-portal/rotalar.ts › ESKI_CIPA_HARITASI` (9 eşleme), `routes/portal/parent/bugun.tsx` (`location.hash` yönlendirmesi) | Eski `#mazeret` gibi bağlantıları yeni alt rotaya çevirir | – | – | **KALDIR** | – |
| V-37 | Herkese açık ön kayıt formu (giriş gerektirmez) | `/on-kayit`, `/on-kayit/form` · `routes/on-kayit/*`; EF `public-prereg` (`form`, `submit`; yalnız `service_role` RPC `get_prereg_form`, `submit_prereg`); yönetici: `/lottery/prereg` kuyruğu (`promote_prereg_submission`, `reject_prereg_submission`), `/settings/kayit/on-kayit` (`save_prereg_settings`) | Aday veli çevrimiçi ön kayıt doldurur; okul kuyruktan değerlendirir | `prereg_submissions` | Kuyruk ve ayar evet; **doldurma ekranı yerelde yok** (herkese açık sunucu gerekir) | **DÖNÜŞTÜR** | Yönetici adaylar adına "Ön kayıt girişi" yapar (başvuru sihirbazı `/lottery/applications/yeni` zaten var) + boş ön kayıt formu yazdır |
| V-38 | Herkese açık kura töreni / takip / doğrulama sayfaları | `/kura/:kod`, `/kura/:kod/takip`, `/dogrula/:kod?` · `routes/kura.tsx`, `kura-takip.tsx`, `dogrula.tsx`; EF `lottery-verify` (service_role RPC `lottery_public_*`); `?sahne=1` projeksiyon modu | Aday veliler sonucu ve kanıtı (taahhüt/doğrulama) çevrimiçi izler | `lottery_*` | Tören denetimi ve sonuçlar yönetici ekranında var (`/lottery/draw`, `/lottery/results`); **herkese açık sayfalar yok** | **KULLANICI KARARI** | Yerel pencerede tören/projeksiyon modu ve yazdırılabilir sonuç/kanıt kartı mümkün; ancak "velinin kendi başına doğrulaması" web olmadan sağlanamaz. Kapsam başka görev, rol matrisi için karar: Karar-1 |
| V-39 | Veliler ekranı — "portal durumu" süzgeci/rozeti + davet gönder/yenile | `/guardians` · `routes/guardians.tsx`; `features/guardians/api.ts › derivePortalDurumu`, `PortalDurumu`, `resendParentInvitation`, `createParentInvitationsBulk`; `components/veli-detay-sheet.tsx` ("Daveti yenile"), `veli-listesi.tsx` (süzgeç) | Hangi velinin portalda olduğunu gösterir, davet üretir | `guardians.user_id`, `invitations` | Evet (yönetici ekranı) | **KALDIR** | Veli kaydı, düzenleme, çocuk bağlama (`link_guardian_child`) KALIR; yalnız portal/davet parçası gider. `tests/features/guardians/*` güncellenir |
| V-40 | Öğrenci içe aktarma — "Veli davet bağlantıları" adımı | `features/children/import/components/veli-davet-baglantilari.tsx › VeliDavetBaglantilari`, `sonuc-adimi.tsx`; RPC `create_parent_invitations_bulk` | İçe aktarma sonrası velilere toplu davet bağlantısı | `invitations` | Evet | **KALDIR** | İçe aktarma sihirbazının geri kalanı KALIR |
| V-41 | Çocuk detayı › Veliler sekmesi — veli daveti | `routes/children/detail.tsx`; `features/children/api.ts › createParentInvitation`, `parentInviteLink` | Tek veli için davet bağlantısı | `invitations` | Evet | **KALDIR** | – |
| V-42 | Mesaj Merkezi (okul genelini izleme) | `/messages` · `routes/messages/index.tsx`; `features/messages/api.ts › fetchThreads, fetchRecentMessages`; `messages.center` | Öğretmen–veli yazışmalarını salt-okunur izler | `message_threads`, `messages` | Evet ama veri üretici kalmaz | **KALDIR** | Görüşme Notları (V-10) onun yerini alır |
| V-43 | "Veli Özeti" raporu | `/ozet/veli` · `routes/ozet/veli.tsx`; `features/summaries/api.ts › fetchVeliOzetiKayit, fetchVeliOzetiFinansalVeRiza, fetchVeliOzetiOkumaVeMesaj`; `components/veli-ozet-bloklari.tsx`, `veli-ozet-etkilesim.tsx`, `veli-ozet-dekontlar.tsx` | Kayıtlı veli, KVKK onayı, aidat güncelliği, bülten okuma oranı, mesaj etkileşimi, ilgi gerektiren veliler, son dekontlar | `guardians`, `invitations`, `consents`, `invoices`, `bulletin_reads`, `message_threads` | Evet (yönetici raporu) | **DÖNÜŞTÜR** | "Veli ve Aidat Takibi": KVKK onayı + aidat güncelliği + "ilgi gerektiren veliler" KALIR; okuma oranı, mesaj etkileşimi, son dekontlar, portal/davet sayıları KALKAR |
| V-44 | Analitik raporlar — İletişim bloğu + Duyuru "Analitik" sekmesi | `features/analytics/components/iletisim-blogu.tsx`; `features/announcements/components/analitik-sekmesi.tsx`; RPC `analytics_communication`, `analytics_announcements`; tablo `announcement_reads` | Bülten okuma oranı, mesaj serisi, duyuru okunma oranı | `bulletin_reads`, `announcement_reads`, `messages` | Evet (yönetici raporu) | **KALDIR** | Veri üreticisi kalmaz; `analytics_attendance/children/cards` KALIR |
| V-45 | Günlük Akış okunma sayısı | `features/bulletins/api.ts › fetchBulletinReadCount`; tablo `bulletin_reads` | Bültenin kaç veli tarafından okunduğu | `bulletin_reads` | Evet (yönetici sekmesinde) | **KALDIR** | – |
| V-46 | KVKK sayfası — "Veli Talepleri" listesi ve çözme | `/settings/kayit/kvkk` · `routes/settings/kayit/kvkk.tsx`; `features/privacy/api.ts › fetchKvkkTalepleri, resolveKvkkRequest`; RPC `resolve_kvkk_request` (literal owner/admin) | Talepleri işler; silme/düzeltme uygular | `kvkk_requests` | Evet | **ZATEN VAR** | Talep kaynağı V-26'da dönüşür |
| V-47 | Teslim kişisi onay/ret kuyruğu | `features/guardians/components/kisi-listesi.tsx`, `kisi-ret-dialog.tsx`; RPC `resolve_child_contact` (`contacts.approve`) | Velinin önerdiği kişiyi onaylar/reddeder | `child_contacts` | Evet | **KALDIR** | Öneri kalkınca kuyruk boş kalır (V-28) |
| V-48 | Veliye giden e-posta şablonu (davet) | `emails/davet.html` (+ `apps/web/tests/emails-sablon-paritesi.test.ts`); EF `accept-invite` | Davet e-postası | – | Evet | **KALDIR** | `dogrulama.html`, `sifre-sifirlama.html` hesap modeliyle birlikte ayrı kararda (§5-22) |

### 4.2 Veliye gönderilen her şey yöneticide nasıl yaşar? (somut öneri)

İlke: üç basit yetenek yeterli ve hepsi için altyapının bir kısmı **zaten** var — (1) kaydı yönetici girer/izler, (2) **yazdır / PDF** (`lib/print.ts › belgeAdiylaYazdir`, `components/ui/yazdirma-anteti.tsx`, `yazdirma-tablosu.tsx`), (3) **panoya kopyala** (`lib/clipboard.ts › panoyaKopyala`) ve **Excel/CSV/PDF dışa aktar** (`components/ui/disa-aktar-menusu.tsx`). İsteğe bağlı dördüncüsü: WhatsApp'ı tek tıkla açan hazır mesaj bağlantısı (`wa.me/<telefon>?text=…` biçimi; internet/anahtar gerektirmez, yalnız bilgisayarda WhatsApp açıksa çalışır) — bugün "Manuel Hatırlatma" ekranındaki WhatsApp düğmesi devre dışı "Yakında" (`features/reminders/messages.ts › whatsappButon`, `yakindaRozet`); **bu bir karar konusudur (Karar-1)**.

| # | Konu | Bugün veli ne alıyor | Yerelde kayıt (yönetici) | Çıktı / paylaşım önerisi | Mevcut altyapı (kanıt) | Yeni iş |
|---|---|---|---|---|---|---|
| 1 | Duyuru | Portalda duyuru kartı, okundu izi | Duyuru kaydı (başlık, metin, hedef: tümü/sınıf, tarih) | A4 yazdır/PDF ("sınıf panosuna as"); "metni kopyala" (WhatsApp sınıf grubuna yapıştır); hedef sınıfın veli telefon listesi Excel/CSV | `features/announcements/components/yazdir-onizleme.tsx`, `sablon-kutuphanesi.tsx`, `packages/shared/src/announcement-templates.ts`, `features/guardians/disa-aktarim.ts` | Okundu izi ve analitik gider; "Kopyala" düğmesi duyuru ekranına eklenir |
| 2 | Günlük akış (bülten) | Sınıf bülteni + fotoğraflar | Bülten kaydı (sınıf, tarih, bölümler, çocuk notları) | Sınıf bazlı A4 PDF; metin kopyala; fotoğraflar sınıf klasörü olarak dışa aktar | `features/bulletins/*`, `lib/print.ts`, `lib/indir.ts` | Bülten yazdırma düzeni ve "kopyala" |
| 3 | Mesajlar | Öğretmenle yazışma | **Görüşme Notları**: çocuk bazında tarih, kanal (telefon / yüz yüze / WhatsApp), özet, takip tarihi, ek | Çocuk dosyasına yazdır; "takip tarihi gelenler" panoda | `communication_logs` + `log_communication` (hatırlatma günlüğü) bu amaca genişletilebilir (**DOĞRULANMALI**) | Yeni küçük özellik; eski `messages` verisi arşivlenir (Karar-9) |
| 4 | Galeri | Sınıf/çocuğa özel fotoğraf-video | Foto arşivi (sınıf, çocuk, başlık, foto rızası durumu) | Sınıf/çocuk klasörü olarak ZIP dışa aktar (WhatsApp'a elle eklenir) | `features/media/*`, EF `manage-media` (yerelde dosya sistemi), foto rızası `get_missing_photo_consents` | ZIP dışa aktarma; rıza yoksa engel kalır |
| 5 | Gelişim raporu | Yayımlanmış dönem raporu | Rapor kaydı (yönetici ya da seçilen öğretmen adına; Karar-4) | İmza alanlı yazdır/PDF; metin kopyala | `features/development/*`, `lib/print.ts` | Rapor yazdırma şablonu |
| 6 | Karne (günlük rapor) | Gün gün rapor görüntüleme | Günlük rapor kaydı | Çocuk için gün veya dönem özeti yazdır/PDF; metin kopyala | `features/reports/*`, `routes/reports/view.tsx` | Çocuk bazlı dönem özeti çıktısı |
| 7 | Aidat / dekont | Aidat ızgarası, dekont yükleme | Fatura + tahsilat kaydı; tahsilata isteğe bağlı belge eki | Borç bildirimi ve "Ödeme Hatırlatması" (kopyala / yazdır); makbuz PDF | `routes/reminders/manual.tsx`, `features/reminders/components/hatirlatma-taslak.tsx` (Kopyala + Yazdır/PDF hazır), EF `document-pdf` `receipt` (yerelde değişir) | Tahsilat belge eki (Karar-5); toplu borç listesi çıktısı |
| 8 | Servis | Güzergah/durak/şoför | Güzergah ve atama (mevcut) | Çocuk bazlı "servis bilgi kartı" yazdır | `features/transport/*`, `features/transport/disa-aktarim.ts` | Servis bilgi kartı şablonu |
| 9 | Mazeret | Bildirim formu | Yönetici "Mazeret kaydı ekle" (tarih aralığı, neden, belge fotoğrafı); tek adımda onaylı → yoklamaya "mazeretli" | Mazeret listesi dönem raporu | `resolve_absence_notice` (mevcut onay mantığı), `features/absence/*` | RPC kapısı `parent` → yönetici; EF belge yüklemesi yöneticiye açılır |
| 10 | Rıza (fotoğraf, sağlık verisi, aydınlatma) | Portalda ver / geri çek | Yönetici `set_consent` ile veli adına kaydeder; ıslak imzalı form taraması eklenebilir | **Rıza formu yazdır** (metin sürümü + imza alanı) | `features/privacy/*`, `legal/` metinleri, `legal_texts` sürümleri | Form yazdırma; tarama ekleme; sürüm takibi |
| 11 | KVKK talebi | Talep formu | "Talep kaydet" + çözme (`resolve_kvkk_request`) | Çocuk/veli veri paketi (JSON/Excel) üret; yanıt yazısı yazdır | `features/privacy/api.ts › resolveKvkkRequest`, `parent-portal/api.ts › veriPaketiOlustur` (yönetici için uyarlanmalı) | "Talep kaydet" formu; paket üretimi |
| 12 | Teslim kişisi | Önerir, okul onaylar | Çocuk detay › Kişiler'de doğrudan ekle/düzenle (mevcut) | "Teslim yetkili kişiler" listesi yazdır (kapı güvenliği) | `add_child_contact`, `features/contacts/*`, `features/guardians/components/kisi-listesi.tsx` | Yazdırılabilir liste |
| 13 | Evrak | Eksik/teslim edilen belgeler | Evrak matrisi (mevcut) | Eksik evrak bildirimi (tebligat) yazdır / kopyala | `features/documents/components/tebligat-modal.tsx`, `evrak-ozet.tsx` | – (mevcut) |
| 14 | Etkinlik takvimi | Etkinlikler kartı | Takvim (mevcut) | Aylık takvim A4 yazdır / Excel | `features/calendar/disa-aktarim.ts`, MEB takvimi `packages/shared/src/meb-calendar.ts` | – (mevcut) |
| 15 | Ön kayıt | Herkese açık form | Yönetici ön kayıt girişi (başvuru sihirbazı mevcut) | Boş ön kayıt formu yazdır; aday sonuç yazısı | `/lottery/applications/yeni`, `/lottery/prereg`, `features/prereg/*` | Boş form çıktısı |
| 16 | Kura sonucu | Herkese açık takip sayfası | Kura sonuçları (mevcut) | Aday bilgi kartı / sonuç listesi yazdır | `features/lottery/components/aday-karti.tsx` (yazdırma mevcut), tutanak | Karar-1 |

### 4.3 Bölüm özeti (rakamlar §0'dadır)

Veli kaynaklı işlevlerin çoğu iki sınıfa ayrılır: yönetici ekranında zaten karşılığı olanlar (ör. yoklama şeridi, aidat ızgarası, evrak, servis) ve yalnız veli hesabıyla anlam taşıyanlar (okundu, rozet, menü, davet, hesap). Gerçekten **yeni iş** çıkaran kümeler: Görüşme Notları (V-10), Mazeret kaydı ekle (V-15), tahsilata belge eki (V-18), rıza/KVKK talebi kaydı (V-25, V-26), çocuk veri paketi (V-27), çıktı şablonları (V-09, V-11, V-19, V-20, V-30), ön kayıt girişi (V-37) ve kura sonuç çıktısı (V-38).


## 5. Rol altyapısı — tek yönetici modelinde her parçanın kaderi

"Altyapı" = rol sistemini ayakta tutan, kullanıcıya doğrudan görünmeyen parçalar (kapılar, menü ağaçları, davet akışları, veritabanı yardımcıları). Öğretmen/muhasebe/veli "özellikleri" Bölüm 2–4'tedir; burası o özelliklerin **taşıyıcısıdır**. "Büyüklük" kabaca iş yüküdür: **S** küçük (tek dosya/test), **M** orta (birkaç dosya + test), **L** büyük (çok dosya, çok test, veritabanı değişikliği). Büyüklükler tahmindir, ölçüm değildir.

Ölçülen yaygınlık (komutlar §8): rol bilgisi `usePermission` ile **71** arayüz dosyasında, `organization?.role` / `role ===` ile **51** dosyada, `@shared/permissions` **24** dosyada, `@shared/roles` **18** dosyada kullanılır; veritabanında `current_role(` **176**, `role_can(` **122** migration dosyasında geçer (tarihçeyle birlikte). Testlerde: pgTAP 148 dosyanın 106'sı `teacher`, 72'si `parent`, 25'i `accounting` içerir; vitest 532 test dosyasının 96'sı `teacher`, 70'i `parent`, 32'si `accounting` içerir; e2e 36 spec'in 7/9/1'i. Yani rol sadeleştirmesi bir "ekran silme" işi değil, **kapılar ve testler boyunca yayılmış** bir değişikliktir.

| # | Altyapı parçası | Nerede (kanıt) | Bugün ne yapıyor | Tek yönetici modelinde kaderi | Büyüklük | Not |
|---|---|---|---|---|---|---|
| 5-1 | Rol türü | `packages/shared/src/roles.ts › ROLES` (`owner, admin, teacher, parent, accounting`); EF `_shared/rol-mantik.ts › ROLLER`, `rolNormalize` | Beş rolü tanımlar | TEK DEĞER (öneri: arayüzde "Yönetici"; iç kodda geçiş boyunca en geniş rol `owner`) | S | Karar-8. Uygulama sırası §5.0'da |
| 5-2 | İzin matrisi (üç ayna) | `permissions.ts › PERMISSIONS` (33), SQL `role_can` (32 dal), EF `_shared/roller.ts › ROL_KUMELERI` (3 küme); bekçiler `tests/shared/permissions-bekci.test.ts`, `roller-bekci.test.ts`, `supabase/tests/database/43_role_can.sql` | Her işlem için "hangi rol" kuralı | Aşamalı: önce tek rol her anahtardan geçer (matris sabit), sonra kapılar sökülür | L | Üç aynanın biri unutulursa bekçi testleri kırmızı kalır (CLAUDE.md "elle senkron ikili") |
| 5-3 | Arayüz rol dalları | `hooks/use-permission.ts › usePermission` (71 dosya), `organization?.role` dalları (51 dosya) | Menü/düğme gizleme, `yetkisiz` ekranları | Dallar silinir; `UnauthorizedState` ekranları (çoğu sayfada) kalkar | L | Her sayfanın 4 durumundan "yetkisiz" kalkar (tasarım kuralı: 4 durum → 3 durum) |
| 5-4 | Rota koruyucuları | `routes/guards.tsx`: `RequireAuth`, `RedirectIfAuth`, `RequireOrg`, `RequireStaff`, `RequireNotAccounting`, `RequireActiveSubscription`, `RequirePlatformAdmin`; `routes/mfa-gate.tsx › MfaChallengeGate`; `routes/giris-sonrasi-kapi.tsx › GirisSonrasiKapi` | Giriş, üyelik, rol, abonelik, platform ve MFA kapıları | `RequireStaff` (veliyi eler), `RequireNotAccounting`, `RequireActiveSubscription`, `RequirePlatformAdmin` SİLİNİR; `RequireAuth`/`RequireOrg`/MFA/giriş sonrası kapı kimlik modeline bağlıdır (başka görev) | M | Kapı zinciri soğuk açılışta tek iskelet gösteriyor (`yukleme-kapisi`); kaldırınca sadeleşir |
| 5-5 | Dört menü ağacı | `components/layout/nav-items.ts`: `YONETICI_KATEGORILER` (21 öğe), `OGRETMEN_KATEGORILER` (16), `MUHASEBE_KATEGORILER` (5), `VELI_OGELERI` (13); `sekme-katalogu.ts › GRUP_ROLLERI`; `nav-aktiflik.ts › navAgaciSec` | Role göre menü | TEK AĞAÇ (§6); `GRUP_ROLLERI`, `navAgaciSec` dalları silinir | M | Testler: `tests/nav-items-ozet.test.ts`, `tests/components/sekme-katalogu.test.ts` |
| 5-6 | Pano rol varyantları | `routes/dashboard.tsx` (664 satır; owner / admin / teacher / accounting / parent dalları); `features/dashboard/components/*` 11 bileşen, 1039 satır | Beş farklı pano | TEK PANO: owner ∪ admin ∪ taşınan öğretmen/muhasebe blokları (Ö-02, M-02, M-03) | M | Pano kalabalığı riski (Karar-11) |
| 5-7 | Hızlı eylem katalogları | `hizli-eylemler-katalog.ts`: `YONETICI_HIZLI_EYLEMLER` (7), `OGRETMEN_HIZLI_EYLEMLER` (6), `MUHASEBE_HIZLI_EYLEMLER` (3), `hizliEylemleriSec` | "Yeni" menüsü ve ⌘K | TEK DİZİ (§6.3) | S | `tests/components/hizli-eylemler-katalog.test.ts` güncellenir |
| 5-8 | Bildirim (zil) katalogları | `features/notifications/satir-katalogu.ts › satirTanimlariniOlustur` (4 rol), RPC `get_pending_counts` (owner/admin, teacher, accounting, parent dalları) | Role göre zil satırları | TEK LİSTE: mazeret, izin, uyarı, geciken fatura, bayat rıza, on kayıt, eksik evrak; `okunmamis_*`, `bekleyen_onay`, `destek_*`, `dekont` satırları kalkar | M | `tests/features/dikkat-href-senkron.test.tsx` zil ile pano senkronunu sınar |
| 5-9 | Rol özet raporları | `/ozet/ogretmen`, `/ozet/veli` (`summaries.view`) | Yöneticiye bugünün ve velilerin özeti | İki rota birer "özet" olarak kalır, içerikleri dönüşür (Ö-35, V-43); menüde "Raporlar" grubunun sekmesi | M | – |
| 5-10 | Rol rozeti ve giriş rol kartları | `components/ui/role-badge.tsx › RoleBadge` (5 renk), `features/auth/giris-rolleri.ts › GIRIS_ROL_KARTLARI` (4 kart), `features/auth/use-giris-rol-kontrolu.ts`, `routes/auth/login.tsx` | Rol rengini ve giriş ekranındaki "Yönetici/Öğretmen/Muhasebe/Veli" seçimini gösterir | SİLİNİR (tek rol rozeti gerekmez; giriş ekranı kimlik modeline göre yeniden düşünülür) | S | `RoleBadge` 7 yerde kullanılıyor (sidebar, hesaplar, personel listesi, mesajlar, kura başvuruları, admin okul detayı, showcase) |
| 5-11 | Davet akışları (personel + veli) | tablo `invitations`; RPC `create_staff_invitation`, `resend_staff_invitation`, `cancel_staff_invitation`, `create_parent_invitation`, `create_parent_invitations_bulk`, `resend_parent_invitation`, `accept_invitation`, `get_invitation_preview`; EF `accept-invite`; `/invite/:token`; `routes/settings/okul/hesaplar.tsx` (üyeler + bekleyen davetler); `features/onboarding/components/invitations-step.tsx`; `emails/davet.html` | Başkalarını sisteme alma | SİLİNİR (tek kullanıcı kimseyi davet etmez) | M | V-34, V-39…V-41, V-48, Ö-36, M-22 |
| 5-12 | Üyelik tablosu ve rol CHECK | `organization_members.role` CHECK (`owner,admin,teacher,parent,accounting`; `20260808170000_muhasebe_check.sql`), `invitations_role_check` (`20260827120000_g34_davet_check_daraltma.sql`), `status`, `user_locations`, tetikleyici `assign_default_location` | Kim hangi okulda hangi rolde | TEK ÜYELİK satırı ya da kaldırılır; `user_locations` ve `assign_default_location` SİLİNİR | L | Tek kiracı/çok kiracılık kararına bağlı (başka görev); rol açısından CHECK `('owner')`a iner |
| 5-13 | Satır erişim yardımcıları | SQL `current_org_ids`, `current_role`, `current_guardian_child_ids`, `current_teacher_class_ids`, `current_teacher_child_ids`, `current_location_ids`, `eposta_dogrulanmis`, `ef_rol_baglami` (son tanımlar `20261015100000_g110_eposta_dogrulama_kapisi.sql` ve `20260811100000_g20_lokasyon_temel.sql`) | Her RLS politikası bunları çağırır | `current_role` sabit "yönetici" döner; `current_guardian_*` ve `current_teacher_*` SİLİNİR; `current_location_ids` kampüs kararına bağlı | L | Silinen yardımcıyı çağıran ~60 politika/işlev aynı anda güncellenir |
| 5-14 | Üç yönlü RLS politika aileleri | 20 `*_guardian_select`, 18 `*_teacher_select`, 34 `*_staff_select`/`*_admin_select` (≈214 politika, 91 tablo); `children_select`, `attendance_insert/update`, `daily_reports_*`, `announcements_select`, `guardians_select`, `profiles_select` | Veli/öğretmen/yönetici satır erişimi | Veli ve öğretmen aileleri SİLİNİR; yönetici ailesi tek politikaya iner | L | Çok kiracılık/RLS'in tümden bırakılıp bırakılmayacağı başka görevin kararı; bu rapor yalnız rol etkisini ölçer |
| 5-15 | `platform_admin` bayrağı ve ürün sahibi paneli | `profiles.is_platform_admin`, `protect_platform_admin_flag`, 47 `admin_*` RPC (belgede 45), EF `platform-admin`, `manage-support`, `trial-emails`; `/admin` ağacı (13 sayfa, `AdminShell`), `RequirePlatformAdmin`, `support_sessions` + `destek_yazma_bekci` (66 tabloda statement trigger), `/admin/login` | Çok okullu platformun sahibi paneli, destek oturumu (impersonation, etkin rol sabit `owner`) | SİLİNİR | L | G91'in 45 işlevlik aal2 zorlaması ve `133_g91_platform_mfa_zorlamasi.sql` bekçisi birlikte kalkar; ayrı "Web söküm" görevinin kapsamı |
| 5-16 | Hesaba bağlı kimlik köprüleri | `class_teachers.user_id → auth.users`, `staff_members.user_id → profiles`, `guardians.user_id → auth.users`; RPC `import_teachers_to_staff` | Öğretmen/veli hesabını kayda bağlar | Köprüler kalkar: sınıf–öğretmen ataması `staff_members` kaydına, veli kaydı hesapsız kalır (`guardians.user_id` boşaltılır) | M | Ö-37, Ö-36 |
| 5-17 | "Kim yaptı" izleri | `attendance.recorded_by`, `daily_reports.created_by`, `medication_logs.given_by`, `announcements.created_by`, `audit_log.actor_id` vb.: **44 migration dosyasında 69** `references auth.users` | Kayıtların altında kullanıcı kimliği | Tek kullanıcı kimliğine ya da "hazırlayan" metin/personel alanına döner (Karar-4) | L | Veritabanı görevinin kararına bağlı |
| 5-18 | E-posta doğrulama kapısı (G110) | `public.eposta_dogrulanmis()` — 6 üyelik yardımcısında + `decide_support_write`, `end_support_session`; pgTAP `141_g110_eposta_dogrulama_kapisi.sql`; `pgtap-fikstur-eposta-bekcisi.test.ts` | Doğrulanmamış hesap veriye erişemez | Kimlik modeline bağlı (yerel kullanıcıda e-posta doğrulaması anlamsız) | M | Başka görev (kimlik); rol açısından yalnız yardımcıların sadeleşmesi |
| 5-19 | MFA (2 adımlı doğrulama) kapısı | her RLS-açık tabloda RESTRICTIVE `mfa_aal2_kapisi` politikası, `mfa_dogrulanmis_faktor_var()`, `MfaChallengeGate`, `features/mfa/*`, `manage-mfa` EF | Faktörlü hesapta aal2 zorlar | Kimlik modeline bağlı (yerel uygulama açılış parolası/kilidi ile yer değiştirir) | L | Başka görev (kimlik); Karar-8'in "uygulama kilidi" alt sorusu |
| 5-20 | Platform hukuki onayı | RPC `hukuki_onay_ver`, tablo `user_legal_acceptances`, `/auth/hukuki-onay`, `/hukuki/aydinlatma`, `/hukuki/kosullar`, `features/legal/*`, `GirisSonrasiKapi` ikinci adımı | Platform aydınlatma metni + kullanım koşulları onayı | KALDIR / DÖNÜŞTÜR: kurulum sihirbazında lisans (tescilli `LICENSE`) onayı; okulun KVKK metinleri (`legal_texts`) KALIR | M | Hukuki metinler **DOĞRULANMALI** (hukukçu) |
| 5-21 | Yardım Merkezi rol katalogları ve kota | EF `help-center/icerik/*` (yönetici 656, öğretmen 306, muhasebe 137, veli 192 satır), `mantik.ts › GUNLUK_HAK` (20/20/20/20/10), `katalog.ts › rolKonulari, rolSss, rolGruplari, ekranHaritasi` | Role göre yardım sohbeti | TEK KATALOG (yönetici + taşınan konular); kota rol bazlı olmaktan çıkar | M | Sohbet yapay zekâ (Gemma) bulut bağımlı → Karar-10 |
| 5-22 | Komut kutusu arama rolü | RPC `search_komut_kutusu` (`v_rol = ''` veya `'parent'` → boş; veli bölümü `child.create`, personel bölümü `staff.manage` ile) | Role göre arama sonuçları | Rol dalları silinir | S | – |
| 5-23 | Destek talebi (okuldan ürün sahibine) | RPC `open_support_ticket`, `reply_support_ticket`, `close_support_ticket`, `mark_support_ticket_read` (`org.settings`), `/settings/abonelik/destek*`, zil `destek_yaniti`, `destek_yazma_onayi` | Okul–platform yazışması | SİLİNİR (platform yok) | M | Ürün sahibine ulaşma yolu başka biçimde (örn. e-posta bağlantısı) Karar dışı, bilgi notu |
| 5-24 | Test ve bekçi ayak izi | pgTAP 148 dosya (106/72/25 `teacher`/`parent`/`accounting`); vitest 532 dosya (96/70/32); e2e 36 spec (7/9/1); özel bekçiler: `permissions-bekci`, `roller-bekci`, `nav-items-ozet`, `veli-rota-senkron`, `ef-abonelik-kapisi`, `133_g91…`, `139_g105…`, `141_g110…` | Rol davranışını kilitler | Rol temelli testler silinir/yeniden yazılır; tek rol için yeni "yönetici her şeyi yapar" smoke testleri | L | CLAUDE.md "bekçi değerleri iş bitince güncellenir" kuralı uyarınca her adımda sayım değerleri (`plan()`) güncellenir |
| 5-25 | EF rol çözümleme | EF `_shared/rol.ts › resolveRole` (RPC `ef_rol_baglami`), `rol-mantik.ts › destekKesmeKodu, abonelikKapisiAtlanirMi`, `roller.ts`; 26 EF içinde 15 dosyada (`resolveRole` geçen `index.ts`) çağrılır | Her EF kullanıcının rolünü bulur | Tek rol; destek ve abonelik dalları silinir | M | Edge Function'ların yerelde nasıl çalışacağı başka görev |

### 5.0 Kaba uygulama sırası önerisi (yalnız rol temalı; tam yol haritası ayrı görev)

1. **Kimlik ve çok kiracılık kararı verilmeden** rol altyapısı sökülemez (5-12, 5-14, 5-17, 5-18, 5-19 başka görevin kararına bağlıdır). Bu yüzden rol işi iki dalga olmalı: **Dalga A (arayüz ve iş mantığı):** özellik taşıma/silme (Ö/M/V tabloları), tek menü, tek pano, tek hızlı eylem dizisi; izin matrisi "herkes tek rol" olarak bırakılır, kapılar henüz sökülmez. **Dalga B (altyapı):** kapı/politika/migration sadeleştirmesi, kimlik modeli ile birlikte.
2. Dalga A içinde önce **taşınanlar** (Ö-02, Ö-05, Ö-15, Ö-16, M-02, M-03, M-16, V-27) yapılmalı; sonra **dönüştürülenler** (Görüşme Notları, Mazeret kaydı ekle, tahsilat belge eki, rıza/KVKK talebi kaydı, çıktı şablonları); en sonda **silinenler** (aksi hâlde menüler ve yönlendirmeler yarım kalır: yönetici menüsündeki "Öğretmen Odası" ve "Günlük Akış" öğeleri ile taşınacak 3 öğretmen hızlı eylemi `/portal/teacher?sekme=` adreslerine bağlıdır).
3. Her sökümde ilgili bekçi testleri ve pgTAP `plan()` değerleri aynı işte güncellenmelidir (CLAUDE.md bekçi kuralları).


## 6. Tek yönetici için ÖNERİLEN birleşik menü ve işlev ağacı (taslak)

İlke: **bugünkü yönetici ağacı olduğu gibi kalır** (kullanıcı kararı: "yönetici işlevleri aynı şekilde kalacak"); üzerine yalnız öğretmen/muhasebe/veli işlevlerinden yönetici için işe yarayanlar eklenir; hesaba/web'e bağlı parçalar çıkar. Bu bir **taslaktır**; menü adları ve yerleşim sizinle birlikte kesinleşecek (Karar-11).

### 6.1 Birleşik menü (22 öğe; bugün 21)

Not: Yönetici menüsü bugün 21 öğedir (`YONETICI_KATEGORILER` + `YONETICI_PORTAL_OGELERI`). Çıkanlar: **Mesajlar** (Mesaj Merkezi) ve **Öğretmen Odası**; eklenenler: **Gelişim Raporları**, **Görüşme Notları**, **Galeri**. Sonuç 21 − 2 + 3 = 22.

| Grup | Öğe | Rota (öneri) | Kaynağı | Bugünkü durum / not |
|---|---|---|---|---|
| (Üst) | Genel Durum | `/` | mevcut yönetici panosu + taşınanlar (§6.2) | Rol bandı kalkar |
| (Üst) | Yardım Merkezi | `/help` | mevcut | Katalog birleşir (Ö-31); "Yazı taslağı" sekmesi Karar-10'a bağlı |
| Öğrenci Takibi | Yoklama | `/attendance` | mevcut (grup: Bugün · Geçmiş · Devamsızlık Uyarıları) | "Bekleyen Mazeretler" paneli "Mazeret Kayıtları"na dönüşür (V-15) |
| Öğrenci Takibi | Günlük Rapor | `/reports/new` | mevcut | "Yayınla" anlamı Karar-3; çıktı V-20 |
| Öğrenci Takibi | Öğrenciler | `/children` | mevcut | Dar muhasebe listesi gider (M-14) |
| Öğrenci Takibi | Veliler | `/guardians` | mevcut | Portal durumu / davet parçası gider (V-39) |
| Öğrenci Takibi | Sınıflar | `/classes` | mevcut | Öğretmen ataması `staff_members`e bağlanır (Ö-37) |
| Öğrenci Takibi | Sağlık | `/health` | mevcut + **İlaç Kayıtları** sekmesi (Ö-15) | İlaç yazma yönetici kapısına açılır |
| Öğrenci Takibi | **Gelişim Raporları** | `/development` (yeni rota önerisi) | öğretmenden taşınır (Ö-16) | Yazma + AI taslak + yazdır/PDF |
| Öğrenci Takibi | Evrak | `/documents` | mevcut | – |
| İletişim (adı "Veli İletişimi" olabilir) | Duyurular | `/announcements` | mevcut | Çıktı odaklı (V-11); okunma analitiği gider |
| İletişim | Günlük Akış | `/daily-flow` (yeni rota önerisi) | mevcut (bugün `/portal/teacher?sekme=gunluk-akis`) | Öğretmen Odası kalkınca kendi rotasını alır |
| İletişim | **Görüşme Notları** | `/contact-notes` (yeni rota önerisi) | Mesajlar'dan dönüşür (Ö-12, V-10) | Veli görüşme defteri |
| İletişim | **Galeri** | `/gallery` (yeni rota önerisi) | öğretmenden (Ö-13) | Okul foto arşivi |
| İletişim | Takvim | `/calendar` | mevcut | – |
| Muhasebe | Aidatlar | `/fees` | mevcut (grup: Faturalar · Planlar · Hatırlatmalar) | "Dekont onayları" sekmesi kalkar (M-08), yerine fatura satırında "belge ekle" |
| Muhasebe | Gelir-Gider | `/finance/analytics` | mevcut | – |
| Personel & Servis | Personel | `/staff` | mevcut (grup: Personel · İzinler) | Öğretmenler burada kayıtlı kalır |
| Personel & Servis | Servis | `/transport` | mevcut | – |
| Yönetim | Kayıt ve Kura | `/lottery/applications` | mevcut (Başvurular · Ön kayıt · Kura · Sonuçlar · Şube dağıtımı) | "Ön kayıt girişi" (V-37), kura çıktıları (V-38) |
| Yönetim | Raporlar | `/reports/analytics` | mevcut (Analitik · Personel ve Sınıf Özeti · Veli ve Aidat Takibi) | İletişim bloğu gider (V-44) |
| Yönetim | Ayarlar | `/settings` | mevcut | Abonelik grubu ve "Hesaplar & Davetler" gider |

**Menüden çıkanlar:** Mesajlar (Mesaj Merkezi), Öğretmen Odası. **Rotası çıkan/yönlendirilen:** `/portal/teacher` (+ `?sekme=` adresleri; yönlendirme şart, çünkü bugün yönetici menüsünün iki öğesi (Öğretmen Odası, Günlük Akış), komut kutusunun "Sayfalar" bölümü ve taşınacak 3 öğretmen hızlı eylemi bu adrese bağlı), `/portal/parent/*`, `/messages`, `/invite/:token`, `/admin/*`, `/subscription-expired`, `/organization-suspended`, `/no-organization`, `/settings/abonelik/*`, `/settings/okul/hesaplar`.

### 6.2 Birleşik pano (Genel Durum) blokları

| # | Blok | Bugünkü kaynak rol | Birleşik pano | Not |
|---|---|---|---|---|
| 1 | Selamlama başlığı | her rolde farklı renk/metin | tek, nötr | `RolBanner` rol rengi kalkar |
| 2 | Dikkat Gerektirenler | owner/admin (6 satır) + teacher (3) | birleşik: mazeret, izin, uyarı, geciken fatura, bayat rıza, eksik evrak, yıl devri hatırlatması | `get_pending_counts` tek dal |
| 3 | **Yoklama eylem kartı** | yalnız teacher | **eklenir** (Ö-02) | "Bugünkü yoklama N / M" |
| 4 | Yönetici görev listesi + Günün Akışı | yalnız admin | kalır | – |
| 5 | Raporsuz sınıf uyarısı | owner/admin | kalır | – |
| 6 | Aidat iki kart | owner/admin/accounting | kalır | – |
| 7 | Yoklama çipleri + sayaçlar (tıklanır) | owner (tıklanır), diğerleri düz | tıklanır sürümü | – |
| 8 | Kampüs kırılımı | owner/admin | Karar-12'ye bağlı | – |
| 9 | Kura durumu şeridi + kura hazırlık listesi | owner / admin | tek "Kura" bloğu | – |
| 10 | **Finans özeti** (Tahsilat özeti + Gider kategori kırılımı + aylık mini grafik) | owner (grafik), accounting (diğer ikisi) | **eklenir** (M-02, M-03) | Kalabalık riski → katlanır bölüm |
| 11 | Servis şeridi | yalnız admin | kalır | – |
| 12 | Duyurular listesi | herkes | kalır | – |
| – | Abonelik şeridi, Bekleyen Dekontlar, Hızlı Bağlantılar | owner/admin, accounting | **kalkar** | M-04, M-05 |

### 6.3 Birleşik hızlı eylem dizisi (15; "Yeni" menüsü + ⌘K)

Bugün: yönetici 7, öğretmen 6, muhasebe 3. Birleşik (gruplar mevcut `grup` mekanizmasıyla ayraçla ayrılır): **Öğrenci**: Öğrenci Ekle, Başvuru Ekle · **Günlük**: Yoklama Al, Günlük Rapor Ekle, Günlük Akış, Fotoğraf Paylaş, İlaç Kaydı, *(yeni)* Mazeret Kaydı Ekle, *(yeni)* Görüşme Notu Ekle · **İletişim**: Duyuru Ekle, Etkinlik Ekle · **Muhasebe**: Fatura Üret, Gider Ekle, Gelir Ekle · **Personel**: Personel Ekle. 15 öğe uzundur; ilk 8'i görünür bırakıp gerisini "Daha fazla" altına almak (Karar-11) önerilir. (Her eylemin izni owner/admin'de mevcuttur; yalnız "İlaç Kaydı" `log_medication` kapısının değişmesine bağlıdır: Ö-15.)

### 6.4 Taşınanların ve dönüşenlerin yeni yerleri (özet)

| Kaynak | Yeni yer |
|---|---|
| Ö-02 Yoklama eylem kartı | Pano blok 3 |
| Ö-05 Öğretmen hızlı eylemleri | Birleşik dizi (§6.3) |
| Ö-12 / V-10 Mesajlar | **Görüşme Notları** (İletişim) |
| Ö-13 Galeri | **Galeri** (İletişim) |
| Ö-14 Günlük Akış | **Günlük Akış** (İletişim, kendi rotası) |
| Ö-15 İlaç Takibi | Sağlık › İlaç Kayıtları + hızlı eylem |
| Ö-16 Gelişim Raporu | **Gelişim Raporları** (Öğrenci Takibi) |
| Ö-17 Şube Taslakları | kalkar (Şube Dağıtımı sihirbazı zaten var) |
| Ö-35 Öğretmen Özeti | Raporlar › Personel ve Sınıf Özeti |
| V-43 Veli Özeti | Raporlar › Veli ve Aidat Takibi |
| M-02 / M-03 Finans blokları | Pano blok 10 |
| M-16 Gelir Ekle | Hızlı eylem |
| V-15 Mazeret bildirimi | Yoklama › Mazeret Kayıtları + hızlı eylem |
| V-18 Dekont | Aidatlar › Faturalar satır eylemi "Belge ekle" |
| V-25 Rıza / V-26 KVKK talebi | Ayarlar › KVKK & Onaylar (rıza kaydı, talep kaydet) |
| V-27 Veri paketi | Çocuk detay › "Veri paketi (KVKK)" |
| V-37 Ön kayıt formu | Kayıt ve Kura › Ön kayıt (yönetici girişi) |
| V-38 Kura herkese açık sayfalar | Kayıt ve Kura › Kura (yerel tören ve yazdırılabilir sonuç; Karar-1) |

### 6.5 Ayarlar sayfaları (bugün 12) — kalan 9 (biri şartlı)

Bugün 12 ayar sayfası (`features/settings/ayar-rotalari.ts › AYAR_ROTALARI`): okul/bilgiler, okul/kampusler, okul/hesaplar, okul/egitim-yili, kayit/on-kayit, kayit/evrak, kayit/kvkk, isleyis/gunluk-akis, isleyis/devamsizlik, abonelik/plan, abonelik/destek (+`:id`), hesabim/profil. Tek yönetici için: **gider** — `okul/hesaplar` (üye ve davet), `abonelik/plan`, `abonelik/destek`; **şartlı** — `okul/kampusler` (Karar-12); **kalır** — diğer 8. Beş grup başlığından "Abonelik" gruba dönüşmez, kaybolur (grup sayısı 5 → 4; `AYAR_GRUP_TAVANI = 5` kuralına uyar).


## 7. Sizin kararınıza bağlı konular (12 soru)

Her soru yalnız sizin yanıtlayabileceğiniz bir tercihtir; teknik bilgi gerekmez. Her birinde seçenekler, **önerilen varsayılan** ve kararın neleri etkilediği yazılıdır. Önerilen varsayılanlar plan yazılırken ek bir soru sormadan kullanılabilir; ancak onay sizindir.

### Karar-1 — Veliye ve adaylara giden bilgiler nasıl ulaşacak?
*Neden soruluyor:* Bugün veli duyuruyu, günlük akışı, raporu, aidat durumunu uygulamada görüyor. Yerel uygulamada veli uygulamaya girmeyecek; bu bilgiler okulun elinden çıkış yapacak.
- **A)** Yalnız yazdır / PDF.
- **B)** A + "metni kopyala" (kopyalanan metni WhatsApp'a siz yapıştırırsınız).
- **C)** B + her velinin WhatsApp penceresini hazır mesajla tek tıkla açan bağlantı (WhatsApp Web / Masaüstü açık olmalı; ücretli servis ya da anahtar gerekmez, her mesajı elle gönderirsiniz).
- **D)** C + e-posta gönderimi (e-posta hesabı ayarı gerekir).
- **Önerilen:** C. E-posta sonraya bırakılır. (Toplu otomatik WhatsApp gönderimi ücretli resmî servis gerektirir; önerilmez.)
- *Etkisi:* V-09, V-11, V-19, V-20, V-30, V-37, V-38, M-09 ve §4.2'deki 16 konu. Kura sonucu ve ön kayıt formu da bu kararın içindedir (V-37, V-38).

### Karar-2 — Veliyle yazışma özelliği (Mesajlar) ne olacak?
- **A)** Tamamen kalksın.
- **B)** "Görüşme Notları": veliyle telefonda/yüz yüze/WhatsApp'ta yaptığınız görüşmeyi çocuk dosyasına tarih, kanal ve özetle kaydedersiniz; "takip günü" gelenler panoda görünür.
- **Önerilen:** B. Eski mesajlar için bkz. Karar-9.
- *Etkisi:* Ö-12, V-10, V-42, Ö-08, Ö-31.

### Karar-3 — "Taslak / Yayınla" ayrımı kalsın mı?
*Neden soruluyor:* Bugün "yayınla" demek "veli görsün" demek. Veli kalkınca bu anlam bitiyor; ama yarım yazılmış bir raporun yanlışlıkla yazdırılmasını önleyen bir işaret faydalı olabilir.
- **A)** Kalksın; her kayıt tek durumda, istediğiniz an yazdırılabilir.
- **B)** "Taslak / Hazır" kalsın ("Yayınla" düğmesinin adı "Hazır" olur).
- **Önerilen:** B.
- *Etkisi:* günlük rapor (Ö-20), günlük akış (Ö-14), gelişim raporu (Ö-16, V-19), duyuru.

### Karar-4 — Kayıtlarda "kim hazırladı?" bilgisi ne olsun?
*Neden soruluyor:* Yoklamayı kim aldı, raporu kim yazdı, ilacı kim verdi bilgisi bugün giriş yapan kullanıcıya bağlı. Tek bilgisayarda hep siz giriş yapacaksınız; ama sınıf öğretmeninin adı raporlarda görünmeli mi?
- **A)** Hep "Yönetici" yazsın.
- **B)** Her kayıtta isteğe bağlı "hazırlayan öğretmen" seçimi (personel listenizden; hesap gerekmez).
- **C)** Hiç izlenmesin.
- **Önerilen:** B.
- *Etkisi:* Ö-38, Ö-37, §5-16 ve §5-17 (veritabanında 44 dosyada 69 kullanıcıya bağlı alan).

### Karar-5 — Ödeme belgesi (dekont) ne olsun?
*Neden soruluyor:* Veli dekont yükleyemeyecek; onay kuyruğu boş kalacak.
- **A)** Hiç belge tutulmasın; tahsilat yalnız kayıt olsun.
- **B)** Tahsilat kaydına isteğe bağlı "belge ekle" (dekont/makbuz fotoğrafı ya da PDF).
- **Önerilen:** B; "Dekont Onayları" sekmesi ve pano bloğu kalkar.
- *Etkisi:* M-05, M-08, V-18, §4.2-7.

### Karar-6 — Rıza ve KVKK talepleri kâğıtla alınıp sizce kaydedilecek; bu yeterli mi?
*Neden soruluyor:* Bugün veli rızasını uygulamada verir; sistem tarih, metin sürümü ve IP ile kanıt tutar. Yerelde rızayı ıslak imzalı formla alıp siz kaydedeceksiniz. Ayrıca yerel kullanımda okul tek başına "veri sorumlusu" olur (bugünkü model: okul veri sorumlusu, platform veri işleyen).
- **A)** Islak imzalı formun taraması da kayda eklensin ve hukukçu yeni modeli gözden geçirsin.
- **B)** Yalnız kayıt (tarama yok).
- **Önerilen:** A. (Hukuki geçerlilik **DOĞRULANMALI**; ben hukuki görüş veremem.)
- *Etkisi:* V-25, V-26, V-27, §5-20, `legal/` metinleri.

### Karar-7 — "İşlem ve Erişim Kayıtları" ekranı ne olsun?
*Neden soruluyor:* Bugün bu kayıtları yalnız kurucu görür ("denetlenen kişi kendi izini görmesin" gerekçesi). Tek kullanıcıda denetleyen kimse yok; ama KVKK'da "kim hangi veriye baktı" kaydı beklenebilir.
- **A)** Kayıt tutulur, yönetici görür.
- **B)** Kayıt tutulur, ekran kapalı olur (yalnız dışa aktarma).
- **C)** Kaldırılır.
- **Önerilen:** A.
- *Etkisi:* `org.audit` (§1.3-2), kısıtlı fatura/tahsilat politikaları.

### Karar-8 — Tek rolün adı ve bilgisayar güvenliği
*Neden soruluyor:* Bugünkü beş rol "en az yetki" ilkesini sağlıyordu (ör. muhasebeci sağlık bilgisini göremez). 2026-08 tarihli G34 denetimi bu yüzden "rol silinmez" sonucuna varmıştı. Tek rolde bu koruma kalkar.
- (a) Ad: "Yönetici" olsun mu ("Kurucu" etiketi kalksın mı)?
- (b) Bilgisayarı gerçekte kaç kişi kullanacak? Muhasebeci ya da sekreter de aynı bilgisayardan mı girecek?
  - **A)** Yalnız siz: açılış parolası.
  - **B)** Birden fazla kişi: açılış parolası + otomatik kilit (hâlâ tek rol).
  - **C)** Birden fazla kişi ve yetki ayrımı korunsun (bu durumda rol sadeleştirmesi yapılmaz; isteğinizden farklı olur).
- **Önerilen:** (a) "Yönetici"; (b) B.
- *Etkisi:* §5-1, §5-18, §5-19 (kimlik/MFA/kilit modeli ayrı görevde tasarlanır).

### Karar-9 — Canlıdaki mevcut veriye ne olacak?
*Neden soruluyor:* Canlıda tek okul gerçek veriyle çalışıyor. Rol kalkınca öğretmen/veli hesapları, mesaj geçmişi ve okundu kayıtları anlamsız kalır.
- **A)** Mesaj geçmişi Excel/PDF arşivlenip silinir; hesap kayıtları silinir; **rıza kanıtları korunur**.
- **B)** Hepsi korunur ama arayüzden gizlenir.
- **C)** Hepsi silinir.
- **Önerilen:** A. (Silme işlemi önce size sorulacaktır; CLAUDE.md "silmeden önce sor" kuralı.)
- *Etkisi:* Ö-12, V-10, §5-16, §5-17.

### Karar-10 — Yapay zekâ özellikleri kalsın mı?
*Neden soruluyor:* Yardım Merkezi sohbeti, Yazı taslağı, Gelişim raporu taslağı, Aidat hatırlatma metni ve Resmî yazı taslağı bugün internet üzerinden ürün sahibinin hizmet anahtarlarıyla çalışıyor (EF `ai-assistant`, `help-center`).
- **A)** Kalsın; okul kendi hizmet anahtarını girer ve internet gerekir.
- **B)** Kaldırılsın; yerine hazır şablon metinler gelsin.
- **C)** Çevrimdışı yerel model (çok büyük iş; önerilmez).
- **Önerilen:** B varsayılan, A isteğe bağlı eklenti olarak sonra.
- *Etkisi:* Ö-16, Ö-31, Ö-33, M-09, `assistant.use`.

### Karar-11 — Menü ve pano düzeni (kalabalık riski)
*Neden soruluyor:* Birleşik pano 12 blok, hızlı eylem 15 öğe taşıyacak (§6.2, §6.3). Sade mi, eksiksiz mi?
- **A)** Hepsi tek sayfada, katlanır bölümlerle; hızlı eylemde ilk 8 görünür.
- **B)** Pano üç sekme: Bugün · Finans · Kayıt.
- **C)** Siz seçersiniz, blokları birlikte eleriz.
- **Önerilen:** A ilk sürümde; kullandıkça B'ye geçilebilir. Menü adları (ör. "İletişim" → "Veli İletişimi") ve yeni üç menü öğesi (Gelişim Raporları, Görüşme Notları, Galeri) da bu onayla kesinleşir.
- *Etkisi:* §6 tamamı.

### Karar-12 — Kampüs (birden çok şube) yapısı kalsın mı?
*Neden soruluyor:* Sistem çok kampüslü okulu destekliyor (kampüs seçici, kampüs kırılımı, kampüs-personel ataması). Okulunuz tek kampüsse bunların hepsi gereksiz.
- **A)** Kalsın (birden çok kampüs var).
- **B)** Tek kampüse indirgensin.
- **Önerilen:** Kampüs sayınıza göre. Canlı okulun kampüs sayısını veritabanından okumadım (**DOĞRULANMALI**).
- *Etkisi:* `locations.manage`, `current_location_ids`, pano kırılımı (§1.1, §5-12).


## 8. Kanıt ekleri (komutlar ve sayımlar)

Tüm komutlar `E:/Proje/Kayıt` kökünde, **salt-okunur** (grep, sed, cat, find, ls, git rev-parse/status, `node` ile dosya ayrıştırma) koşuldu. `npm install`, `build`, `db reset`, `vitest`, `tsc` **koşulmadı**; depoda dosya değiştirilmedi ya da oluşturulmadı (çalışma sonunda `git status --porcelain` boş). Yardımcı ayrıştırma betikleri ve ara çıktıları depo DIŞINDA, bu raporun klasöründe `araclar/` altındadır.

### 8.1 Depo ve kaynak ölçümleri

| Ölçüm | Değer | Komut |
|---|---|---|
| HEAD | `d6b4f2c3a5d6fac8e48987dcdad5ca64b2764d6e` (dal `dev`) | `git rev-parse HEAD` |
| Çalışma ağacı | temiz (0 satır) | `git status --porcelain \| wc -l` |
| `teknik-mimari.md` satır sayısı | 9025 | `wc -l teknik-mimari.md` |
| Migration dosyası | 267 | `ls supabase/migrations \| wc -l` |
| pgTAP dosyası | 148 | `ls supabase/tests/database \| wc -l` |
| Edge Function | 26 (+ `_shared`) | `ls supabase/functions` (27 dizin) |
| `apps/web/src/features` klasörü | **56** (görev metninde 58 yazıyordu) | `ls apps/web/src/features \| wc -l` |
| `apps/web/tests` üst düzey öğe | 48 | `ls apps/web/tests \| wc -l` |
| vitest test dosyası (özyinelemeli) | **532** | `find apps/web/tests -type f ( -name "*.test.ts" -o -name "*.test.tsx" ) \| wc -l` |
| e2e spec dosyası | **36** (görev metninde 30 yazıyordu) | `ls apps/web/e2e/*.spec.ts \| wc -l` |

### 8.2 İzin matrisi

| Ölçüm | Değer | Komut |
|---|---|---|
| `PERMISSIONS` anahtar sayısı | 33 | `grep -cE "^  '[a-z_.]+': \[" packages/shared/src/permissions.ts` |
| `role_can` `when` dalı (en güncel: `20260924110000_g87_analytics_a.sql`) | 32 | `sed -n 46,90p supabase/migrations/20260924110000_g87_analytics_a.sql \| grep -c "^    when '"` |
| Yalnız arayüzde olan anahtar | `summaries.view` | iki listenin farkı (`comm -23`) |
| Rol başına anahtar | owner 33 · admin 31 · teacher 8 · accounting 4 · parent 0 | `node araclar/izin-matrisi.js packages/shared/src/permissions.ts` |
| Öğretmende olup yöneticide olmayan | 0 | aynı betik |
| Muhasebede olup yöneticide olmayan | 0 | aynı betik |
| Yalnız owner | `org.subscription`, `org.audit` | aynı betik |
| `role_can` tanımlayan migration | 10 dosya; sonuncusu `20260924110000_g87_analytics_a.sql` (g92 yalnız `search_path` ayarlar) | `grep -l "function public.role_can" supabase/migrations/*` |

### 8.3 Veritabanı fonksiyon ve politika taraması (basit ayrıştırıcı; **DOĞRULANMALI**)

Betikler: `araclar/fonksiyon-cikar.js`, `politika-cikar.js`, `rol-satirlari.js`, `izin-kullanim.js`, `fn.js` (hepsi migration dosyalarını dosya adı sırasıyla okur, her fonksiyonun SON tanımını ve her politikanın SON canlı halini tutar). Canlı veritabanında `pg_proc` / `pg_policies` ile teyit edilmedi.

| Ölçüm | Değer |
|---|---|
| Public fonksiyon adı (migration'larda) | 307 ad; son tanımı sonradan DROP edilmeyen 303 |
| `'teacher'` ya da öğretmen yardımcısı geçen | 41 |
| `'parent'` ya da veli yardımcısı geçen | 25 |
| `'accounting'` geçen | 14 |
| `admin_*` canlı işlev | 47 (belgede 45; fark ayrıca incelenmeli) |
| Canlı RLS politikası (yaklaşık) | 214, 91 tabloda |
| `*_guardian_select` + `*_parent_select` | 20 |
| `*_teacher_select` | 18 |
| `*_staff_select` + `*_admin_select` | 34 |
| Veli bağı (`current_guardian_child_ids`, `child_guardians`…) kullanan politika | 28 |
| Öğretmen sınıf bağı kullanan politika | 33 |
| Metninde `accounting` geçen politika | 0 |
| `references auth.users` | 69 satır, 44 dosya (`grep -rn "references auth.users" supabase/migrations/*.sql \| wc -l`) |
| `current_role(` geçen migration | 176 · `role_can(` geçen migration: 122 |

Rol sabiti geçen son-tanımlı yollar `araclar/rol-satirlari.js` çıktısındadır (§1.4'ün kaynağı). İzin anahtarlarının SQL/RLS/arayüz kullanım sayıları `araclar/izin-kullanim.js` çıktısındadır (§1.1'in kaynağı).

### 8.4 İstemci ve Edge Function ölçümleri

| Ölçüm | Değer | Komut |
|---|---|---|
| İstemcide çağrılan farklı RPC adı | 154 | `grep -rhoE "\.rpc\(\s*'[a-z_0-9]+'" apps/web/src --include=*.ts --include=*.tsx \| sed -E "s/.*'([a-z_0-9]+)'/\1/" \| sort -u \| wc -l` |
| İstemcide çağrılan farklı Edge Function | 22 (`functions.invoke`) + `health`, `lottery-verify`, `platform-admin` için doğrudan `fetch` | `grep -rhoE "functions\.invoke\(\s*'[a-z0-9-]+'" …` |
| `usePermission` kullanan dosya | 71 | `grep -rl "usePermission" apps/web/src --include=*.ts --include=*.tsx \| wc -l` |
| `organization?.role` / `role ===` geçen dosya | 51 | `grep -rlE "organization\?\.role\|\.role ===\|role ===" apps/web/src … \| wc -l` |
| `@shared/permissions` içe aktaran dosya | 24 · `@shared/roles`: 18 | `grep -rl "@shared/permissions" apps/web/src packages …` |
| `resolveRole` çağıran Edge Function | 15 dosya | `grep -l "resolveRole" supabase/functions/*/index.ts \| wc -l` |
| RequireNotAccounting bloğundaki statik rota | 46 (43 tek satır + 3 çok satır `path:`) | `awk` ile `router.tsx` taraması |
| RequireStaff bloğundaki statik rota | 54 | aynı |
| Yönetici menü öğesi | 21; öğretmen 16; muhasebe 5; veli 13 | `components/layout/nav-items.ts` başlık yorumları (G113 T7) |
| Ayar sayfası | 12 (5 grup) | `features/settings/ayar-rotalari.ts › AYAR_ROTALARI` |

### 8.5 Kod büyüklüğü (satır; `find … \| xargs cat \| wc -l`)

| Bölge | Satır |
|---|---|
| `features/parent-portal` | 6403 |
| `routes/portal/parent/*` | 489 |
| `features/teacher-portal` | 2844 |
| `routes/portal/teacher.tsx` | 138 |
| `features/dashboard/components/*` | 1039 |
| `routes/dashboard.tsx` | 664 |
| `features/summaries` + `routes/ozet` | 1739 |
| `features/guardians` | 3336 |
| `features/messages` | 483 |
| Yardım içerik katalogları (`help-center/icerik`): yönetici / öğretmen / muhasebe / veli | 656 / 306 / 137 / 192 |

### 8.6 Test ayak izi (rol kelimesi geçen dosya sayısı)

| Test türü | Toplam | `teacher` | `parent` | `accounting` | Komut |
|---|---|---|---|---|---|
| pgTAP | 148 | 106 | 72 | 25 | `grep -l "teacher" supabase/tests/database/* \| wc -l` (ve diğerleri); `guardian`: 80 |
| vitest | 532 | 96 | 70 | 32 | `grep -rl "'teacher'" apps/web/tests \| wc -l` (ve diğerleri) |
| e2e | 36 | 7 | 9 | 1 | `grep -l …  apps/web/e2e/*.spec.ts \| wc -l` |

Rol/portal adı taşıyan 47 vitest dosyası (dosya adı süzgeci: veli, parent, ogretmen, teacher, muhasebe, accounting, portal, rol, role, permission, davet, invite, mesaj, message, ozet) arasında en ilgili bekçiler: `tests/shared/permissions-bekci.test.ts`, `roller-bekci.test.ts`, `tests/nav-items-ozet.test.ts`, `tests/features/veli-rota-senkron.test.tsx`, `tests/features/dikkat-href-senkron.test.tsx`, `tests/routes/parent-portal*.test.tsx`, `tests/routes/teacher-portal*.test.tsx`, `tests/functions/rol-mantik.test.ts`; pgTAP: `43_role_can.sql`, `133_g91_platform_mfa_zorlamasi.sql`, `139_g105_abonelik_suresi.sql`, `141_g110_eposta_dogrulama_kapisi.sql`.

### 8.7 Dayanak belgeler (okunanlar)

`CLAUDE.md`; `teknik-mimari.md` §5 (satır 597-1112, kısmen ayrıntılı), §11.1 başı (7263-7330), §16 (başlıklar); `docs/audit/34-rol-sistemi.md` §1-§3 (G34 rol denetimi); `apps/web/src/routes/router.tsx`, `guards.tsx`; `components/layout/nav-items.ts`, `sekme-katalogu.ts`, `hizli-eylemler-katalog.ts`, `komut-arama-api.ts`; `features/settings/ayar-rotalari.ts`; `routes/dashboard.tsx` ve `features/dashboard/components/*`; `features/teacher-portal/*`, `routes/portal/teacher.tsx`; `features/parent-portal/*`, `routes/portal/parent/*`; `features/notifications/satir-katalogu.ts`; `features/summaries/*`; `supabase/functions/_shared/rol*.ts`, `roller.ts`; `ai-assistant`, `help-center`, `manage-media`, `manage-child-documents`, `manage-payment-receipts` EF başlıkları; ilgili migration'lar (`role_can`, `send_message`, `log_medication`, `create_absence_notice`, `resolve_absence_notice`, `set_consent`, `set_own_consent`, `get_child_health_summary`, `current_*` yardımcıları).

### 8.8 Sınırlar ve DOĞRULANMALI listesi

1. Fonksiyon ve politika sayıları migration dosyalarından basit ayrıştırıcıyla çıkarıldı; canlı veritabanında `pg_proc` / `pg_policies` ile teyit edilmedi.
2. `admin_*` RPC sayısı: benim ayrıştırıcımda 47, belgede 45 (G104 sonrası); fark ayrıntılı incelenmedi (bu raporun konusu değil).
3. Öğretmenin duyuruda "yalnız kendi sınıfı" hedefi: veritabanı insert politikası sınıf hedefini ayrıca kısıtlamıyor görünüyor; arayüz seçeneklerle sınırlıyor olabilir (Ö-26).
4. `veriPaketiOlustur` (çocuk veri paketi) velilik kimliğine (`userId`, `fetchVeliKendiBilgileri`) ve `log_data_export`a bağlıdır; yönetici için uyarlanabilirliği kod okuma ile değerlendirildi, denenmedi (V-27).
5. `communication_logs` / `log_communication`ın "Görüşme Notları" için genişletilebilirliği tasarım önerisidir, şemaya bakılarak doğrulanmadı (§4.2-3).
6. Hukuki konular (rıza kanıtı, ıslak imza, veri sorumlusu/işleyen modeli, KVKK yanıt süresi): hukukçuya bırakıldı; bu rapor hukuki görüş değildir.
7. PDF üretimi (`document-pdf` EF), yapay zekâ (`ai-assistant`, `help-center`), e-posta ve depolama kovaları bulut hizmetlerine bağlıdır; yerelde karşılığı başka görevin konusudur, burada yalnız rol etkisi not edildi.
8. Canlı okulun verisi (kampüs sayısı, kullanıcı sayıları, veli hesabı sayısı) incelenmedi (salt-okunur araştırma; veritabanına bağlanılmadı).
9. Çalıştırılmayan doğrulamalar: build, lint, vitest, tsc, pgTAP.
10. Görev metnindeki "58 features klasörü / 30 e2e spec" sayıları ölçümle uyuşmadı (56 / 36); ölçülen değerler kullanıldı.


