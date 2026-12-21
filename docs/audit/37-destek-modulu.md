# 37 — Destek Modülü (G37) Kapanış Raporu

**Tarih:** 2026-08-26
**Dal:** `dev` (dal politikası — feature dalı AÇILMADI; her görev kendi commit'i,
push YOK — AP3 kapanışında toplu push kararı kullanıcıya sorulur).
**Spec:** `docs/superpowers/specs/2026-08-25-platform-admin-panel-ap3-design.md`
(Alt Proje 3/4 — platform admin paneli serisi; AP1 = G35, AP2 = G36 kapandı; AP4 =
denetim + impersonation sırada).
**Plan:** `docs/plans/37-destek-modulu.md` (Task 1-10).

---

## 1. Kapsam özeti

AP2'nin (G36) bıraktığı tek eksik — okulun platform sahibine ulaşabildiği tek kanal
abonelik talebiydi, abonelik-dışı konular (sorun/istek/şikayet/soru) için hiçbir kanal
yoktu — G37 ile **destek talebi (ticket) yazışması**na dönüştürüldü. Kullanıcı
kararları (K1-K6, ayrıntı `teknik-mimari.md` §5.5):

- **K1 Kim açar:** Kurucu + Yönetici (`org.settings`) — öğretmen/muhasebe/veli açamaz.
- **K2 Biçim:** Çok mesajlı yazışma (ticket) — açılış mesajı + iki taraflı yanıtlar.
- **K3 Yaşam döngüsü:** `open` → `answered` → (okul yanıtlarsa) `open` … → `closed`;
  iki taraf da kapatabilir; yeniden açma YOK.
- **K4 Sınıflandırma:** Kategori (`problem`/`request`/`complaint`/`question`) + öncelik
  (`low`/`normal`/`high`) okul seçer; platform önceliği değiştirebilir.
- **K5 Ek:** Talep başına 1 görsel (png/jpg, ≤ 2 MB); silme/değiştirme YOK.
- **K6 Bildirim:** Uygulama-içi zil (okul) + panel sayacı/okunmamış işareti (platform);
  e-posta YOK.

Ayrıntı: `docs/superpowers/specs/2026-08-25-platform-admin-panel-ap3-design.md` §2-10,
`docs/plans/37-destek-modulu.md` Task 1-10.

---

## 2. Teslim

**3 migration** (repo kökü, damga sırası `20260828140000` — G36'nın son damgası —
SONRASI):

| Migration | İçerik |
|---|---|
| `20260828150000_g37_destek_sema.sql` | `support_tickets`/`support_messages` şeması, RLS + `mfa_aal2_kapisi`, bileşik org-FK, `support-attachments` bucket (2 MB, png/jpeg) |
| `20260828160000_g37_destek_okul_rpc.sql` | 5 okul RPC (`open`/`reply`/`close_support_ticket`, `mark_support_ticket_read`, `finalize_support_attachment_row`) + `get_pending_counts` 4. genişleme (`destek_yaniti`) |
| `20260828170000_g37_destek_admin_rpc.sql` | 6 admin RPC (`admin_list/get/reply/close_support_ticket`, `admin_set_support_priority`, `admin_mark_support_ticket_read`) + `service_role` SELECT grant'ı + `admin_dashboard_stats`/`admin_list_org_audit` güncellemeleri (CREATE OR REPLACE) |

**11 yeni DEFINER RPC** — okul tarafı 5'i: 4'ü `org.settings` kapılı (abonelik
kapısı YOK) — `open_support_ticket`/`reply_support_ticket`/`close_support_ticket`/
`mark_support_ticket_read`; 5.si `finalize_support_attachment_row` rol kapısını
TAŞIMAZ, **YALNIZ `service_role`** çağırabilir (rol kontrolü `manage-support`
EF'inde yapılır, RPC'ye kadar gelen çağrı zaten yetkili sayılır) — + panel tarafı
6'sı (bayrak-kapılı `is_platform_admin`). Ayrıntı ve kolon/CHECK/RLS
`teknik-mimari.md` §7.2o.

**2 EF değişikliği:**
- `manage-support` (YENİ) — `request-upload`/`finalize`/`sign-view` üçlüsü
  (`manage-bulletin-photos` iskeleti; magic-byte doğrulama, idempotent finalize).
- `platform-admin` (+6 action) — `list_tickets`/`get_ticket`/`reply_ticket`/
  `close_ticket`/`set_priority`/`mark_ticket_read`; dashboard yanıtına `acikDestek`.

**7 yeni ekran/bileşen dosyası:**
- `apps/web/src/routes/settings/support.tsx` — okul liste (`/settings/support`)
- `apps/web/src/routes/settings/support-detail.tsx` — okul detay (`/settings/support/:id`)
- `apps/web/src/routes/admin/support/index.tsx` — panel kuyruğu (`/admin/support`)
- `apps/web/src/routes/admin/support/detail.tsx` — panel detay (`/admin/support/:id`)
- `apps/web/src/features/support/components/yeni-talep-dialog.tsx` — yeni talep diyaloğu
- `apps/web/src/features/support/components/yazisma-listesi.tsx` — paylaşılan yazışma bileşeni (okul + panel)
- `apps/web/src/features/support/components/ek-onizleme.tsx` — paylaşılan ek önizleme bileşeni

Destekleyici veri katmanı: `features/support/api.ts`, `attachment-api.ts`, `messages.ts`,
`zaman.ts` (yeni) + `features/platform-admin/api.ts`, `messages.ts` (genişletildi).
Rotalar AdminShell 5. öğe (`LifeBuoy`) ve Ayarlar "Destek" sekmesi olarak bağlandı;
ikisi de **lazy chunk** (entry bütçesine girmez, §3).

**Commit listesi** (`git log --oneline 9607dc5a..HEAD`, 18 commit; plan commit
`9607dc5a` bu aralığın dışında tutulur — açılış spec'i `c6dbbc50` `docs(destek):
platform paneli AP3 destek modulu tasarim spec'i (G37 acilis)`, plan `9607dc5a`
`docs(destek): G37 destek modulu uygulama plani (10 gorev, SDD)`):

| Görev | Commit | Konu |
|---|---|---|
| 1 | `b0bc4021` | `feat(destek): support_tickets + support_messages semasi, bucket ve audit katalogu (G37 Task 1)` |
| 1 fix 1 | `79a5d898` | `fix(destek): support_messages bilesik org FK + pgTAP iddiasi (G37 Task 1 fix 1)` |
| 2 | `8e391973` | `feat(destek): okul RPC'leri + ek satiri RPC'si + zil destek_yaniti sayaci (G37 Task 2)` |
| 3 | `a895041f` | `feat(destek): panel destek RPC'leri + acik_destek sayaci + resolve cakisma literali (G37 Task 3)` |
| 3 fix 1 | `ba09c0b7` | `test(destek): panel RPC pgTAP iddialari sertlestirildi — sira, gecersiz_durum, no-op audit (G37 Task 3 fix 1)` |
| 4 | `02f8649e` | `feat(destek): manage-support EF — imzali ek yukleme/dogrulama/goruntuleme (G37 Task 4)` |
| 4 fix 1 | `1d697cf1` | `fix(destek): manage-support finalize idempotent — kayitli ek replay/yarista silinmez (G37 Task 4 fix 1)` |
| 5 | `e29c8935` | `feat(destek): platform-admin EF +6 action, panel api/messages katmani ve @shared/support (G37 Task 5)` |
| 6 | `2cb90dac` | `feat(destek): okul tarafi destek katmani, /settings/support listesi ve yeni talep diyalogu (G37 Task 6)` |
| 6 fix 1 | `072157a3` | `fix(destek): yeni talep diyalogu Select kontrollu deger + hata testi hijyeni (G37 Task 6 fix 1)` |
| 7 | `b83a8261` | `feat(destek): /settings/support/:id detayi, paylasilan yazisma/ek bilesenleri ve zil destek_yaniti (G37 Task 7)` |
| 7 fix 1 | `db4172e3` | `fix(destek): kapatma onay etiketi diyalog kapatma ikonuyla cakismiyor + parite esigi (G37 Task 7 fix 1)` |
| 8 | `9c5f6fdf` | `feat(destek): /admin/support kuyrugu, nav ve dashboard karti + Tabs aria-controls borcu (G37 Task 8)` |
| 8 fix 1 | `bee9c58f` | `fix(destek): dashboard 5 istatistik karti lg'de 3+2 sarim, xl'de tek satir (G37 Task 8 fix 1)` |
| 9 | `1ba73b75` | `feat(destek): /admin/support/:id detayi — yazisma, yanit, oncelik, kapatma, ek (G37 Task 9)` |
| final 1 | `a8635ea4` | `fix(destek): manage-support finalize koruma dalları + hata anahtar sırası (G37 final 1)` |
| final 2 | `9664ef58` | `fix(destek): okul RPC satir kilitleri + rollback/yorum duzeltmeleri (G37 final 2)` |
| final 3 | `f0f9f1f0` | `fix(destek): kapali-not Turkcesi, olu sozluk anahtarlari, ef-cors-guard basliklari (G37 final 3)` |

Görev commit'leri 15 (Task 1-9 + 6 fix turu — Task 1/3/4/6/7/8); final düzeltme dalgası ayrıca 3 commit
(bağımsız fix incelemesinin bulguları). Bu kapanış raporu + `teknik-mimari.md` revizyonu
Task 10'un KENDİ commit'idir (bu aralığın dışında — bir sonraki commit).

---

## 3. Test sayıları (tam koşu — GERÇEK, doğrulama turu + final düzeltme dalgası sonrası)

Sıra: repo kökünde `npx supabase db reset` → `npx supabase test db`; ardından
`apps/web` içinde `npm run test -- --run` → `npm run lint` → `npm run build` →
`npm run check:bundle`.

| Adım | Sonuç |
|---|---|
| `npx supabase db reset` | Tüm migration zinciri (G01…G37, `20260828170000`e kadar) + `seed.sql` sorunsuz uygulandı. |
| `npx supabase test db` (pgTAP) | **Files=88, Tests=3948 — Result: PASS.** Dosya bazında: `87_g35_platform_panel.sql` 45/45 · `88_g36_talep_merkezi.sql` 45/45 · `89_g37_destek.sql` **98/98** (dosyadaki gerçek plan `select plan(98)`; task brief'teki "89: 88/88" bayat referanstı — bu rapor gerçek sayıyı taşır). |
| `npm run test -- --run` (vitest) | **231 test dosyası / 4099 test — TÜMÜ GEÇTİ, 0 skip.** |
| `npm run lint` | Temiz — 0 hata, 0 uyarı (`apps/web` + `packages/shared`). |
| `npm run build` | Başarılı; destek chunk'ları (`support-*.js`, `support-detail-*.js`) LAZY üretildi, entry listesinde DEĞİL. Rolldown'un `exceljs`/`analytics`/`index` büyük-chunk uyarıları ÖNCEDEN VAR, bu görevle ilgisiz. |
| `npm run check:bundle` | **BAŞARILI: ilk yükleme JS 228.77 KB / 260.00 KB bütçe** (boşluk 31.23 KB). |

Önceki devir kaydı (G36, `docs/audit/36-talep-merkezi.md`): pgTAP 87/3846 · vitest
227/4053 · bundle 228.38/260. pgTAP dosya sayısı 87→88 (+1, yeni `89_g37_destek.sql`),
iddia 3846→3948 (+102); vitest dosya 227→231 (+4), test 4053→4099 (+46); bundle
228.38→228.77 KB (+0.39 KB — yeni lazy chunk'ların paylaştığı ortak modül payı, entry
bütçe payı ANLAMLI değişmedi).

`for update` satır kilitleri + rollback/yorum düzeltmeleri (final dalga commit 2) ve
Türkçe metin/ölü anahtar/literal düzeltmeleri (final dalga commit 3) **davranış-nötr**
— iddia/test sayıları final dalgadan önce ve sonra AYNI kaldı (3948/4099).

---

## 4. EF dumanı — `manage-support` + `platform-admin` (GERÇEK, yerel yığın)

Ortam: `npx supabase functions serve` (`--no-verify-jwt` KULLANILMADI), gerçek
password-grant JWT'ler (`demo-mudur@ornek.local` owner, `demo-ogretmen@ornek.local`
teacher), `is_platform_admin` bayrağı `docker exec … psql` ile canlı açılıp kapatıldı
(G35/G36 emsali — token cache'lenmiyor, canlı bayrak okunuyor).

**8/8 madde GEÇTİ**, toplam **21 ayrı çağrı** (pozitif + negatif + idempotency +
magic-byte + rol negatifi + bayrak negatifi):

1. **Okul talep açma** — `POST rpc/open_support_ticket` (owner JWT) → **200**, uuid
   dönüşü.
2. **`manage-support` `request-upload`** (owner JWT) → **200**
   `{path, token, upload_sig}`.
3. **İmzalı PUT (gerçek PNG, magic-byte `89 50 4E 47…`)** → **200**.
4. **`finalize` (1. kez)** → **200** `{ok:true, content_type, size}`; **`finalize`
   (2. kez, AYNI path+upload_sig, replay)** → **200** aynı gövde, nesne SİLİNMEDİ
   (`storage.objects` count değişmedi) — Task 4 fix 1'in (idempotent finalize)
   canlı kanıtı. `sign-view` sonrası URL'ye GET → **200**, indirilen gövde 70 bayt,
   ilk 8 bayt PNG magic — nesnenin canlı kaldığının bağımsız kanıtı.
5. **İkinci `request-upload`, AYNI ticket** → **409** `{"error":"gecersiz_durum"}`.
6. **`sign-view` (owner)** → **200** `{url}`; **`sign-view` (teacher JWT — AYNI
   org'un öğretmeni, `org.settings` yetkisi YOK → RLS satırı göstermez)** →
   **404** `{"error":"bulunamadi"}` (varlık bilgisi sızdırmıyor).
7. **Magic-byte negatifi** — ikinci talepte `request-upload` sonrası PNG beyanlı ama
   düz-metin gövdeyle PUT → `finalize` → **400** `{"error":"gecersiz_girdi"}`; nesne
   SİLİNDİ (`storage.objects` 1 satıra döndü — yalnız ilk talebin geçerli eki kaldı).
8. **`platform-admin` 6 action + negatif** — bayrak `false` iken `list_tickets` →
   **401**; bayrak `true` → `list_tickets` (**200**, `hasAttachment`/`okunmamis`
   doğru) · `get_ticket` (**200**, `attachment_path` gövdede YOK, yalnız
   `hasAttachment`/`contentType`/`size`) · `mark_ticket_read` (**200**) ·
   `reply_ticket` (**200**) · `set_priority` (**200**) · `close_ticket` (**200**) ·
   `close_ticket` TEKRAR → **409** `gecersiz_durum`; bayrak tekrar `false` →
   **401**.
9. **Okul zili (`get_pending_counts.destek_yaniti`)** — reply ÖNCESİ **0**, reply
   SONRASI (kapatmadan önce) **1**, okul `mark_support_ticket_read` sonrası **0** —
   zincir doğrulandı.

**Ortam bulgusu (kod DEĞİL):** `platform-admin` EF'inin G37 action'larında payload
anahtarı **`ticketId`** (camelCase) — `manage-support`in `ticket_id` (snake_case)
kullanmasından FARKLI; ön yüz her ikisini de doğru gönderdiği için işlevsel kusur
YOK, yalnız EF'ler arası adlandırma tutarsızlığı (bilgi §6).

Temizlik: bayrak `false`'a geri döndürüldü, `functions serve` süreci durduruldu.

**Dürüst not — dumanın kapsamı final dalgayla ilişkisi:** yukarıdaki 21 çağrılık
duman turu fix dalgasından ÖNCE, HEAD `1ba73b75`'te koşuldu (Task 10A). `final 1`
commit'i (`a8635ea4`) `manage-support`in İKİ dalını değiştirdi: rol-reddi
`removeObject` koruması ve RPC-hata yeniden-okumada `latest && latest.attachment_
path !== path` guard'ı — ikisi de yalnız `resolveRole`in hata VERDİĞİ veya
`loadTicket`in `null` DÖNDÜĞÜ istisnai dallarda çalışır; yerel duman turunda bu
dallar HTTP ile TETİKLENEMEDİ (rol her zaman çözüldü, ticket her zaman okunabildi).
Duman turunun kanıtladığı NORMAL yol — `finalize` idempotent 200 + kayıtlı nesne
korunuyor (§4 madde 4) — bu iki dalın DIŞINDA kalır ve final dalgada
DEĞİŞMEDİ. Kontrolör kararı: bu iki istisnai dal için duman turu TEKRARLANMADI
(final dalganın kendi doğrulaması `npm run test -- --run tests/ef-cors-guard.
test.ts` 98/98 PASS + `functions serve manage-support` 10 sn hatasız boot ile
sınırlı kaldı, `final-fix-report.md`); scoped re-review (final dalganın kod
incelemesi) 10/10 ADDRESSED sonucuyla kapandı, yeni kırılma bulunmadı.

---

## 5. İki-tema canlı tur (GERÇEK, Playwright MCP, `npm run dev`)

Ortam: `npm run dev` (Vite, `localhost:5173`) + `npx supabase functions serve`,
viewport 1440×900. Tema kenar çubuğundaki "Temayı değiştir" düğmesiyle değiştirildi
(`localStorage`, kalıcı/global). **13 akış adımı × 2 tema = 27 PNG**
(`E:\Proje\Kayıt\.playwright-mcp\g37-duman\`, `.gitignore`'da — repoyu kirletmez;
12. adım yalnız koyu temada — modal tema düğmesini örtüyor).

| # | Adım | Ekran görüntüsü |
|---|---|---|
| 1 | Okul — `/settings/support` boş durum (Ayarlar "Destek" sekmesi, "Yeni destek talebi" düğmesi, Açık/Kapalı/Tümü sekmeleri, boş metin) | `01-ayarlar-destek-bos-{light,dark}.png` |
| 2 | Okul — "Yeni destek talebi" diyaloğu (Konu türü/Öncelik Select, Başlık, Açıklama, "Görsel ekle (isteğe bağlı)" + PNG seçimi, form diyalog kapanınca sıfırlanır) | `02-yeni-talep-dialogu-{light,dark}.png` |
| 3 | Okul — gönderim + detaya yönlendirme + ek önizleme ("Ekli görsel" kartı, Yazışma listesi) | `03-okul-talep-detay-{light,dark}.png` |
| 4 | Panel — `/admin` Genel Bakış (AdminShell "Destek" 5. nav öğesi; 5 stat kartı tek satırda; "Açık Destek Talebi 1" + "Destek taleplerini gör") | `04-admin-dashboard-{light,dark}.png` |
| 5 | Panel — `/admin/support` kuyruğu (okunmamış nokta, ataç ikonu, kategori pil, öncelik pili, "Yanıt bekliyor" rozeti) | `05-admin-destek-kuyrugu-{light,dark}.png` |
| 6 | Panel — `/admin/support/:id` detayı, yanıt öncesi (öncelik Select, ek kartı, okunmamış işareti açılınca düşer) | `06-admin-destek-detay-{light,dark}.png` |
| 7 | Panel — yanıt + öncelik değişimi (durum "Yanıtlandı", platform balonu mor/sağ, öncelik Yüksek→Normal, audit 4 satır) | `07-admin-yanit-sonrasi-{light,dark}.png` |
| 8 | Okul — zil satırı ("Destek yanıtı geldi — 1", rozet 4) | `08-okul-zil-destek-yaniti-{light,dark}.png` |
| 9 | Okul — liste satırı "Yanıt geldi" rozeti + okunmamış nokta + ataç | `09-okul-liste-yanit-geldi-{light,dark}.png` |
| 10 | Okul — detayda "Yanıt geldi" + mor platform mesajı (panel görünümünün aynası); zil 4→3 | `10-okul-detay-yanit-geldi-{light,dark}.png` |
| 11 | Okul — okul yanıtlıyor (durum "Yanıt geldi"→"Açık") | `11-okul-yanitladi-{light,dark}.png` |
| 12 | Panel — kapatma onay diyaloğu (× ikonu metinle ÇAKIŞMIYOR — Task 7 fix 1 kanıtı) + kapatma sonrası (rozet "Kapalı", öncelik Select disabled, yanıt kutusu yok) | `12-admin-kapatma-onayi-dark.png` + `12-admin-kapatildi-{light,dark}.png` |
| 13 | Okul — "Kapalı" + yanıt kutusu gizli (`textarea` DOM'da yok) | `13-okul-kapali-{light,dark}.png` |

**Konsol gözlemleri (tüm oturum):** 10 hata, 0 uyarı — hepsi bilinen ortam
artefaktları: 1× bayat oturumun `refresh_token` 400'ü (G36 emsali, `db reset`
sonrası yeniden girişten önce) · 2× aynı bayat oturumdan `manage-support` 401'i
(taze girişten sonra TEKRARLAMADI) · 5× `kong:8000` DNS hatası (yerel-ortam
artefaktı, aşağıda) · 2× bayrağı tur ortasında `false` yapılırken tetiklenen
`platform-admin` 401'i (beklenen davranış). **React `Select` uncontrolled→controlled
uyarısı GÖRÜLMEDİ** (G36'dan devreden uyarı Task 6 fix 1 ile kapanmış). Görsel
değerlendirme: iki temada da kontrast okunaklı, taşma yok, odak halkaları görünür;
kategori her yerde accent pill (semantic tone almıyor, §9 kuralı korunmuş), durum
rozetleri semantic; okul↔panel balon hizası/rengi birbirinin aynası.

**Yerel ortam notu (kod DEĞİL):** `manage-support` `sign-view`in imzalı URL'si
edge runtime'ın `SUPABASE_URL`'inden üretildiği için yerel `supabase functions
serve` altında `http://kong:8000` (container-içi ağ adı) döner — tarayıcı bunu
çözemez. Yolu/imzayı/içeriği DOĞRU (host'u `127.0.0.1:54321` yapınca 200/PNG);
barındırılan Supabase'de `SUPABASE_URL` genel adres olduğundan **üretimde
oluşmaz**. Ekran görüntüleri için yalnız `browser_evaluate` ile DOM'daki
`src`/`href` GEÇİCİ olarak yeniden yazıldı — uygulama kodu/DB değişmedi.

**SONUÇ: GEÇTİ.** 13 adımın tamamı hem AÇIK hem KOYU temada, gerçek giriş +
gerçek RLS/RPC/EF zinciriyle doğrulandı; **0 G37-kaynaklı konsol hatası**, 0 görsel
kusur.

---

## 6. Kapsam dışı + devir

### 6.1 Spec §10'dan bilinçli kapsam dışı (AYNEN)

- Ek silme/değiştirme, çoklu ek, görsel dışı dosya türü.
- Kapalı talebi yeniden açma (K3) — kapalıysa yeni talep açılır.
- E-posta/SMS bildirimi (K6); Realtime (30 sn `refetchInterval` yeterli görüldü).
- Atama, SLA, etiket, iç not, şablon yanıt.
- **İmpersonation ("okul olarak gör") ve platform denetim ekranı → AP4**
  (`teknik-mimari.md` §5.4 `support_sessions` tasarımı bağlayıcı kalır — G37 bunu
  DEĞİŞTİRMEDİ, yalnız §5.5'te ayrı olduğu netleştirildi).
- Okul detayında (`/admin/organizations/:id`) destek sekmesi → AP4 adayı (YAGNI).

### 6.2 AP2'den (G36) kalan borçlar — bu planda ele alınanlar

Spec §9 uyarınca G37'ye alınan üç AP2 borcu KAPANDI: `admin_resolve_subscription_
request` zaten-sonuçlanmış satır → `cakisma` (eskiden `gecersiz_girdi`, pgTAP 88
iddiası güncellendi) · `fetchAdminSubscriptionRequests(status)` parametre tipi
daraltıldı · `/admin/requests` VE `/admin/support` Tabs'ının `aria-controls` panel
bağı ikisine birden eklendi.

**Kalan AP2 borçları AP4'e devreder** (spec §9): `satirEtiketi` erişilebilir ad
(AP2 kuyruğunda okul adı düz metin, link değil) · plans anahtarı tek kaynak ·
`zaten_var` onError invalidate · `87:74` fikstür senkron notu · rollback prose-pointer.

### 6.3 G37'nin kendi devri — AP4 adayları (Final: DEFER, ledger)

Final incelemenin (Task 1-9 + final dalga) AP4'e bıraktığı kalemler: liste
sayfalama (kapalı talepler sınırsız birikir) · `KategoriPill` paylaşılan bileşeni
(kuyruk ekranıyla kopya sınıf) · `role="tabpanel"` `aria-labelledby` (3 sekme
grubu — AP2'den devreden borç) · mount-sonrası root-invalidate'in aktif detay
sorgusunu ikinci kez tetiklemesi (StrictMode dev'de 4×) · test kapsamı boşlukları
(grant-öncesi negatif probe, `limit_asildi` alt sınır, `finalize_support_
attachment_row`'un 4 kapısı ayrı ayrı, mutation `onError` toast'ları) ·
`errorResponse`'daki `listError` throw yolunda `removeObject` çağrılmaması (yetim
nesne; upsert emer) · kuyruk indeksi (`priority` metin sıralaması `case` ile
düzeltiliyor, ifade indeksi ileride) · `title`/`body`/`attachment_path` CHECK'lerinin
`btrim`siz olması (RPC'ler zaten trim ediyor) · `talep-olustur-dialog.tsx`'in AYNI
Select-undefined kalıbını taşıması (G36 emsali, henüz düzeltilmedi) ·
**`SUPPORT_OPEN_LIMIT`** (`packages/shared/src/support.ts`, `= 20`) ile SQL'deki
`open_support_ticket`nin `>= 20` sınırı (`20260828160000_g37_destek_okul_rpc.sql`)
ARASINDA otomatik bir bekçi/testi YOK — ikisi ELLE senkron tutuluyor; istemci
metni final dalgada bu sabiti tüketecek şekilde bağlandı (`features/support/
messages.ts` `hatalar.limit_asildi`) ama SQL tarafındaki sayısal literal AYRI
kalmaya devam ediyor. AP4'te bir pgTAP iddiasıyla (sabit ↔ CHECK/if eşiği) ya da
tek-kaynak bir katalog sabitiyle kapatılabilir.

**Turda görülen kozmetik (kod DEĞİŞTİRİLMEDİ, düzeltme ÖNERİLİR ama kapanışı
bloke ETMEZ):** `/admin` panelinde "Bekleyen Talep"/"Açık Destek Talebi" kartlarında
1440 px'te başlık+bağlantı sıkışıp 2-3 satıra kırılıyor (Task 8 fix 1 lg/xl
sarımını zaten düzeltti, kalan kısım kozmetik).

### 6.4 Kontrolör kararları (ledger `progress.md`'deki TÜM Ruling'ler)

- **Ruling — Ön-uçuş 1:** worktree/feature dalı AÇILMAZ, iş doğrudan `dev`'de — CLAUDE.md dal
  politikası (kullanıcı kararı 2026-08-20) SDD'nin "isolated workspace" adımına
  üstün — yanlışsa maliyet: yok (kullanıcı politikası).
- **Ruling — Ön-uçuş 2:** model seçimi sabit (Sonnet kodlar, Opus inceler) — CLAUDE.md
  orkestrasyon protokolü SDD Model Selection kademelerine üstün — yanlışsa maliyet:
  ucuz görevlerde fazla token.
- **Ruling — Task 1:** bileşik FK `(organization_id, ticket_id) → support_tickets
  (organization_id, id)` + `unique (organization_id, id)` EKLENİR (plan bunu
  yazmıyordu) — spec §3.3 "mesaj org'u = ticket org'u" garantisi DB'de zorlanmalı,
  repo bileşik-FK konvansiyonu — yanlışsa maliyet: fazladan bir unique index
  (ihmal edilebilir).
- **Ruling — Task 2 (a):** iki plan sapması da KABUL (review'a not olarak taşınır,
  pre-judge edilmez) — (1) `80_g30_bildirim_sayaclari.sql`ın `destek_yaniti`
  anahtarıyla güncellenmesi (G30 5/B-5/C kalıbı), (2) `service_role`e tablo
  grant'ı verilmemesi (Task 1 tasarımı), test mekaniği düzeltmesi — yanlışsa
  maliyet: yok.
- **Ruling — Task 2 (b):** Task 3 migration'ına `grant select on table public.
  support_tickets to service_role;` eklenir (+ 89'a 1 iddia) — EF service client
  okuma kalıbı CLAUDE.md'de kabul (`bulletin_photos` "grant … to service_role"
  emsali); spec'in "platform admin doğrudan SELECT YOK" sözleşmesi `authenticated`
  JWT içindir, değişmez — yanlışsa maliyet: `service_role`e gereksiz okuma yetkisi
  (zaten RLS-bypass rolü).
- **Ruling — Task 2 (c):** Task 3 admin `reply`/`close`/`set_priority` lookup select'lerine
  `for update` eklenir (Task 2 minor #1'in aynısını üretmemek için) — yanlışsa
  maliyet: yok.
- **Ruling — Task 3:** plan-mandated 3 Important için fix turu 1 açıldı (yalnız 89/87 test
  dosyaları) — kanıt boşlukları kapanmadan DB katmanı "bitti" sayılmaz —
  yanlışsa maliyet: bir fix turu.
- **Ruling — Task 3 (minor içi):** `admin_set_support_priority`e durum kapısı EKLENMEZ (UI
  Select kapalıda disabled; öncelik arşiv sınıflandırması olarak değişebilir) —
  yanlışsa maliyet: kapalı talepte gereksiz audit satırı.
- **Ruling — Task 4:** `finalize` idempotent yapılır (`attachment_path === path` → 200;
  kayıtlı ekle eşleşen nesne ASLA silinmez; `!ticket` dalında silme yok; RPC-hata
  dalında yeniden oku) — plan sapması 1'in bedeli, spec K5 "silme yok" ile
  tutarlı — yanlışsa maliyet: nadir yetim nesne (upsert emer).
- **Ruling — Task 6:** fix turu 1 açıldı — I1 (`value={kategori ?? ''}`) + M1 (hata testi
  `mockRejectedValue`, retry gürültüsü) — pristine test çıktısı zorunlu; emsal
  `talep-olustur-dialog.tsx`'e dokunulmaz (kapsam dışı bulgu, AP4 borcu) —
  yanlışsa maliyet: yok.
- **Ruling — Task 7:** onay etiketi "Evet, kapat" — HEM `SUPPORT_METIN` HEM
  `PLATFORM_ADMIN_METIN.destek` (Task 9 tekrarlamasın); test düz `getByRole`'a
  döner; M3 parite eşiği 49→51 aynı turda — yanlışsa maliyet: yok.
- **Ruling — Task 8:** grid `md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5` + Playwright
  1024/1280 görsel teyit zorunlu — yanlışsa maliyet: `lg`de 3+2 sarım estetik
  tercih.
- **Ruling — Task 10:** iki dispatch'e bölündü — 10A doğrulama (Opus: tam koşu + EF dumanı
  + iki-tema Playwright turu → `task-10-dogrulama.md`), 10B doküman (Sonnet:
  teknik-mimari + `docs/audit/37` + commit) — yanlışsa maliyet: yok.
- **Ruling — Final review sırası:** paralel dispatch (kod aralığı `9607dc5a..1ba73b75`,
  Task 10A doğrulama ile eş zamanlı; docs 10B sonra) — wall-clock için; risk: final
  review docs commit'ini görmez (docs ayrıca 10B incelemesinde) — bu rapor o
  ikinci incelemedir.
- **Ruling — Final fix dalgası:** tek fix dalgası = 2 bloker (`manage-support` rol-reddi
  `removeObject` koruması; "siz tarafından" Türkçesi) + ride-along (`latest null`
  guard, rollback `storage.objects` satırı, `ef-cors-guard` literalleri, ölü
  anahtar süpürmesi + `SUPPORT_OPEN_LIMIT` canlandırma, `org_audit` ders yorumu) +
  Minor 8 (okul RPC `for update`) + `cakisma` migration yorumu — brief
  `final-fix-brief.md`; Task 10A doğrulama bulguları gelince eklendi, sonra
  dispatch edildi.
- **Ruling — Fix dalgası SONRASI EF dumanı TEKRARLANMAZ** — değişen dallar (rol-reddi
  transient hata, `rpcError` null re-read) yerelde tetiklenemeyen hata yolları;
  normal yol (`finalize` idempotent 200) fix öncesi kanıtlı ve o dal değişmedi —
  yanlışsa maliyet: kapanış raporunda dürüst not (§4'teki "Dürüst not" bu
  ruling'in doğrudan uygulamasıdır).

### 6.5 Dersler (bu turdan devreden)

- **`db reset` sonrası tarayıcıda MUTLAKA yeniden giriş yapılmalı.** `supabase db
  reset` `auth.sessions`/`auth.refresh_tokens`'ı da sıfırlıyor; tarayıcıdaki eski
  access token PostgREST'i (JWT hâlâ kriptografik geçerli) kandırsa da Edge
  Function `auth.getUser()` ile GoTrue'ya sorduğundan `yetkisiz` döner. Kod kusuru
  DEĞİL — her yerel EF dumanı/tur öncesi tekrarlanacak bir adım.
- **Yerel `supabase functions serve` altında imzalı ek URL'leri `http://kong:8000`
  döner**, tarayıcı çözemez — edge runtime'ın `SUPABASE_URL`'i container-içi ağ
  adı olduğu için. Yol/imza/içerik DOĞRU; barındırılan Supabase'de `SUPABASE_URL`
  genel adres olduğundan üretimde oluşmaz. Ek önizlemesi gereken yerel turlarda
  bilinmeli (bu turda `browser_evaluate` ile yalnız DOM görünümü geçici
  düzeltildi).
- **`platform-admin` EF'inin action payload'ında anahtar `ticketId` (camelCase),
  `manage-support`inki `ticket_id` (snake_case)** — iki EF arasında adlandırma
  tutarsızlığı; ön yüz ikisini de doğru kullanıyor, işlevsel kusur YOK. Elle
  curl/Postman denemelerinde brief/döküman metnindeki snake_case'e güvenmeyip
  gerçek EF kaynağına (`supabase/functions/platform-admin/index.ts`) bakılmalı.
- **Fikstür/plan sayıları tur boyunca kayar** — `89_g37_destek.sql`ın planı Task
  1'de 26/27 iken Task 2'de 62/63, Task 3'te 88/90/98'e çıktı (fix turlarıyla);
  görev kartlarındaki ara sayılar KESİN DEĞİL, kapanış raporunda her zaman
  dosyadaki GERÇEK `select plan(N)` ve `test db` çıktısı esas alınmalı (bu
  raporun §3'ü bu yüzden 98/98 yazıyor, brief'in bayat "88/88"i DEĞİL).

---

## 7. Kapanış durumu

Kod TAMAM (Task 1-9 + final düzeltme dalgası, yerel `dev`, push YOK, HEAD `f0f9f1f0`).
Doğrulama (tam koşu + EF dumanı + iki-tema canlı tur) BAŞKA bir ajan tarafından
yapıldı ve raporlandı (`task-10-dogrulama.md`) — 0 Critical, 0 Important, 6 Minor
(hepsi bu raporun §6.3/§6.5'inde işlenmiş, biri final dalgada KAPANDI — "siz
tarafından" Türkçesi). Final kod incelemesi "With fixes" → tek fix dalgasıyla
kapandı (§6.4); fix dalgasının scoped re-review'u **10/10 ADDRESSED**, yeni
kırılma bulunmadı (§4 dürüst not). Task 10 ile `teknik-mimari.md` (§5.1, §5.5, §6.2, §7.2c, §7.2o,
§11.1 #20a/#23e/#23f, §11.2) revize edildi ve bu kapanış raporu yazıldı.
**Açık kalan tek şey AP3 serisinin geneli için toplu push kararı** (kullanıcıya
sorulacak — `git rev-list --count origin/dev..HEAD` ölçümü **54** (spec/plan/kapanış
dokümanları dahil; AP1 19 + AP2 14 + AP3 21 commit), bu dokümantasyon-düzeltme
commit'iyle **55** olur).
