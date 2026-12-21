# G34 — Rol Sistemi Denetimi (çalışma prensipleri, hiyerarşi, çakışma/çift başlılık)

- **Tarih:** 2026-08-24
- **Yöntem:** 22 ajanlı denetim — 6 paralel harita ajanı (doküman, DB izin matrisi,
  RLS taraması, RPC/Edge Function kapıları, frontend guard'ları, rol-benzeri yapılar)
  → konsolide analiz → yüksek/orta bulguların tamamı ayrı çürütme ajanlarıyla doğrulandı.
- **Kapsam:** 5 auth rolü (`owner`, `admin`, `teacher`, `parent`, `accounting`) +
  `platform_admin` bayrağı + rol-benzeri yapılar (personel pozisyonu, şoför, vasi,
  kişiler, Supabase taşıma rolleri).
- **Sonuç (özet):** **Silinmesi gereken rol YOK.** Çift başlılık rollerde değil,
  yetki matrisinin ÜÇ ayrı yerde elle kopyalanmasında ve tek tek kapı kaymalarında.
  15 doğrulanmış bulgu (3 yüksek, 12 orta) + 7 düşük not aşağıda (§4 sayımı;
  final inceleme M2 ile düzeltildi).

## 1. Rol × görev matrisi (doğrulanmış)

### owner — Kurucu / Müdür
Kiracı katmanının tepesi: SQL `role_can` matrisindeki 31 anahtarın **tamamından**
geçer (`20260816100000_g24_uyari_sema.sql:283-313`). Tek davetsiz rol (self-signup +
onboarding); her okulda en az 1 olmak zorunda ve son owner silinemez/düşürülemez.
**Yalnız-owner yetkiler:**
- `org.subscription` — abonelik ekranı/yönetimi (`permissions.ts:8`)
- `org.privacy` — KVKK yüzeyinin tamamı: `save_legal_text`, `save_retention_policy`,
  `get_audit_entries`, erişim-logu saklama/purge, `purge_departed_children`
  **[DÜZELTME 2026-08-24 C1 incelemesi: son iki kalem (erişim-logu saklama/purge
  `purge_audit_log` + `purge_departed_children`) owner-only DEĞİL — ikisi de
  `pg_cron`ın çağırdığı cron fonksiyonu, `EXECUTE` `authenticated`'dan (owner DAHİL)
  tamamen `revoke` edilmiş, yalnız `service_role`'e açık
  (`20260820110000_g26_saklama_imha.sql:220-223`,
  `20260822130000_g26_erisim_log_saklama.sql:335-338`) — hiçbir kullanıcı rolüne hiç
  açık olmadılar; `org.privacy` yalnız `save_legal_text`/`save_retention_policy`/
  `get_retention_summary`/`get_audit_entries` için geçerlidir.]**
- `request_subscription_upgrade` — literal `owner` kapısı (`20260804120000:40`)
  **[G34 D1 ile matrise bağlandı — `role_can(...,'org.subscription')`,
  `20260827140000`]**
- Owner rolü atama — owner'ı yalnız owner yapar; admin owner üyesine dokunamaz
  (`20260808130000_merkez_rpc_uyelik.sql:229-245,283-295`)
- Kampüs: org'un TÜM lokasyonlarını atamasız görür (`20260811100000:175`)

### admin — Müdür Yardımcısı / Sekreter
Owner'ın operasyonel aynası: 31 anahtarın 29'unda owner ile özdeş; yalnız
`org.subscription` ve `org.privacy` dışında. Kısıtları matris-DIŞI: lokasyon
görünürlüğü atamayla sınırlı, owner üyesine dokunamaz. **Admin'e özel yetki sıfır**
(tek fark dashboard içerik seçimi — `dashboard.tsx:253,272-277`). İzin-küme açısından
owner'ın has alt kümesi; ama davet akışının bel kemiği (owner davet edilemez).

### teacher — Öğretmen
9 matris anahtarı + her policy/RPC'de kendi-sınıfı daraltması
(`current_teacher_class_ids` — `20260727221226:109-114`). Hiyerarşik alt kademe değil
**"yazar rolü"**: bazı yazma yolları YALNIZ teacher'a açık, owner/admin bile giremez:
- `log_medication` (ilaç kaydı — `20260805190000:111`, belgeli TASARIM KARARI 3)
- `save/publish_development_report` (`20260812140000:1081,1166`)
- `send_message` personel dalı (owner/admin okur ama gönderemez — `20260805104000:32`)
- ai-assistant `development-report` aksiyonu
Finans, kura, AI-chat, ayar/yönetim yüzeylerine tamamen kapalı.

### accounting — Muhasebe
Dar finans dikeyi: yalnız 4 anahtar (`fees.manage`, `expense.manage`, `reminders.use`,
`children.finance`) — 4'ü de owner/admin'de de var; `org.admin`/`org.staff` genel
kapılarından BİLİNÇLİ dışlanır (`20260808160000:5`). Değeri yetki fazlası değil
**erişim azlığı** (KVKK en-az-yetki): çocuk verisine doğrudan SELECT yok, yalnız
`accounting_children_list` dar RPC'si.

### parent — Veli
DB yetki katmanında büyük ölçüde SANAL: tek matris anahtarı `child.view` SQL'de hiç
çağrılmıyor; tüm erişim rol kapısıyla değil **velilik bağıyla** (`current_guardian_
child_ids`, policy'ler rol sormaz — `20260805102000:39-52`). Ayrı portal ağacında
yaşar, lokasyon filtresinden muaf ("veli kilidi"). Doc'un aksine 8 parent-only yazma
yolu canlı: mazeret, dekont, rıza, KVKK talebi, mesaj, bülten-okundu, kişi önerisi,
davet kabulü (bkz. F11).

### platform_admin — ürün sahibi BAYRAĞI (rol değil)
Kiracı dikeyinin tamamen dışında/üstünde: `organization_members.role` CHECK'inde yok,
`role_can`'da yok, hiçbir RLS policy'sinde geçmez. Tek yetki yolu 5 cross-tenant
DEFINER RPC + `platform-admin` EF çift-katman bayrak kontrolü + `/admin/organizations`
rotası (fail-closed guard). Bayrak değişimi trigger'la servis rollerine kilitli.

## 2. Hiyerarşi

```
PLATFORM:  platform_admin (bayrak — kiracı matrisinin dışında)
KİRACI:    owner ⊃ admin ⊃ { teacher ⊥ accounting } > parent
```
- teacher ile accounting kardeş uzman kollar; izin kümeleri KESİŞMEZ (pedagojik/mali).
- parent fiilen hiyerarşi dışı: guardian-bağıyla yetkilenir, ayrı portalda yaşar.
- Zincir katı değil: "yazar rolü" tersinmeleri var (ilaç/gelişim raporu/mesaj yalnız
  teacher — owner/admin reddedilir). Büyük ölçüde belgeli bilinçli tasarım (F7).
- Mekanizma ÜÇ elle-senkron ayna: frontend `PERMISSIONS` (32 anahtar) + DB `role_can`
  (31 anahtar) + EF `ROL_KUMELERI` (`_shared/roller.ts`).
- `anon/authenticated/service_role` = DB taşıma katmanı, uygulama rolü değil.
  Personel pozisyonu / şoför / vasi / kişiler = rol değil VERİ kayıtları.

## 3. Silme/birleştirme değerlendirmesi — SONUÇ: rol silinmez

| Aday | Karar | Gerekçe |
|---|---|---|
| admin → owner'a birleştir | **RED** | Birleştirme abonelik + KVKK yetkisini her yöneticiye açar (en-az-yetki ihlali); owner davet edilemez, admin davet akışının temeli (`STAFF_ROLES`); son_owner korumaları ve lokasyon daraltması anlamsızlaşır; canlı kiracılarda admin üyeler var. |
| accounting'i kaldır | **RED** | Varlık nedeni erişim AZLIĞI (KVKK); kaldırılırsa muhasebeciye admin vermek gerekir = amacın tersi. |
| parent'ı guardian-bağına indirge | **RED** | DB'de zaten sanal ama CHECK'ler, davet RPC'si, yönlendirme ve mevcut veli üyelikleri role bağlı; sıfır kazanca geniş migration + auth regresyonu riski. |
| teacher / owner | aday bile değil | Ayrık özel yetkiler + zorunlu personalar. |

Doğrulama notu (F19-KISMEN): "has alt küme" testine yalnız admin değil accounting de
takılır — ama her ikisinin varlık gerekçesi yetki kümesi değil süreç/KVKK'dır.

**Gerçek sadeleşme adayları (rol değil):**
1. 3 ölü anahtar (`child.view`, `assistant.use`, `attendance.history`) hiçbir
   policy/RPC'de çağrılmıyor (F8) — `org.subscription` G34 D1 ile matrise bağlandı
   (`20260827140000`).
2. `service_routes.driver_staff_id` eski şoför köprüsü — çift temsili besliyor (F16).
   **→ G34 D3 ile SÖKÜLDÜ.**
3. `StaffRole` kavram çakışması — auth davet rolleri vs personel pozisyonu (F15).
   **→ açık (bilinçli erteleme).**

## 4. Doğrulanmış bulgular

Her bulgu bağımsız çürütme ajanından geçti. Etiket: DOĞRU / KISMEN.

### Yüksek

- **F1 (çift başlılık, DOĞRU):** Yetki matrisi ÜÇ yerde elle senkron
  (`permissions.ts` + SQL `role_can` + EF `roller.ts`); SQL gövdesi 5 migration'da
  tam kopyalanarak evrilmiş. Bekçi testi yalnız ilk iki ayna için var —
  **EF aynası (`roller.ts`) bekçisiz**, sessiz sapmaya açık.
  Öneri: `roller.ts` için bekçi testi (permissions-bekci kalıbı).
- **F2 (tutarsızlık, DOĞRU):** accounting'in hatırlatma akışı yarım —
  `reminders.use` ile ekranı açar ve `communication_logs`'u OKUR, ama
  `log_communication` yazma RPC'sinin kapısı `org.staff` olduğundan kaydı ÜRETEMEZ
  (`20260812120000:1316`). Kopyala/yazdır anında toast hatası, log hiç yazılmaz.
  Öneri: kapıyı "org.staff VEYA reminders.use" yap (K-B1 `record_payment` emsali).
- **F4 (çift başlılık, DOĞRU):** `RequireStaff` yalnız parent'ı eler; accounting'in
  personel sayfalarından dışlanması **10 ayrı sayfada elle tekrarlanan**
  `role==='accounting'` kontrolüyle — yeni sayfa kontrolü unutursa accounting sessizce
  girer (sızıntı UI seviyesinde; veri RLS'te korunur). `/reports/:childId/:date`
  sayfa-seviyesi kapısız (belgeli bilinçli karar ama accounting'i kapsamıyor).
  Öneri: rota katmanına tek guard (RequireNotAccounting benzeri).

### Orta

- **F3 (DOĞRU):** accounting `/fees`'i açar ve `record_payment` K-B1 ile ona açıldı,
  ama `generate_invoices` + `cancel_invoice` hâlâ `org.admin` kapılı — butonları görür,
  RPC "yetkisiz" fırlatır. Karar gerekli: bilinçliyse UI'da gizle, değilse
  `fees.manage`'e aç.
- **F5 (DOĞRU):** Doc-kod sapması — §5.1 admin'i "abonelik + owner silme hariç her
  şey" tanımlar; fiilen owner-only ≥6 ek kapı var (org.privacy RPC'leri, kampüs
  görünürlüğü, üyelik hiyerarşi kuralları). Owner-only tam listesi hiçbir yerde yok.
  Öneri: §5.1'e "owner-only tam listesi" alt bölümü.
- **F6 (DOĞRU):** KVKK yüzeyinde DB kapısı UI'dan geniş: nav owner-only ama
  `resolve_kvkk_request` owner+admin; `get_audit_entries` owner'a daraltıldı ama
  admin'in `audit_log_select` SELECT hakkı duruyor (audit tarafı belgeli D4 kararı).
  Öneri: her ikisini §5.1'e "bilinçli istisna" olarak işle.
- **F7 (KISMEN):** "Yazar rolü" tersinmeleri (ilaç/gelişim/mesaj yalnız teacher)
  bilinçli ve büyük ölçüde belgeli — çelişki değil; ama §5.2 matris bölümünde
  listelenmiyor. Öneri: sapan RPC listesini §5.2'ye yaz.
- **F8 (DOĞRU):** 4 ölü matris anahtarı (bkz. §3); `request_subscription_upgrade`
  matristeki `org.subscription` yerine literal `owner` kullanıyor. Yetki boşluğu YOK
  (başka mekanizmalar koruyor) — ölü olan anahtarlar. Öneri: literal'i matrise bağla,
  3 anahtarı "yalnız-UI" istisna listesine al.
- **F9 (DOĞRU):** SQL-TS tek küme farkı: `summaries.view` TS'te var, SQL'de yok
  (31/32). Bekçide belgeli; yalnız `role_can.sql` başlık beyanı bayat.
- **F11 (DOĞRU):** §5.1 parent satırı bayat: "yazma yetkisi yok, portal v1.1" diyor;
  portal 10 alt-rotayla canlı + 8 yazma yolu var. Doc düzeltmesi (tek doğru kaynak
  kuralı gereği öncelikli).
- **F12 (KISMEN):** Davet yüzeyi çok kaynaklı: `invitations_role_check` 5 rol,
  RPC beyaz listesi 3, `STAFF_ROLES` 3. Gerçek fazlalık tek değer: `owner` hiçbir
  akışta davet yazılmaz (parent ayrı akışta yazılır). Doc davet rollerini listeliyor;
  eksik olan kapının YERİ notu. Öneri: CHECK'i `admin/teacher/accounting/parent`'a
  daralt ya da doc notu.
- **F13 (DOĞRU):** `manage-payment-receipts` delete'te rol ayrımı yok — dekont
  satırını gören HERHANGİ personel (accounting dahil) velinin "bekliyor" dekontunu
  silebilir; belgelenmemiş. Öneri: "yükleyen veli VEYA adminler" kuralı
  (manage-media emsali) ya da davranışı belgele.
- **F15 (DOĞRU):** Personel çift temsil: aynı öğretmen hem `organization_members
  role='teacher'` hem `staff_members role='ogretmen'`; köprü tek yönlü, geri senkron
  yok (üyelik pasifleşse staff kaydı kalır); köprü guard'ı accounting'i gerekçesiz
  dışlar; üyelik-rolü ↔ pozisyon-slug tutarlılık kontrolü yok. TS tip adları ayrık —
  çakışma kavram/kolon düzeyinde ("role" kolonu iki tabloda iki anlam).
- **F16 (DOĞRU):** Şoför çift temsil: hem `staff_members role='servis'` hem `drivers`
  satırı; `service_routes` İKİ köprü taşır (`driver_staff_id` + `driver_id`), rol
  değişiminde eski köprü NULL'lanmaz; kalıcı senkron yok. Şoför aktör değil veri
  öznesi (`drivers`'ta user_id yok, giriş imkânsız). Öneri: eski köprü söküm planı.
- **F19 (KISMEN):** admin izin-küme açısından owner'ın has alt kümesi (29/31 özdeş,
  özel yetki sıfır) — accounting de has alt küme. SİLME/BİRLEŞTİRME ÖNERİLMEZ
  (bkz. §3); yapılacak tek şey F5 owner-only listesini belgelemek.

### Düşük (çürütme turundan geçmedi — güven daha düşük)

- **F10:** 3 dosyada bayat yorum kod ile çelişiyor (`permissions.ts` expense/reminders
  "owner/admin ikili" der ama accounting içerir; `ai-assistant/index.ts:64`;
  `roller.ts:3-5` "kablolama YOK" der ama var).
- **F14:** `lottery-report` başlığı "owner onaylar" alıntılar ama kapı RLS'te
  owner/admin — admin de tutanak üretebilir.
- **F17:** Vasi auth'ta parent'tan ayırt edilemez (bilinçli model: vasi=ilişki türü);
  tuzaklar: `guardians` tablosu VELİ demek (ters çeviri), `child_contacts.relationship`
  serbest metin.
- **F18:** `platform_admin` §5.1'de rol gibi sunuluyor; CLAUDE.md 4 rol sayıyor
  (owner/admin ayrımı ve platform_admin yok); `organization_members.role` kolon yorumu
  4 rol (accounting eksik).
- **F20:** parent DB'de sanal (bkz. §1) — silme önerilmez, yalnız doc netleştirmesi.
- **F21:** SettingsTabs sekmeleri `org.settings` ile kapılı ama özellik anahtarları
  `bulletin.write`/`attendance.alerts`; nav ağaçlarında izin süzgeci yalnız yönetici
  ağacında.
- **F22:** Merkezileşme sonrası literal geri dönüşler: G23 bülten policy'leri
  `in('owner','admin')` literal; `*_teacher_select` policy'leri literal `='teacher'`;
  `/subscription-expired` doc satırı bayat.

## 5. Önerilen iş paketleri (kullanıcı onayı bekliyor)

| Paket | İçerik | Nitelik |
|---|---|---|
| A — Davranış düzeltmeleri | F2 (log_communication kapısı), F3 (fatura üret/iptal kararı), F13 (dekont delete kuralı) | Migration/EF, küçük |
| B — Bekçi + guard sertleştirme | F1 (roller.ts bekçi testi), F4 (accounting rota guard'ı), F22 (yeni policy'de role_can pgTAP bekçisi) | Test/frontend |
| C — Doküman senkronu | F5 (owner-only listesi), F7 (yazar-rolü listesi §5.2), F11 (parent satırı), F6/F12 (bilinçli istisna notları), F18 (platform_admin sunumu + CLAUDE.md 5+1) | Yalnız doc, davranış sıfır |
| D — Sadeleşme | F8 (ölü anahtarlar + literal→matris), F15/F16 (çift temsil: köprü guard'ı + driver_staff_id söküm planı), F10/F14 (bayat yorumlar) | Karma, ayrı planlanmalı |

Rol silme işlemi YOK — 5 rol + 1 bayrak yerinde kalır (bkz. §3 gerekçeler).

## 6. Uygulama kapanışı (G34, 2026-08-24)

Paket A-D (§5) uygulandı, dev'de commit'lendi (`ac67ddb..f39d11a`, Faz A-D 18
commit) + bu kapanış commit'i (`1f49cab`) + kapanış-sonrası düzeltme commit'i
(`5384e34`, D4 fix) — pinlenmiş aralık: **`ac67ddb..5384e34` aralığı (20
commit); kapanış-sonrası düzeltme commit'leri bu sayının dışındadır** (git log
ile doğrulandı, final inceleme M2). Rol silme YOK; yetki matrisinin rol
KÜMELERİ DEĞİŞMEDİ (global kısıt) — yalnız matris-dışı kapı kaymaları
düzeltildi + doküman senkronu + yeni bekçiler.

### 6.1 Bulgu → commit eşlemesi

| Bulgu | Konu | Görev | Commit(ler) | Migration |
|---|---|---|---|---|
| F2 | `log_communication` kapısı → `org.staff` VEYA `reminders.use` | A1 | `fc8b6d2` | `20260827100000` |
| F3 (K-G34-1) | `generate_invoices`/`cancel_invoice` → `fees.manage`. RPC kapısı açıldı; muhasebe için ARAYÜZ yolu hâlâ kapalı (sınıf/çocuk kaynağı children_select dışı) — ayrı takip kartı. | A2 | `09fd08c` + `f5386e7` (fikstür notu düzeltmesi) | `20260827110000` |
| F13 (K-G34-2) | dekont silme = yükleyen veli VEYA owner/admin (EF) | A3 | `db3ac7d` | — (EF, migration yok) |
| F12 (K-G34-3) | `invitations_role_check` owner'ı dışlar | A4 | `ac2485e` + `d755178` (fikstür kota temizliği) | `20260827120000` |
| F1 | EF rol aynası bekçisi (`roller-bekci.test.ts`) | B1 | `9050ec4` | — (vitest) |
| F4 | Muhasebe dışlama tek merkezi `RequireNotAccounting` guard'ına indirgendi (9 kalan elle kontrol / 36 rota sarmalandı) | B2 | `97e3cd2` | — (frontend) |
| F22 | Consent RPC matrise bağlandı + literal-policy pgTAP bekçisi (donmuş sayı 5→22 = 5 owner/admin + 17 teacher) | B3 | `cdcc63e` + `d251bfd` (teacher ailesi eklendi) | `20260827130000` |
| F5, F6, F7, F11, F12 (doc), F18 | teknik-mimari §5 senkronu + owner-only tam liste (§5.1.1) + §19 karar satırları | C1 | `dbdb7a9` + `fe6bf6c` (owner-only/cron ayrımı + Faz A gerçekleri düzeltmesi) | — (doc) |
| F19 | C1 ile birlikte kapandı (F5 owner-only listesi §5.1.1 F19'un tek gereğini de karşıladı) | C1 | `dbdb7a9` + `fe6bf6c` | — (doc) |
| F18 (CLAUDE.md), F10, F14 | CLAUDE.md 5+1 rol gerçeği + bayat yorumlar | C2 | `0a4bbdb` + `ffd1177` (gerekçe yarıları düzeltmesi) | — (doc) |
| F8 | `request_subscription_upgrade` matrise bağlandı (`org.subscription`); ölü anahtar sayısı 4→3 | D1 | `f2ad86b` | `20260827140000` |
| F15 | Personel köprü guard'ına accounting eklendi | D2 | `2151b7d` | `20260827150000` |
| F16 | `service_routes.driver_staff_id` eski köprüsü tamamen SÖKÜLDÜ (kolon silindi) | D3 | `b058b58` + `f39d11a` (absent-key audit kilidi + teknik-mimari §7.2d/§19/§9.7 düzeltmesi) | `20260827160000` |
| §3 madde 1-3 (kapanış notları), guzergah-formu.tsx "4 alan"→"5 alan", teknik-mimari §9.7 şoför guard revizyonu, `39_service_routes.sql` "33/36/43"→"39:33 + 56_driver_rota:36/43" | kapanış doc/yorum senkronu | D4 | (D4) | — (doc/yorum) |

Brief listesindeki 16 etiket (F2/F3/F13/F12/F1/F4/F22/F5/F7/F11/F18/F10/F14/F8/
F15/F16) kod/doc değişikliğiyle kapandı (bu, §4'ün başlığındaki "16 doğrulanmış
bulgu" kümesinden AYRI bir sayaçtır — brief madde-listesi); F6 doküman içinde
"bilinçli istisna" olarak işlendi, F19 C1 ile birlikte kapandı (bkz. §6.2 ve
yukarıdaki F19 satırı).

### 6.2 Bilinçli açık kalanlar

| Bulgu/kalem | Durum | Gerekçe |
|---|---|---|
| F6 | Bilinçli istisna olarak belgelendi (C1, `dbdb7a9`/`fe6bf6c`) | KVKK yüzeyinde DB kapısı UI'dan geniş (`resolve_kvkk_request` owner+admin, `audit_log_select` admin SELECT'i duruyor) — davranış DEĞİŞMEDİ, yalnız §5.1'e "bilinçli istisna" notu eklendi. |
| F9 | Açık — bekçide belgeli | SQL-TS tek küme farkı (`summaries.view` TS'te var, SQL'de yok, 31/32); mevcut bekçi testi farkı zaten belgeliyor, ayrı davranış değişikliği gerektirmiyor; `role_can.sql` başlık beyanı bayat — açık doc kalemi olarak kalır. |
| F17 | Bilinçli erteleme | Vasi auth'ta parent'tan ayırt edilemez — bilinçli model (vasi=ilişki türü); düşük güven, çürütme turundan geçmedi. |
| F20 | Bilinçli erteleme | parent DB'de sanal (bkz. §1) — silme önerilmez, yalnız §1'de zaten netleştirilmiş. |
| F21 | Bilinçli erteleme | SettingsTabs sekme kapısı (`org.settings`) ile özellik anahtarları (`bulletin.write`/`attendance.alerts`) arasındaki nav-ağacı tutarsızlığı; düşük güven, ayrı iş. |
| §3 madde 3 (StaffRole kavram çakışması, F15'in kök nedeni) | Açık — bilinçli erteleme | Auth davet rolleri vs personel pozisyonu kavram çakışması; D2 yalnız köprü guard'ını düzeltti, kavram ayrımı ayrı bir iş. |
| Takip kartı (A3 incelemesinden) | Açık — ayrı iş kartı gerekli | Çoklu-vasi "ölü Sil butonu" (`dekont-yukle.tsx`): co-guardian bekleyen bir dekontta UI'da `submitted_by` kontrolü olmadığı için yetkisiz toast alıyor (gerçek yetki EF'te korunuyor — `manage-payment-receipts/index.ts:354-357`, `isOwnerOrAdmin \|\| isUploader`; `payment_receipts`'te silme için RLS yazma policy'si YOK, soft-delete service role ile yapılır), yalnız UX. |
| Muhasebe fatura üretimi arayüz yolu | Açık — ayrı takip kartı gerekli | `GenerateInvoicesDialog` muhasebe roster'ına (`useMuhasebeOgrencileri` / `accounting_children_list` kalıbı, emsal `fetchOverdueReminders`) bağlanmalı: RPC kapısı (F3/K-G34-1) `fees.manage`'e açıldı ama dialog'un çocuk sorgusu seçili sınıf + doğrudan `children` tablosunu okuyor (`fetchChildrenPage`), `fees/index.tsx:115` de `classesQuery`'yi accounting için devre dışı bırakıyor — accounting'in RLS'te `children`/`classes` SELECT'i yok, dolayısıyla arayüzden fatura üretemiyor. |
| M5 gözlemi | Bilinçli açık | `generate_invoices`'ta lokasyon kapısı yok, `cancel_invoice`'ta var — owner/admin'de de var olan asimetri, bilinçli açık. |

### 6.3 Yeni bekçiler (bu G34 serisinde eklendi)

- **`apps/web/tests/shared/roller-bekci.test.ts`** (F1, B1) — EF `roller.ts`
  (`ROL_KUMELERI`) kümelerini `PERMISSIONS['org.admin']`/`['org.staff']`/
  `['fees.manage']` ile birebir kilitler; üç ayna artık ikisi (frontend+SQL)
  değil TÜMÜ test altında.
- **`86_g34_roller.sql` literal-policy bekçisi** (F22, B3) — `role_can` merkezinden
  geçmeyen (literal `'owner'/'admin'/'teacher'` içeren) RLS policy sayısını sayar;
  donmuş sayı **22** (5 owner/admin ailesi + 17 teacher ailesi), sapma kırmızı çıkar.
- **`apps/web/tests/routes/guards.test.tsx`** (F4, B2) — `RequireNotAccounting`
  guard'ının merkezi davranışını kilitler (accounting `/` yönlendirmesi alır,
  diğer roller etkilenmez).
- **`39_service_routes.sql` absent-key audit kilidi** (F16, D3 fix `f39d11a`) —
  `driverId` anahtarı HİÇ gönderilmediğinde audit diff'te `driver_id` anahtarının
  da bulunmadığını doğrular (regresyon kilidi I1); bu satır olmadan söküm sonrası
  hiçbir test bu dalı kanıtlamıyordu.

### 6.4 Tam doğrulama paketi (2026-08-24)

Dördü de yeşil, beklenen sayılarla BİREBİR uyuştu:

1. **`npx supabase test db`** — `Files=86, Tests=3769` → `Result: PASS`
   (86. dosya `86_g34_roller.sql` dahil; `veli_portali.sql` de pakette).
2. **`npm run test`** (apps/web, vitest) — `Test Files 222 passed (222)`,
   `Tests 3998 passed (3998)`.
3. **`npm run lint`** (apps/web, eslint . + eslint ../../packages/shared) —
   temiz, sıfır hata/uyarı çıktısı.
4. **`npm run build`** (apps/web, `tsc --noEmit && vite build`) — tip hatası YOK,
   build başarılı (`✓ built in 617ms`); bundle-boyutu uyarısı (>500 kB chunk,
   `exceljs`/`analytics`/`index`) ÖNCEDEN VAR olan bilinen durum, bu görevin
   kapsamında DEĞİŞMEDİ, build'i KIRMAMIYOR.

G34 rol sistemi denetim serisi (Faz A-D 18 commit + bu kapanış commit'i
`1f49cab`) bu doğrulamayla KAPANDI.
