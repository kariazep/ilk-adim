# G43 — Platform Yöneticisi (Süper Admin) Paneli Kapsamlı UI/UX, Multi-Tenant SaaS ve Sistem Denetimi

**Tarih:** 2026-09-01 · **Durum:** Analiz tamamlandı, refactoring başlangıcı kullanıcı onayı bekliyor.

## 0. Yöntem

Üç fazlı çok ajanlı denetim (21 ajan, ~2,9M token, 518 araç çağrısı):

1. **Keşif (3 ajan):** UI yüzeyi (26 madde), backend yüzeyi (38 madde), doküman/ürün kararları (50 madde).
2. **Analiz (6 boyut):** tenant/lisans · dashboard/gözlemlenebilirlik · güvenlik/impersonation · entegrasyon/toplu işlem · menü matrisi · kod refactoring → **62 bulgu**.
3. **Karşıt doğrulama:** 12 kritik/yüksek bulgu kuşkucu ajanlarla koda karşı sınandı: **8 onaylandı, 4 çürütüldü** (çürütülenler ya yazılı ürün kararı ya olgusal hata çıktı). 6 yüksek bulgu doğrulama kotasına sığmadı — "doğrulanmadı" etiketiyle taşınıyor. 44 orta/düşük bulgu doğrulamasız listelendi.

Panelin genel durumu: **teknik temel sağlam** — veri izolasyonu temiz (23 cross-tenant DEFINER RPC'nin hiçbiri ham operasyonel veri döndürmüyor, yalnız sayaçlar), i18n disiplini kusursuz, 8 rotanın 8'inde route testi, kök-invalidate kalıbı yapısal. Zayıflık **lisans yaşam döngüsünün sessizliği** ve **panelin "rapor yüzeyi" olarak kalması** (bildirim, arama, sayaç, ölçeklenebilir liste yok).

---

## 1. Onaylanan Kritik/Yüksek Bulgular (8)

### K1 · "Askıya Al" fiilen no-op — `organizations.status` hiçbir erişim kapısında okunmuyor **[KRİTİK]**

> ✅ G43 Paket 1'de kapandı (2026-09-01; commit'ler: `d2bf3737`+`af4bc3ac` [DB —
> `current_org_ids`/`current_role`/`ef_rol_baglami` org-aktif koşulu + `get_my_suspended_orgs`
> + pgTAP 92-A], `4a38376f`+`560dd345` [UI — `/organization-suspended` ekranı + `RequireOrg`
> askıda dalı]). Öneri (1)-(3) uygulandı; messages.ts metni YUMUŞATILMADI — artık DOĞRU
> (yaptırım gerçek olduğundan "kullanıcılar erişemeyecek" ifadesi bir vaat değil, olgu).
> KVKK notu: askı TOTAL kilittir, `/settings/privacy` dahil (teknik-mimari.md §4.3).
> KAPSAM DIŞI (final inceleme I-1, 2026-09-01; düzeltme 2026-09-01): guardian (veli)
> yolları bu kilide BAĞLI DEĞİL — `current_guardian_child_ids()` org durumuna bakmaz,
> beş DEFINER RPC (`create_kvkk_request`/`set_own_consent`/`mark_thread_read`/
> `get_child_route_info`/`log_data_export`) ve `report_photos_select`'in guardian dalı
> askı sonrası da çalışır; AYNI şekilde `current_teacher_class_ids`/
> `current_teacher_child_ids` da org-agnostiktir — org kapısı taşımayan `child-photos`/
> `report-photos` storage policy teacher dalları ve `mark_thread_read`'in teacher dalı
> da askı sonrası çalışmaya devam eder (çapraz-kiracı sızıntı YOK, UI'dan erişilemez);
> org-durumu koşulu Paket 2 kartı.

`admin_set_org_status` yalnız kolonu günceller + audit yazar (`20260804130000_platform_admin_rpc.sql:288-292`). Kolonun kimlik-doğrulamalı yolda tüketicisi yok:

- `current_org_ids()` yalnız `organization_members.status='active'` bakar (`20260828190000_g38_enjeksiyon.sql:38-42`);
- `organizations_select` policy yalnız `current_org_ids()` (`20260727214711_platform.sql:179-180`);
- frontend üyelik sorgusu `status` alanını hiç çekmez (`use-organization.tsx:54`);
- `RequireOrg` / `RequireActiveSubscription` org durumuna bakmaz; EF abonelik kapısı da yalnız `subscriptions`.

Askıya alınan okulun tüm kullanıcıları aynen çalışmaya devam eder; kapanan tek şey kimliksiz ön-kayıt formu. Onay diyaloğu ise "kullanıcılar erişemeyecek" der (`messages.ts:70`) — yanlış garanti. pgTAP yalnız audit satırını doğrular (`24_platform_admin.sql:319-320`), erişim kesme negatifi yok.

**Öneri:** (1) `current_org_ids()` üyelik dalına `organizations.status='active'` koşulu (destek oturumu dalı bilinçli muaf — askıdaki okula destek verilebilmeli); G38 enjeksiyon emsali birebir. (2) `/organization-suspended` ekranı (`/subscription-expired` ikizi). (3) "Askıdaki okulun aktif üyesi 0 satır görür" negatif pgTAP. Düzeltmeye kadar messages.ts metni yumuşatılmalı.

### K2 · Platform admin hesabında MFA/aal2 zorunlu değil; impersonation başlatma frensiz **[KRİTİK]**

> ✅ G43 Paket 1'de kapandı (2026-09-01; commit'ler: `7d4da563` [DB — 7 yazma RPC'sine
> STRICT aal2 kapısı, `mfa_gerekli`], `d2e6eae5` [EF — platform-admin'e `assertRate`
> 300/5dk, `hiz_siniri`], `0cb3978d` [UI — `RequirePlatformAdmin` aal2/faktör kontrolü +
> gömülü kurulum ekranı]). Öneri (a)-(c) uygulandı; kapı ROL-bazlı değil KAPSAM-bazlı
> (kiracının erişimini/lisansını değiştiren yazmalar — teknik-mimari.md §5.4 Kilit karar
> #4); kill-switch `admin_end_all_support_sessions` bilinçli MUAF (acil prosedür aynı
> bölümde). pgTAP negatifi: `92_g43_guvenlik_cekirdegi.sql` Bölüm D.

G32 MFA'yı tüm rollerde isteğe bağlı yaptı ve platform bayrağı ayrıca değerlendirilmedi (`mfa-gate.tsx:8-16`). `mfa_aal2_kapisi` RESTRICTIVE policy'si hiç faktör kaydetmemiş kullanıcıyı koşulsuz geçirir (`20260817110000:110-116`). `RequirePlatformAdmin` aal seviyesine bakmaz (`guards.tsx:245-253`); `admin_start_support_session` kapı sırasında aal2 yok (`20260828210000:71-105`); platform-admin EF'inde `assertRate` yok (repoda 9 EF kullanırken). Tek parola = tüm kiracı verisi + sınırsız impersonation.

**Öneri:** yalnız `is_platform_admin=true` için ayrı kapı: (a) kritik RPC gövdelerine `aal='aal2'` kontrolü (`ef_rol_baglami` emsali); (b) `RequirePlatformAdmin`'e aal2 + `/auth/dogrulama` yönlendirmesi; (c) EF'e `assertRate`. pgTAP negatifi: aal1 admin oturum başlatamaz.

### Y1 · Paket düşürme mevcut kullanımı kontrol etmiyor — okul sessizce kota-üstü kalıyor

`admin_change_plan` hedef limiti mevcut çocuk/personel sayısıyla karşılaştırmaz (`20260804130000:197-249`); kota yalnız yaratma anında zorlanır. 120 çocuklu okul 50'lik pakete inince 120 kayıt yaşar ama tek yeni kayıt açılamaz — okul ilk başarısız denemede öğrenir. Panelde sinyal yok: `LimitliSayiKarti` çubuğu `Math.min(100,...)` ile kırpılır ve hep nötr renk (`limitli-sayi-karti.tsx:25,40`); etiket "120 / 50" yazar, "aşıldı" demez.

**Öneri:** RPC'ye düşürme kapısı (`kullanim_limitin_ustunde` literali) + `ChangePlanDialog`'da anlık karşılaştırma uyarısı + bilinçli zorlama için ikinci onay + kartta `kullanilan > limit` dalı (`semantic-danger`).

### Y2 · Süresi geçmiş abonelikler görünmez; MRR ve "Aktif Abonelik" onları saymaya devam ediyor

> ✅ G43 Paket 1'de kapandı (2026-09-01; commit'ler: `b6b71222` [DB+EF —
> `admin_dashboard_stats` ölçütü `current_period_end > now()`'a bağlandı + `suresi_gecmis`
> toplam sayaç + `yaklasan` penceresi [-90g,+7g], pgTAP 92-B], `6f76bc8e` [UI — danger
> blok/rozet/hücre/dağılım dipnotu]). Öneri (a)-(c) uygulandı; (d) `expire_subscriptions()`
> cron'u BİLİNÇLİ kapsam dışı bırakıldı — ürün kararı bekliyor (teknik-mimari.md §6.2).

`admin_dashboard_stats`'ta `aktif_abonelik` ve `mrr` yalnız `status='active'` — `current_period_end` yok (`20260828170000:345-352`). Durumu ilerleten hiçbir cron yok (8 cron işi tarandı, abonelik yaşam döngüsü için sıfır); `past_due` ölü enum. "Süresi Yaklaşanlar" penceresi yalnız geleceğe bakar (`:376-384`) — süresi dolan okul tek uyarı yüzeyinden sessizce düşer. Çelişki: ön yüz aynı okulu bitmiş sayar (`subscription/api.ts:94-104` — `current_period_end < now`). Okul üründen kilitliyken panel "Aktif + ₺X MRR" gösterir. Elle havale/EFT modelinde "kimin süresi doldu" listesi operasyonun tek girdisidir — o liste yok.

**Öneri:** (a) MRR/Aktif ölçütüne `current_period_end > now()`; (b) blok "Süresi Dolan ve Yaklaşanlar"a genişlesin, geçmiş satırlar `danger` tonla başa; (c) okul listesinde geçmiş bitiş tarihine danger işareti; (d) orta vadede `expire_subscriptions()` cron'u — **ürün kararı, kullanıcıya sorulacak** (okul otomatik kilitlenmeli mi).

### Y3 · Abonelik uzatma akışı ~17 etkileşim; geçmiş tarih hiçbir katmanda engellenmiyor

`ExtendSubscriptionDialog` tarihi boş başlatır (`manage-org-dialogs.tsx:64`), preset/ön-doldurma yok; `DatePicker`'da `captionLayout="dropdown"` yok (`date-picker.tsx:122-137`) → 1 yıl ileri = 12 chevron. Geçmiş tarih üç katmanda da serbest: yanlışlıkla 2025 seçimi aboneliği anında bitirir, tüm okul `/subscription-expired`'a düşer, panel "Abonelik uzatıldı" toast'ı basar; geri alma yok.

**Öneri:** "+1 Ay / +3 Ay / +1 Yıl" preset'leri; alanı `current_period_end + 1 yıl` ile ön-doldur; `DatePicker`'a dropdown desteği; geçmiş tarihi üç katmanda kapat (dialog `disabled`, EF parse+red, RPC `raise`).

### Y4 · Panelde otomatik tazeleme ve bildirim sıfır — operatör yeni talebi/destek kaydını "görmüyor"

Genel Bakış ve destek kuyruğu sorgularında `refetchInterval` yok; global `staleTime: 30s` + `refetchOnWindowFocus: false` (`lib/query.ts:16-19`) → açık sekmede sayaçlar asla güncellenmez, pencereye dönüş bile tazelemez. Poll yalnız açılmış destek detayı (30 sn) ve oturum şeridinde. `NotificationBell` kabukta bilinçli yok; e-posta/SMS de yok (K6). Acil (`high`) destek talebinin görünme tek yolu: operatörün kendiliğinden F5'i.

**Öneri:** `statsQuery` + destek kuyruğuna `refetchInterval: 60_000`; AdminShell nav'ına org-bağımsız sayaç rozeti (`bekleyen_talep + acik_destek`); /admin ağacında focus refetch.

> Bu maddenin ADMIN panel eksikliğiyle DOĞRUDAN İLGİSİZ, ama AYNI bileşenin
> (`NotificationBell`) okul tarafı zil susturması G43 Paket 4 Görev 8'de düzeltildi
> (2026-09-02, commit `3f171248`): askı anında açık sekmede zil 60 sn'de bir sessizce
> `yetkisiz` alıyordu — artık hata alınca üyelik sorgusu (`useOrganization().refetch`)
> tazelenir, tek-okullu kullanıcıda `memberships` boşalır, poll doğal durur ve
> `RequireOrg` askı ekranına yollar. Çok-okullu kullanıcıda üyelik boşalmaz, aktif okul
> kayar — P4 KAPSAMI DIŞI (§7 devir listesi). Y4'ün kendisi (panel tarafı
> `refetchInterval`/nav rozet canlılığı) HÂLÂ AÇIK.

### Y5 · Bayrak geri alınınca aktif destek oturumu satırı yaşıyor — eski operatör sessiz yazma-kilidinde

> ✅ G43 Paket 1'de kapandı (2026-09-01; commit: `2ff54e6a` — `destek_yazma_bekci()`/
> `destek_yazma_engelli()` WHERE'ine `is_platform_admin` koşulu eklendi +
> `protect_platform_admin_flag()` tetikleyicisi bayrak `true→false` geçişinde açık
> oturumları `ended_by='incident'` ile kapatıp audit yazan yeni bir dal kazandı, pgTAP
> 92-C). Öneri (1)-(2) uygulandı — teknik-mimari.md §5.4.

Okuma enjeksiyonu bayrağa bakar (doğru, anında kesilir) ama `destek_yazma_bekci()` yalnız aktif satır arar (`20260828200000:53-58`): bayrağı alınmış kullanıcının kendi okulundaki her yazması 2 saate kadar `salt_okuma` ile reddedilir. `get_my_support_session` bayraksıza `yetkisiz` fırlatır, istemci null'a çevirir (`api.ts:64-70`) → şerit çizilmez, Kapat düğmesi yok, `/admin`'e de giremez. Olay müdahalesinin (bayrağı hemen al) tam tetikleyeceği senaryo.

**Öneri:** (1) yazma bekçisine aynı `is_platform_admin` koşulu; (2) `protect_platform_admin_flag` trigger'ına bayrak düşerken açık oturumları `ended_by='incident'` ile kapatan dal + audit. pgTAP: bayrağı alınmış kullanıcı kendi org'una yazabilmeli.

*(Not: Y2, iki ayrı boyut ajanınca bağımsız bulunup ikisi de ayrı ayrı doğrulandı — listede tek kalem sayıldı.)*

## 1b. Doğrulanmamış Yüksek Bulgular (6 — kota dışı, kanıt atıfları ham)

1. **KVKK 72 saat ihlal bildirimi karşılıksız** — `legal/incident.md:57-70` "etkilenen okulları 72 saatte bilgilendir" der; panelde toplu bilgilendirme yüzeyi ve iletişim listesi çıkarma yolu yok (`admin_list_organizations` iletişim kolonu döndürmez).
2. **Okul listesinde arama/filtre/sıralama/sayfalama yok; RPC parametresiz ve LIMIT'siz** (`20260828130000:208-272`, `organizations/index.tsx:54-140`).
   > ⚠ KISMEN KAPANDI (G43 Paket 2, 2026-09-01, commit'ler: `f8a236f4` [DB — `admin_search_
   > organizations(p jsonb)`, jsonb+imleçli 50+1 kalıbı, `accounting` dahil doğru
   > `staff_count`, teknik-mimari.md §7.4] + `e243c330`+`e5e6597a` [UI — arama kutusu +
   > durum Select, URL query-param senkron `?arama=`/`?durum=`, PageHeader]). Bulgunun
   > kendi başlığındaki DÖRT kalemden İKİSİ (arama, filtre) kapandı; sıralama BİLİNÇLİ
   > kapsam dışı bırakıldı (Kilit karar 11 — `created_at desc` sabit, kullanıcı seçimli
   > sıralama §7 devir listesinde). md-altı kart görünümü G43 Paket 4 Görev 9'da kapandı
   > (2026-09-02, commit `b8ed063b`+`b722f5f6`) — §2 matrisinin "Ekran —
   > `/admin/organizations` listesi" satırıyla AYNI dil (final-review.md I4).
3. **Nav'da iş yükü sayacı yok** — bekleyen talep/açık destek sayıları hazır gelirken yalnız /admin kartlarında (`admin-shell.tsx:78-100`).
   > ✅ KAPANDI (G43 Paket 2, 2026-09-01, commit `ef69e4cc`) — nav 3 gruba ayrıldı (İş/
   > Okullar-başlıksız/Sistem), Talepler/Destek linklerine `dashboard_stats`'in
   > `bekleyenTalep`/`acikDestek` alanlarından beslenen rozetler eklendi (60 sn poll).
4. **Panelin tamamında arama yok** — /admin ağacındaki tek `<Input>` denetim tarih alanları.
   > ✅ KAPANDI (G43 Paket 2, 2026-09-01, commit `b333578c`) — topbar'a ⌘K/Ctrl+K okul+
   > sayfa arama diyaloğu (paketsiz, istemci-taraflı filtre; okul eşleşmesi detaya, sayfa
   > eşleşmesi ilgili rotaya gider).
   > ✅ P4'te sunucu taraflı + Türkçe İ düzeltmesi (G43 Paket 4, 2026-09-02, commit
   > `08a846c7` [DB — `admin_search_organizations` Türkçe 'İ'/'ı' duyarsızlığı] +
   > `ee346068`/`99ab7895` [UI — ⌘K Okullar bölümü istemci-taraflı filtreden `admin_
   > search_organizations` + 300 ms debounce'a geçti, ilk 8 satır]).
5. **Destek oturumu envanter ekranı yok; kill-switch Denetim başlığına gömülü** (`audit.tsx:55-62`) — aktif/geçmiş oturum listeleme RPC'si hiç yok.
6. **Kök-invalidate yetki bayrağı sorgusunu da tazeliyor** — `['platform-admin']` prefix'i `self` + `self-session` anahtarlarını kapsıyor; ~11 mutasyonun her biri bayrak refetch'i tetikliyor; `retry:1` + fail-closed guard birleşince başarılı işlem sonrası panelden atılma riski (`api.ts:52`, `use-platform-admin-self.ts:17`, `guards.tsx:250-251`).
   > ⚠ Kısmen hafifledi (G43 Paket 1, 2026-09-01): Task 2'nin yeni askı sorgusu bilinçli
   > olarak `['user', userId, 'suspended-orgs']` anahtarını seçti — `['platform-admin']`
   > kökünün DIŞINDA, bu yüzden K1/K2 mutasyonları bu sorguyu tetiklemiyor. Ama asıl bulgu
   > (`api.ts`'teki `keys.ts` ayrımı — 1b/6'nın kendisi, veri anahtarlarının
   > `['platform-admin','veri',…]`e taşınması) YAPILMADI; kök-invalidate riski component
   > #6'daki HALİYLE duruyor (denetim §4 madde 3, Paket 2/3 devri).
   > ✅ TAM KAPANDI (G43 Paket 2 Görev 1, 2026-09-01, commit `6667d2b8`) — `keys.ts`
   > VERİ anahtarları `platformAdminKeys.veri()` = `['platform-admin','veri']` köküne
   > taşındı; yetki bayrağı (`['platform-admin','self',uid]`) ve destek oturumu
   > anahtarları AYRI köklerde — mutasyon invalidate'i artık yalnız VERİYİ tazeler, bayrak
   > refetch'i tetiklemez (teknik-mimari.md §10.2). Tek bilinçli istisna: `use-
   > organization.tsx:136` (destek oturumu KAPANIŞINDA ham `['platform-admin']` köküyle
   > self+veri BİRLİKTE tazelenir — Kilit karar 3, `keys.ts` dosya başı yorumu).

## 1c. Çürütülen Bulgular (4 — kayıt amaçlı)

- "Talep Sonuçlandır uygulamasız kapatabiliyor / cancel yolu yok" → **AP2 spec'inde yazılı ürün kararı**; "iptal elle SQL ister" iddiası olgusal yanlış.
- "Salt-okuma oturumunda okula sinyal gitmiyor — vaat fazla iddialı" → okul tarafı yüzeyi **belgeli ürün kararı**; doküman atfı yanlış okunmuş.
- "Destek oturumu okumaları audit'e yazılmıyor" → **G26 D2 kararı** (okuma loglama kapsamı bilinçli dar).
- "Netgsm canlı entegrasyon ama panelde yüzeyi yok" → **öncül yanlış**: `SMS_MODE` 'live' değilse dış çağrıya girilmez; kanal canlı değil.

---

## 2. Menü & Modül Yapılandırma Matrisi

Önerilen nav iskeleti üç grup: **İş** (Genel Bakış · Talepler · Destek) / **Okullar** / **Sistem** (Paketler · Oturumlar · Denetim Kayıtları).

| Mevcut Menü/Alt Menü | Durum | Önerilen İsim/Konum | Gerekçe & Yapılacak İşlem |
| :--- | :--- | :--- | :--- |
| Nav 1 — Genel Bakış `/admin` | Kalsın | Genel Bakış · İş grubu 1. | Tek giriş noktası. Yapılacak: health kartı, sayfa düzeyi boş durum (0 okulda sıfır dolu 5 kart çiziliyor). ✅ KAPANDI (G43 P2 Görev 6-7, 2026-09-01, commit `4684bd78`+`20b680c1`). |
| Nav 2 — Okullar `/admin/organizations` | Kalsın | Okullar · orta blok | Merkezî varlık listesi. Yapılacak: arama+filtre+sıralama, ham h1→PageHeader, md altı kart görünümü. ⚠ KISMEN KAPANDI (G43 P2 Görev 3, 2026-09-01, commit `e243c330`+`e5e6597a`; md-altı kart G43 Paket 4 Görev 9, 2026-09-02, commit `b8ed063b`+`b722f5f6`) — arama+durum filtresi + PageHeader + md-altı kart görünümü tamam; sıralama BİLİNÇLİ ertelendi (Kilit karar 11 — sabit `created_at desc`, §7 devir). |
| Nav 3 — Planlar `/admin/plans` | Dönüştürülsün | **Paketler** · Sistem grubuna | Yılda birkaç kez dokunulan katalog günlük kuyrukların üstünde. "Paket" okul tarafının mevcut sözlüğü — ikinci sözlük kalksın. ✅ KAPANDI (G43 P2 Görev 5, 2026-09-01, commit `ef69e4cc`). |
| Nav 4 — Talepler `/admin/requests` | Dönüştürülsün | Talepler · İş grubu 2. + **bekleyen rozeti** | Gelirle doğrudan ilişkili kuyruk 4. sırada ve sayaçsız. Yukarı taşı, `bekleyenTalep` rozeti, filtre URL'ye. ✅ KAPANDI (G43 P2 Görev 5+10, 2026-09-01, commit `ef69e4cc`+`4c8f4e93`). |
| Nav 5 — Destek `/admin/support` | Dönüştürülsün | Destek · İş grubu 3. + **açık rozeti** | İkinci günlük kuyruk; bildirim kanalı olmadığından görünürlük tamamen nav'da. Rozet + 200 satır sınırı görünür/imleçli. ⚠ KISMEN KAPANDI (G43 P2 Görev 5, 2026-09-01, commit `ef69e4cc` [nav grubu+rozet] + G43 Paket 4 Görev 4, 2026-09-02, commit `ae8e5c0e` [200 sınırı GÖRÜNÜR — uyarı metni; gerçek imleçli sayfalama bilinçli kapsam dışı, devir]). |
| Nav 6 — Denetim `/admin/audit` | Dönüştürülsün | **Denetim Kayıtları** · Sistem grubu son | Yıkıcı "Tümünü kapat" düğmesi bu sayfadan çıkıp /admin/sessions'a; isim okumanın kayıt görüntüleme olduğunu netleştirir. ✅ TAM KAPANDI (G43 P2 Görev 5, 2026-09-01, commit `ef69e4cc` [isim/Sistem grubu] + G43 Paket 3 Görev 2, 2026-09-01, commit `454534b4` [UI — "Tümünü kapat" `/admin/sessions`'a taşındı, audit.tsx'ten söküldü]; pgTAP 94 Bölüm A-C). |
| Ekran — `/admin` içeriği | Dönüştürülsün | Operasyon konsolu | Grafik eklemeden: son 5 bekleyen talep + son 5 açık destek mini listesi, health kartı. (Trend yok — "grafik kütüphanesi yok" kararı korunur.) ✅ KAPANDI (G43 P2 Görev 6-7, 2026-09-01, commit `4684bd78`+`20b680c1`). |
| Ekran — `/admin/organizations` listesi | Dönüştürülsün | Aranabilir/filtrelenebilir/sayfalanabilir liste | RPC parametresiz+LIMIT'siz; 10-20 okuldan sonra çöker. "Bekleyen talebi var" rozeti tıklanabilir olsun. ✅ TAM KAPANDI (G43 P2 Görev 2-3, 2026-09-01, commit `f8a236f4`+`e243c330` [arama/filtre/imleçli sayfalama] + G43 Paket 4 Görev 3, 2026-09-02, commit `a2c0cdd7` [rozet artık `/admin/requests?durum=pending&okul=<id>`'e tıklanabilir `Link`] + Görev 9, commit `b8ed063b`+`b722f5f6` [md-altı kart görünümü]). |
| Ekran — `/admin/organizations/:id` | Kalsın | Okul detayı · ekmek kırıntısı | Yapı doğru (oturum kilidi örnek kalıp). Sekme URL'ye, 6. sekme "Destek", breadcrumb. |
| Sekme Özet | Dönüştürülsün | **"Durum"** — Kullanım ile birleşsin | İki sekme aynı soruya iki farklı ölçütle cevap veriyor (`eslesenPlan` vs `plan_var`). Birleşme çelişkiyi kapatır, 5 sekme→4. |
| Sekme Abonelik | Kalsın | Abonelik · 2. sekme | Ayrı soruya cevap; başlık aksiyonlarının doğal bağlamı. |
| Sekme Personel | Dönüştürülsün | **"Kullanıcılar"** + destek aksiyonları | "Şifre sıfırlama gönder" ve "daveti yeniden gönder" panelden yapılamıyor → operatör gereksiz yere impersonation açıyor. ✅ KAPANDI (G43 Paket 3 Görev 4-5, 2026-09-01, commit `cb9475a4`+`fb071f4d` [DB] + `755daef7` [UI — sekme "Kullanıcılar"; Bekleyen Davetler + Daveti yenile (MFA'lı, linksiz) + Şifre sıfırlama gönder]; pgTAP 94 Bölüm D). |
| Sekme İşlem Geçmişi | Kalsın | 4. sekme, /admin/audit ile ortak bileşen | Doğru IA. Yükleniyor dalında filtre şeridi kaybolması (G39 M-2) düzeltilsin, filtreler URL'ye. |
| Sekme Kullanım | Dönüştürülsün | Kaldırılsın → "Durum" sekmesine | Özet'le aynı soru. Not: buradaki gerçek "yetkisiz" dalı birleşirken korunmalı. |
| Ekran — `/admin/plans` | Kalsın | Paketler · Sistem grubunda | Ekran içi iş bitmiş (iki aşamalı onay + 4 durum tam); yalnız konum/isim değişir. |
| Ekran — `/admin/requests` | Kalsın | Talepler | "Uygula ve sonuçlandır" zinciri iyi. Filtre URL'ye, sayfalama, Not kolonu kırpma. ✅ TAM KAPANDI (G43 P2 Görev 2+10, 2026-09-01, commit `f8a236f4`+`4c8f4e93` [filtre URL'ye + Not kolonu kırpma] + G43 Paket 4 Görev 2-3, 2026-09-02, commit `08a846c7`+`a2c0cdd7` [`limit 200` sabit tavanının YERİNE `admin_search_subscription_requests` ile GERÇEK imleçli 50+1 sayfalama + `?okul=` süzgeci] + Görev 9, commit `b8ed063b`+`b722f5f6` [md-altı kart]). |
| Ekran — `/admin/support` | Kalsın | Destek | Sunucu sıralaması + okunmamış nokta doğru. 200 sınırı görünür/imleçli, md altı kart. ⚠ KISMEN KAPANDI (G43 Paket 4 Görev 4, 2026-09-02, commit `ae8e5c0e` [200 sınırı GÖRÜNÜR — uyarı metni; GERÇEK imleçli sayfalama bilinçli kapsam dışı] + Görev 9, commit `b8ed063b`+`b722f5f6` [md-altı kart]). |
| Ekran — `/admin/support/:id` | Dönüştürülsün | + iş akışı alanları | Dahili not (okula görünmez) + 3-5 hazır yanıt şablonu (tek operatörde bile en çok zaman kazandıran ikili); panel tarafı ek yükleyemiyor. |
| Ekran — `/admin/audit` | Kalsın | Denetim Kayıtları | Panelin tek olgun listesi. Kapsam Select'ine arama, CSV dışa aktarma, "Tümünü kapat" taşınması. |
| Destek oturumu (rotasız) | Dönüştürülsün | /admin/sessions ile eşleşsin | En yüksek ayrıcalıklı yeteneğin kalıcı yüzeyi yok; envanter hiçbir yerde okunmuyor. ✅ KAPANDI (G43 Paket 3 Görev 1-2, 2026-09-01, commit `4b755d3f`+`92985ec6`+`454534b4`; pgTAP 94 Bölüm A-C). |
| **YENİ:** Oturumlar `/admin/sessions` | — | Sistem grubu, Denetim üstü | Aktif oturumlar (okul, mod, kalan süre, Kapat) + 30 gün geçmiş; "Tümünü kapat" önizlemeli onayla buraya. Tek yeni backend: listeleme DEFINER RPC (mevcut kapı kalıbı). ✅ KAPANDI (G43 Paket 3 Görev 1-2, 2026-09-01, commit `4b755d3f`+`92985ec6` [DB — `admin_list_support_sessions`] + `454534b4` [UI]; pgTAP 94 Bölüm A-C). |
| **YENİ:** Sistem kartı/ekranı | — | Önce /admin'de kart | health EF canlı ama tüketicisiz; ok/sha/son kontrol + bayat sekme uyarısı. Hacim artınca ayrı ekran. ✅ KAPANDI (G43 P2 Görev 7, 2026-09-01, commit `20b680c1`) — kart olarak; ayrı ekrana taşıma hâlâ devirde. |
| **YENİ:** Platform Ekibi `/admin/operators` | — | **DÜŞÜK öncelik — ikinci operatör gelmeden AÇILMAZ** | Bayrak yalnız SQL konsolundan atanıyor; trigger service_role kilidi nedeniyle yalnız EF üzerinden çalışabilir. |
| **YENİ:** Genel arama (topbar, ⌘K) | — | Kimlik pilinin sağı | Panelde tek arama kutusu yok; okul adına arama istemci tarafında bile başlatılabilir (ek backend gerekmez). ✅ KAPANDI (G43 P2 Görev 8, 2026-09-01, commit `b333578c`). |
| Mobil kabuk (Sheet) | Kalsın | — | Sheet doğru kurulmuş (G39 raporundaki "tema düğmesi gizli" kaydı bayat). Gerçek sorun 6 tablonun yatay kaydırması — ayrı iş. |

---

## 3. Platform Dashboard & Impersonation Modülü Kurgusu

### 3a. Genel Bakış → Operasyon Konsolu

Üst şerit — **doğruluk düzeltmeli KPI kartları**: Okul Sayısı · Aktif Abonelik (`current_period_end > now()` ölçütlü) · MRR (aynı düzeltme) · Bekleyen Talep · Yanıt Bekleyen Destek (bugünkü "Açık" ölçütü yanıtlanmışları da sayıyor). Kartlar tıklanabilir kalır.

Orta blok — **"Süresi Dolan ve Yaklaşanlar"**: geçmiş tarihler `danger` tonla listenin başında, satır aksiyonu Uzat (preset'li yeni diyalog). Yanına **Sistem kartı**: health EF 60 sn poll — ok rozeti, deploy SHA, son kontrol; `VITE_DEPLOY_SHA` karşılaştırmalı bayat sekme uyarısı.

Alt blok — **kuyruk özetleri**: son 5 bekleyen talep + son 5 açık destek mini listesi (grafiksiz, mevcut karar korunur). Nav'da Talepler/Destek rozetleri 60 sn poll'la canlı.

### 3b. Impersonation (Destek Oturumu) — mevcut sağlam çekirdek + görünürlük katmanı

Mevcut kurgu korunur (2 saat tavan, yazma bekçisi, kırmızı şerit iki kabukta, okul onayı, tek-oturum/org): denetimde sağlam çıktı. Eklenenler:

1. **Giriş kapısı:** başlatmada aal2 (MFA) zorunluluğu + EF oran sınırı (K2).
2. **Envanter:** `/admin/sessions` — aktif oturumlar canlı sayaçla, satır başına Kapat; 30 günlük geçmiş (kim, hangi okul, mod, `ended_by`); "Tümünü kapat" önizlemeli onayla buraya taşınır.
   > ✅ KAPANDI (G43 Paket 3 Görev 1-2, 2026-09-01; commit `4b755d3f`+`92985ec6` [DB —
   > `admin_list_support_sessions`, pgTAP 94 Bölüm A-C], `454534b4` [UI — `/admin/sessions`
   > ekranı: aktif canlı-süre tablosu + satır Kapat + 30 gün geçmiş + "Tümünü kapat"
   > önizlemeli onayla `/admin/audit`'ten buraya taşındı]).
3. **Bağ:** oturum açılışında isteğe bağlı destek talebi bağı (`support_sessions.ticket_id` — şemada bugün yok; "gerekçe" serbest metinden kanıtlanabilir bağa geçiş).
   > ✅ KAPANDI (G43 Paket 3 Görev 1+3, 2026-09-01; commit `4b755d3f` [DB — `ticket_id`
   > kolonu + `admin_start_support_session` 4-param drop+create, pgTAP 94 Bölüm B],
   > `51cb84c0` [UI — oturum başlatma diyaloğuna isteğe bağlı "Bağlı destek talebi"
   > seçici]).
4. **Temiz kapanış:** bayrak geri alındığında trigger açık oturumları `ended_by='incident'` ile kapatır (Y5); yazma bekçisi bayrağa da bakar.
5. **Ayrıcalık düşürme:** Personel→Kullanıcılar sekmesine "şifre sıfırlama gönder"/"daveti yeniden gönder" — en sık iki destek isteği impersonation gerektirmeden çözülür.
   > ✅ KAPANDI (G43 Paket 3 Görev 4-5, 2026-09-01; commit `cb9475a4`+`fb071f4d` [DB —
   > `admin_list_org_invitations`/`admin_resend_invitation` (MFA'lı, linksiz) +
   > `admin_log_password_reset` + audit zinciri 21 anahtar, pgTAP 94 Bölüm D],
   > `755daef7` [UI — sekme "Kullanıcılar"a yeniden adlandı, Bekleyen Davetler bölümü +
   > Şifre sıfırlama gönder]).

---

## 4. Bileşen & Kod Refactoring Yol Haritası (11 kalem)

| # | Öncelik | Eylem | Hedef | Gerekçe (kısa) |
| :- | :- | :- | :--- | :--- |
| 1 | P1 | Ayrıştır | `features/platform-admin/api.ts` → `api/{keys,ef,organizations,plans,requests,support,audit,usage}.ts` | 5 ürün alanı + 2 taşıma katmanı 586 satırlık tek dosyada; bileşenler zaten 6'ya ayrık, api katmanı izlesin. ✅ KAPANDI (G43 P2 Görev 1, 2026-09-01, commit `6667d2b8`). |
| 2 | P1 | Yeni | `api/ef.ts` — tek `platformAdminEF<T>(action, payload)` sarmalayıcı | 17 birebir kopya gövde + 8 doğrulamasız `as {data:X}` cast tek savunmalı noktaya iner. ✅ KAPANDI (G43 P2 Görev 1, 2026-09-01, commit `6667d2b8`). |
| 3 | P1 | Yeniden yaz | `keys.ts` — anahtar uzayı ayrımı | `root()` prefix'i yetki bayrağı + oturum anahtarlarını kapsıyor → her mutasyonda bayrak refetch'i; fail-closed guard'la panelden atılma riski (1b/6). Veri anahtarları `['platform-admin','veri',…]`. ✅ KAPANDI (G43 P2 Görev 1, 2026-09-01, commit `6667d2b8` — bkz. 1b/6). |
| 4 | P2 | Yeniden yaz | `manage-org-dialogs.tsx` — `TargetDialogProps` daraltma | `AdminOrganizationRow` sözleşmesi 3 ekranı sırf tek satır için sayfalamasız tüm okul listesini çekmeye zorluyor. ✅ KAPANDI (G43 P2 Görev 4, 2026-09-01, commit `e62956db` — 3 alana daraldı, 3 rotanın tam-liste sorgusu düştü). |
| 5 | P2 | Ayrıştır | `organizations/detail.tsx` — `PersonelSekmesi` bileşeni | staffQuery eager ama Personel 3. sekme; G39'un auditQuery emsaliyle açılış isteği 4→2. |
| 6 | P2 | Yeni | `components/admin-tablo.tsx` | 6 admin tablosu Card+thead kopyası, hiçbirinde `scope="col"`; DataTable ailesini geri getirmeden feature-yerel yardımcı. ✅ KAPANDI (G43 Paket 4 Görev 9, 2026-09-02, commit `b8ed063b`+`b722f5f6`) — `AdminTablo`/`AdminKart` (Card + `thead scope="col"` + opsiyonel md-altı kart dalı) 3 liste ekranına (Okullar/Talepler/Destek) uygulandı; `TABLO_HUCRE` export ölü kaldı (§7 devir). |
| 7 | P2 | Yeni | `components/ui/accent-pill.tsx` (ROZET_BICIM tabanlı) | Kimlik pili 7 noktada elle, 3 farklı geometri; AP4 borcu burada kapanır. Badge 5 tone genişletilmez. |
| 8 | P2 | Yeni | `features/support-session/use-destek-oturumu-aksiyonlari.ts` | Yaşam döngüsü 6 dosyada; `endSupportSession` 4 noktada 4 farklı hata politikası. |
| 9 | P2 | Birleştir | `messages.ts` — `mapPlatformAdminError` + tone haritaları | Harita `destek_oturumu_yasak`/`salt_okuma`/`limit_asildi` tanımıyor → yanıltıcı "Bir şeyler ters gitti" + global toast'la çift mesaj. DURUM_TONE 4 kopyadan (biri ters!) teke. |
| 10 | P3 | Birleştir | plans okuma yolu (`fetchPlans` ↔ `fetchAdminPlans`) | İkiz anahtar; kök-invalidate kapsamadığından tek diyalogda elle telafi invalidate duruyor; AP2 borcu kapanır. |
| 11 | P3 | Taşı | ham h1 → PageHeader + `GeriDonLinki` | 8 rotanın 7'si PageHeader; ham h1 bekçi istisnası örnek olmasın; ~190 karakterlik geri-dön className iki dosyada kopya. |

Sıfırdan yazılacak yeni frontend bileşenleri (matris + kurgudan): `SessionsListesi` (/admin/sessions), `SistemKarti` (health), nav rozet mekanizması, arama kutusu (⌘K), `PersonelSekmesi` destek aksiyonları.

---

## 5. Stratejik Öneriler (3 paket — 18 ham öneriden konsolide)

1. **Abonelik Yaşam Döngüsü Motoru** *(en yüksek iş etkisi)*: MRR/Aktif ölçüt düzeltmesi + "Süresi Dolan ve Yaklaşanlar" + geçmiş tarihe danger işareti + preset'li uzatma diyaloğu + düşürmede kota kapısı + Askıya Al'ın gerçek yaptırıma dönüşmesi (K1). Elle havale/EFT modelinde operasyonun tek girdisi bu liste; bugün lisans durumu tamamen statik ve sessiz. (İsteğe bağlı ürün kararı: `expire_subscriptions()` cron'u.)
2. **Operasyon Konsolu + Liste Ergonomisi Paketi**: nav 3 grup + canlı sayaç rozetleri + `refetchInterval` + Genel Bakış kuyruk özetleri + health kartı; `admin_list_audit`'in kanıtlanmış jsonb-parametre + 50+1 imleç kalıbının okul listesi ve talep kuyruğuna genişletilmesi + arama/filtre/sıralama + filtrelerin URL'ye yazılması + ⌘K genel arama. Panel "gidip bakılan rapor"dan "işi kendisi gösteren konsol"a döner; 10-20 okul ölçeğinde ilk çökecek yüzey bugünkü listelerdir.
3. **Destek Oturumu Kasası (ayrıcalık görünürlüğü)**: aal2 zorunluluğu + oran sınırı + `/admin/sessions` envanteri + `ticket_id` bağı + bayrak-düşünce-oturum-kapat trigger'ı + Kullanıcılar sekmesi destek aksiyonları (impersonation ihtiyacını azaltır). Impersonation'ı "bayrak + serbest gerekçe" modelinden "kanıtlanabilir, envanterli erişim" modeline taşır — KVKK denetiminde de savunulabilir.

---

## 6. Orta/Düşük Bulgular (44 — özet liste)

Öne çıkanlar (tam liste workflow çıktısında; başlıca temalar):

- **Tenant/lisans:** plan düzenlemede "kaç okulu etkiler" sayısı yok; plan ekleme/silme/yayından kaldırma yok; panelden okul açma yolu yok (self-serve tek kapı); feature override paneli aboneliksiz okulda yanıltıcı açılıyor; kota dolmadan proaktif uyarı yok.
- **Dashboard:** **"Açık Destek" yanıtlanmışları sayıyor** ✅ KAPANDI (G43 Paket 4 Görev 1, 2026-09-02, commit `8d194dd2` — `admin_dashboard_stats`in `acik_destek` ölçütü artık YALNIZ `status='open'`, `answered` [platform yanıtladı, sıra okulda] artık "acil" gibi sayılmıyor); trend/kohort yok ("dönüşüm" all-time — zamanla anlamsızlaşır); Sentry/hata oranı/oran-sınırı isabetleri hiçbir yerde; toplam kullanıcı/çocuk/depolama hacmi yok; `ai_daily_limit` ne görünür ne düzenlenebilir; Genel Bakış okul tablosunu ikinci kez salt diyalog hedefi için çekiyor.
- **Güvenlik:** panel okuma RPC'leri sıfır audit satırı üretiyor (okul, künyesinin kimce açıldığını bilemez); 2 saat tavanında soğuma yok, zincirleme serbest; **talep bağı** ✅ KAPANDI (G43 Paket 3 — `support_sessions.ticket_id`, isteğe bağlı, aynı org kısıtlı, pgTAP 94-B); denetimde aktör filtresi/**denetim satırlarının oturuma göre gruplanması**/dışa aktarma yok (final inceleme I-2 — `/admin/audit` bu pakette gruplama KAZANMADI, tek şey G39'dan beri var olan korelasyon pili); **platform tarafında oturum envanteri** ✅ KAPANDI (`/admin/sessions` aktif + 30 gün geçmiş, G43 Paket 3) — **okul tarafında geçmiş oturum görünürlüğü hâlâ YOK** (Paket 3 sonrası devir, bilinçli açık, §7); **sayfa düzeyi "yetkisiz" durumu hiçbir /admin ekranında yok** ✅ KAPANDI (G43 Paket 4 Görev 6, 2026-09-02, commit `d3811d00`+`52395c1a` — 6 ekran ortak `YetkisizTamSayfa` sarmalayıcısına geçti, tek görünüm, teknik-mimari.md §10.3).
- **Entegrasyon/toplu:** global duyuru/bakım modu/role-hedefli bildirim yüzeyi hiç yok; panelde hiçbir dışa aktarma yok (xlsx altyapısı repoda hazır, 4 okul ekranında çalışıyor); hiçbir listede toplu seçim yok; `FEATURE_KEYS` üç yerde elle kopya, kayma bekçisi yok.
- **IA/kod:** hiçbir /admin ekranı URL durumu taşımıyor; **kabukta oryantasyon yok (operatör kimliği/ortam görünmez)** ✅ KAPANDI (G43 Paket 4 Görev 7, 2026-09-02, commit `cf45a2d4` — topbar'a operatör e-postası + yalnız DEV'de geliştirme ortamı pili); **6 tablo mobilde yatay kaydırmada** ⚠ KISMEN KAPANDI (G43 Paket 4 Görev 9, 2026-09-02, commit `b8ed063b`+`b722f5f6` — 3 liste ekranı [Okullar/Talepler/Destek] ortak `AdminTablo` bileşeniyle md-altı kart görünümüne geçti; okul detayının kendi tabloları [Personel/İşlem Geçmişi], `/admin/sessions` ve Denetim Kayıtları listesi hâlâ yatay kaydırmada, §7 devir); iki doküman kaydı bayat (`docs/audit/39:512-513`).

## 7. Sonraki Adım

Refactoring başlangıç noktası kullanıcı onayı bekliyor. Aday sıralama önerisi: **Paket 1 (K1+K2+Y5 güvenlik/doğruluk çekirdeği)** → Paket 2 (konsol+listeler) → Paket 3 (oturum kasası). Her paket kendi plan (writing-plans) + SDD döngüsüyle, doğrudan `dev`'de, iş başına tek commit.

**Paket 4 (operatör deneyimi) 2026-09-02 KAPANDI.** 10 görev, 18 commit (plan `4f467a74`
+ 15 iş + 2 final düzeltme; uç `8d194dd2`..`483c021f` + final düzeltme çifti): Açık Destek
ölçütü düzeltmesi (Görev 1) · talep kuyruğu arama
RPC + destek okul süzgeci + Türkçe İ düzeltmesi (Görev 2) · Talepler imleçli sayfalama +
`?okul=` + okul listesi rozeti tıklanabilir (Görev 3) · destek 200 tavanı görünür
(Görev 4) · ⌘K sunucu taraflı okul araması (Görev 5) · `/admin` sayfa-düzeyi yetkisiz
durumu tek kalıpta (Görev 6) · topbar operatör kimliği + dev ortam pili (Görev 7) · zil
poll'u askıda üyelik tazeler (Görev 8) · `AdminTablo` ortak bileşeni + 3 ekrana md-altı
kart (Görev 9). Kapanış ölçütleri (pgTAP/vitest/lint/build/bundle/duman) task-10-brief.md
"Kapanış ölçütleri" bölümünde; final dal incelemesi ayrı adım.

**Kalan devirler (bilinçli açık, gelecek paket adayı):**
- Okul listesinde kullanıcı seçimli sıralama (Kilit karar 11 — sabit `created_at desc`).
- Okul tarafında geçmiş destek oturumu görünürlüğü (Paket 3 sonrası devir).
- Sistem kartının (`/admin` health) ayrı bir ekrana taşınması.
- `/admin` Genel Bakış talep kartının `admin_search_subscription_requests`'e taşınması
  (KK2 — bugün İKİ AYRI veri yolu var: kart eski `limit 200` tavanlı
  `admin_list_subscription_requests`'ten, `/admin/requests` ekranı yeni `50+imleç`'ten
  besleniyor) [Ö7].
- 6 destek RPC'sinin `service_role` EXECUTE hakkının topluca gözden geçirilmesi (bugün
  tek çağıran EF `userClient`'tır, `service_role` fiilen kullanılmıyor; ACL bu pakette
  DARALTILMADI) [Ö1].
- Çok-okullu kullanıcıda askı yönlendirmesi — `NotificationBell` zil düzeltmesi (Görev 8)
  yalnız TEK-okullu kullanıcıda üyeliği boşaltıp poll'u durduruyor; çok-okullu kullanıcıda
  aktif okul kayması ayrı bir akış ister [KK9].
- A-refactoring kalan kalemleri (§4: #5 `PersonelSekmesi` lazy ayrıştırma, #7
  `accent-pill.tsx`, #8 destek oturumu aksiyon hook'u, #9 `mapPlatformAdminError`/tone
  haritası birleşimi, #10 plans okuma yolu ikizi, #11 `GeriDonLinki`).
- C paketi adayları (§5 madde 3 taslağı — dahili not/hazır yanıt şablonu, CSV dışa
  aktarma, toplu seçim, global duyuru vb.).
- `NotificationBell`in `errorUpdatedAt` deps sözleşmesinin ("her hatalı poll'da 1 kez
  tetiklenir") test kapsamına alınması (Görev 8 review I1 — kod okumayla doğrulandı,
  testsiz).
- `admin-tablo.tsx`'in ölü `TABLO_HUCRE` export'u (G43 P4 final düzeltme F2 ile `etiket`
  prop'u artık 3 ekranın ÜÇÜNDE de bağlı — `aria-label` eksikliği KAPANDI, `TABLO_HUCRE`
  hâlâ tüketilmiyor).
- `/admin/requests`teki "daha fazla yükle" imleç isteğinin invalidate sırasında yarışması
  — `organizations/index.tsx` ile ORTAK, bilinen kalıp (henüz düzeltilmedi).
- `?okul=` URL parametresi sanitize edilmiyor — geçersiz bir UUID RPC'ye gidip `22P02`den
  jenerik hataya düşüyor.
- Topbar Sheet'inin e-posta null iken koşullu `SheetDescription`'ı (Radix `aria-
  describedby` uyarısı, önceki hâlle AYNI — regresyon değil); kalıcı çözüm
  `SheetContent`e doğrudan `aria-describedby` eklemek.
- `platform-admin` EF'inin `list_tickets` action'ında `organizationId`nin UUID biçiminin
  doğrulanmaması (`22P02` → 500; dosya emsali `requestId` deseninin aynısı bekleniyor).
- `subscription_requests(status, created_at, id)` bileşik indeksi yok — ölçek notu
  (`admin_search_subscription_requests`in keyset taraması bugün bu index olmadan çalışıyor).
- Guardian/teacher yollarının org-durumu (askı) kilidine genişletilmesi ayrı bir paket
  gerektiriyor (K1 final inceleme notu — `current_guardian_child_ids`/`current_teacher_
  class_ids` org-agnostik kalmaya devam ediyor; çapraz-kiracı sızıntı YOK ama askı TOTAL
  değil).
- (G43 P4 final düzeltme, D4-a) İmleçli listelerde (okullar + talepler) invalidate
  sırasında uçuşta bir "daha fazla" isteği varsa yenilenmiş 1. sayfanın üstüne bayat
  2. sayfa eklenip yinelenen satır/React key uyarısı üretebilir (satır 311-312'deki
  `/admin/requests` yarışmasının genellemesi) — üçüncü imleçli ekran gelmeden ortak
  `useImlecliListe` hook'una çıkarılmalı (P2 kalıbı, bilinçli kopya).
- (D4-b) `AdminTablo` çift-DOM (tablo + kart) her satırı iki kez render eder; 150-200
  satırda satır başına iki Radix `DropdownMenu` — ölçek notu.
- (D4-c) `supabase/tests/database/100_g43_p4_liste_imlec.sql` assert 10 (`tumu >= 4`,
  satır 78-79) totolojik — seed'in fikstür-dışı satır taşıyabileceği zaten dosya başı
  uyarısında kayıtlı; fikstür-kimlikli `exists`e çevrilmeli.
- (D4-d) `TABLO_HUCRE` ölü export — tüketilsin ya da silinsin (silme kullanıcı onayı).
