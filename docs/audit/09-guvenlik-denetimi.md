# G09 · Güvenlik Denetimi

> **KAPANIŞ ŞERHİ 2026-08-21:** Yönetici özetindeki "yayında olan üründe şu anda açık
> duruyor" ifadesi 2026-08-10 anlık görüntüsüdür. Bulgular G27 turlarında kapatıldı ve
> 2026-08-18'de canlıya çıktı (PR #97 → PR #98, `main` = `e23707b`). Düzeltme raporları:
> `docs/audit/27-guvenlik-kritik.md`, `27-guvenlik-yuksek.md`, `27-guvenlik-orta.md`,
> `27-guvenlik-dusuk.md`. Gövde tarihsel kayıt olarak DEĞİŞMEDİ.

**Tarih:** 2026-08-10 · **Tip:** Keşif (salt-okunur — hiçbir kaynak dosya değiştirilmedi)
**Kapsam:** 8 kontrol alanı — sır yönetimi, veritabanı erişim kontrolü, kimlik doğrulama/oturum, yetkilendirme, girdi/çıktı, taşıma/başlıklar, bağımlılıklar, sızıntı.
**Yöntem:** 3 paralel denetim ajanı (migration/RLS · Edge Function/girdi-çıktı · advisor/sır/bağımlılık) + ana oturumda bağımsız doğrulama. **Her Kritik ve Yüksek bulgu canlı sistemden birinci elden kanıtlandı**: prod Postgres katalog sorguları (`pg_proc` ACL'leri, `storage.buckets`), canlı sitenin HTTP yanıt başlıkları ve yayındaki JavaScript paketi. Ajan çıktısı tek başına kanıt sayılmadı — iki ajan iddiası doğrulamada çürütüldü (§6).

> **Not:** Görev kartı gereği hiçbir açık kapatılmadı, hiçbir saldırı denemesi gerçek veri üzerinde çalıştırılmadı. Düzeltmeler G27'ye bırakıldı. Raporda hiçbir gerçek anahtar/parola değeri yazılmamıştır.

---

## Yönetici özeti

Sistemin güvenlik temeli **güçlü ve tutarlı**: 46 tablonun tamamında RLS açık, `USING (true)` tipi serbest politika sıfır, dinamik SQL sıfır, dosya yüklemede magic-byte (dosya imzası) kapısı fail-closed, canlı sitede altı güvenlik başlığının tamamı uygulanmış, üretimde kaynak haritası (source map) yayınlanmıyor, istemci paketinde `service_role` anahtarı yok, kod tabanında tek bir `console.error` var ve o da kişisel veri taşımıyor.

Buna karşılık **canlı sistemde bir yetki atlama açığı doğrulandı** ve yayında olan üründe şu anda açık duruyor:

1. **KRİTİK — İki veritabanı fonksiyonu kimlik doğrulamasız (`anon`) çağrılabiliyor.** `finalize_media_row` ve `delete_media_row`, `SECURITY DEFINER` oldukları için RLS'i tamamen atlar ve içlerinde **hiçbir** kimlik/rol/organizasyon kontrolü yoktur — tasarım gereği yalnız `service_role` çağırmalıydı. Migration `public` ve `authenticated` rollerinden yetkiyi geri almış ama **`anon` rolünden geri almayı atlamış**. Prod veritabanında birinci elden doğrulandı.
2. **YÜKSEK — Depolama kovalarında (storage bucket) MIME beyaz listesi yok.** Beş kovanın hepsinde `allowed_mime_types` boş; bu, yükleme akışındaki tüm uygulama-seviyesi kontrollerin atlanarak `Content-Type: text/html` ile dosya yüklenmesine ve imzalı bağlantı tarayıcıda açıldığında betiğin çalışmasına (kalıcı XSS) yol açabilir.
3. **YÜKSEK — Sentry üretimde aktif ve kişisel veri temizliği (scrub) yok.** G08'de "DSN açılmadan önce şart" diye işaretlenen kapı açılmış: canlı pakette gerçek DSN gömülü. Şu anda **CSP tesadüfen olayların gönderimini engelliyor** — yani sızıntı bugün gerçekleşmiyor, ama biri "Sentry çalışmıyor" diye CSP'yi düzelttiği an sızıntı devreye girer.

Bulgu dağılımı: **1 Kritik · 3 Yüksek · 6 Orta · 6 Düşük** (toplam 16).

Ürün **2026-08-07'de canlıya alındığı için** kartın "Yayın öncesi zorunlu" başlığı fiilen "**Acil — canlıda açık**" anlamına gelir; §4'te bu şekilde yazıldı.

---

## 1. Bulgu tablosu

| # | Önem | Alan | Bulgu | Dosya/konum | Sömürü senaryosu | Önerilen çözüm | Tahmini iş |
|---|------|------|-------|-------------|------------------|----------------|------------|
| 1 | **KRİTİK** | 2 · DB erişim | `finalize_media_row` + `delete_media_row` `anon` rolüne açık; `SECURITY DEFINER` (RLS atlar) ve içlerinde hiçbir yetki kontrolü yok | [20260807140000_media_db_cifti.sql:91-93,126-128](supabase/migrations/20260807140000_media_db_cifti.sql#L91-L128) — prod ACL: `anon_exec=true`, `auth_exec=false` | Herkese açık `anon` anahtarı (yayındaki JS paketinden okunur) ile kimliksiz `POST /rest/v1/rpc/finalize_media_row` çağrısı; rol kapısı, KVKK rıza-beyanı, sınıf sahipliği, `upload_sig` HMAC ve magic-byte kapılarının **tamamı** atlanarak istenen organizasyona sahte `media_items` satırı yazılır ve `audit_log`'a **istenen kişi adına** ("actor_id") sahte kayıt düşülür. `delete_media_row` ile aynı yolla medya satırı silinip `storage_path` geri döndürülür. Kuruluş/sınıf UUID'sini bilen en düşük yetkili kullanıcı (veli) bile bunu yapabilir | Migration ile `revoke execute on function public.finalize_media_row(...) from anon;` ve `... delete_media_row(uuid,uuid,uuid) from anon;` — sonra advisor yeniden çekilip listeden düştüğü doğrulanmalı | 0.5 sa |
| 2 | **YÜKSEK** | 5 · Girdi/çıktı | Beş depolama kovasının hiçbirinde `allowed_mime_types` yok → yüklenen dosyanın `Content-Type`'ı denetlenmiyor | Prod `storage.buckets`: `child-photos`, `class-media`, `documents`, `org-logos`, `report-photos` → hepsinde `allowed_mime_types = null`; [magic-bytes.ts:38-45](supabase/functions/_shared/magic-bytes.ts#L38-L45) | `request-upload` yalnız imzalı yükleme adresi döndürür; asıl dosya istemciden **doğrudan** depolamaya gider ve Edge Function o isteğin `Content-Type` başlığını hiç görmez. Yetkili bir kullanıcı `%PDF-` ile başlayıp gövdesinde `<script>` taşıyan bir dosyayı `Content-Type: text/html` ile yükler; magic-byte kapısı yalnız ilk 32 baytı okuduğu için geçer. Sonra imzalı bağlantı `download` seçeneği olmadan üretilip `window.open` ile açılınca tarayıcı HTML'i çalıştırır → `*.supabase.co` kaynağında kalıcı XSS | (a) Her kovaya `allowed_mime_types` ekle (asıl çözüm, depolama katmanında reddeder); (b) `createSignedUrl(path, ttl, { download: true })` ile `Content-Disposition: attachment` zorla (savunma derinliği) | 1 sa |
| 3 | **YÜKSEK** | 8 · Sızıntı | Sentry üretimde **aktif** (canlı pakette gerçek DSN) ancak kişisel veri temizliği yok — G08'in "DSN'den önce şart" kararı uygulanmadan DSN açılmış | Canlı paket `assets/index-*.js` içinde `…ingest.de.sentry.io`; [saas-deploy.yml:37](.github/workflows/saas-deploy.yml#L37); ham hata mesajı fırlatan yollar: [guards.tsx:156](apps/web/src/routes/guards.tsx#L156), `hooks/use-organization.tsx:43` | Arama kutusuna yazılan çocuk adları breadcrumb URL'leriyle, ham Postgres hata mesajları da tablo/kolon adlarıyla Sentry'ye (3. taraf, KVKK alt işleyeni) gider. **Bugün gerçekleşmiyor:** CSP'nin `connect-src` listesinde sentry.io yok, bu yüzden gönderim tarayıcıda engelleniyor. Risk, birisi "Sentry veri almıyor" diyip CSP'ye sentry.io eklediği anda **anında** aktifleşir | Scrub'ı (`beforeSend`/`beforeBreadcrumb` ile URL sorgu parametreleri + hata mesajı temizliği) CSP düzeltmesinden **ÖNCE** yaz. İki iş tek görevde birlikte yapılmalı, ayrı ayrı değil | 1 gün |
| 4 | **YÜKSEK** | 3 · Kimlik | Sunucu parola politikası istemciden zayıf: `minimum_password_length = 6`, `password_requirements = ""`; sızmış-parola koruması (HaveIBeenPwned) prod'da **kapalı** | [supabase/config.toml](supabase/config.toml) `[auth]`; istemci `PASSWORD_MIN = 10` ([packages/shared/src/auth.ts:4](packages/shared/src/auth.ts#L4)); prod advisor: `auth_leaked_password_protection` WARN | İstemcideki 10 karakter kuralı yalnız formda çalışır. Supabase Auth API'sine doğrudan istek atan biri (veya `updateUser` çağrısı) 6 karakterlik, sızıntı listelerinde bulunan bir parola belirleyebilir. Okul personeli hesabı ele geçirilirse tüm çocuk/sağlık verisi o rolün yetkisiyle erişilebilir hale gelir | Supabase panelinden minimum uzunluğu 10'a çek + "Leaked password protection" aç (kod değişikliği gerekmez, 🔒 kullanıcı adımı). `config.toml`'daki 6 değeri de 10 yapılıp tutarlılık sağlanmalı | 0.5 sa |
| 5 | ORTA | 2 · DB erişim | `invoice_status_recompute(uuid)` `SECURITY DEFINER` ve `anon`'a açık, iç yetki kontrolü yok | Prod `pg_proc`; yalnız `record_payment`/`cancel_invoice` içinden çağrılması gerekiyordu | Fatura UUID'sini öğrenen kimliksiz biri herhangi bir kiracının fatura durumunu okuyabilir (dönüş değeri) ve var/yok bilgisini ayırt edebilir (`fatura_bulunamadi` istisnası). Durum gerçeğe göre yeniden hesaplandığından **bütünlük bozulmaz**; risk bilgi sızıntısıyla sınırlı ve UUID tahmin edilemezliğine dayanır | `revoke execute ... from anon, authenticated;` — `SECURITY DEFINER` olduğu için diğer RPC'lerden çağrılması bundan etkilenmez | 0.25 sa |
| 6 | ORTA | 3 · Kimlik | Kayıt/giriş ekranlarında captcha (Turnstile) üretimde **devre dışı** | `VITE_TURNSTILE_SITE_KEY` [saas-deploy.yml:35-41](.github/workflows/saas-deploy.yml#L35-L41) listesinde yok → widget hiç render edilmiyor | Kod Turnstile'ı destekliyor ama prod build'e anahtar geçilmediği için kapalı. Otomatik hesap açma ve parola deneme akışına karşı yalnız GoTrue'nun kendi hız sınırı (`sign_in_sign_ups = 30`) kalıyor | Cloudflare Turnstile site anahtarını GitHub `vars`'a ekle ve Supabase panelinden captcha'yı zorunlu kıl (🔒 iki adımlı kullanıcı işi — mimaride zaten planlanmış) | 0.5 sa |
| 7 | ORTA | 5 · Girdi/çıktı | `org-logos` kovası **public** ve MIME beyaz listesi yok | [20260729100000_onboarding.sql:112-114](supabase/migrations/20260729100000_onboarding.sql#L112-L114) | #2'nin daha kötü varyantı: bu kovada imzalı bağlantıya bile gerek yok. Yazma yetkisi olan bir yönetici HTML yükleyip **herkese açık, kalıcı** bir adres elde eder; oltalama sayfası okulun güvenilen alan adında barındırılabilir | Kovaya `allowed_mime_types` olarak yalnız görsel türleri ekle (`image/png`, `image/jpeg`, `image/webp`) | 0.25 sa |
| 8 | ORTA | 5 · Girdi/çıktı | AI asistanın serbest sohbet yolunda kişisel veri filtresi yalnız istem-tabanlı (teknik zorlama yok) | [ai-assistant/index.ts:194-205,450-456](supabase/functions/ai-assistant/index.ts#L194-L205) | Modelin kişisel veriyi işlememesi yalnız sistem talimatıyla isteniyor; talimat atlatılabilir (prompt injection). Diğer aksiyonlar (`development-report`, `finance-reminder`) önceden azaltılmış toplu veri kullandığı için bu disipline sahip — açık yalnız serbest metin yolunda. G08'deki aynı bulgunun teknik teyidi | TCKN/telefon gibi net kalıpları sunucu tarafında maskele veya reddet; salt talimata güvenme | 0.5 gün |
| 9 | ORTA | 8 · Sızıntı | CSP ile Sentry yapılandırması çelişiyor — gözlemlenebilirlik sessizce çalışmıyor | [public/_headers:34](apps/web/public/_headers#L34) `connect-src 'self' https://*.supabase.co` | Güvenlik bulgusu değil, #3'ün ikiz yüzü: DSN aktif ama olaylar tarayıcıda engelleniyor, yani üretimde hata izleme fiilen yok. "Sentry'ye hiç olay düşmüyor" durumu yanlışlıkla "hata yok" diye okunabilir | #3 ile **tek görevde** ele al: önce scrub, sonra `connect-src`'e Sentry uç noktası | (#3'e dahil) |
| 10 | ORTA | 2 · DB erişim | `set_updated_at` fonksiyonunda `search_path` sabitlenmemiş | Prod advisor `function_search_path_mutable` | Tetikleyici (trigger) fonksiyonu; `public` şemasında nesne oluşturabilen bir saldırgan gerekir — Supabase varsayılanında `authenticated` bu yetkiye sahip değil, bu yüzden pratik risk düşük. Standart sertleştirme eksiği | `set search_path = public` ekle | 0.25 sa |
| 11 | DÜŞÜK | 5 · Girdi/çıktı | `documents`, `child-photos`, `report-photos`, `org-logos` kovalarında `file_size_limit` yok (yalnız `class-media`'da var) | Prod `storage.buckets` | Boyut kontrolü yalnız Edge Function'da ve **yükleme sonrası** çalışıyor; depolama katmanında ön engelleme yok | Kovalara `file_size_limit` ekle (`class-media`'daki 10 MB emsali) | 0.25 sa |
| 12 | DÜŞÜK | 6 · Taşıma | Edge Function'larda `Access-Control-Allow-Origin: *` | 13 fonksiyonun tamamında | Kimlik doğrulama `Authorization` başlığıyla (çerez değil) yapıldığından tarayıcı istekleri token'ı otomatik taşımaz — CSRF'e dönüşmez. Yine de kaynak kısıtlaması savunma derinliği sağlar | Üretim alan adıyla sınırla (davranış değişikliği riski düşük ama regresyon testi ister) | 0.5 sa |
| 13 | DÜŞÜK | 7 · Bağımlılık | `npm audit`: 2 yüksek, 0 kritik — `brace-expansion`, `nanoid` | `apps/web` | İkisi de dolaylı (transitive) bağımlılık, ikisi de hizmet kesintisi (DoS) sınıfı, düzeltmesi mevcut. Ürün çalışma zamanına doğrudan saldırı yolu görülmedi | Bir sonraki bakım turunda `npm audit fix` | 0.25 sa |
| 14 | DÜŞÜK | 3 · Kimlik | `get_invitation_preview` davetlinin e-posta adresini token sahibine açıyor | [20260728100000_invite_accept.sql:76](supabase/migrations/20260728100000_invite_accept.sql#L76) | Tasarım gereği: token davet e-postasından gelir, dolayısıyla token sahibi zaten adresi bilir. Token sızarsa e-posta da sızar — kabul edilmiş bir denge | Değişiklik önerilmiyor; karar olarak belgelenmesi yeterli | — |
| 15 | DÜŞÜK | 1 · Sır | E2E yardımcı dosyasında yerel geliştirme `service_role` anahtarı sabit olarak duruyor | [e2e/helpers/kurulum.ts:39-41](apps/web/e2e/helpers/kurulum.ts#L39-L41) | Bu, Supabase CLI'nin herkeste aynı olan, belgelenmiş yerel demo anahtarı; yalnız `127.0.0.1:54321`'e karşı kullanılıyor ve `process.env` varsa o kazanıyor. Gerçek sır değil. Risk, ileride birinin aynı kalıba gerçek anahtar koyması | Mevcut uyarı yorumu yeterli; değişiklik önerilmiyor | — |
| 16 | DÜŞÜK | 8 · Sızıntı | Doğrudan PostgREST sorgularında ham hata mesajı fırlatılıyor | [guards.tsx:156](apps/web/src/routes/guards.tsx#L156), `hooks/use-organization.tsx:43` | Uygulamada ErrorBoundary olmadığı için mesaj kullanıcı ekranına basılmıyor; tek çıkış yolu Sentry — yani etki tamamen #3'e bağlı. Edge Function'ların tamamı zaten sabit hata kodu döndürüyor, ham Postgres mesajı istemciye hiç gitmiyor | #3'teki scrub çalışmasının kapsamına alınsın | (#3'e dahil) |

---

## 2. Sağlam bulunan alanlar (kanıtla)

Denetimin büyük kısmı **temiz çıktı**; bunlar da bulgular kadar önemli çünkü hangi savunmaların gerçekten çalıştığını gösteriyor.

**Alan 1 — Sır yönetimi.** Git geçmişinde `.env` dosyası yok (yalnız iki `.env.example` izlenmiş). `.gitignore` `.env*` desenini `!.env.example` istisnasıyla doğru kuruyor. Yerel `apps/web/.env` yalnız `127.0.0.1` adresini ve Supabase CLI'nin herkese açık demo anahtarını taşıyor — gerçek prod değeri veya `service_role` yok. Üretim paketinde (`dist/`) `service_role` metni **sıfır** kez geçiyor; gömülü tek JWT'nin rolü `anon`. Gemini API anahtarı yalnız `Deno.env.get` ile sunucuda; istemciye hiç dönmüyor. Fonksiyon kodlarında sabit yazılmış (hardcoded) sır bulunamadı.

**Alan 2 — Veritabanı erişim kontrolü.** 46 `create table` ifadesinin tamamının karşılığında `enable row level security` var; RLS'siz domain tablosu yok. Tüm `create policy` blokları tarandı — `USING (true)` / `WITH CHECK (true)` **sıfır eşleşme**. 144 `SECURITY DEFINER` bloğunun tamamında `search_path` sabit (tek istisna gerekçesi kodda belgeli: pgcrypto için `public, extensions`). `v_dashboard_stats` view'i `security_invoker = true` ile tanımlı, yani RLS atlanmıyor. Prod advisor'da `rls_disabled_in_public`, `policy_exists_rls_disabled` ve `security_definer_view` bulguları **sıfır**. `idempotency_keys` ve `rate_limits` tablolarında RLS açık ama politika yok — bu, "kimse erişemez" varsayılanının doğru uygulanmış hali.

**Alan 2 ek — anon'a açık RPC'lerin tamamı denetlendi.** `anon` çağırabildiği 79 fonksiyonun her birinin gövdesi, kimlik kontrolü içerip içermediğine göre tek sorguda tarandı. `auth.uid()` / `current_role()` / `is_platform_admin` kontrollerinden **hiçbirini** içermeyen yalnız 7 tanesi çıktı: ikisi bu raporun Kritik bulgusu, biri #5, üçü yalnız tetikleyici olarak çağrılabilen fonksiyonlar (`handle_new_user`, `on_class_soft_delete`, `rls_auto_enable` — RPC olarak çağrılınca hata verir), biri de bilinçli olarak public olan `get_invitation_preview`. Yani "RPC = API" mimarisi geri kalan her yerde **tutarlı biçimde** uygulanmış.

**Alan 3/4 — Kimlik ve yetkilendirme.** Rol bilgisi her yerde veritabanından (`current_role()` → `organization_members`, `auth.uid()` üzerinden) geliyor; istemciden veya değiştirilebilir bir JWT alanından **gelmiyor**. `organization_members` tablosunda istemciye yalnız SELECT açık — INSERT/UPDATE/DELETE hiç yok; rol değişiminin tek yolu `change_member_role` ve bu fonksiyon kendi rolünü değiştirmeyi, son yöneticinin düşürülmesini, yönetici olmayanın yönetici ataması yapmasını ayrı ayrı engelliyor. Yani **rol yükseltme yolu bulunamadı**. `is_platform_admin` bayrağı `protect_platform_admin_flag` tetikleyicisiyle korunuyor. IDOR'a karşı tekrar eden ve yorumlarla belgelenmiş bir kalıp var: çocuk/sınıf kimliği alan her RPC, o kaydın çağıranın organizasyonuna ait olduğunu ayrıca doğruluyor. İstemci tarafındaki rota koruması (`RequireStaff`, `RequirePlatformAdmin` vb.) yalnız kullanıcı deneyimi içindir ve arkasında her zaman sunucu tarafı kapı vardır — kartın "menüyü gizlemek koruma değildir" uyarısı bu kod tabanında karşılanmış. Davet akışında token tek kullanımlık (`accepted_at`), süreli (`expires_at`) ve e-posta sahipliği kanıtı olarak kullanılıyor.

**Alan 5 — Girdi ve çıktı.** `dangerouslySetInnerHTML` kod tabanında **hiç kullanılmıyor**. Migration'larda dinamik SQL (`execute format` / dize birleştirme) **sıfır** — tüm RPC'ler parametreli; SQL enjeksiyonu yolu yok. İstemcide Excel/CSV dışa aktarma **hiç yok**, dolayısıyla formül enjeksiyonu konu dışı (G06 bulgusuyla tutarlı). Yükleme akışında `content_type` istemci beyanı değil, sunucunun ürettiği dosya yolunun uzantısından türetiliyor; üstüne magic-byte imza kapısı var ve beyaz liste dışı her tür fail-closed reddediliyor. SVG ve HTML uygulama beyaz listelerinde yok — #2'deki açık uygulama katmanında değil, depolama katmanındadır.

**Alan 6 — Taşıma ve başlıklar.** Canlı siteden alınan gerçek yanıt başlıkları altı denetimin de uygulandığını gösteriyor: `Content-Security-Policy` (varsayılan `'self'`, `object-src 'none'`, `frame-ancestors 'none'`), `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`. Başlıkların tek kaynaktan (`public/_headers`) yönetilmesi kararı prod'da fiilen doğrulandı.

**Alan 8 — Sızıntı.** Tüm `apps/web/src` içinde tek bir `console.error` var ve yalnız kanal durumu + organizasyon UUID'si yazıyor — çocuk adı, telefon, sağlık verisi veya token içermiyor. Edge Function'ların tamamı hata yanıtlarında sabit kod listesi kullanıyor; ham Postgres mesajı veya yığın izi (stack trace) istemciye dönmüyor. **Kaynak haritaları üretimde yayınlanmıyor**: paketteki `sourceMappingURL` yorumu duruyor ama `.map` adresine yapılan istek gerçek harita değil, tek sayfa uygulamasının `index.html` geri dönüşünü veriyor (Netlify yönlendirmesi) — yani harita dosyaları Sentry'ye yüklendikten sonra silinmiş.

---

## 3. Doğrulanamayan — çalışma zamanı testi gerektirenler

Statik analiz ve katalog sorgularıyla kesinleştirilemeyen, kanıt için canlı test isteyen maddeler. Görev kartı gerçek veri üzerinde saldırı denemesini yasakladığı için bunlar **bilinçli olarak test edilmedi**.

1. **#2'nin son halkası — depolama gerçekten `text/html` başlığını saklıyor ve geri sunuyor mu?** ACL ve kod analizi zinciri eksiksiz ama kesin kanıt, imzalı yükleme adresine elle seçilmiş bir `Content-Type` ile istek atıp ardından imzalı okuma adresinin yanıt başlığına bakmayı gerektirir. **Nasıl test edilir:** yerel Supabase yığınında (`supabase start`) tek seferlik bir test kovası açıp zararsız bir dosyayla denenmeli — üretimde değil.
2. **#1'in PostgREST üzerinden erişilebilirliği.** Veritabanı yetkisi (`has_function_privilege('anon', …) = true`) kesin; bunun `/rest/v1/rpc/finalize_media_row` uç noktasına yansıdığı PostgREST'in standart davranışıdır ama tek bir istekle teyit edilmelidir. **Nasıl test edilir:** yerel yığında, geçersiz UUID'lerle çağırıp dönen hatanın "yetki yok" değil "yabancı anahtar hatası" olduğunu görmek yeterlidir — bu, çağrının yetki kapısını geçtiğini kanıtlar ve hiçbir gerçek veriye dokunmaz.
3. **Prod Auth ayarlarının gerçek değerleri.** `config.toml` yalnız yerel geliştirmeyi bağlar; barındırılan projede minimum parola uzunluğu, e-posta doğrulama zorunluluğu (`enable_confirmations`) ve oturum süreleri panelden yönetilir. Sızmış-parola korumasının kapalı olduğu advisor'dan kesin, diğerleri değil. **Nasıl doğrulanır:** Supabase panel → Authentication → Providers/Policies ekranlarının ekran görüntüsüyle (🔒 kullanıcı adımı).
4. **Çıkışta oturumun gerçekten sonlanması.** `signOut()` çağrısının kapsamı (yalnız bu cihaz mı, tüm cihazlar mı) ve yenileme token'ının (refresh token) iptali kod okumasıyla kesinleştirilemedi. **Nasıl test edilir:** iki tarayıcıda giriş yapıp birinde çıkış yaptıktan sonra diğerinin token yenilemesinin reddedilip reddedilmediğine bakmak.
5. **Parola sıfırlama bağlantısının tek kullanımlık olması ve süresi.** GoTrue varsayılanları uygulanıyor görünüyor ama uygulama tarafında doğrulanamadı. **Nasıl test edilir:** test hesabıyla sıfırlama bağlantısını iki kez kullanmayı denemek.
6. **HTTP → HTTPS yönlendirmesi.** HSTS başlığı mevcut (ve `preload` işaretli), bu da tarayıcı tarafında zorlamayı sağlıyor; ancak sunucunun düz HTTP isteğine verdiği yanıt ayrıca doğrulanmadı.

---

## 4. Acil — canlıda açık olanlar

Kartın "Yayın öncesi zorunlu" başlığı, ürün 2026-08-07'de canlıya alındığı için burada **canlıda açık ve kapatılması şart** anlamına gelir. Sıra, iş yükü değil risk sırasıdır.

1. **Bulgu #1 — iki fonksiyonun `anon` yetkisinin geri alınması.** Tek satırlık iki `revoke` ifadesi; yetki atlama yolunu tamamen kapatır. Bu raporun tek kritik maddesidir ve diğer her şeyden önce gelir.
2. **Bulgu #2 ve #7 — depolama kovalarına MIME beyaz listesi.** Kalıcı XSS yolunu depolama katmanında kapatır; `org-logos` public olduğu için #7 aynı işin parçası sayılmalıdır.
3. **Bulgu #4 — parola politikası ve sızmış-parola koruması.** Kod değişikliği gerektirmeyen, panelden yapılan 🔒 kullanıcı adımı; hesap ele geçirme riskini doğrudan düşürür.
4. **Bulgu #3 + #9 + #16 — Sentry temizliği.** Buradaki kural sıralamadır: **scrub yazılmadan CSP'ye Sentry eklenmemelidir.** Bugün sızıntının gerçekleşmiyor oluşu bir tesadüftür, tasarım değil; bu maddeyi "sonra hallederiz" listesine koymak, ilk gözlemlenebilirlik düzeltmesinde kişisel veri sızıntısına dönüşür.

Bulgu #5 (`invoice_status_recompute`) teknik olarak #1 ile aynı kök nedene sahip olduğundan, #1'in migration'ında birlikte ele alınması doğaldır.

---

## 5. Kök neden değerlendirmesi

Kritik bulgu bir dikkatsizlik değil, **yapısal bir boşluğun** ürünü ve tekrarlanabilir:

Migration `revoke ... from public` ve `revoke ... from authenticated` yazmış. PostgreSQL'de `PUBLIC`, "herkes" anlamına gelen sözde roldür ve ondan yetki geri almak, rollere **ayrı ayrı verilmiş** yetkileri kaldırmaz. Supabase kurulumu `anon`, `authenticated` ve `service_role` rollerine varsayılan olarak fonksiyon çalıştırma yetkisi verdiğinden, `authenticated` açıkça geri alınmış ama `anon` yetkisi yerinde kalmıştır. Yazarın niyeti kodun kendi yorumunda açıkça belgelidir ("İKİSİ DE yalnız `service_role`'e grant edilir") — yani tasarım doğru, uygulama eksik.

Bundan çıkan kalıcı ders, G27'de tek tek düzeltmekten daha değerli: **bir fonksiyonun yetkisi geri alınırken `anon` ve `authenticated` her zaman birlikte ve açıkça yazılmalıdır.** Bu tür sapmaları yakalamanın ucuz ve kesin yolu, prod'a karşı düzenli olarak "anon çağırabildiği halde içinde kimlik kontrolü olmayan `SECURITY DEFINER` fonksiyonlar" sorgusunu koşturmaktır — bu denetimde kritiği bulan da tam olarak o sorgudur ve bir CI adımına dönüştürülebilir.

Aynı desen ikinci bulguda da görülüyor: uygulama katmanında dört ayrı kapı (beyaz liste, uzantı türetme, magic-byte, HMAC) titizlikle kurulmuş, ama **depolama katmanının kendi kapısı** (`allowed_mime_types`) boş bırakılmış. İki bulgu da "iş mantığı doğru, platform varsayılanı denetlenmemiş" ailesindendir.

---

## 6. Yöntem notu — çürütülen iddialar

Ajan çıktıları doğrulanmadan rapora alınmadı; üç iddia elendi:

- **"Dört migration'da `SECURITY DEFINER` fonksiyonların `search_path`'i sabitlenmemiş"** (ana oturumun kaba grep'i) — yanlış. O dosyalarda hiç `SECURITY DEFINER` fonksiyon yok; grep başka bağlamdaki metne takılmıştı.
- **"`lottery_shuffle` kura bütünlüğü açısından riskli, `search_path` sabitlenmeli"** — pratik etkisi yok. Prod ACL sorgusu fonksiyonun `SECURITY DEFINER` **olmadığını** ve `anon`/`authenticated` rollerinin **hiçbirinin** çalıştırma yetkisi bulunmadığını gösterdi.
- **"Üretimde kaynak haritası yayınlanıyor"** (`.map` isteğine 200 dönmesi) — yanlış pozitif. Dönen 200, tek sayfa uygulamasının `index.html` geri dönüşü; yanıtın `Content-Type`'ı `text/html` ve içeriği 1917 baytlık HTML, gerçek harita değil.

Buna karşılık ajanların iki iddiası doğrulamada **güçlendi**: kritik bulgu canlı ACL sorgusuyla, depolama bulgusu da prod `storage.buckets` tablosuyla birinci elden teyit edildi.

---

## Kapsam dışı bulgular

- **Gözlemlenebilirlik fiilen çalışmıyor.** Bulgu #9 bir güvenlik açığı değil ama operasyonel olarak önemli: üretimde Sentry'ye hiçbir olay ulaşmıyor. "Hata raporu gelmiyor" durumunun "hata yok" diye yorumlanması riski var.
- **Dev Supabase projesi boş.** `anaokulu-dev` projesinde hiç depolama kovası yok ve advisor yalnız iki uyarı döndürüyor; migration'lar bu ortama uygulanmamış görünüyor. Denetim bu yüzden prod üzerinden yürütüldü (salt-okunur sorgularla). Dev ortamın prod ile eşitlenmesi, ileride bu tür yetki sapmalarının canlıya çıkmadan yakalanmasını sağlar.
