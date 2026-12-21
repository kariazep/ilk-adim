# G105 — Abonelik Süresinin Sunucuda Zorlanması: Tasarım

Tarih: 2026-10-06 (kararlar 2026-10-05) · Sürüm 2 (bağımsız doğrulama `wf_fd7aa18e-7f3`
bulguları ve üçüncü deneme işlendi — §2.7) · Durum: **kullanıcı onayladı (2026-10-06; §1 K-G105-4…7,
§11'deki altı nokta dahil)**. Bağlayıcı
çerçeve: `teknik-mimari.md` §4 (çok kiracılılık, RLS), §4.6 (grant modeli), §5.4 (destek
oturumu), §6.2–§6.3 (abonelik, limit kontrolü), §7.1 (`subscriptions`), CLAUDE.md "Kod" ve
"Orkestrasyon". Dayanak: `docs/audit/104-g103-devirleri.md` §6 ve bu belgenin §2 ölçümleri.

## 0. Özet (sade dil)

**Sorun.** Bir okulun abonelik süresi dolduğunda uygulamanın ekranı okulu "Aboneliğiniz sona
erdi" sayfasına yolluyor; ama bu kontrol yalnız ekranda. Sunucu, süresi dolmuş okulun
isteklerini kabul etmeye devam ediyor. Ekranı atlayıp sunucuya doğrudan istek gönderen biri
ürünü ücretsiz kullanmayı sürdürebilir.

**Çözüm.** Sunucuda tek bir kural geçerli olur: abonelik "deneme" ya da "etkin" durumda **ve**
bitiş tarihi geçmemiş olmalı. Kural, ürün verisi yazılan dört yüzeye uygulanır:

1. Abonelik kontrolü olan ama tarihe bakmayan 84 sunucu işlevi (kayıt, tahsilat, kura, bülten,
   mesaj gibi işlemler),
2. Abonelik kontrolü hiç olmayan 11 sunucu işlevi (yıl devri, veli güncelleme, çocuk fotoğrafı,
   rol değiştirme, davet yenileme, okul ayarları gibi işlemler),
3. Arayüzün veritabanına doğrudan yazdığı 9 tablo ve doğrudan dosya yüklediği 2 depolama alanı,
4. 10 Edge Function (sunucuda çalışan küçük programlar: dosya yükleme, yapay zekâ asistanı,
   yardım merkezi, dekont yükleme).

İkinci ve üçüncü yüzeyde, ayrıca dekont yüklemede bugüne kadar abonelik kontrolü hiç yoktu;
bunlar iptal edilmiş okul için de kapanır.

**Değişmeyenler.** Okuma açık kalır: süresi dolan okul verisini görebilir ve dışa aktarabilir.
Abonelik, Destek, KVKK ve Hesabım sayfaları süresi dolan okulda çalışmaya devam eder. Erişimi ya
da veriyi azaltan dört işlem (üyeyi askıya alma, bekleyen daveti iptal etme, veli–çocuk bağını
kaldırma, çocuk kaydını silme) açık kalır. Destek oturumu açtığınızda süresi dolmuş okulda
bugünkü gibi inceleme ve işlem yapabilirsiniz (tek sınır: kura aşaması ilerletme ve çekiliş —
§3). Süreyi panelden uzattığınız anda erişim kendiliğinden açılır; ayrı bir "yeniden
etkinleştir" adımı yoktur.

**Okul kullanıcısına etkisi.** Kurallara uyan okul için görünür değişiklik yok: süresi dolan
okul bugün de ekranda durduruluyor. Tek fark, ekran atlanarak yapılan isteklerin de artık
reddedilmesidir. Arayüzde değişiklik ve yeni metin yoktur.

## 1. Kararlar

| No | Soru | Kullanıcı yanıtı (birebir) | Tarih |
|---|---|---|---|
| K-G104-2 | Abonelik süresinin sunucuda zorlanmaması bulgusu için ne yapalım? | "Ayrı iş olarak tasarla (Önerilen)" | 2026-10-05 |
| K-G105-1 | Süresi dolan okul sunucuda neleri yapamasın? | "İşlemler + doğrudan yazma (Önerilen)" | 2026-10-05 |
| K-G105-2 | Süre bittiği an mı kapansın, yoksa ek süre (tolerans) tanınsın mı? | "Bittiği an (Önerilen)" | 2026-10-05 |
| K-G105-3 | Süresi dolmuş bir okula destek oturumu açtığınızda sunucu sizin işlemlerinizi de reddetsin mi? | "Destek oturumu muaf (Önerilen)" | 2026-10-05 |
| K-G105-4 | Süresi dolan okulda erişimi ya da veriyi azaltan dört işlem (üyeyi askıya alma, bekleyen daveti iptal etme, veli–çocuk bağını kaldırma, çocuk kaydını silme) sunucuda açık kalsın mı? | "Açık kalsın (Önerilen)" | 2026-10-06 |
| K-G105-5 | Süresi dolmuş okulda destek oturumuyla kura aşaması ilerletme ve çekiliş yapılamayacak (önce süreyi uzatmanız gerekir). Kabul ediyor musunuz? | "Kabul, önce süreyi uzatırım (Önerilen)" | 2026-10-06 |
| K-G105-6 | G105 tasarım belgesini (Sürüm 2) yukarıdaki altı noktayla birlikte onaylıyor musunuz? | "Onaylıyorum, planı yaz (Önerilen)" | 2026-10-06 |
| K-G105-7 | Mini koşunun bulduğu üç bayat test notu G105'in ilk koşusuna eklensin mi? | "Evet, ekle (Önerilen)" — `94_g43_oturum_kasasi.sql:427` ve `:522` yorumları, `110_g60b_operator_araclari.sql:361` iddia açıklaması Koşu A'ya girer (rapor 104 §10 No 7–8) | 2026-10-06 |

K-G105-1 seçeneğinin açıklaması: 86 sunucu işlevi, 9 Edge Function ve doğrudan yazılabilen 9
okul tablosu süresi dolan (ve iptal edilmiş) okulu reddeder; okuma açık kalır; Abonelik, Destek,
KVKK ve Hesap sayfaları çalışmaya devam eder. Tasarım ölçümleri ve bağımsız doğrulama bu
açıklamayı altı noktada değiştirdi; altısı da §11'de kullanıcı onayına sunulur.

Bu iş, `teknik-mimari.md` §6.2'de "ürün kararı bekliyor" diye duran maddeyi (G43 denetimi Y2-d:
okulun otomatik kilitlenip kilitlenmeyeceği) K-G105-2 ile kapatır.

Önceki kararlarla ilişki:

- `apps/web/src/features/subscription/api.ts` `isExpired` yorumu: "Durum çevirme cron'u YOK
  (bilinçli) — bu fonksiyon HER okuma anında türetir, elle `current_period_end` ileri alınınca
  erişim kendiliğinden açılır." G105 aynı türetmeyi sunucuya taşır; durum çeviren iş eklemez.
- G37 / G38: "süresi dolmuş bir okula da destek verilebilmelidir" (`routes/guards.tsx`
  `RequireActiveSubscription`; `supabase/functions/_shared/rol-mantik.ts`
  `abonelikKapisiAtlanirMi`). K-G105-3 bu kararı SQL kapılarına da taşır.
- `teknik-mimari.md` §5.4: "oturumu KAPATMAK güvenliği azaltmaz" ilkesiyle kurulan kill-switch
  muafiyeti. §3'teki "erişimi ya da veriyi azaltan işlemler açık kalır" kuralının emsalidir.

## 2. Ölçümler (2026-10-05 / 06, yerel veritabanı taze; HEAD `871cdba1` – `5c44b557`)

### 2.1 Kapılı SQL işlevleri

- `public` şemasında `status in ('active','trialing')` biçiminde abonelik kapısı taşıyan **86
  işlev**, toplam **88 kapı** (iki işlevde ikişer: `enroll_application`, `import_staff`). 86'sı da
  SECURITY DEFINER ve PL/pgSQL. Hiçbiri `current_period_end` ile karşılaştırmaz.
- Kapı metninin beş yazımı var: `s.status in ('active', 'trialing')` 54, `s.status in
  ('active','trialing')` 16, `status in ('active','trialing')` 14, `status in ('active',
  'trialing')` 3, `s.status in ('trialing','active')` 1. 88'inin tamamı `subscriptions` üzerindeki
  bir `where` koşulunun parçasıdır: 71 takma adlı kapıda `s` her zaman `subscriptions`'tır, 17
  takma adsız kapı tek tablolu sorgudadır. Hiçbir eşleşme yorum ya da dize içinde değildir;
  hiçbiri bir değişken adının kuyruğu değildir.
- 82 işlev kapıdan geçemeyince `abonelik_yok` fırlatır. Fırlatmayan dört işlev:
  `effective_feature` (özellik bayrağını okur, geçerli abonelik yoksa `false`; 29 işlev çağırır,
  29'u da 86'nın içinde), `get_prereg_form` ve `submit_prereg` (kimliksiz ön kayıt formu; "form
  kapalı" döner), `admin_get_org_usage` (platform panelinin Kullanım sekmesi; `plan_var` ve
  `cocuk_limit` alanlarını üretir).
- 86'nın 7'si salt okur (STABLE): `effective_feature`, `get_distribution_roster`,
  `get_document_compliance`, `get_pending_counts`, `get_prereg_form`, `get_receipt_data`,
  `get_registration_form_data`. Muaf yüzeyden (uygulama kabuğu) çağrılan tek kapılı işlev
  `get_pending_counts`'tur (bildirim zili, 60 sn'de bir).
- Çağıran roller: 73 işlev `authenticated` + `service_role`, 8 işlev yalnız `authenticated`, 4
  işlev yalnız `service_role` (`get_prereg_form`, `submit_prereg`, `lottery_draw`,
  `lottery_set_stage`), 1 işlev yalnız başka işlevlerin içinden (`effective_feature`).
- 86 işlevin `pg_get_functiondef` çıktısının toplam uzunluğu **534 316 karakter**.
- `subscriptions` tablosunu anan 102 `public` işlevinden kapı taşımayan 16'sı kapı değildir: 12
  `admin_*` işlevi, `create_organization_with_setup`, `create_subscription_request`,
  `destek_yazma_bekci`, `scan_trial_notifications`.
- `subscriptions.current_period_end` `not null`. Abonelik durumunu değiştiren tetikleyici ya da
  zamanlanmış iş yok (on zamanlanmış işin hiçbiri `subscriptions` güncellemez). `past_due`
  değerini yazan kod yok (rapor 104 §1).
- Deneme bitişi kayıt anı + 30 gündür (`create_organization_with_setup`,
  `admin_create_organization`: `now() + interval '30 days'`): deneme günün herhangi bir saatinde,
  çalışma sırasında dolabilir. İstanbul gün sonu yalnız panelden girilen ücretli dönemlerde
  geçerlidir.

### 2.2 Kapısız yazma işlevleri

`authenticated` rolünün çağırabildiği 218 işlevden, adı `admin_` ile başlamayan, uçucu (yazabilen)
ve kapı taşımayan **48 işlev** var. Hiçbiri kapılı bir işlevi çağırmaz; ilk iki satırdaki 15
işlev de başka bir işlev tarafından çağrılmaz (yorumlar dışında ölçüldü).

| Sınıf | Adet | İşlevler |
|---|---|---|
| Ürün işlemi, kapısı yok → **kapı eklenir** | 11 | `apply_academic_year_rollover`, `save_academic_year_rollover`, `save_organization_settings`, `save_contract_terms`, `share_distribution`, `set_child_photo`, `update_guardian`, `link_guardian_child`, `change_member_role`, `resend_staff_invitation`, `resend_parent_invitation` |
| Erişimi ya da veriyi azaltır → açık kalır | 4 | `set_member_status` (üyeyi askıya alma), `cancel_staff_invitation` (bekleyen daveti iptal), `unlink_guardian_child` (veli–çocuk bağını kaldırma), `soft_delete_child` (çocuk kaydını silme) |
| SECURITY INVOKER — tabloya çağıranın yetkisiyle yazar → tablo bekçisiyle kapanır | 2 | `save_attendance` (`attendance`), `save_daily_reports` (`daily_reports`) |
| Muaf sayfaların, kimlik akışlarının ve denetim izinin işlevleri → açık kalır | 31 | Abonelik: `create_subscription_request` · Destek: `open_support_ticket`, `reply_support_ticket`, `close_support_ticket`, `mark_support_ticket_read`, `decide_support_write`, `end_support_session` · KVKK: `create_kvkk_request`, `resolve_kvkk_request`, `set_consent`, `set_own_consent`, `export_organization_pii`, `soft_delete_guardian`, `save_legal_text`, `save_retention_policy`, `get_retention_summary`, `get_stale_consents` · Dışa aktarma ve görüntüleme izi: `log_data_export`, `log_organization_export`, `log_staff_export`, `log_pii_view`, `log_prereg_health_view`, `reveal_driver_national_id`, `reveal_prereg_national_id`, `get_child_health_summary`, `get_audit_entries` · Kimlik ve kurulum: `accept_invitation`, `create_organization_with_setup` · Okundu işaretleri: `mark_announcements_read`, `mark_bulletin_read`, `mark_thread_read` |

Kapı eklenecek 11 işlev (toplam tanım 42 004 karakter; 11'i de SECURITY DEFINER):

| İşlev | Okul ifadesi (`current_role(…)` argümanı) | `yetkisiz` dalı | Çağıran |
|---|---|---|---|
| `apply_academic_year_rollover(p jsonb)` | `v_org` | 1 | istemci (`features/academic-year`) |
| `save_academic_year_rollover(p jsonb)` | `v_org` | 1 | istemci (`features/academic-year`) |
| `save_organization_settings(p_org uuid, p jsonb)` | `p_org` | 1 | istemci (`features/academic-year`) |
| `save_contract_terms(p jsonb)` | `v_org` | 1 | istemci (`features/registration-forms`) |
| `share_distribution(p_org uuid, p_id uuid, p_paylas boolean)` | `p_org` | 1 | istemci (`features/distribution`) |
| `update_guardian(p jsonb)` | `v_org` | 1 | istemci (`features/guardians`) |
| `link_guardian_child(p jsonb)` | `v_org` | 1 | istemci (`features/guardians`) |
| `resend_parent_invitation(p_org uuid, p_guardian_id uuid)` | `p_org` | 1 | istemci (`features/guardians`) |
| `set_child_photo(p_child_id uuid, p_photo_url text)` | `v_org` | 2 | Edge Function `manage-child` (kullanıcının kimliğiyle) |
| `change_member_role(p_member_id uuid, p_new_role text)` | `v_mem.organization_id` | 3 | Edge Function `manage-staff` (kullanıcının kimliğiyle) |
| `resend_staff_invitation(p_invitation_id uuid)` | `v_inv.organization_id` | 1 | Edge Function `manage-staff` (kullanıcının kimliğiyle) |

Açık kalan 31 işlevin 11'i muaf sayfalardan değil, muaf olmayan ekranlardan çağrılır (veli
portalı rıza ve KVKK talebi, okundu işaretleri, kimlik numarası ve sağlık görüntüleme izleri).
Bunlar ekran muafiyetiyle değil, işlevin niteliğiyle açıktır: okuma açık kaldığı sürece okumanın
denetim izini yazan işlevin kapanması açık kalan okumayı izsiz bırakırdı; rıza ve KVKK talebi
okulun aboneliğinden bağımsız veli hakkıdır.

`soft_delete_guardian` KVKK sayfasından çağrılır; silinmemiş bir çocuğa bağlı veliyi `veli_bagli`
ile reddeder ve kullanıcıya "önce bağı kaldırın" der. Bağı kaldıran `unlink_guardian_child` ile
çocuk kaydını silen `soft_delete_child` bu yüzden ikinci satırdadır: kapanırlarsa KVKK silme
talebi süresi dolan okulda sunucuda da tamamlanamazdı.

`anon` rolünün çağırabildiği üç işlev (`get_active_platform_announcements`,
`get_invitation_preview`, `role_can`) yalnız okur. STABLE / IMMUTABLE beyan edilip yazan ya da
uçucu bir işlevi çağıran, `authenticated`'a açık işlev yoktur. Yalnız `service_role`'ün
çağırabildiği kapısız uçucu işlevler zamanlanmış işlerin ve Edge Function'ların iç adımlarıdır.

### 2.3 Edge Function'lar (26)

| Sınıf | Adet | Edge Function'lar |
|---|---|---|
| Kendi abonelik sorgusu var, tarihe bakmıyor | 9 | `ai-assistant`, `help-center`, `manage-attendance-alerts`, `manage-bulletin-photos`, `manage-child-documents`, `manage-driver-documents`, `manage-finance-documents`, `manage-guardian-documents`, `manage-media` |
| Yazıyor ama kapısı eksik | 1 | `manage-payment-receipts`: `request-upload` (imzalı yükleme adresi üretir) ve `delete` (dekontu siler) aksiyonlarında abonelik kapısı yok; yalnız `finalize` kapılı SQL işlevine (`submit_payment_receipt`) dayanır ve o da yüklemeden SONRA çalışır |
| Kapıyı çağırdığı SQL işlevinden alır | 6 | `document-pdf`, `manage-child`, `manage-fees`, `manage-lottery`, `manage-staff`, `public-prereg` |
| Tasarım gereği kapısız | 10 | `accept-invite` (davet kabulü), `create-organization` (okul kurulumu), `manage-support` (destek ekleri — muaf sayfa), `manage-mfa`, `platform-admin`, `purge-storage` (KVKK sayfasındaki yönetici düğmesi — muaf sayfa), `trial-emails` (zamanlanmış), `lottery-verify` (kimliksiz doğrulama, okur), `health`, `lottery-report` (kura tutanağı PDF'ini üretir ve `documents` kovasına yazar) |

İlk satırdaki dokuz sorgunun dokuzu da aynı biçimdedir (`.from('subscriptions')` → `.select` →
`.eq('organization_id', …)` → `.in('status', ['active', 'trialing'])` → `.maybeSingle()`) ve
dokuzu da destek oturumunda kapıyı atlar (`abonelikKapisiAtlanirMi`). Bu dokuzun yazan yedisinde
kapı, yükleme adresi üretiminden ve yazmadan ÖNCE çalışır. İmzalı adresle yapılan yükleme
satır düzeyi güvenlikten (RLS) geçmez (depolama sunucusu yüklemeyi yetkili rolle yapar); bu
yüzden imzalı adresi üreten Edge Function'ın kapısı tek korumadır.

### 2.4 Doğrudan yazma yüzeyi

Grant modeli kapalı olduğu için (§4.6) `authenticated` rolünün yazma hakkı yalnız **11 tabloda**
var: 9 tabloda tablo düzeyinde, 2 tabloda kolon düzeyinde (`95_g40_grant_paritesi.sql` iddia 8 ve
9 aynı sayımı sabitler).

| Tablo | Haklar | Not |
|---|---|---|
| `announcement_templates` | INSERT, DELETE | okul tablosu |
| `announcements` | INSERT, UPDATE | okul tablosu |
| `attendance` | INSERT, UPDATE | okul tablosu |
| `class_teachers` | INSERT, DELETE | okul tablosu |
| `classes` | INSERT, UPDATE | okul tablosu |
| `daily_reports` | INSERT, UPDATE | okul tablosu |
| `events` | INSERT, UPDATE, DELETE | okul tablosu |
| `locations` | INSERT, UPDATE | okul tablosu |
| `user_locations` | INSERT, DELETE | okul tablosu |
| `organizations` | UPDATE (5 kolon: ad, adres, şehir, telefon, logo adresi) | okul kimlik bilgisi; `organization_id` kolonu yok |
| `profiles` | UPDATE (1 kolon: ad soyad) | kişisel profil; okula bağlı değil |

`anon` rolünün yazma hakkı yok; görünümler ve sequence'lar üzerinden yazma hakkı yok. Bu
tabloların hiçbirinde abonelik koşulu yok; `subscriptions` tablosunu anan tek RLS politikası
`plans_abone_select`'tir. Kod bunu bilerek not etmişti (`routes/guards.tsx`, I2 notu): "çekirdek
yazma yolları (ör. duyuru — doğrudan PostgREST) sunucu tarafında abonelik kapısı TAŞIMIYOR; bu
guard … o yollar için TEK uygulayıcısı".

Depolamada (`storage.objects`) doğrudan yazma politikası olan üç kova var: `child-photos`,
`report-photos`, `org-logos`; üçünde de yolun ilk klasörü okul kimliğidir. Diğer altı kovaya
yükleme Edge Function'ın verdiği imzalı adresle yapılır (§2.3).

İstemci doğrudan UPDATE ve DELETE'te yalnız hata alanına bakar, etkilenen satır sayısını
denetlemez (`features/classes/api.ts`, `announcements/api.ts`, `calendar/api.ts`,
`locations/api.ts`): güncelleme sunucuda sessizce 0 satır etkilerse arayüz başarı bildirimi
gösterir. `features/classes/api.ts` `assignTeacher` her 42501 hatasını "kampüs uyuşmazlığı"
metnine çevirir.

Emsaller: satır düzeyi güvenlikte kısıtlayıcı (restrictive) politika — `mfa_aal2_kapisi` 90
tabloda (`20260817110000_g25_mfa_aal_politika.sql`; katalog üzerinde `do` döngüsüyle kurulur,
sigortası pgTAP bekçisidir), `destek_salt_okuma_insert / update / delete` `storage.objects`
üzerinde. Tetikleyiciyle yazma engelleme — `destek_yazma_bekci` 86 tabloda
(`20260828200000_g38_yazma_bekci.sql`).

### 2.5 İstemci

- `isExpired(info)`: abonelik yoksa ya da `cancelled` ise dolmuş; diğer üç durumda tek ölçüt
  `current_period_end < şimdi`. Her çağrıda o anki saati kullanır.
- `RequireActiveSubscription`: muaf adresler `/subscription-expired` ve `ayar-rotalari.ts`'teki
  `abonelikMuaf` işaretli dört ayar sayfası (KVKK, Abonelik, Destek, Hesabım); destek oturumunda
  kapı uygulanmaz; her gezinmede yeniden çizilir.
- Muaf yüzeylerin (kabuk, süre bitti sayfası, dört ayar sayfası, kimlik ve kurulum akışları)
  çağrı dökümü çıkarıldı: kapanan kümeye düşen tek çağrı bildirim zilinin `get_pending_counts`
  sorgusudur. Zilin hata davranışı askıya alınmış okul tespitine de bağlıdır (hata alınca üyelik
  sorgusunu tazeler); üç test dosyası bu davranışı ölçer.
- `abonelik_yok` hatası 30 özellik kataloğunda kullanıcı metnine eşlenmiş durumda (sunucu bu
  hatayı iptal edilmiş okul için bugün de veriyor). Eşlemesi olmayan çağıranlar:
  `features/academic-year` (genel "bir şeyler ters gitti" metnine düşer) ve
  `features/communication`.
- Tarayıcı testlerinde süresi dolmuş okul senaryosu yok; okulun bitiş tarihini değiştiren
  yardımcı ve konsol hatası denetimi emsali yok. Kurucu jetonuyla doğrudan REST / RPC isteği ve
  ağ dinleyicisi emsalleri var.

### 2.6 Denemeler (atılacak; yerel veritabanı her seferinde sıfırlandı, depoya dosya yazılmadı)

**Deneme 1 — kapıya yalın tarih koşulu.** 86 işlevin tanımı `pg_get_functiondef` ile okunup tek
bir düzenli ifadeyle `… and [takma ad.]current_period_end > now()` eklenerek yeniden kuruldu: 86
işlev / 88 kapı değişti. Temiz veritabanında `test db`: **143 dosya / 6893 test yeşil** (hiçbir
test "süresi dolmuş ama geçer" davranışına dayanmıyor).

**Deneme 2 — Sürüm 1 biçimi** (yardımcı işlevler, 85 işlevde yeniden yazım, 9 tabloda ve
depolamada kısıtlayıcı politikalar): yeniden yazımda tüm nitelikler korundu; `test db`'de 8 dosya
etkilendi; doğrudan UPDATE süresi dolmuş okulda hata vermeden 0 satır etkiledi.

**Deneme 3 — bu sürümün biçimi** (§5.1–§5.3: yardımcı 1 → 84 işlevde yeniden yazım → yardımcı 2
→ 9 tabloda satır tetikleyicisi → depolamada iki kova için kısıtlayıcı politika). Temiz
veritabanında:

- Yeniden yazım: tüm yeni tanımlar önce hesaplandı ve doğrulandı (sayım, "yalnız ekleme"
  eşitliği), sonra uygulandı: **84 işlev / 86 kapı**; her işlevde `pg_proc` satırının `prosrc`
  dışındaki tüm kolonları ve açıklaması önce / sonra aynı. Dönem koşulsuz kalan iki kapılı işlev:
  `admin_get_org_usage`, `get_pending_counts`.
- `test db`: 143 dosyanın 135'i yeşil; **8 dosya** etkilendi (§6.2). Kırılmaların tamamı
  `abonelik_yok` hatasından geliyor: bu dosyaların fikstür okullarında abonelik satırı yok.
  Küresel bekçiler (`95` grant paritesi, `134` `search_path`) üç yeni işlevle yeşil kaldı;
  tetikleyici ya da politika listesi sayan başka bir test kırılmadı.
- Davranış sondası (geri alınan işlem, demo okul):

  | Durum | `get_pending_counts` | Kapılı işlev | `classes` INSERT / UPDATE | `user_locations` DELETE | Okuma | `child-photos` yükleme | `org-logos` yükleme | Abonelik talebi |
  |---|---|---|---|---|---|---|---|---|
  | Süre geçerli | geçti | geçti | geçti | — | açık | geçti | — | — |
  | Süre dolmuş (`trialing`) | geçti (istisna) | `abonelik_yok` | `abonelik_yok` | `abonelik_yok` | açık | reddedildi (42501) | geçti (istisna) | geçti |
  | Süre dolmuş; ifadeyi `postgres` rolü çalıştırıyor (SECURITY DEFINER / sistem bağlamı benzetimi) | — | — | UPDATE geçti (bekçi atlar) | — | — | — | — | — |
  | Süre dolmuş + destek oturumu (aal2) | — | geçti (muaf) | — | — | — | — | — | — |
  | Süre dolmuş + destek oturumu (aal1) | — | `abonelik_yok` | — | — | — | — | — | — |
  | İptal + destek oturumu (aal2) | `abonelik_yok` | `abonelik_yok` | — | — | — | — | — | — |

### 2.7 Bağımsız doğrulama (`wf_fd7aa18e-7f3`, 2026-10-06)

Sürüm 1, pinli bir Opus ve iki Sonnet ajanıyla, üç mercekten (SQL yeniden yazımı ve bekçiler ·
muaf akışlar ve istemci · yazma yüzeyinin tamlığı) çürütülmeye çalışıldı; depo ve veritabanı
değişmedi. Sonuç: kritik 0, yüksek 2, orta 11, düşük 15 bulgu; 49 iddia ölçülerek doğrulandı
(§2.1–§2.5'teki sayılar dahil). Bu sürüme işlenenler:

| Bulgu | Bu sürümdeki karşılığı |
|---|---|
| Yardımcı işlev döngüden önce kurulursa döngüye girer, dönem koşulu iki kez eklenir, sayım kilidi migration'ı düşürür (yüksek) | §5.1–§5.2: `abonelik_gecerli` döngüden SONRA kurulur; döngü ayrıca gövdesinde dönem çağrısı geçen işlevi seçmez |
| `manage-payment-receipts` iki aksiyonda kapısız yazıyor (yüksek) | §5.5: kapı eklenir; Edge Function sayısı 9 → 10 |
| Doğrudan UPDATE / DELETE sessizce etkisiz kalıyor, arayüz başarı gösteriyor; deneme çalışma saatinde dolabilir | §5.3: dokuz tabloda kısıtlayıcı politika yerine satır tetikleyicisi — üç komutta da açık `abonelik_yok` |
| Bildirim zili değişikliği askı tespitiyle ve yükleniyor durumuyla çakışıyor; üç test dosyası etkileniyor | §5.2: `get_pending_counts` dönem koşulundan istisna; istemci değişikliği kalktı |
| Erişimi azaltan işlemler ve KVKK silme zinciri kapanıyor | §2.2, §3: dört işlev açık kalır |
| Destek muafiyeti servis rolüyle çağrılan iki kura adımına ulaşmıyor | §3: bilinçli sınır; §6.1'de testi |
| `lottery-report` salt-okunur değil | §2.3, §5.5: açık istisna olarak yazıldı |
| Bekçiler atlatılabilir (kolon düzeyi hak, uçuculuk süzgeci, yorum eşleşmesi, yalnız adla doğrulama, kapısız Edge Function) | §6.1, §6.3: sıkılaştırılmış ölçütler ve Edge Function envanter bekçisi |
| Kapı eklenecek işlevlerin fikstür etkisi ölçülmemiş | §6.2: dört dosya adıyla |
| Kendini doğrulama listesi eksik; kilit ve geri alma sırası yazılmamış | §5.2 adım 2–3, §8 |
| Edge Function değişikliğinin uçtan uca kanıtı yok; tarayıcı testi ayrıntıları | §6.4 |

## 3. Tek tanım

**Geçerli abonelik:** okulun açık abonelik satırı var, `status` `active` ya da `trialing`, ve
`current_period_end > now()`.

**Destek muafiyeti (K-G105-3):** çağıran kişi platform yetkilisiyse, oturum jetonu iki adımlı
doğrulamalıysa (aal2 — G91 ilkesi: platform yetkisi sunucuda aal2 ister) ve o okulda süresi
dolmamış, bitirilmemiş bir destek oturumu varsa **yalnız tarih koşulu** aranmaz. Oturum ölçütü
`current_role(org)` işlevinin destek dalıyla aynıdır (`admin_id = auth.uid()`, `ended_at is null`,
`expires_at > now()`, `profiles.is_platform_admin`). Durum koşulu aranmaya devam eder: iptal
edilmiş okulda destek oturumu SQL işlevlerinde bugün olduğu gibi `abonelik_yok` alır.

Muafiyetin iki sınırı:

- **Kura aşaması ve çekiliş.** `lottery_set_stage` ve `lottery_draw` Edge Function tarafından
  servis rolüyle çağrılır; kişiyi istek gövdesinden (`actor_id`) tanır. Muafiyet çağıranın kendi
  oturumuna (`auth.uid()`) baktığı için bu iki adıma ulaşmaz: süresi dolmuş okulda destek
  oturumuyla kura aşaması ilerletilemez ve çekiliş yapılamaz; önce süre uzatılır. Bugün
  yapılabiliyordu; bu bilinçli bir daralmadır (§11 madde 5).
- **Edge Function katmanı.** Dokuz Edge Function destek oturumunda kapıyı tümüyle atlar (iptal
  edilmiş okulda da). Bu bugünkü davranıştır ve değişmez; "iptal okulda destek de reddedilir"
  cümlesi yalnız SQL işlevleri için doğrudur.

**Açık kalan alanlar (kural).** Süresi dolan okulda şunlar çalışır; bunların dışındaki her ÜRÜN
yazma yolu kapanır:

1. Okuma (tablolar, salt-okur işlevler, bildirim sayacı, kura tutanağı üretimi).
2. Dört muaf sayfanın işlemleri: Abonelik, Destek, KVKK, Hesabım.
3. Kimlik ve kurulum akışları: giriş, parola, MFA, davet kabulü, okul kurulumu.
4. Denetim izi ve okundu işaretleri; veli rızası ve KVKK talebi.
5. Erişimi ya da veriyi azaltan dört işlem: üyeyi askıya alma, bekleyen daveti iptal etme,
   veli–çocuk bağını kaldırma, çocuk kaydını silme. Gerekçe: okuma açık kaldığı için ayrılan bir
   çalışanın erişimini kesmenin ve KVKK silme talebini tamamlamanın yolu kapanmamalıdır.
6. Okul kimlik bilgisi: `organizations` (ad, adres, şehir, telefon, logo adresi), `org-logos`
   kovası, `profiles` (ad soyad).

**Kapsam dışında kalan fark.** İstemci `past_due` durumunu bitişi geçmemişse geçerli sayar;
sunucu kapıları `past_due`'yu reddeder. Değeri yazan kod olmadığı için bu fark bugün etkisizdir
ve `teknik-mimari.md` §7.1'de kayıtlıdır. G105 bu farka dokunmaz.

## 4. Seçenekler ve seçim

| Seçenek | Nasıl çalışır | Değerlendirme |
|---|---|---|
| **A — kapıda tarih (seçildi)** | Her kapı durumun yanında bitiş tarihine de bakar | Durumsuz ve her istekte kesin; istemcinin ve platform panelinin bugünkü türetmesiyle aynı; süre uzatılınca kendiliğinden açılır; durumun anlamı değişmez (etiketler, panel süzgeçleri, deneme e-postaları etkilenmez) |
| B — zamanlanmış iş durumu çevirir | Beş dakikada bir çalışan iş süresi dolan satırı `past_due` yapar; kapılar değişmez | Küçük görünür ama: iş durursa koruma sessizce kalkar; "durum çevirme işi yok" kararını geri alır; süre uzatılınca durumu geri çevirecek ek kod ister (deneme mi ücretli mi bilgisi kaybolur); `past_due` etiketi ("Ödeme gecikti") deneme bitişi için yanlıştır; panel sayaçları, okul listesi süzgeci ve deneme e-postası taraması `trialing` + tarih türetmesine dayanır; kapısız yüzeyleri (§2.2–§2.4) yine kapatmaz |
| C — 86 işlevi açık metinle yeniden yazmak | Migration'a 86 işlevin tam gövdesi kopyalanır | ≈ 534 bin karakter kopya; her gövdenin son tanımı 258 migration dosyası arasından elle bulunur; kopyalama hatası riski yüksek, inceleme pratikte yapılamaz |

A seçeneği içinde üç uygulama kararı:

- **Var olan kapılar katalogdan, dinamik yeniden yazılır** (§5.2). Emsali `mfa_aal2_kapisi`
  migration'ıdır: katalog üzerinde `do` döngüsü + sigorta olarak pgTAP bekçisi.
- **Kapı yalın tarih karşılaştırması değil, tek bir yardımcı işlev çağırır** (§5.1). K-G105-3
  muafiyeti 86 kapıya ayrı ayrı yazılamaz; yardımcı işlev tanımı tek yerde tutar ve ileride bir
  ek süre kararı alınırsa değişiklik tek işlevde yapılır.
- **Doğrudan yazma tablolarda tetikleyiciyle, depolamada politikayla kapanır** (§5.3).
  Kısıtlayıcı politika INSERT'te hata verir ama UPDATE ve DELETE'te satırı sessizce süzer
  (deneme 2); arayüz bunu başarı sayar. Satır tetikleyicisi üç komutta da `abonelik_yok` fırlatır
  (deneme 3). `storage.objects` tablosunda tetikleyici kurulamaz (tablo depolama hizmetine
  aittir); orada mevcut emsal olan kısıtlayıcı politika kullanılır.

## 5. Tasarım

### 5.1 Yardımcı işlevler

Kuruluş sırası bağlayıcıdır: (1) `abonelik_donemi_gecerli` → (2) §5.2 yeniden yazım döngüsü →
(3) `abonelik_gecerli` → (4) §5.3 tetikleyici işlevi, tetikleyiciler ve politikalar.
`abonelik_gecerli`'nin gövdesi kapı biçimindedir; döngüden önce kurulursa döngü onu da seçer ve
dönem koşulunu ikinci kez ekler.

```sql
-- (1) Dönem geçerli mi: tarih geçmemişse true; geçmişse yalnız aal2 platform destek oturumunda true.
create or replace function public.abonelik_donemi_gecerli(p_org uuid, p_bitis timestamptz)
returns boolean
language sql stable security definer set search_path = public
as $$
  select case
    when p_bitis > now() then true
    else exists (
      select 1 from support_sessions ss
      where ss.admin_id = auth.uid() and ss.organization_id = p_org
        and ss.ended_at is null and ss.expires_at > now()
        and (select pr.is_platform_admin from profiles pr where pr.id = auth.uid())
        and coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2')
  end
$$;
revoke all on function public.abonelik_donemi_gecerli(uuid, timestamptz)
  from public, anon, authenticated, service_role;
```

Yalnız SECURITY DEFINER işlevlerin içinden çağrılır; bu yüzden hiçbir role EXECUTE verilmez
(CLAUDE.md "yalnız-DEFINER-içi yardımcı" dar duruşu). `case` bilinçlidir: tarih geçerliyken
destek sorgusu hiç çalışmaz. Hiçbir girdide NULL döndürmez (ölçüldü).

```sql
-- (3) Okulun aboneliği geçerli mi (doğrudan yazma bekçisi, depolama politikaları ve §5.4 kapıları için).
create or replace function public.abonelik_gecerli(p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(
    p_org in (select public.current_org_ids())
    and exists (
      select 1 from subscriptions s
      where s.organization_id = p_org
        and s.status in ('active','trialing') and public.abonelik_donemi_gecerli(s.organization_id, s.current_period_end)),
    false)
$$;
revoke all on function public.abonelik_gecerli(uuid) from public, anon, authenticated;
grant execute on function public.abonelik_gecerli(uuid) to authenticated, service_role;
```

Tetikleyici ve politika ifadesi ifadeyi çalıştıran rolün yetkisiyle değerlendirildiği için
`authenticated`'a EXECUTE verilir (`mfa_dogrulanmis_faktor_var` emsali). `current_org_ids()`
koşulu, işlevin başka bir okulun abonelik durumunu sorgulamak için kullanılmasını engeller (üye
olmayan için her zaman `false`); `current_org_ids()` aktif üyeliği olan okulları ve destek
oturumundaki okulu içerir, dokuz tablonun izin veren yazma politikaları da aynı üyeliğe dayanır.
`coalesce(…, false)` bilinçlidir: `p_org` boşsa `in` ifadesi NULL üretir ve PL/pgSQL'de `if not
<NULL>` dalı çalışmaz (kapı sessizce geçilirdi); işlev hiçbir girdide NULL döndürmez (Aşama 7
dersi: kapıda NULL fail-closed sarmalanır).

`service_role` ile (ya da kimliksiz `postgres` bağlamında) çağrıldığında `current_org_ids()` boş
döndüğü için işlev geçerli okulda da `false` verir (Koşu A denetiminde ölçüldü). Bu bilinçli ve
fail-closed'dur: `service_role` EXECUTE'u G40 varsayılan duruşudur, bugün tüketicisi yoktur;
§5.4'teki 11 işlev ve Edge Function'lar bu kapıyı yalnız kullanıcının kendi kimliğiyle çağırır
(§2.2 "Çağıran" sütunu). Servis rolüyle çağrılacak yeni bir işlev bu yardımcıyı kapı olarak
KULLANAMAZ; onun kapısı §5.2 biçimindeki durum + dönem koşuludur.

### 5.2 Var olan kapıların yeniden yazımı (84 işlev / 86 kapı)

Kural: durum koşulunun hemen ardına dönem koşulu gelir.

```
önce:  where s.organization_id = p_org and s.status in ('active', 'trialing')
sonra: where s.organization_id = p_org and s.status in ('active', 'trialing') and public.abonelik_donemi_gecerli(s.organization_id, s.current_period_end)
```

Takma adsız yazımda (`where organization_id = v_org and status in (…)`) kolonlar da takma adsız
yazılır; mevcut koşul aynı kolonu zaten takma adsız kullanıyor.

**İki işlev bilinçli olarak DIŞARIDA kalır** (durum kapıları olduğu gibi kalır, dönem koşulu
eklenmez); bekçi ikisini adıyla istisna olarak tanır:

- `admin_get_org_usage` — platform panelinin Kullanım sekmesine `plan_var` ve `cocuk_limit`
  üretir; süresi dolmuş okulda paketin ve öğrenci sınırının görünmeye devam etmesi istenir.
- `get_pending_counts` — yalnız sayar (STABLE); muaf yüzeyden çağrılan tek kapılı işlevdir.
  Dönem koşulu eklenirse süresi dolan okulun muaf sayfalarında bildirim zili dakikada bir hata
  alır, destek yanıtı sayacı kaybolur ve zilin hata davranışına dayanan askıya alınmış okul
  tespiti bozulur. "Okuma açık kalır" ilkesiyle de uyumludur. İptal edilmiş okulda bugünkü gibi
  `abonelik_yok` verir.

**Uygulama biçimi.** Migration katalogdaki tanımı okuyup yeniden kurar; yeniden yazımın tamamı
tek bir `do` ifadesidir (ifade ya tümüyle uygulanır ya hiç):

1. **Hesapla.** `pg_proc`'tan, `public` şemasında kapı desenini taşıyan, adı istisna listesinde
   olmayan ve gövdesinde `abonelik_donemi_gecerli(` geçmeyen işlevler seçilir. Her biri için
   `pg_get_functiondef(oid)` metnine tek `regexp_replace` uygulanarak yeni tanım bir geçici
   tabloya yazılır. Desen sözcük sınırıyla başlar (`\mstatus`): isteğe bağlı takma ad + `status` +
   `in ('active'|'trialing', 'active'|'trialing')`; yerine aynı metin + ` and
   public.abonelik_donemi_gecerli(<takma ad>organization_id, <takma ad>current_period_end)`.
   Bu adımda veritabanında hiçbir işlev değişmez.
2. **Doğrula (uygulamadan önce).** Seçilen işlev sayısı **84** ve kapı sayısı **86** değilse
   hata. Yeni tanımı eskisiyle aynı kalan işlev varsa hata. Her işlevde "yalnız ekleme" eşitliği
   aranır: yeni tanımdan eklenen metin çıkarılınca eski tanım birebir elde edilmelidir; değilse
   hata.
3. **Uygula ve karşılaştır.** Yeni tanımlar `execute` edilir. Her işlev için `pg_proc` satırının
   `prosrc` dışındaki tüm kolonları (sahiplik, erişim hakları, `security definer`, ayarlar,
   uçuculuk, paralellik, maliyet, varsayılan argümanlar, dönüş türü) ve açıklaması
   (`obj_description`) önce / sonra karşılaştırılır; fark varsa hata. Ardından dönem koşulsuz
   kapı kalan işlev kümesi tam olarak `{admin_get_org_usage, get_pending_counts}` değilse hata.
4. **Geri alma bloğu** (dosya başında `--` satırlarıyla) aynı döngünün tersidir: `\s+and\s+
   public\.abonelik_donemi_gecerli\([^()]*\)` deseni silinir. Blok, yardımcı işlevleri düşürmeden
   önce (yardımcıların kendisi hariç) gövdesinde `abonelik_gecerli(` ya da
   `abonelik_donemi_gecerli(` geçen işlev kalmadığını denetler; kalmışsa hata verir.

Ön koşullar (ölçüldü; plan aşamasında kabul ölçütü olur): kapı taşıyan 86 işlevin hiçbirinde
`current_period_end` adı geçmez; hiçbirinde `organization_id`, `current_period_end` ya da
`status` adlı parametre, OUT kolonu ya da yerel değişken yoktur; takma adsız kapı taşıyan 17
işlevde `#variable_conflict` yönergesi yoktur — ad çakışması doğamaz.

**Neden açık gövde yazılmıyor.** §4 C: 534 bin karakter. Dinamik yeniden yazımın bedeli, eski
migration dosyalarındaki gövdelerin kapı satırı bakımından artık güncel olmamasıdır. Bu bedel iki
şeyle karşılanır: (a) bekçi `139` (§6.1) — bir işlev ileride eski gövdeden kopyalanıp dönem
koşulsuz yeniden kurulursa veritabanı testleri kırmızı olur; (b) CLAUDE.md kuralı (§7).

### 5.3 Doğrudan yazma bekçisi (9 tablo) ve depolama politikaları (2 kova)

**Tablolar.** Tek tetikleyici işlevi ve dokuz tabloda birer satır tetikleyicisi:

```sql
create or replace function public.abonelik_yazma_bekci()
returns trigger
language plpgsql security invoker set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op in ('UPDATE', 'DELETE') and not public.abonelik_gecerli(old.organization_id) then
      raise exception 'abonelik_yok';
    end if;
    if tg_op in ('INSERT', 'UPDATE') and not public.abonelik_gecerli(new.organization_id) then
      raise exception 'abonelik_yok';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;
revoke all on function public.abonelik_yazma_bekci() from public, anon, authenticated, service_role;

create trigger abonelik_yazma_bekci
  before insert or update or delete on public.<tablo>
  for each row execute function public.abonelik_yazma_bekci();
```

Tablolar: `announcement_templates`, `announcements`, `attendance`, `class_teachers`, `classes`,
`daily_reports`, `events`, `locations`, `user_locations`. Tetikleyici adı sabittir (bekçi ada ve
tanıma dayanır).

- İşlev **SECURITY INVOKER**'dır ve `current_user`'a bakar: `current_user` ifadeyi çalıştıran
  roldür. Doğrudan istek ve SECURITY INVOKER işlevler (`save_attendance`, `save_daily_reports`)
  `authenticated` olarak çalışır ve bekçiden geçer. SECURITY DEFINER işlevler (sahibi `postgres`),
  `service_role` ve zamanlanmış işler bekçiyi atlar; onların kapısı §5.2, §5.4 ve §5.5'tir.
  Zincirleme silmeler ve sistem işleri de ifadeyi çalıştıran rol `postgres` olduğu için
  etkilenmez (deneme 3: `postgres` bağlamındaki güncelleme süresi dolmuş okulda bekçiye
  takılmadı).
- Okuma (SELECT) tetikleyiciden geçmez; açık kalır.
- Hata `abonelik_yok`'tur (P0001): INSERT, UPDATE ve DELETE'te aynı, açık hata. INSERT'te tetikleyici
  satır düzeyi güvenlik `with check` denetiminden önce çalışır; UPDATE ve DELETE'te ise
  `using` süzgeci önce uygulanır ve tetikleyici yalnız kullanıcının görebildiği satırlarda
  çalışır — okulun kendi kullanıcısı satırları gördüğü için açık hata alır, üye olmayan bir
  kullanıcının güncellemesi ise bugünkü gibi 0 satır etkiler (Koşu D denetiminde ölçüldü).

**Depolama** (`storage.objects`), üç kısıtlayıcı politika, iki kova:

```sql
create policy abonelik_kapisi_insert on storage.objects as restrictive for insert to authenticated
  with check (case when bucket_id in ('child-photos', 'report-photos')
                   then public.abonelik_gecerli(((storage.foldername(name))[1])::uuid)
                   else true end);
-- abonelik_kapisi_update: using + with check aynı ifade; abonelik_kapisi_delete: using aynı ifade.
```

`case` bilinçlidir: kimlik dönüşümü yalnız yolu okul kimliğiyle başlayan iki kovada yapılır.
Yükleme süresi dolan okulda 42501 ile reddedilir.

**Kilit.** Tetikleyici ve politika kurulumu tablo kilidi alır (politika `storage.objects`
üzerinde ACCESS EXCLUSIVE). Bu bölüm migration'ın sonunda yer alır ve `set lock_timeout = '5s'`
ile başlar: kilit alınamazsa migration düşer, veri değişmez (§8).

**Bilinçli istisnalar (açık kalır):** `organizations` (UPDATE), `org-logos` kovası ve `profiles`
(UPDATE). Bunlar ürün kullanımı değil kimlik bilgisidir. Bekçi iki tabloyu ve bir kovayı adlarıyla
istisna olarak tanır.

### 5.4 Kapısız 11 işleve kapı eklenmesi

§2.2'deki 11 işlevin her birine, **ilk** `role_can(… current_role(<okul>) …)` → `raise exception
'yetkisiz'` bloğunun hemen ardına tek blok eklenir:

```sql
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(<okul>) then
    raise exception 'abonelik_yok';
  end if;
```

`<okul>`, §2.2 tablosundaki ifadedir (aynı işlevin `current_role(…)` çağrısına verdiği ifade; o
noktada tanımlıdır ve hiçbir işlevde bu noktadan önce yazma yoktur — ölçüldü). Bazı işlevlerde
girdi doğrulaması `yetkisiz`'den önce gelir; kapı girdi doğrulamasının yerini değiştirmez. Bu 11
işlev **açık gövdeyle** yeniden kurulur (`create or replace`, toplam ≈ 42 bin karakter): burada
eklenen şey yeni bir bloktur, var olan bir satırın uzatılması değil; yeri işlevden işleve değişir
ve gözle incelenebilir boyuttadır (G91'in 26 işlevlik emsali). Her işlev için doğrulama: yeni
tanım, önceki tanıma yalnız bu bloğun eklenmiş hâlidir (başka satır farkı yok); `pg_proc`
nitelikleri aynıdır. Bu işlevlere özellik (`ozellik_yok`) kapısı eklenmez — bugün de yok ve G105
özellik kapsamını değiştirmez.

§2.2'deki açık kalan 35 işlev (31 + 4) ve iki INVOKER işlev bekçide adlarıyla, gerekçe
sütunuyla istisna listesine yazılır.

### 5.5 Edge Function'lar (10)

**Dokuz sorguya tarih süzgeci** eklenir; başka satır değişmez:

```ts
.in('status', ['active', 'trialing'])
.gt('current_period_end', new Date().toISOString())
```

Destek muafiyeti dokuzunda da zaten vardır (`abonelikKapisiAtlanirMi`); değişmez. Sorgular ortak
bir modüle TAŞINMAZ (kapsam dışı). Edge Function kendi saatini kullanır; veritabanı saatiyle
saniyeler düzeyindeki fark kabul edilir.

**`manage-payment-receipts`'e kapı eklenir** (diğer dokuzun kalıbı: rol çözümünden sonra
`!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(…))` → `abonelik_yok`; sorgu
tarih süzgeciyle): `request-upload` aksiyonunda imzalı yükleme adresi üretiminden ÖNCE, `delete`
aksiyonunda güncelleme ve dosya silmeden ÖNCE. `finalize` aksiyonu değişmez (kapısı SQL
işlevindedir).

**`lottery-report` açık kalır (bilinçli istisna).** Çekilmiş ya da onaylanmış bir kuranın
tutanağını yeniden üretir ve aynı dosyanın üzerine yazar; yeni kayıt oluşturmaz, erişimi satır
düzeyi güvenliğe dayanır. Niteliği okumadır: süresi dolan okul resmi kura tutanağını alabilmelidir.

### 5.6 İstemci

İşlevsel değişiklik yok. `routes/guards.tsx` I2 notu güncellenir: kapı artık bu yolların tek
uygulayıcısı değildir (yalnız yorum). `isExpired`, bildirim zili, muaf adres listesi, süre bitti
sayfası ve metinler DEĞİŞMEZ. Yeni arayüz metni yok.

### 5.7 Hata davranışı

| Yol | Süresi dolmuş / iptal okulda sonuç | Arayüzde |
|---|---|---|
| Kapılı SQL işlevi (§5.2, §5.4) | `abonelik_yok` (P0001) | Özellik kataloğundaki mevcut metin; eşlemesi olmayan çağıranlarda (`academic-year`, `communication`) genel hata metni |
| Doğrudan INSERT / UPDATE / DELETE (9 tablo), `save_attendance`, `save_daily_reports` | `abonelik_yok` (P0001) | hata bildirimi (katalogda eşleme varsa onun metni, yoksa genel hata metni) |
| Doğrudan dosya yükleme (2 kova) | 42501, yükleme reddedilir | genel hata metni |
| Kapılı Edge Function (10) | 402 `abonelik_yok` | mevcut metin |
| Kimliksiz ön kayıt formu | `acik: false` | "form kapalı" (iptal okulla aynı) |
| `get_pending_counts` | süresi dolmuşta çalışır; iptalde `abonelik_yok` (bugünkü gibi) | zil bugünkü gibi |
| Okuma | açık | — |

Bu hatalar yalnız arayüz kapısı atlandığında ya da süre tam çalışma sırasında dolduğunda görülür.
İkinci durum deneme okullarında olağandır (§2.1): kullanıcı kaydetmeye çalışır, açık bir hata
görür; bir sonraki sayfa geçişinde kapı okulu süre bitti sayfasına yollar (`isExpired` her
çizimde o anki saate göre hesaplanır).

## 6. Testler ve bekçiler

### 6.1 pgTAP — yeni dosya `139_g105_abonelik_suresi.sql`

**Yapı.** Üç işlev var; `abonelik_donemi_gecerli` ve `abonelik_gecerli` SECURITY DEFINER,
`abonelik_yazma_bekci` SECURITY INVOKER; üçünde `search_path=public`; erişim hakları §5.1 ve §5.3
ile birebir.

**Dinamik kapı bekçisi** (`133`'ün kalıbı; `pg_proc`'tan). Eşleşmeden önce yorumlar gövdeden
ayıklanır; desen sözcük sınırıyla başlar ve büyük / küçük harfe duyarsızdır; migration ile aynı
deseni kullanır.

- (a) `subscriptions` tablosunu anan her `public` işlevi — rolü ve uçuculuğu ne olursa olsun — ya
  durum kapısı taşır ya da adıyla istisna listesindedir (bugünkü 16 kapısız işlev + yardımcılar).
  Listede olmayan, aboneliği başka biçimde ölçen yeni bir işlev bu kuralı kırar.
- (b) Durum kapısı taşıyan işlev sayısı sabitlenir (86 + `abonelik_gecerli` = 87).
- (c) Her birinde "durum koşulu sayısı = hemen ardından `public.abonelik_donemi_gecerli(<takma
  ad>organization_id, <takma ad>current_period_end)` gelen durum koşulu sayısı" (argümanlar durum
  kolonunun takma adıyla eşleşmelidir); istisna yalnız `admin_get_org_usage` ve
  `get_pending_counts`. Dönemli kapı toplamı 87.

**Dinamik işlev bekçisi.** `authenticated` ya da `anon` rolünün çağırabildiği, tetikleyici
olmayan, adı `admin_` ile başlamayan her uçucu `public` işlevi şu üçünden birindedir: dönemli
durum kapısı taşır · yorum dışı gövdesinde `if not public.abonelik_gecerli(` … `raise exception
'abonelik_yok'` bloğu vardır · istisna listesindedir (35 + 2 = 37 ad, gerekçesiyle). Ek kural:
aynı rollerin çağırabildiği STABLE / IMMUTABLE işlevlerin hiçbiri yazmaz ve uçucu bir `public`
işlevi çağırmaz (bugün 0). Listede olmayan kapısız yeni bir işlev bekçiyi kırar — bilinçli fren.

**Dinamik yazma bekçisi.** `authenticated`, `anon` ya da PUBLIC için tablo düzeyinde
(`has_table_privilege`) ya da kolon düzeyinde (`has_any_column_privilege`) INSERT / UPDATE /
DELETE hakkı olan her `public` tablosu ya `abonelik_yazma_bekci` tetikleyicisini taşır
(etkin, satır düzeyi, BEFORE, üç komut, işlevi `public.abonelik_yazma_bekci`) ya da istisna
listesindedir (`organizations`, `profiles`). SECURITY INVOKER olup yazan işlevlerin yazdığı
tablolar bu kümenin alt kümesidir. Depolama için üç politika biçimiyle doğrulanır (kısıtlayıcı,
`authenticated`, komut, ifade) ve davranışla sınanır: süresi dolmuş okulun kurucusu her kovaya
yazmayı dener; yalnız `org-logos` kabul eder.

**Davranış** (fikstür: geçerli deneme okulu, süresi dolmuş deneme okulu [`trialing`], süresi
dolmuş ücretli okul [`active`], iptal okul):

- Seçilmiş kapılı işlevler — beş yazımın her birinden ve her okul-bulma biçiminden en az biri,
  iki çok kapılı işlev, `effective_feature`, `get_prereg_form`, `submit_prereg`, `service_role` ile
  çağrılan bir kura işlevi — geçerli okulda geçer, diğer üçünde reddeder. Bitiş ileri alınınca
  süresi dolmuş okul yeniden geçer.
- İki istisna: `admin_get_org_usage` süresi dolmuş okulda `plan_var: true` döndürür;
  `get_pending_counts` süresi dolmuş okulda çalışır, iptal okulda `abonelik_yok` verir.
- §5.4'teki 11 işlevin her biri süresi dolmuş ve iptal okulda `abonelik_yok` verir, geçerli okulda
  bu kapıdan geçer. Açık kalan dört azaltıcı işlem (`set_member_status`,
  `cancel_staff_invitation`, `unlink_guardian_child`, `soft_delete_child`) süresi dolmuş okulda
  çalışır.
- Destek muafiyeti: platform yetkilisi + açık destek oturumu + aal2 + süresi dolmuş okul → kapılı
  işlev geçer; aal1 ile reddeder; oturum bitirilince reddeder; iptal okulda oturum açıkken de
  reddeder; platform yetkilisi olmayan ya da başka okulda oturumu olan kişi muaf değildir. Sınır:
  destek oturumu + süresi dolmuş okul + `lottery_set_stage` / `lottery_draw` → `abonelik_yok`.
- Doğrudan yazma: süresi dolmuş okulun kurucusu dokuz tablonun her birinde, hakkı olan her
  komutta `abonelik_yok` alır; aynı tablolardan okuma açık; geçerli okulda yazmalar çalışır;
  `organizations` ve `profiles` UPDATE süresi dolmuş okulda çalışır; `save_attendance` ve
  `save_daily_reports` süresi dolmuş okulda `abonelik_yok` verir; aynı tabloya SECURITY DEFINER
  bağlamından yazma bekçiye takılmaz.
- Muaf alanlar: süresi dolmuş okulda `create_subscription_request`, `open_support_ticket`,
  `set_consent`, `soft_delete_guardian` ve `export_organization_pii` çalışır.
- Sızıntı ve NULL: okulun üyesi olmayan kullanıcı için `abonelik_gecerli(<başka okul>)` `false`;
  `abonelik_gecerli(null)` `false`.

### 6.2 Mevcut pgTAP dosyaları (yalnız fikstür; iddia, açıklama ve `plan()` değişmez)

Koşu A — doğrudan yazma bekçisi (deneme 3'te ölçüldü, 8 dosya): `03_operations.sql`,
`10_attendance.sql`, `11_daily_reports.sql`, `30_announcement_templates.sql`, `45_locations.sql`,
`46_lokasyon_izolasyon.sql`, `92_g43_guvenlik_cekirdegi.sql`, `110_g60b_operator_araclari.sql`.
Hepsinde neden aynı: fikstür okulunun geçerli abonelik satırı yok ve test o okulda doğrudan
yazıyor (ya da INVOKER işlevi çağırıyor). İlgili okullara geçerli bir abonelik satırı eklenir.

Koşu B — kapı eklenen 11 işlev (statik ölçüm, 4 dosya): `114_g67_organization_settings.sql`,
`115_g67_yil_devri.sql` (altı okul, iki ekleme yeri), `116_g68_veliler.sql`, `130_g88_taslak_paylasim_devir_borc.sql`.
Dördünde de fikstür okulunun abonelik satırı yok. Bu işlevleri çağıran diğer dosyalar (`08`,
`09`, `44`, `49`, `108`) geçerli abonelik satırlı okulda çağırıyor; etkilenmez. Kesin liste Koşu
B planında atılacak denemeyle doğrulanır.

Tarayıcı testleri etkilenmez: okullar okul kurulum akışıyla açılır (30 günlük deneme satırı).

### 6.3 vitest

**Edge Function envanter bekçisi** — yeni `apps/web/tests/ef-abonelik-kapisi.test.ts`.
`supabase/functions` altındaki her dizin (`_shared` hariç) üç sınıftan birinde, adıyla
kayıtlıdır; kayıtsız yeni bir Edge Function testi kırar:

- **Kendi kapısı (10):** dosyada abonelik sorgusu vardır ve `.in('status', ['active',
  'trialing'])` geçen her zincirde `.gt('current_period_end'` de geçer.
- **SQL kapısı (6):** çağırdığı her RPC adı ya kapılı kümededir ya da §2.2'deki açık kalan
  listede gerekçesiyle yer alır (liste testte sabittir).
- **Muaf (10):** gerekçesiyle sabit liste (§2.3 son satır).

İstemci testi eklenmez (istemci davranışı değişmiyor).

### 6.4 Tarayıcı testi (e2e) — yeni `abonelik-suresi.spec.ts`

Fikstür: testin kurduğu okula süre dolmadan bir sınıf ve bir çocuk eklenir; ardından bitiş tarihi
servis rolüyle geçmişe alınır (yeni yardımcı `abonelikBitisiAyarla`, `helpers/kurulum.ts`).

1. Kurucu oturum açar → süre bitti sayfası görünür.
2. Kurucunun kendi oturum jetonuyla doğrudan istekler — sunucu zorlamasının uçtan uca kanıtı:
   - kapılı işlev → `abonelik_yok`;
   - doğrudan `classes` eklemesi ve güncellemesi → `abonelik_yok`;
   - `children` okuması → 200 ve 1 satır;
   - Edge Function `manage-attendance-alerts` (`sign-letter-url`, rastgele uyarı kimliği) → 402
     `abonelik_yok`;
   - Edge Function `manage-payment-receipts` (`request-upload`) → 402 `abonelik_yok`.
3. Muaf sayfalar çalışır: Abonelik sayfasından talep gönderilir, Destek'te talep açılır, KVKK
   sayfası açılır. Ağ dinleyicisiyle `get_pending_counts` yanıtının başarılı olduğu görülür.
4. Bitiş ileri alınır, sayfa tam yüklemeyle açılır → pano görünür; 2. adımdaki istekler bu kez
   geçer (`manage-attendance-alerts` 404 `bulunamadi`, `manage-payment-receipts` 401 `yetkisiz` — kapı
   geçildi, kayıt yok / fatura görünmez; Koşu C denetiminde çalışma zamanında ölçüldü).

### 6.5 Kapı sırası

`db reset` → `test db` (tüm dosyalar) → edge runtime yeniden başlatılır → tüm e2e spec'leri;
vitest tam; `tsc`, `lint`, `build`, `deno check` (on Edge Function).

## 7. Belgeler ve kurallar

- `CLAUDE.md` "Kod": (a) abonelik kapısı yazan ya da kapılı bir işlevi yeniden kuran HER
  migration, durum koşulunun hemen ardına `and public.abonelik_donemi_gecerli(<takma
  ad>organization_id, <takma ad>current_period_end)` yazar; (b) okul kullanıcısının
  çağırabildiği yeni bir yazma işlevi ya kapı taşır ya da bekçideki istisna listesine
  gerekçesiyle yazılır; (c) `authenticated` rolüne doğrudan yazma hakkı açan migration aynı
  tabloya `abonelik_yazma_bekci` tetikleyicisini ekler ya da tabloyu istisna listesine yazar;
  (d) yeni Edge Function, envanter bekçisinde üç sınıftan birine kaydedilir. Zorlayıcı kapılar:
  pgTAP `139` ve `ef-abonelik-kapisi.test.ts`; sayımları ve `plan()` değeri değişen her işte
  güncellenir.
- `teknik-mimari.md`: §6.3 "AÇIK — G105" notu kuralın kendisiyle değişir; §6.2 G43 Y2
  maddesindeki "ürün kararı bekliyor" cümlesi K-G105-2'ye bağlanır; §7.1 `past_due` notu
  güncellenir (kapılar artık tarihe de bakar); §5.4 destek oturumu notuna SQL muafiyeti ve iki
  sınırı eklenir; §11.2 #22; §4.6'ya üç yeni işlevin erişim hakları; §19 satırı.
- Rapor `docs/audit/105-abonelik-suresi-sunucu-zorlamasi.md` (kapanışta, Fable).

## 8. Yayın ve geri alma

- Canlıya yalnız Actions ile gider (migration'lar + on Edge Function + istemcideki yorum).
  Yeniden yazım tek `do` ifadesidir; sayım ya da eşitlik tutmazsa hiçbir işlev değişmeden hata
  verir ve yayın kırmızı olur.
- **Kilit.** Tetikleyici ve politika kurulumu dokuz tabloda ve `storage.objects`'te kısa süreli
  tablo kilidi alır (`lock_timeout` 5 sn). Yayın düşük trafikli saatte yapılır (G38 emsali,
  `teknik-mimari.md` §5.4).
- **Yayın öncesi salt-okunur ölçüm (kullanıcı onayıyla):** canlı veritabanında kapı taşıyan
  işlev ve kapı sayısı (86 / 88 beklenir), §2.2'deki 48 işlevin listesi, açık abonelik satırı
  olmayan okul sayısı ve süresi dolmuş okulların listesi. Canlıya hiçbir şey yazılmaz.
- **Canlıdaki etki:** 2026-10-04 ölçümünde 3 okulun 2'sinin deneme süresi dolmuştu. Bu iki okul
  bugün ekranda zaten durduruluyor; yayından sonra sunucuda da durdurulur. Sürelerini uzatmak
  isterseniz yayından önce ya da sonra panelden uzatabilirsiniz; uzattığınız an erişim açılır.
- **Geri alma sırası:** Koşu C → Koşu B → Koşu A. PL/pgSQL gövdeleri bağımlılık kaydı tutmaz:
  Koşu A'nın yardımcıları, onları çağıran işlevler geri alınmadan düşürülürse o işlevler çalışma
  anında kırılır; bu yüzden Koşu A'nın geri alma bloğu çağıran kalmadığını denetler (§5.2 adım
  4). Koşu B'nin 11 işlevi için geri alma, önceki tanımın kaynak dosya:satır başvurusudur. Edge
  Function ve istemci için commit geri alınır. Veri değişikliği yoktur.

## 9. Riskler

| Risk | Olasılık | Karşılığı |
|---|---|---|
| Düzenli ifade bir kapıyı yanlış yere bağlar | düşük — 88 kapının tamamı `subscriptions` üzerinde `where` koşulu; beş yazım ve ad çakışması ölçüldü | üç deneme temiz; uygulamadan önce "yalnız ekleme" eşitliği; bekçi `139`; davranış testleri her yazımı kapsar |
| İleride bir işlev eski gövdeden kopyalanıp dönem koşulsuz kurulur | orta | bekçi `139` (c) kırmızı olur; CLAUDE.md kuralı |
| İleride abonelik başka bir biçimde ölçülür ya da kapısız yeni yazma yolu açılır | orta | bekçi `139` (a), işlev ve yazma bekçileri; Edge Function envanter bekçisi |
| 11 işlevin açık gövdesi kopyalanırken satır kayar | orta | her işlevde "yalnız kapı bloğu eklendi" doğrulaması; mevcut testler; yeni davranış testleri |
| Muaf bir akış yanlışlıkla kapanır | düşük — muaf yüzeylerin çağrı dökümü çıkarıldı (§2.5) | muaf alan testleri (§6.1) ve tarayıcı testi 3. adım |
| Deneme çalışma sırasında dolar | olağan (deneme bitişi kayıt saati + 30 gün) | sunucu açık hata verir; bir sonraki sayfa geçişinde süre bitti sayfası (§5.7) |
| Canlı şema yerelden farklıdır | düşük | sayım kilidi (yayın durur, veri değişmez); yayın öncesi ölçüm |
| Destek muafiyeti kötüye kullanılır | düşük | yalnız platform yetkilisi + aal2 + açık oturum; oturum süreli ve denetim izli; iptal okulda muafiyet yok; testler |
| Abonelik satırı olmayan okul doğrudan yazamaz | düşük — okul kurulum işlevleri deneme satırı açar | yayın öncesi ölçüm; test fikstürleri düzeltilir (§6.2) |
| Tetikleyici kurulumu kilit bekler | düşük | `lock_timeout` 5 sn; düşük trafik saati |
| Satır başına yardımcı işlev çağrısı yavaşlatır | çok düşük | önce `current_user` karşılaştırması; ardından tek dizin araması (`subscriptions_organization_id_idx`) |

## 10. Kapsam dışı ve bilinçli açık bırakılanlar

Kapsam dışı: okumanın kısıtlanması; ek süre (tolerans); `past_due` kuralı; dokuz Edge Function
sorgusunun ortak modüle taşınması; Edge Function katmanında iptal okul + destek oturumu
davranışının SQL ile hizalanması; eşlemesi olmayan çağıranlara `abonelik_yok` metni eklenmesi;
çevrim içi ödeme; süre dolunca veri silme ya da arşivleme; yeni arayüz metni.

Bilinçli açık bırakılan yazma yolları (süresi dolan okulda da çalışır):

- §2.2'deki 35 işlev ve §3'teki kimlik bilgisi yazmaları.
- `org-logos` kovası: herkese açık kova, dosya başına 2 MB, PNG / JPEG; dosya adı ve adet sınırı
  yok. Süresi dolan okul logo dosyası yüklemeye devam edebilir.
- `accept_invitation`: süre dolmadan gönderilmiş davet süresi dolan okulda kabul edilebilir (yeni
  üye yalnız okuyabilir). Bekleyen daveti iptal etme açık olduğu için okul bunu engelleyebilir.
- Yeni e-posta adresiyle yeni okul kurup yeni 30 günlük deneme almak. Bu G105'in konusu değildir
  (deneme tekrarını sınırlamak ayrı bir ürün kararıdır).
- `lottery-report`: kura tutanağının yeniden üretimi (§5.5).

## 11. Kullanıcı onayına sunulan altı nokta

Karar sorusunda "86 sunucu işlevi, 9 Edge Function ve 9 okul tablosu" denmişti. Ölçüm ve
bağımsız doğrulama şunları değiştirdi:

1. **Var olan kapılardan 84'ü değişir (86 değil).** İki işlev dışarıda kalır: platform
   panelinizin Kullanım sekmesini besleyen rapor işlevi (süresi dolmuş okulda paket bilgisi
   görünmeye devam etsin diye) ve üst çubuktaki bildirim sayacı (yalnız sayı okur; kapanırsa
   süresi dolan okulda destek yanıtı bildirimi kaybolurdu).
2. **Kapısı hiç olmayan 11 işleve kapı eklenir; 4 işlem açık kalır.** Kapı eklenenler: yıl devri
   (kaydet, uygula), okul ayarları, sözleşme maddeleri, şube dağıtımı paylaşımı, çocuk fotoğrafı,
   veli güncelleme, veli–çocuk eşleştirme, rol değiştirme, personel ve veli daveti yenileme. Açık
   kalanlar erişimi ya da veriyi azaltan işlemlerdir: üyeyi askıya alma, bekleyen daveti iptal
   etme, veli–çocuk bağını kaldırma, çocuk kaydını silme.
3. **Depolamada iki alan kapanır.** Çocuk fotoğrafları ve günlük rapor fotoğrafları arayüzden
   doğrudan yükleniyor; süresi dolan okul için bunlar da kapanır. Okul logosu açık kalır.
4. **Dekont yüklemeye kapı eklenir (10. Edge Function).** Velinin dekont yüklemek için aldığı
   yükleme adresi ve dekont silme bugün abonelik kontrolünden geçmiyordu.
5. **Destek muafiyetinin bir sınırı var.** Süresi dolmuş okulda destek oturumuyla kura aşaması
   ilerletilemez ve çekiliş yapılamaz; önce süreyi uzatmanız gerekir. Diğer destek işlemleri
   bugünkü gibi çalışır.
6. **Kura tutanağı üretimi açık kalır.** Süresi dolan okul, çekilmiş kuranın resmi tutanağını
   yeniden üretip indirebilir (okuma niteliğinde).

## 12. Uygulama dilimleri (plan aşamasında kesinleşir)

- **Koşu A — veritabanı, var olan yüzey:** üç işlev, 84 işlevin yeniden yazımı, tetikleyiciler ve
  depolama politikaları (§5.1–§5.3); pgTAP `139`'un yapı, kapı, yazma, destek ve doğrudan yazma
  bölümleri; sekiz fikstür dosyası (§6.2); `CLAUDE.md`.
- **Koşu B — veritabanı, kapısız 11 işlev:** §5.4; `139`'un işlev bekçisi ve 11 işlevin davranış
  testleri; dört fikstür dosyası (§6.2).
- **Koşu C — Edge Function, tarayıcı testi, belgeler:** §5.5, §5.6 (yorum), §6.3, §6.4, §7.

Koşular sırayla yürür; biri kabul edilmeden sonraki başlamaz.
