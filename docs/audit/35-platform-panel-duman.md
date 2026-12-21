# 35 — Platform-Admin Paneli AP1 Deploy-Öncesi Duman Turu

**Tarih:** 2026-08-25
**Dal:** `dev` (kod değişikliği YOK — bu salt bir doğrulama turudur, `git status`
turdan önce ve sonra temizdi).
**Kapsam:** `supabase/functions/platform-admin/index.ts`'in 5 YENİ action'ı
(`dashboard_stats`, `get_org`, `list_staff`, `list_audit`, `update_plan`) —
G35 AP1'de eklendi, o zamana kadar yalnız derleme + mock testleriyle
doğrulanmıştı. Bu tur EF↔RPC dikişinin GERÇEK, yetkili, uçtan-uca ilk
çalışma-anı kanıtıdır.

**Ortam:** Yerel Supabase yığını (proje `anaokulu`, `docker exec
supabase_db_anaokulu`), API `http://127.0.0.1:54321`, PostgreSQL 17.6,
Supabase CLI 2.115.0. `apps/web/.env` `54321`'e ayarlıydı.

---

## 1. Ön hazırlık

1. **`npx supabase db reset`** — repo kökünde koşuldu, TÜM migration zinciri
   (G01…G35) + `seed.sql` sorunsuz uygulandı. G35'in iki migration'ı
   listede: `20260828100000_g35_platform_panel_okuma_rpc.sql`,
   `20260828110000_g35_admin_update_plan.sql`.
2. **Fonksiyon sayımı doğrulandı:**
   `select proname from pg_proc where proname like 'admin_%' order by 1;`
   → **10 satır** (5 eski: `admin_change_plan`, `admin_extend_subscription`,
   `admin_list_organizations`, `admin_set_feature_override`,
   `admin_set_org_status`; 5 yeni: `admin_dashboard_stats`,
   `admin_get_organization`, `admin_list_org_audit`, `admin_list_org_staff`,
   `admin_update_plan`).
3. **Test kullanıcısı:** `demo-mudur@ornek.local` (owner, org `Demo Anaokulu`
   = `90000000-9999-0000-0000-000000000000`), şifre `DemoOkul2026!` (seed
   yorumu §4'ünde belgeli). `is_platform_admin` bayrağı `docker exec …
   psql -U postgres` (yani `current_user=postgres`, `protect_platform_admin_flag`
   tetikleyicisinin izin verdiği servis rolü) ile `true` yapıldı.
4. **JWT:** password-grant ile `demo-mudur` için `access_token` alındı;
   negatif test için `demo-veli@ornek.local` (parent, bayraksız) için de
   ayrı bir `access_token` alındı.
5. **EF sunumu:** `npx supabase functions serve platform-admin`
   (**`--no-verify-jwt` KULLANILMADI** — talimata uyuldu). Tüm çağrılar
   gerçek, imzalı `Authorization: Bearer <JWT>` başlığıyla yapıldı.

---

## 2. 5 action — istek/yanıt özeti

Tüm çağrılar `demo-mudur` JWT'siyle (yetkili, `is_platform_admin=true`).

### a) `dashboard_stats`
İstek: `{"action":"dashboard_stats"}`
**200 OK.** Yanıt alanları mevcut ve dolu:
`data.okulSayisi=1`, `data.aktifAbonelik=0`, `data.mrr=0`,
`data.talep30g=0`, `data.yeniOkul30g=1`,
`data.durumDagilimi={yok:0,active:0,past_due:0,trialing:1,cancelled:0}`,
`data.donusum={denemeBaslatan:1,ucretliyeGecen:0}`, `data.yaklasan=[]`.
Tek-okul seed'i için beklenen değerler (1 okul, trial abonelik, henüz MRR yok).

### b) `get_org`
İstek: `{"action":"get_org","organizationId":"90000000-9999-0000-0000-000000000000"}`
**200 OK.** `data.kunye={id,name:"Demo Anaokulu",status:"active",createdAt}`,
`data.kurucu={fullName:"Demo Müdür",email:"demo-mudur@ornek.local"}`,
`data.sayilar={veli:1,cocuk:3,sinif:2,personel:3}`,
`data.abonelikGecmisi` = 1 kayıt (`planCode:"trial"`, `status:"trialing"`).
Tüm alanlar mevcut.

### c) `list_staff`
İstek: `{"action":"list_staff","organizationId":"90000000-9999-0000-0000-000000000000"}`
**200 OK.** `data` = 3 satır — `owner` (Demo Müdür), `teacher` (Demo
Öğretmen), `accounting` (Demo Muhasebe). Her satırda `userId/fullName/
email/role/joinedAt` dolu. **`parent` (Demo Veli) listede YOK** — beklenen
davranış (personel listesi veli hariç tutuyor) doğrulandı.

### d) `list_audit`
İstek: `{"action":"list_audit","organizationId":"90000000-9999-0000-0000-000000000000","limit":10}`
**200 OK.** `data=[]` — org için henüz audit kaydı yok (seed sonrası ilk
işlem bu turdaki `update_plan` olacaktı, o da org-bağımsız `plan.catalog_
updated` olduğundan bu org'un audit'ine düşmüyor). Boş dizi beklenen ve
sözleşmeye uygun (kart notu: "boş olabilir").

### e) `update_plan`
Önce DB durumu okundu (`plans` tablosu, `starter` satırı):
`price_monthly=0.00, max_children=50, max_staff=8,
features={"ai":false,"fees":false,"lottery":false}`.

İstek: `{"action":"update_plan","code":"starter","priceMonthly":299.5,
"maxChildren":50,"maxStaff":8,"features":{"fees":true,"lottery":false,
"ai":false,"parent_portal":false,"excel_export":false,"multi_branch":false}}`
**200 OK** `{ok:true}`.

**DB doğrulaması:** `plans.starter` → `price_monthly=299.50` ✓,
`features` = gönderilen 6 anahtarlı obje ✓.
**Audit doğrulaması:** `audit_log`'da yeni satır — `action='plan.catalog_
updated'`, `organization_id` **NULL** (plan kataloğu org-bağımsız — beklenen),
`actor_id` = demo-mudur'un user id'si, `diff` gönderilen tüm alanları
(code/price_monthly/max_children/max_staff/features) birebir taşıyor.

**Geri alma:** aynı action, `priceMonthly:0, maxChildren:50, maxStaff:8,
features:{"ai":false,"fees":false,"lottery":false}` (DB'den okunan orijinal
değerler) ile tekrar çağrıldı → **200 OK**. DB tekrar okundu:
`starter` → `price_monthly=0.00, max_children=50, max_staff=8,
features={"ai":false,"fees":false,"lottery":false}` — **seed durumuna
birebir dönüldü**.

---

## 3. Negatif kanıt

İstek (bayraksız kullanıcı `demo-veli@ornek.local`, parent rolü, JWT geçerli
ama `is_platform_admin=false`): `{"action":"dashboard_stats"}`
**401** `{"error":"yetkisiz"}` — beklenen. EF'in çift katmanlı yetki
kontrolünün (dosya başı yorumu §11.1 #23) erken-401 katmanı (`userClient`
ile kendi `profiles` satırını okuyup bayrağı kontrol etme) çalışıyor.

Ayrıca temizlik sonrası (bkz. §4) **aynı demo-mudur `access_token`'ı**
(bayrak `false`'a çekildikten SONRA, token hâlâ geçerliyken) ile tekrar
`dashboard_stats` çağrıldı → **401** `{"error":"yetkisiz"}`. Bu, kontrolün
JWT içeriğine değil CANLI `profiles.is_platform_admin` okumasına dayandığını
ayrıca kanıtlıyor (token cache'lenmiyor).

---

## 4. Temizlik

1. `is_platform_admin` bayrağı `demo-mudur` için `false`'a geri döndürüldü
   (`docker exec … psql -U postgres`, `protect_platform_admin_flag`
   tetikleyicisi servis rolüne izin verdiği için sorunsuz). DB'den doğrulandı
   — turdaki 4 seed kullanıcının tamamı `is_platform_admin=false`.
2. **`npx supabase db reset` YAPILMADI** (talimata uygun — yalnız §2.e'deki
   geri-alma update'i + bayrak kapatma yeterliydi; reset zaten §1'de
   yapılmıştı).
3. **`functions serve` durdurma — beklenmedik bulgu:** CLI'ın başlattığı
   süreç ağacı iki katmanlı (MSYS/git-bash PID'leri → gerçek Windows
   `node.exe`/`supabase.exe` PID'leri farklı numaralanıyor); `kill -9`
   yalnız git-bash sarmalayıcısını durdurdu, gerçek işi yapan Windows
   süreçleri ayakta kaldı. `Get-CimInstance Win32_Process` ile gerçek
   PID'ler bulunup `Stop-Process -Force` ile durduruldu — ama endpoint YİNE
   yanıt vermeye devam etti, çünkü **`supabase functions serve`'in
   gerçek sunucusu `supabase_edge_runtime_anaokulu` adlı Docker
   container'ıdır**; CLI süreci yalnız onu tetikleyip arka planda bırakıyor,
   CLI öldürülünce container YAŞAMAYA DEVAM EDİYOR. Kesin durdurma
   `docker stop supabase_edge_runtime_anaokulu` ile yapıldı — sonrasında
   `curl` `HTTP_STATUS:000` / `exit 28` (bağlantı zaman aşımı) döndürdü,
   yani EF artık gerçekten erişilemez durumda.
4. **Kapsam dışı bulgu (bilgi amaçlı, düzeltilmedi):** temizlik sırasında,
   bu turdan bağımsız, çok daha ÖNCE (yaklaşık 7 saat önce, muhtemelen
   önceki bir oturumdan kalma) başlatılmış, **`--no-verify-jwt` bayraklı**
   bir `functions serve platform-admin` süreç ağacı da host'ta askıda
   (orphan) bulundu. İncelemede: `docker ps` bu turun `db reset`'inin
   `supabase_edge_runtime_anaokulu` container'ını YENİDEN oluşturduğunu
   gösterdi ("Up N minutes", oluşturulma saati bu turun başlangıcıyla
   birebir örtüşüyor) — yani o eski orphan sürecin ARTIK gerçekten
   sunum yapan bir container'ı yoktu ve bu turun sonuçlarını
   ETKİLEMEDİ (tüm testler doğrulanabilir şekilde `--no-verify-jwt`
   OLMAYAN, bu turda oluşturulan tek container üzerinden geçti — yalnız
   bir container/port vardı, ikisi birden koşmuyordu). Yine de hijyen için
   o orphan süreç de bu turda durduruldu. Not: bu, verify_jwt'nin
   gateway katmanında (eksik/geçersiz JWT reddi) ayrıca test edilmediği
   anlamına gelir — bu turdaki tüm istekler zaten geçerli imzalı JWT
   taşıdığından, gözlenen 401'ler her durumda EF'in KENDİ (RPC guard'ından
   bağımsız) erken kontrolünden geldi; bu da görevin "EF↔RPC dikişi" hedefi
   için yeterli ve geçerli kanıttır.

---

## 5. SONUÇ: **GEÇTİ**

5/5 yeni action (`dashboard_stats`, `get_org`, `list_staff`, `list_audit`,
`update_plan`) gerçek Supabase'e karşı, gerçek imzalı JWT ile, yetkili
kullanıcı olarak **200** ve beklenen alan kümesiyle çalıştı; `update_plan`
DB + audit_log'da bağımsızca doğrulandı ve seed durumuna eksiksiz geri
alındı. Negatif test (bayraksız kullanıcı) **401 `yetkisiz`** ile beklendiği
gibi reddedildi, hem taze hem de bayrak-sonrası (canlı DB okuması) senaryoda.
Temizlik tam: bayrak kapatıldı, EF sunumu (CLI süreci + asıl
`supabase_edge_runtime_anaokulu` container'ı) durduruldu, endpoint fiilen
erişilemez durumda; `db reset` ikinci kez YAPILMADI.

Kod değişikliği yapılmadı; bu dosya commit EDİLMEDİ (kullanıcı kararı
bekleniyor).
