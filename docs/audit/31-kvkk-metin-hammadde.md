# 31 — Aydınlatma Metni Hammadde Tablosu (G31)

> **KAPANIŞ ŞERHİ 2026-08-21:** Dosya `30-kvkk-metin-hammadde.md` adından
> `31-kvkk-metin-hammadde.md`'ye alındı — hammadde G30 Tema v2'yi değil, G31 KVKK metin
> paketini besledi. Metinler G31'de yazıldı ve `legal_texts` v2.0 olarak 2026-08-20'de canlıya
> çıktı (PR #104 → PR #105, `main` = `4bdee86`). Repoda bu dosyaya başka atıf yoktur (`grep`
> ile teyit edildi); gövde DEĞİŞMEDİ.

**Tarih:** 2026-08-20 · **Tip:** Salt-keşif (hiçbir kod/DB/config dosyası
değiştirilmedi) · **Amaç:** `legal/aydinlatma.md`'nin bir sonraki avukat-onaylı
sürümünü yazacak kişi/ajan için hammadde — **metin burada YAZILMADI**, yalnız
kaynak-referanslı tespitler toplandı.

**Kaynaklar:** `docs/audit/08-kvkk-envanteri.md` (2026-08-09 tarihli veri
haritası + alt-yüklenici envanteri — bu rapor G26/G30'dan ÖNCEKİ bir
anlık görüntüdür, aşağıdaki tabloda **G26/G30 ile değişen her satır açıkça
işaretlendi**) + G26 KVKK sertleştirme migration'ları (20260818-20260822) +
G30 Faz 5/A-D migration'ları (20260825) + doğrudan kaynak dosya okumaları
(bu turda yapıldı, aşağıda dosya:satır ile gösterildi).

**Önemli metodolojik not:** `docs/audit/08-kvkk-envanteri.md` 2026-08-09
tarihli; `legal/aydinlatma.md` de bu tarihten sonra güncellenmedi (hâlâ "TASLAK
v0" ve saklama süreleri için `[süre — avukat/okul mevzuatıyla belirlenecek]`
placeholder'ı taşıyor — `legal/aydinlatma.md:108`). Ancak repo'nun KENDİSİ
2026-08-18 ile 2026-08-25 arasında (G26 + G30 Faz 5/A-D) saklama/imha,
erişim-logu ve rıza zincirinde ÖNEMLİ ölçüde ilerledi. Bu tabloda **her
satırın kaynağı en güncel migration/dosyadır** — 08-kvkk-envanteri.md yalnız
karşılaştırma/bağlam için anılır, tek başına güncel kabul edilmemelidir.

---

## 1. Süreç bazlı veri kategorileri tablosu

| Veri kategorisi | Süreç | Toplama yöntemi | Amaç | Üçüncü taraf | Saklama süresi |
|---|---|---|---|---|---|
| Çocuk kimlik bilgisi (ad-soyad, doğum tarihi, cinsiyet, sınıf) | **kayıt** | otomatik-olmayan (personel formu, `upsert_child_with_guardians` RPC) | Okula kabul, sınıf ataması, yoklama/gelişim takibinin anahtarı | Yok (yalnız Supabase altyapısı — bkz. §2) | Çocuk aktif olduğu sürece; ayrılan çocuk için **okul-tanımlı 1-120 ay** (varsayılan YOK — `retention_policies.data_category='ayrilan_cocuk'`, `retention_months` NULL=imha kapalı) sonra `purge_departed_children()` ile **gerçek (hard) silme + cascade** — kaynak: `supabase/migrations/20260820100000_g26_saklama_sema.sql:69-72`, `20260820110000_g26_saklama_imha.sql:242` (cron `purge-departed-children`, günlük 02:00) |
| Veli kimlik+iletişim (ad-soyad, telefon, e-posta) | **kayıt** | otomatik-olmayan (personel/veli formu) | Veliyle iletişim, teslim yetkisi doğrulama | Yok | children ile AYNI (yukarıdaki satır — `child_guardians` cascade ile birlikte silinir) |
| Veli TCKN (guardians.national_id) | **kayıt** | toplanmıyor (ölü kolon) | — | — | N/A — kolon şemada var ama hiçbir form/RPC yazmıyor, kaynak: `docs/audit/08-kvkk-envanteri.md:111` (2026-08-09 tarihli, bu turda G30 migration'larında tekrar aranmadı, DEĞİŞMEDİĞİ varsayılır) |
| Acil kişi / teslim yetkilisi (ad, yakınlık, telefon, teslim yetkisi) | **kayıt** | otomatik-olmayan (personel/veli formu) | Çocuğun güvenli teslimi | Yok | children ile aynı yaşam döngüsü (`child_contacts` cascade) |
| Personel izin verisi (tür — dahil "hastalık" —, tarih, not) | **personel** (bu görevin 8 sürecine dahil değil ama envanterde mevcut, tamlık için eklendi) | otomatik-olmayan (personel formu) | İzin yönetimi | Yok | Belirlenmemiş (personel istihdam ilişkisi süresi — ayrı bir retention kategorisi YOK, `retention_policies` yalnız 3 kategori destekliyor: `ayrilan_cocuk`/`islem_kaydi`/`on_kayit_basvurusu`, kaynak: `supabase/migrations/20260825160000_g30_on_kayit_saklama.sql:70`) |
| **Ön-kayıt başvurusu**: çocuk ad-soyad, doğum tarihi, cinsiyet, **TCKN (opsiyonel)**, veli ad-telefon-email, **öncelik BEYANI** (engelli kardeş vb., otomatik bayrağa DÖNÜŞMEZ), **özel nitelikli sağlık beyanı** (alerji/hastalık/ilaç/özel durum, ayrı serbest metin alanları) | **ön-kayıt** (G30 Faz 5/C, YENİ) | **otomatik olmayan ama KİMLİKSİZ** — herkese açık `/on-kayit` formu, `public-prereg` Edge Function (`verify_jwt=false`), Turnstile bot-koruması + IP hız sınırı | Kura başvuru sürecinin dijitalleşmesi; sağlık verisi personelin sağlık-adımı formunu önceden doldurabilmesi için toplanıyor | **Cloudflare Turnstile** (yalnız bot-doğrulama sinyali — bkz. §2) | **DEFAULT 1 AY** — `retention_policies` satırı her yeni org için otomatik `('on_kayit_basvurusu', 1)` ile açılır (kaynak: `supabase/migrations/20260825160000_g30_on_kayit_saklama.sql:76-89`); org owner panelden değiştirebilir. TCKN ayrıca ayrı bir görüntüleme-logu kapısından geçer: `reveal_prereg_national_id` + `log_pii_view` (kaynak: aynı dosya satır 43-46, 80-81) |
| Ön-kayıt KVKK/sağlık rızası (iki ayrı `legal_texts` sürümü: `kvkk_aydinlatma` genel + `health_data` özel) | **ön-kayıt** | otomatik-olmayan (kimliksiz formda checkbox) | Açık rıza kanıtı | Yok | `prereg_submissions` ile birlikte (yukarıdaki satır — 1 ay varsayılan) — kaynak: `supabase/migrations/20260825150000_g30_on_kayit_sema.sql:296,307` |
| **Dekont/mali belge**: veli tarafından yüklenen banka dekontu görseli (PDF/JPG/PNG/WEBP), beyan edilen tutar, ret/onay gerekçesi | **aidat-dekont** (G30 Faz 5/B, YENİ) | otomatik-olmayan (veli portalı yükleme, magic-byte doğrulamalı) | Aidat ödemesinin muhasebeleştirilmesi | Yok (Supabase Storage private bucket, yalnız owner/admin+accounting) | **Belirlenmemiş** — G30'da bu kategoriye özel bir `retention_policies` girdisi YOK (yalnız `invoice_id`/`child_id` cascade ile silinir); dekont GÖRSELİNİN KENDİSİ genellikle veli banka hesap/IBAN bilgisini gösterebilir — **bu turda YENİ tespit edilen bir gözlem** (kaynak: `supabase/migrations/20260825130000_g30_dekont_sema.sql:83-101`, `file_mime` CHECK satır 107-108), aydınlatma metnine mali belge kategorisi olarak eklenmesi önerilir |
| Gelir/gider kaydı (kategori, tutar, belge no) | **aidat-dekont** (G30 Faz 5/A, YENİ) | otomatik-olmayan (owner/admin/accounting formu) | Okul mali kayıtları | Yok | Belirlenmemiş — organizasyon mali verisidir, çocuk/veli kişisel verisi taşımaz (yalnız `description` serbest metin alanına biri isim yazarsa risk oluşur — kaynak: `supabase/migrations/20260825110000_g30_gelir_sema.sql:37-60`) |
| Aidat/fatura durumu (`invoices`), tahsilat (`payments`) | **aidat-dekont** | otomatik (fatura üretimi) + otomatik-olmayan (tahsilat girişi) | Aidat takibi | Yok | children ile aynı yaşam döngüsü (cascade) — özel bir retention kategorisi YOK |
| **Özel nitelikli sağlık verisi** — kan grubu, alerji, kronik hastalık, diyet, düzenli ilaç, acil durum protokolü, özel durum notu (`child_health_profiles`) | **sağlık** | otomatik-olmayan (personel formu, `save_health_profile` RPC, `health_data` rızası ZORUNLU — rıza yoksa fail-closed reddedilir) | Çocuğun güvenli bakımı, acil müdahale | Yok | children ile aynı yaşam döngüsü. **Okuma ERİŞİMİ artık loglanıyor** (`health.viewed` audit satırı + IP — G26 ile eklendi, kaynak: `supabase/migrations/20260822110000_g26_erisim_log_okuma.sql:14-18`; ESKİ durum — okuma hiç loglanmıyordu — `docs/audit/08-kvkk-envanteri.md:18,802` idi, ARTIK GEÇERLİ DEĞİL) |
| İlaç uygulama kaydı (`medication_logs` — ilaç adı, not, zaman) | **sağlık** | otomatik-olmayan (öğretmen formu, `log_medication` RPC, aynı sağlık rızası kapısı) | Verilen ilacın izlenebilir kaydı (append-only, hiç silinmez/değişmez) | Yok | Belirlenmemiş — sağlık kategorisi genel yaşam döngüsüne tabi |
| Günlük rapor sağlık-yakın alanları (mood/meals/nap/toilet) | **sağlık** (envanterde özel=true işaretli, ama rıza kapısı YOK) | otomatik-olmayan (öğretmen formu) | Günlük veli bilgilendirmesi | Yok | children ile aynı yaşam döngüsü |
| Gelişim raporu (dönemsel öğretmen değerlendirmesi) | **sağlık/eğitim sınırı** | otomatik-olmayan (öğretmen formu) | Gelişim takibi, veliye karne | Yok — **AI özet üretiliyor, bkz. §2 Gemini** | children ile aynı yaşam döngüsü |
| **Çocuk fotoğrafı** (profil + günlük rapor foto) | **fotoğraf-bülten** | otomatik-olmayan (personel yükleme) | Görsel kayıt, veliye paylaşım | Yok (Storage private bucket) | children ile aynı yaşam döngüsü; **rıza zorunlu** (`photo_consent`, `consents` tablosu tek doğruluk kaynağı — G26 ile TEK KAYNAK'a indirgendi, aşağıda not) |
| **Günlük Akış / Bülten** (`daily_bulletins`, `bulletin_child_notes`, `bulletin_photos`) — sınıf/org geneli günlük akış metni + fotoğraf + çocuğa özel not | **fotoğraf-bülten** (G23, sonradan Faz 6'da "Günlük Akış Okuma Oranı" ölçütüne temel oldu) | otomatik-olmayan (öğretmen formu) | Veli bilgilendirmesi | Yok | Belirlenmemiş |
| **Bülten okuma kaydı** (`bulletin_reads` — kim, ne zaman okudu) | **fotoğraf-bülten** | otomatik (veli bültenü açtığında) | Faz 6'nın "Günlük Akış Okuma Oranı" ölçütü (owner/admin özet ekranı) — **bu, G30 Faz 6 ile EKLENEN yeni bir amaç**: veli okuma DAVRANIŞI artık dolaylı olarak İZLENİYOR ve yönetim ekranında agrega gösteriliyor | Yok | Belirlenmemiş — kaynak: `supabase/migrations/20260815120000_g23_bulten_sema.sql:259` (tablo), Faz 6 K-E1 kararı (`apps/web/src/features/summaries/hesaplar.ts`, bu turda ayrıca doğrulanmadı — MEMORY.md referansı) |
| Rıza kaydı (`consents` — kim/ne zaman/hangi metin sürümü/hangi kanal) | **kayıt + sağlık + fotoğraf-bülten (kesişim)** | otomatik (form gönderiminde sistem damgalar) | Açık rıza KANITI | Yok | Belirlenmemiş (ayrı bir retention kategorisi YOK — süre avukat kararına bırakılmış). **G26 ile fotoğraf-rızası çift-kaynak sorunu KESİN OLARAK KAPANDI** — satır satır teyit edildi, bkz. §3 madde 5 (D2) |
| **Mesaj içeriği** (`messages.body` — veli-öğretmen mesajlaşması) | **mesajlaşma** | otomatik-olmayan (serbest metin) | Veli-personel iletişimi | Yok | Belirlenmemiş — serbest metin denetimsiz, sağlık dahil her türlü kişisel veri veli/personel tarafından buraya yazılabilir (`docs/audit/08-kvkk-envanteri.md:41`) |
| Servis/taşımacılık: şoför kimlik (ad, **TCKN opsiyonel**, telefon), araç plakası, rota ataması | **servis** | otomatik-olmayan (owner/admin formu) | Servis güzergâh yönetimi | Yok | Belirlenmemiş — kaynak: `supabase/migrations/20260813100000_g21_sofor_sema.sql:56-85` (TCKN kolon-grant'ı kısıtlı, `national_id` listede YOK — satır 222-238) |
| Devamsızlık kaydı (`attendance` — geldi/gelmedi/geç/izinli, teslim alan) | **devamsızlık** | otomatik-olmayan (öğretmen/owner formu) | Yoklama takibi, güvenli teslim | Yok | children ile aynı yaşam döngüsü |
| Mazeret bildirimi (`absence_notices` — tarih aralığı, tür, açıklama, opsiyonel belge) | **devamsızlık** | otomatik-olmayan (veli/personel formu) | Devamsızlık gerekçesi kaydı | Yok | children ile aynı yaşam döngüsü |
| **Devamsızlık UYARISI + SMS** (`attendance_alerts` — art arda devamsızlık eşiği aşılınca personel tetikler) | **devamsızlık** | otomatik (eşik taraması, cron) tetikleyici + otomatik-olmayan (personelin "Onayla ve gönder" kararı) | Veliyi art arda devamsızlık konusunda uyarmak | **Netgsm (SMS)** — bkz. §2 | Belirlenmemiş |
| İşlem güvenliği / erişim izi (`audit_log` — ~50 yazma eylemi + G26 ile `health.viewed`/`data.exported`) | **tüm süreçler (kesişim)** | otomatik (sistem, her RPC/EF çağrısında) | Denetim izi, güvenlik | Yok | **YENİ (G26): `islem_kaydi` retention kategorisi VAR ama hiçbir org için varsayılan/dolu satır YOK — süre 🔒 hukukçu kararı bekliyor, mekanizma bugün İNERT** — kaynak: `supabase/migrations/20260822130000_g26_erisim_log_saklama.sql:1-30` (`purge_audit_log()` + cron `15 2 * * *`, "prod'da bugün hiçbir org'un böyle bir satırı olmadığından fiilen inert"). `audit_log` ayrıca **G26 ile değiştirilemez** hale getirildi (insert/update/delete `public`/`anon`/`authenticated`'dan revoke edildi, yalnız SECURITY DEFINER RPC'ler/`service_role` yazabilir) — kaynak: `supabase/migrations/20260822100000_g26_erisim_log_sigorta.sql:9-20` |
| Kura başvurusu (aday çocuk kimlik + öncelik bayrakları) | **kayıt (kura)** | otomatik-olmayan (owner/admin formu) | Adil/denetlenebilir kura | Yok | Yerleşmeyen başvuru: **dönem sonu + 6 ay** sonra anonimleştirme (`anonimize_lottery_applications`, `20260804110000_consents.sql` — G31 turunda YENİDEN doğrulandı: G26/G30'un HİÇBİR migration'ı bu fonksiyona dokunmadı, bkz. §3 madde 5 D2) |

---

## 2. Üçüncü taraflar — hangi veri, hangi amaçla (kart özellikle istedi)

| Alt yüklenici | Durum | Hangi veri gidiyor | Amaç | Bölge/DPA notu | Kaynak |
|---|---|---|---|---|---|
| **Supabase** (DB + Auth + Storage + Edge Functions + platform logları) | Aktif — ANA veri işleyen | **Tümü** — kimlik, iletişim, özel nitelikli sağlık, mali, görsel, mesaj, IP (Auth/platform logları) | Uygulamanın tüm teknik altyapısı (barındırma, kimlik doğrulama, dosya depolama, sunucusuz fonksiyonlar) | Plan: **Frankfurt (AB)** — `teknik-mimari.md:1397,2988`; canlı proje bölgesi bu repodan doğrulanamıyor, Supabase panelinden teyit edilmeli. DPA gerekliliği not edilmiş, imzalanmış DPA'nın kendisi repoda yok | `docs/audit/08-kvkk-envanteri.md:825` |
| **Google Gemini** (AI asistan, model `gemini-3.6-flash`) | Aktif | **4 ayrı aksiyon, farklı veri kapsamıyla:** (1) **chat** — kullanıcının yazdığı HAM serbest metin (teknik filtre YOK, yalnız ekran uyarısı + modele "reddet" talimatı); (2) **development-report** — çocuk ad-soyad + agrega istatistik JSON (ham not/sağlık verisi GİRMEZ); (3) **finance-reminder** — veli hitap adı + çocuk ad-soyad + gecikmiş tutar + gecikme günü; (4) **official-letter** — belge türü + çocuk ad-soyad + kullanıcının yazdığı "amaç" serbest metni (chat ile aynı teknik boşluk, küçük ölçekli) | AI destekli özet/taslak üretimi (gelişim raporu özeti, aidat hatırlatma taslağı, resmi yazı taslağı, genel sohbet asistanı) | **Global endpoint** (AB-özel bölge parametresi YOK — Vertex AI'nin aksine); **aydınlatma metninde şu an hiç anılmıyor**; sohbet geçmişi sunucuda saklanmıyor (istemci state) | `supabase/functions/ai-assistant/index.ts:172-192,231-243,453-456,582-601,785-792`; `docs/audit/08-kvkk-envanteri.md:725-728,809,827` |
| **Cloudflare Turnstile** | Aktif (yalnız 2 herkese-açık formda) | Ziyaretçi IP/tarayıcı davranış sinyali (bot-doğrulama) — çocuk/veli KİMLİK verisi DEĞİL | Bot/spam koruması | Kayıt ekranı (`register.tsx`) + **G30 ile YENİ**: `/on-kayit` kimliksiz ön-kayıt formu (`public-prereg` EF) | `docs/audit/08-kvkk-envanteri.md:812,830` (register); `docs/plans/30-tema-v2.md` K5/K-C6 (ön-kayıt eklentisi, bu turda plan dosyasından teyit edildi, migration'da ayrıca doğrulanmadı) |
| **Sentry** (hata telemetrisi) | **Pasif** — `VITE_SENTRY_DSN` boşsa SDK hiç indirilmiyor (tam no-op); G25 sonrası hâlâ pasif olduğu bu turda YENİDEN doğrulanmadı, `docs/audit/08-kvkk-envanteri.md:829` tarihli bilgi esas alındı | Bugün **hiçbir veri gitmiyor**. DSN açılınca: hata olayı + breadcrumb'lar — frontend'de `beforeSend`/scrub YAPILANDIRMASI YOK (`sendDefaultPii` yalnız SDK varsayılanına — `false` — güveniliyor, açıkça yazılmamış); arama kutusu metinleri (çoğunlukla çocuk adı) PostgREST GET URL'sine gömülüyor, fetch breadcrumb'ı bunu taşıyabilir | KVKK riski DSN AKTİFLEŞMEDEN ÖNCE `beforeBreadcrumb` + `sendDefaultPii:false` eklenmesini gerektiriyor — bu bir KOD değişikliği, bu görevin kapsamı DIŞINDA, yalnız NOT düşülüyor | `docs/audit/08-kvkk-envanteri.md:702,810,829,844` |
| **Netgsm** (SMS — devamsızlık uyarısı) | **Kodlanmış ama canlı-kapalı** — `SMS_MODE` secret'ı tam olarak `'live'` değilse Netgsm'e HİÇ çıkılmaz, kayıt `test_modu=true` ile sahte-olmayan bir TEST başarısı olarak işaretlenir (fail-safe tasarım) | Canlı moda alınırsa: veli **telefon numarası** + SMS metni (**[Öğrenci Adı] + [Gün Sayısı] + [Okul Adı] + [Sınıf]** şablon değişkenleri — çocuk adı + devamsızlık gün sayısı SMS gövdesine giriyor) | Art arda devamsızlık uyarısı | Kimlik bilgisi (usercode/password) URL query-string'e değil POST gövdesine taşınıyor (G24 KR-1 düzeltmesi); hata mesajları sağlayıcı-nötr tutuluyor, ham fetch hatası Sentry'ye/console'a raporlanmıyor | `supabase/functions/manage-attendance-alerts/index.ts:1-4,51-54,398-402,433-478` |
| **Supabase Auth e-postası** (dahili SMTP, Resend HENÜZ bağlanmadı) | Aktif (fiili alt yüklenici) | Davet/doğrulama/şifre-sıfırlama e-postaları: alıcı e-posta + ad | Kimlik doğrulama akışları | Resend'e geçilene kadar Supabase'in kendi gömülü e-posta servisi — şablon içeriği bu repoda görünmüyor (panelden yönetiliyor) | `docs/audit/08-kvkk-envanteri.md:722,811,828` |
| **Resend** (e-posta) | Planlı, ERTELENDİ (Hafta-17, 🔒 kullanıcı adımı) | Bugün HİÇBİR şey — henüz entegre değil | — | DPA henüz yok | `docs/audit/08-kvkk-envanteri.md:831`; CLAUDE.md "Domain + Resend: ERTELENDİ" |
| Font CDN / harita / analitik | **Yok** | — | — | Fontlar npm ile bundle'a gömülü (self-host), analytics/tracking scripti yok | `docs/audit/08-kvkk-envanteri.md:813,832` |

---

## 3. G30 ile eklenen/değişen kalemler (özet — yazım kartına özel dikkat)

1. **Ön-kayıt (`/on-kayit`)** — tamamen YENİ, kimliksiz bir kişisel veri toplama
   yüzeyi (çocuk+veli+TCKN opsiyonel+sağlık beyanı), `legal/aydinlatma.md`'de
   HİÇ yok. Kendi rıza akışı var (iki ayrı `legal_texts` sürümü) ama ana
   aydınlatma metnine entegre değil.
2. **Dekont/mali belge yükleme** — veli artık banka dekontu GÖRSELİ yüklüyor;
   bu görsel muhtemelen IBAN/hesap bilgisi içerir — önceki envanterde YOKTU.
3. **Bülten okuma takibi** (`bulletin_reads`) + Faz 6'nın "Günlük Akış Okuma
   Oranı" özet ekranı — veli DAVRANIŞININ (ne zaman/okudu mu) yönetim
   tarafından agrega görünürlüğü YENİ bir amaç, aydınlatma metninde
   "işlem güvenliği/hizmet kalitesi" gerekçesiyle anılmalı.
4. **G26 ile KAPANAN eski eksikler** (aydınlatma metni yazarken ESKİ
   08-kvkk-envanteri.md bulgularını TEKRARLAMAMAK için önemli):
   - Sağlık verisi OKUMA erişimi artık loglanıyor (`health.viewed`).
   - `audit_log` artık değiştirilemez (immutable) + saklama mekanizması VAR
     (henüz aktif değil, süre bekliyor).
   - Ayrılan çocuk için GERÇEK silme/anonimleştirme cron'u ÇALIŞIYOR
     (`purge_departed_children`) — eskiden yalnız soft-delete idi.
   - Veri dışa aktarma (`veriPaketiIndir`) artık audit'e yazılıyor
     (`log_data_export`).
5. **D2 (G31 turunda KAPATILDI) — önceki 3 "doğrulanmadı" maddesi:**
   - **Fotoğraf rızası çift-kaynak sorunu — GERÇEKTEN KAPANDI (satır satır
     teyit edildi).** `supabase/migrations/20260819110000_g26_riza_rpc.sql`
     satır 266,272,304 (`set_consent`) VE satır 597-657 (`upsert_child_with_
     guardians`) İKİSİ DE artık AYNI transaction içinde HEM `children.
     photo_consent` HEM kanonik `consents` tablosuna yazıyor — dosyanın
     kendi başlık yorumu satır 16-19: "Çift kaynak (G08'in 'EN KRİTİK'i) —
     ... İkincisi ARTIK consents'e de yazar." Eski bulgu (personel formunun
     rızayı consents'e hiç yansıtmaması) ARTIK GEÇERLİ DEĞİL.
   - **`messages`/servis retention boşluğu — BİLİNÇLİ BİR TASARIM, boşluk
     DEĞİL.** `retention_policies.data_category` CHECK'i yalnız 3 değer
     kabul ediyor: `ayrilan_cocuk`/`islem_kaydi`/`on_kayit_basvurusu`
     (`20260825160000_g30_on_kayit_saklama.sql:70`) — bunlar SEÇİLDİ çünkü
     ÇOCUK KAYDINDAN BAĞIMSIZ yaşayabilirler (ayrılan çocuğun kalıntı verisi,
     audit_log'un kendisi, hiç öğrenciye dönüşmeyen ön-kayıt). Mesaj/servis/
     yoklama/sağlık dahil GERİ KALAN HER KATEGORİ zaten çocuk kaydının
     `purge_departed_children()` cascade'ine BİNİYOR (`on delete cascade`
     FK'leri, 08-kvkk-envanteri.md:798'de listeli) — AYRI bir retention
     satırına ihtiyaçları yok, bu GENEL KURALIN kendisi, mesajlaşmaya özgü
     bir eksik değil.
   - **Kura başvuru 6-ay anonimleştirme cron'u — G30 SONRASI DEĞİŞMEMİŞ.**
     `grep -rln anonimize_lottery_applications supabase/migrations/` TEK
     dosya döndürdü: `20260804110000_consents.sql` — G26/G30'un hiçbir
     migration'ı bu fonksiyona/cron'a DOKUNMADI.

---

## 4. Kapsam ve yöntem notu

- **Salt keşif** — bu görev boyunca hiçbir kaynak dosya, migration veya
  config değiştirilmedi (yalnız `Read`/`Grep`/`Bash grep` kullanıldı).
- Kaynak taraması `docs/audit/08-kvkk-envanteri.md`'nin 884 satırının
  TAMAMI yerine hedefli bölümler (veri haritası §1 baş kısmı, maskeleme
  §3, çıktı kanalları §3.3, açık eksikler §4.1-4.3, alt yüklenici listesi)
  + G26'nın 19 migration dosyasının başlık/gerekçe yorumları + G30 Faz
  5/A-D'nin 10 migration dosyasının şema/RPC gövdeleri üzerinden yapıldı —
  884 satırlık dosyanın ORTA kısmındaki tablo-satır-satır dökümü (ör.
  invoices/payments/consents/kvkk_requests/media_items/messages'ın TÜM
  kolonları) bu turda TEKRAR okunmadı, önceki denetimin kendi tablosuna
  güvenildi (bu görev "yeniden envanter çıkarmak" değil, "hammadde
  toplamak" idi).
- Bir sonraki yazım kartı bu tabloyu KAYNAK olarak kullanmalı ama §3'teki
  "doğrulanmamış" maddeleri kapatmadan nihai metne geçmemeli.
