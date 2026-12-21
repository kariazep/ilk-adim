# G24 · Devamsızlık Uyarı Sistemi — Uygulama Planı

**Kart:** `docs/gorev-kartlari/G24-devamsizlik-uyari.md` · **Bağımlılık:** G20 (lokasyon), G22 (vasi/veli)
**Dal:** `feat/g24-devamsizlik-uyari` — `feat/g23-gunluk-bulten` (uç `37bff59`) üzerine açılır (zincir: g19→…→g23→g24).
**Taban:** pgTAP 61 dosya / 2284 PASS · vitest 169 dosya / 2851 test · bundle 259.27/260 KB (boşluk **0.73 KB**) · design-guard yeşil.
**Tarih:** 2026-08-15 · **Oturum tahmini:** 3-4 (kartla uyumlu)

---

## 0. Kartın 6 sorusunun cevapları (kullanıcı onayı 2026-08-15)

| # | Soru | Cevap |
|---|------|-------|
| 1 | Ardışık mı toplam mı? | **Toplam** (şema iki tipi de destekler; varsayılan kurallar toplam) |
| 2 | Sıfırlanma dönemi | **Eğitim-öğretim yılı** |
| 3 | Raporlu (excused) dahil mi? | **Dahil değil** — yalnız `status = 'absent'` sayılır |
| 4 | SMS sağlayıcısı | **Netgsm** — hesap henüz yok; adapter + test modu ile yazılır, anahtar sonra girilir (🔒 kullanıcı adımı) |
| 5 | Resmî yazı iletimi | **PDF + ileride e-posta** — şimdi PDF üretilir/arşivlenir; `eposta` kanalı şemada hazır, UI'da "Yakında" (pasif) |
| 6 | Otomatik mi onaylı mı? | **İkisi de onaylı** — SMS ve resmî yazı onay kuyruğuna düşer, yönetici onaylayınca işlenir |

**Ek kullanıcı şartı:** Test modu olmadan gerçek SMS gönderimi YAPILMAZ (kabul kriteriyle örtüşür).

---

## Faz 0 · Keşif özeti (3 salt-okunur ajan, 2026-08-15)

### İzinli API / kalıp listesi (Allowed APIs — kaynak: keşif raporları)

| İhtiyaç | Kullanılacak mevcut kalıp (dosya:satır) |
|---|---|
| Devamsızlık verisi | `attendance` tablosu — `unique (child_id, date)`, status CHECK `('present','absent','late','excused')` (`20260730200000_attendance.sql:5-7`); öğrenci-gün başına TEK satır |
| Aktif öğrenci filtresi | `deleted_at is null AND status in ('active','on_leave')` (`features/attendance/api.ts:75-76`) |
| SMS alıcı süzgeci | `child_guardians.receives_notifications` (G22'de tam bu amaçla eklendi — `docs/plans/22-vasi-veli.md:190`); telefon: `guardians.phone` (`domain_core.sql:68`) |
| Resmî yazı muhatabı | `child_guardians.is_legal_representative` (`docs/plans/22-vasi-veli.md:189`) |
| Dönem türetimi | Eğitim yılı metni `"2026-2027"`; sınır 31 Ağustos konvansiyonu (`20260804110000_consents.sql:263-267`); İstanbul-günü `(now() at time zone 'Europe/Istanbul')::date` (`20260815100000:122`) |
| Günlük tarama zamanlaması | pg_cron idempotent blok (`20260801110000_payments_overdue.sql:355-372`); cron fonksiyonu ACL duruşu (`20260803100000_saglamlastirma.sql:152-186`) |
| Tekrar-gönderim koruması | Partial/tam unique emsalleri (`20260803140000_kura_islem_rpc.sql:43-45`, `20260815100000:65-66`) |
| Tablo iskeleti + RLS | `20260815100000_g23_sinif_uyelik.sql:52-95` (revoke→grant→RLS 3 dal); deny-all yazma (`20260803100000:126-145`) |
| Ayar sekmesi (4 dokunuş) | `settings-tabs.tsx:54-56` · `ayar-dizini.ts:153-200` · `router.tsx:43,309-311` · `routes/settings/index.tsx:23-33`; sayfa iskeleti `routes/settings/bulletins.tsx` (tamamı) |
| Ayar yazma RPC (ÜÇ KAPI + audit) | `20260815130000_g23_bulten_rpc.sql:724-830` (`save_bulletin_settings`) |
| Onay kuyruğu UI | `features/attendance/components/bekleyen-mazeretler.tsx` (pending→approve/reject + zorunlu not) |
| Durum makinesi RPC | `resolve_absence_notice` (`20260806110000_mazeret_sema.sql:243-373`) — FOR UPDATE + kapalı hata sözlüğü |
| Resmî yazı PDF (EF) | `supabase/functions/lottery-report/index.ts` — fontkit + `inter-base64.ts`, `embedFont(..., {subset:false})` ZORUNLU (`:421-433`), `tryEmbedLogo` fail-open (`:372-407`), arşiv `documents` bucket `upsert:true` (`:608-614`) |
| Resmî yazı HTML önizleme | `features/official-letter/components/belge-govde.tsx:107-168` (antet/sayı/imza/KVKK yapısı) |
| EF iskeleti (secret'lı) | `manage-bulletin-photos/index.ts:229-299,652-691` (userClient erişim kontrolü + service_role yazma); ince yönlendirici `manage-child/index.ts` |
| Secret okuma | `Deno.env.get('X')` — emsal `ai-assistant/index.ts:271` (`GEMINI_API_KEY`); DSN-yoksa-zarifçe-düş emsali `_shared/sentry.ts:56` |
| Oran sınırı | `_shared/rate-limit.ts:33-57` (`assertRate`) |
| İstemci invoke + hata eşleme | `features/bulletins/api.ts:553-565` (`bultenEdgeHatasi` kalıbı) |
| İmzalı indirme URL'i | `features/lottery/api.ts:551-556` (`createSignedUrl(path, 3600, {download})`) |
| Yasak-kalıp grep guard'ı | `apps/web/tests/firebase-guard.test.ts` (tam, 68 satır — kör-tarama sigortası + öz-test dahil) |
| İzin ekleme (ikili senkron) | `packages/shared/src/permissions.ts` + SQL `role_can` matrisi (`20260815130000:56-90`) + `permissions-bekci.test.ts` + `43_role_can.sql` |
| pgTAP iskeleti | `61_bulletins_rpc.sql:1-60` (fikstür) + `46_lokasyon_izolasyon.sql` (izolasyon 4 boyutu) + K4 kuralı (`59_class_memberships.sql:14-17`) |
| Sidebar menü + rozet | `nav-items.ts` öğe kataloğu (`:37-170`) — `ogrenci-takibi` kategorisi, `YOKLAMA_GECMISI` ardına; rozet `sidebar.tsx:277-295` |
| Durum→Badge tone haritası | `features/bulletins/messages.ts:164-174` (`satisfies Record<...>`) |
| Excel/print (gerekirse) | `lib/print.ts` + `styles/print.css`; `lib/excel.ts` (dinamik import) |

### Kritik kısıtlar (keşiften)

1. **Bundle boşluğu 0.73 KB.** Yeni ekranlar YALNIZ `React.lazy` rota chunk'ı; giriş chunk'ına yeni import zinciri girmez; sidebar'a yeni ikon eklerken mevcut `lucide` import kalıbı kullanılır (tree-shaken, rota-chunk içinde kalmalı). Rozet eklenirse doğrudan-import dersi geçerli (`progress.md:76`).
2. **`pg_net` YOK → cron'dan Edge Function çağrılamaz.** Sorun değil: onaylı akış (cevap 6) sayesinde cron yalnız SQL tarama fonksiyonu koşturur (`bekliyor` kayıtları açar); gönderim her zaman yönetici tıklamasıyla istemci-tetiklemeli EF'ten yapılır. Köprü altyapısı KURULMAZ.
3. **teknik-mimari §19 "sahte gönderim yasağı" revize edilecek.** SMS kanalı ilk kez GERÇEK oluyor. Revizyon: "kanal yokken disabled+Yakında" kuralı kalır; Netgsm SMS artık gerçek kanaldır, test-modu şartıyla. `eposta` kanalı hâlâ "Yakında".
4. **Dönem tablosu yok.** `donem` = eğitim yılı metni (`"2026-2027"`), 1 Eylül – 31 Ağustos (İstanbul) aralığından türetilir. `classes.academic_year` biçimiyle bire bir.
5. **Yer-tutucu motoru yok.** `renderSablon` sıfırdan yazılır (aşağıda D6).
6. **`org_settings` tablosu yok; ayar kalıbı özellik-başına tablodur** (`bulletin_settings` emsali). Kart "sistem ayarlarından" der — kural + şablon tabloları bu kalıpla kurulur.
7. **EF'ler `packages/shared` import EDEMEZ** (Deno). Şablon render'ı EF içinde yerel modül olarak yaşar; istemci önizlemesi `packages/shared`'daki ikizini kullanır (permissions/role_can elle-senkron ikili emsali). Senkron, vitest sabit-fikstür testiyle korunur.
8. **`guardian_court_orders` bildirim kısıtı bayrağı taşımaz.** Makine-okunur tek süzgeç `receives_notifications`. Mahkeme kararı→bildirim engeli eşlemesi bu kartın KAPSAMI DIŞI (yönetici `receives_notifications`'ı elle kapatır); denetim raporuna not düşülür.

### Anti-pattern korumaları (tüm fazlar için bağlayıcı)

- Eşik değeri koda GÖMÜLMEZ (kart YAPMA-1) — yalnız `attendance_alert_rules`.
- SMS anahtarı istemcide GEÇMEZ (kart YAPMA-2) — yalnız EF `Deno.env`; Faz 6'da grep-guard testi.
- Resmî yazı metni çalışma anında AI'a ÜRETTİRİLMEZ (kart YAPMA-3) — sabit şablon + deterministik yerleştirme.
- Onaysız resmî yazı GÖNDERİLMEZ (kart YAPMA-4) — zaten tüm kanallar onaylı (cevap 6).
- Yoklama modülünün mantığına DOKUNULMAZ (kart YAPMA-5) — `save_attendance`, `resolve_absence_notice`, attendance RLS'i değişmez; G24 yalnız OKUR.
- İlkadım "env-yoksa `simulated:true` sahte-başarı" anti-kalıbı TEKRARLANMAZ (`teknik-mimari.md:2344`) — test modu AÇIK bir moddur, kayıtta `test_modu=true` olarak görünür, UI'da "TEST" rozetiyle ayrışır; canlı mod anahtar yokken HATA verir, sahte başarı üretmez.
- `current_date`/`now()::date` YASAK — her tarih `(now() at time zone 'Europe/Istanbul')::date`.
- Veli RLS dalına lokasyon koşulu KONMAZ (veli kilidi).
- Migration APPEND-ONLY; başa GERİ ALMA yorumu; panelden elle şema değişikliği yok.
- `role_can`'a revoke/`security definer` EKLENMEZ (~44 policy doğrudan çağırıyor).
- Yeni npm bağımlılığı YOK (istemci tarafı sıfır ekleme; EF tarafı mevcut pdf-lib/fontkit esm kalıbını kullanır).

---

## Karar defteri (planla onaylanacak türetilmiş kararlar)

| # | Karar | Gerekçe |
|---|-------|---------|
| D1 | **Sayım penceresi:** `donem` = eğitim yılı (`"2026-2027"`); pencere 1 Eylül – bugün (İstanbul). Türetim SQL yardımcı fonksiyonu `egitim_yili(p_tarih date)` ile tek yerden. | Cevap 2 + consents 31 Ağustos konvansiyonu + `classes.academic_year` biçimi |
| D2 | **Sayım tanımı:** toplam = dönem penceresinde `status='absent'` satır sayısı. `late`/`excused`/`unmarked` (satır yok) SAYILMAZ. | Cevap 1+3; attendance çocuk-gün tek satır değişmezi |
| D3 | **Ardışık tanımı** (şema desteği için): okul-günü kümesi = o sınıfa ait `status in ('present','absent','late')` satırı olan tarihler (yalnız-`excused` tarihler okul günü SAYILMAZ — `resolve_absence_notice` hafta sonlarına da `excused` yazdığından [mazeret tasarım kararı 4] aksi hâlde cumartesi seriyi kırardı; Opus ön-uçuş bulgusu, Fable hükmü 2026-08-15). Bu küme üzerinde öğrencinin EN GÜNCEL kesintisiz `absent` dizisinin uzunluğu. | Okul-günü kaynağı yok (MEB takvimi statik 14 kayıt); planın "hafta sonu excused diziyi bozmaz" beklentisiyle tutarlı tek tanım |
| D4 | **Alıcı seçimi (tarama anında):** SMS → `receives_notifications=true` bağlar içinden `is_primary` öncelikli, yoksa `emergency_priority` en düşüğü; resmî yazı → `is_legal_representative=true` (birincil öncelikli). Uygun alıcı yoksa uyarı kaydı yine açılır, `alici_guardian_id` NULL kalır; UI "alıcı yok" uyarısı gösterir, gönderim düğmesi kapalı. | G22 alanları tam bu amaçla kondu; alıcısız durumu gizlemek yerine görünür kılmak |
| D5 | **Test modu tasarımı:** EF secret `SMS_MODE` — yalnız `'live'` değeri gerçek gönderim açar; unset/başka değer = TEST (fail-safe: yanlışlıkla gerçek SMS imkânsız). Test gönderimde Netgsm'e ÇIKILMAZ; kayıt `durum='gonderildi'` + `test_modu=true` + `saglayici_yanit='TEST_MODU'`; UI'da "TEST" rozeti. Canlı modda anahtarlar (`NETGSM_USERCODE/PASSWORD/MSGHEADER`) eksikse `hata` durumu + açık mesaj — sahte başarı YOK. | Kullanıcı şartı + kabul kriteri + İlkadım anti-kalıbından kaçınma |
| D6 | **Şablon söz dizimi:** köşeli parantez, kapalı değişken listesi — SMS: `[Öğrenci Adı] [Gün Sayısı] [Okul Adı] [Sınıf]`; resmî yazı ek: `[Veli Adı] [Devamsızlık Tarihleri] [Tarih] [Kampüs Adı] [Müdür Adı]`. Kayıt RPC'si bilinmeyen `[...]` belirteci reddeder (`gecersiz_girdi`) — resmî yazının öngörülebilirlik şartı. Render deterministik `replace`; AI yok. | Kart örneği + `HAZIR_SABLONLAR` mevcut köşeli-parantez konvansiyonu |
| D7 | **Varsayılan kural tohumlama:** migration'da mevcut org'lara backfill (2 kural: 5 gün→sms, 10 gün→resmi_yazi, ikisi de `toplam`, org-genel `location_id NULL`) + `organizations` insert trigger'ı yeni org'a aynı varsayılanları açar. Varsayılan şablonlar da aynı yolla. | Kart "varsayılan iki kural" şartı; yeni-org akışını unutmamak |
| D8 | **`attendance_alert_rules.location_id` NULLABLE** (NULL = org-genel kural) — G20 "domain tablolarında location NOT NULL" kuralından bilinçli sapma; kural bir domain-veri satırı değil yapılandırmadır, `bulletin_settings` de lokasyonsuzdur. Migration yorumunda gerekçelendirilir. | Kart şeması location_id istiyor; kampüse-özel kural imkânı korunur |
| D9 | **İptal kalıcıdır:** unique kısıt `(organization_id, child_id, rule_id, donem)` TAM unique (partial değil) — iptal edilen uyarı aynı dönem yeniden AÇILMAZ. | Kart "ikinci kez gönderilmesin" + en basit garantili tasarım |
| D10 | **Resmî yazı "gönderimi" = PDF üretimi + arşiv.** `durum='gonderildi'` resmî yazıda "üretildi ve arşivlendi (elden teslim)" anlamındadır; UI etiketi bunu açıkça söyler ("Üretildi — elden teslim"). Belge `documents` bucket `{org_id}/devamsizlik-yazilari/{alert_id}.pdf`, kayıtta PATH tutulur (URL değil), indirme imzalı URL ile. | Cevap 5; lottery-report arşiv doktrini |
| D11 | **Veli paneli kartı** yeni RLS gerektirmez: mevcut attendance veli dalı üzerinden dönem içi `absent` sayısı sorgulanır; uyarı kayıtları veliye GÖSTERİLMEZ (idari süreç). | Kart "veli kendi takip edebilsin"; en küçük yüzey |
| D12 | **İYS/KVKK duruşu:** devamsızlık uyarısı hizmetin ifasına yönelik bilgilendirme mesajıdır (ticari ileti değil) — İYS onay listesi gerektirmez; yine de kartın MEVZUAT notu ayrı oturuma devredilir, denetim raporuna not düşülür. | Kart dip notu; kapsamı şişirmemek |
| D13 | **Yeni izin anahtarı:** `attendance.alerts: ['owner','admin']` — uyarı ekranı + onay/iptal RPC kapısı. Ayar sekmesi mevcut `org.settings` iznini kullanır. İkili senkron (TS + SQL + bekçi testleri) zorunlu. | Mevcut izin mimarisi |

---

## Faz 1 · Şema (migration `20260816100000_g24_uyari_sema.sql`)

**Ne yapılacak** (iskelet: `20260815120000_g23_bulten_sema.sql:1-51` başlık/GERİ ALMA + `20260815100000:52-95` tablo/RLS kalıbı KOPYALANIR):

1. `attendance_alert_templates` — `organization_id` İLK kolon, `id`, `tip` CHECK `('sms','resmi_yazi')`, `icerik` (sms ≤ 500, resmi_yazi ≤ 5000 CHECK), `updated_at` + `set_updated_at` trigger, `unique (organization_id, tip)` (org başına kanal başına tek şablon — kartın `sablon_id`'si bu tabloya FK).
2. `attendance_alert_rules` — `organization_id`, `id`, `location_id` NULLABLE FK (D8), `esik_gun_sayisi` CHECK `> 0`, `sayim_tipi` CHECK `('ardisik','toplam')`, `bildirim_tipi` CHECK `('sms','eposta','resmi_yazi','uygulama_ici')`, `sablon_id` FK (bileşik org-FK kalıbı: `unique (organization_id, id)` + composite FK — `20260814100000:145-158` tuzak notuyla), `aktif`, `created_at`/`updated_at`. Mükerrer kural engeli: unique `(organization_id, coalesce(location_id,'00000000-0000-0000-0000-000000000000'::uuid), bildirim_tipi, esik_gun_sayisi, sayim_tipi)` (expression unique index).
3. `attendance_alerts` — `organization_id`, `id`, `child_id` FK, `rule_id` FK, `donem` text CHECK `~ '^\d{4}-\d{4}$'`, `tetiklenme_tarihi` date, `devamsizlik_gun_sayisi` int CHECK `> 0`, `alici_guardian_id` NULLABLE FK, `kanal` CHECK (rules ile aynı liste), `durum` CHECK `('bekliyor','gonderildi','hata','iptal')`, `test_modu` boolean not null default false, `gonderim_tarihi` timestamptz, `saglayici_yanit` text, `hata_mesaji` text, `belge_path` text (D10 — kart `olusturulan_belge_url` yerine path, gerekçe yorumda), `iptal_notu` text, `created_at`. **TAM unique `(organization_id, child_id, rule_id, donem)`** (D9 — kartın DB-seviyesi tekrar koruması). İndeks: `(organization_id, durum)`, `(child_id)`.
4. Grant/RLS: üç tabloda `revoke all from public, anon` → `grant select to authenticated` → `grant all to service_role`; RLS AÇIK; SELECT tek dal: `role_can(..., 'attendance.alerts')` (rules/templates için `org.settings` de görebilir — ayar ekranı) + lokasyon koşulu YOK (org-düzeyi yapılandırma; alerts'te lokasyon süzgeci UI'da kampüs filtresiyle). Veli/öğretmen policy'si YOK. Yazma policy'si YOK (tek yol DEFINER RPC + service_role).
5. D7 tohumlama: varsayılan şablon içerikleri (kart örneği SMS metni + resmî yazı gövdesi) + 2 kural backfill + `organizations` insert trigger.
6. `egitim_yili(p_tarih date) returns text` immutable yardımcı (D1).
7. İzin matrisi: `role_can` CASE'ine `attendance.alerts` satırı (yeni migration İÇİNDE append — önceki tanımın adresi GERİ ALMA notunda) + `packages/shared/src/permissions.ts` ikizi.

**Doğrulama:** pgTAP `62_uyari_sema.sql` — şema/kısıt/RLS/izolasyon (iki-org fikstürü, K4 kuralı: her negatif assert'in pozitif eşi + satır-sayısı sigortası); unique ihlali negatif testi (aynı çocuk+kural+dönem ikinci insert → 23505); trigger'la yeni org'a varsayılan kural/şablon açıldığı; `43_role_can.sql` + `permissions-bekci.test.ts` güncellemesi.
**YAPMA:** attendance tablosuna/RLS'ine dokunma; `role_can`'a revoke ekleme; veli dalı açma.

## Faz 2 · Sayım + günlük tarama (migration `20260816110000_g24_uyari_tarama.sql`)

**Ne yapılacak:**

1. `devamsizlik_sayisi(p_child uuid, p_tip text, p_bugun date) returns int` — D2 (toplam) + D3 (ardışık) tek fonksiyonda; `stable`, İstanbul-günü parametreyle (test edilebilirlik).
2. `scan_attendance_alerts()` — `security definer set search_path = public`, ÜÇLÜ revoke → yalnız `service_role` grant (cron ACL duruşu `20260803100000:152-186` KOPYALANIR). Mantık: aktif kurallar × aktif öğrenciler (aktif filtre kalıbı) × lokasyon eşleşmesi (kural `location_id` NULL değilse çocuğun lokasyonuyla eşleşmeli) → sayı ≥ eşik → D4 alıcı seçimi → `insert ... on conflict do nothing` (`bekliyor`). `eposta` kuralları taramada ATLANIR (kanal pasif — D5 notu).
3. pg_cron: idempotent blok (`20260801110000:355-372` KOPYALANIR), job `scan-attendance-alerts`, `45 1 * * *` UTC (İstanbul 04:45 — mevcut işlerle çakışmayan pencere).

**Doğrulama:** pgTAP `63_uyari_tarama.sql` — toplam sayım (excused/late/unmarked sayılmadığı NEGATİF assert'ler), ardışık sayım (araya `present` girince sıfırlanma; hafta sonu excused satırının diziyi bozmadığı), eşik altı → kayıt YOK, eşik üstü → tek kayıt, ikinci koşum → mükerrer YOK (idempotans), pasif kural/pasif öğrenci/yanlış lokasyon → kayıt YOK, alıcısız çocuk → `alici_guardian_id` NULL kayıt, iki-org izolasyonu, `cron.job` zamanlama assert'i (`14_payments_overdue.sql:129-133` kalıbı).
**YAPMA:** `pg_net` kurma; EF çağırma; `current_date` kullanma.

## Faz 3 · Onay/iptal RPC'leri + gönderim EF'i

**Ne yapılacak:**

1. Migration `20260816120000_g24_uyari_rpc.sql`:
   - `cancel_attendance_alert(p jsonb)` — ÜÇ KAPI (rol `attendance.alerts` → abonelik → girdi), `FOR UPDATE`, yalnız `bekliyor`→`iptal`, zorunlu `iptal_notu` (reddet-notu emsali), audit_log kaydı (`audit-actions.ts` kataloğuna yeni aksiyon).
   - `save_alert_rules(p jsonb)` / `save_alert_template(p jsonb)` — `save_bulletin_settings` (`20260815130000:724-830`) KOPYALANIR: ÜÇ KAPI (`org.settings`), alan-alan `jsonb_typeof` fail-closed, D6 bilinmeyen-belirteç reddi, audit diff. SMS şablonunda uzunluk uyarısı UI işi, RPC yalnız üst sınırı keser.
   - ÜÇLÜ revoke + dar grant bloğu (`20260815130000:912-968` kalıbı — dosya 969 satır; Opus ön-uçuş düzeltmesi).
2. Edge Function `manage-attendance-alerts` (iskelet: `manage-bulletin-photos` kapı sırası + `manage-child` hata sözlüğü):
   - Ortak kapılar: `requireUser` (userClient) → rol (`ROL_KUMELERI.adminler`) → abonelik → uyarıyı userClient ile yükle (RLS'ten geçer) → `assertRate('attendance-alerts', userId, 30, 60)`.
   - `action: 'send-sms'` — durum CAS: `update ... set durum='gonderiliyor-kilidi'` yerine tek adım koşullu update (`where id=? and durum='bekliyor'` returning; 0 satır → `gecersiz_durum` 409). D5 test/canlı ayrımı; canlıda Netgsm REST çağrısı (`https://api.netgsm.com.tr` — usercode/password/msgheader `Deno.env`), yanıt kodu → `gonderildi`/`hata` + `saglayici_yanit`/`hata_mesaji`, `gonderim_tarihi`. Telefon: alıcı guardian'ın normalize numarası; alıcı NULL ise `gecersiz_durum`.
   - `action: 'generate-letter'` — şablon render (EF-yerel `render-sablon.ts` modülü) → PDF (lottery-report klonu: `inter-base64.ts` yaklaşımı aynen — YENİ base64 modülü kopyalanır, `subset:false`, `tryEmbedLogo` fail-open, belge-govde yapısı: antet/sayı-tarih/gövde/devamsızlık tarih listesi/müdür imza alanı/KVKK altbilgi) → `documents` bucket'a `upsert:true` → `belge_path` + `durum='gonderildi'` (D10).
   - `action: 'sign-letter-url'` — `createSignedUrl(path, 3600, {download: 'devamsizlik-yazisi-{donem}-{alertId8}.pdf'})` — ad tamamen yapısal (G23 sert varyant ilkesi).
   - Hata sözlüğü: kanonik kodlar (`yetkisiz` 401, `gecersiz_girdi` 400, `abonelik_yok` 402, `bulunamadi` 404, `gecersiz_durum` 409, `hiz_siniri` 429, `saglayici_hatasi` 502, `bilinmeyen` 500).
3. `packages/shared/src/attendance-alerts.ts` — tipler, durum/kanal sabitleri, `renderSablon` istemci ikizi (D6), zod şemaları; EF-yerel kopyayla senkronu koruyan vitest sabit-fikstür testi (permissions-bekci emsali).
4. `supabase/config.toml` — `verify_jwt` VARSAYILAN AÇIK kalır (istisna yok).

**Doğrulama:** pgTAP `64_uyari_rpc.sql` — cancel ÜÇ KAPI negatifleri + durum-makinesi (gonderildi→iptal RED), save_rules/template negatifleri (bilinmeyen belirteç, tip dışı jsonb, yetkisiz rol), audit satırı assert'i, izolasyon. Vitest: `attendance-alerts-api.test.ts` (mocked invoke — başarı + `yetkisiz`/`abonelik_yok`/`gecersiz_durum` dalları, `bulletins-api.test.ts:16-69` kalıbı), `renderSablon` birim testleri (bilinen/bilinmeyen belirteç, boş değer), audit-actions kataloğu testi otomatik yakalar.
**YAPMA:** EF'te erişim kararını service_role ile verme; anahtar yokken sahte başarı; `verify_jwt=false`; SMS'i taramadan otomatik gönderme.

## Faz 4 · Ayarlar sekmesi (kurallar + şablonlar)

**Ne yapılacak** (dört-dokunuş sözleşmesi + `routes/settings/bulletins.tsx` iskeleti AYNEN):

1. `/settings/attendance-alerts` rotası — `React.lazy` (bundle!), guard `org.settings`; sekme etiketi "Devamsızlık" (`SETTINGS_METIN.sekmeler`).
2. Kural listesi: eşik/sayım tipi/kanal/kampüs/aktif — düzenleme `save_alert_rules` RPC ile; `eposta` satırı görünür ama pasif ("Yakında" rozeti, §19 kalıntı kuralı). 4 durum + `KaydedilmemisUyari` + RHF `values:` kalıbı.
3. Şablon düzenleme: SMS metni (70 karakter GSM-TR sayaç uyarısı — bilgilendirir, engellemez) + resmî yazı gövdesi; değişken listesi yardım kutusu; canlı önizleme `renderSablon` (istemci ikizi) örnek verilerle.
4. `ayar-dizini.ts` girişleri (arama/çıpa) + `routes/settings/index.tsx` yönlendirme zinciri (bilinen ölü-dal tuzağına dikkat — sıra sözleşmesine uyulur, tuzak yorumla işaretlenir).

**Doğrulama:** vitest ekran testleri (4 durum + kaydet akışı + bilinmeyen belirteç hatası gösterimi); design-guard yeşil; `/dev/showcase` gerekmiyor (yeni ui/ bileşeni yok — mevcut bileşenlerle kurulur).
**YAPMA:** ham hex/ölçü/`dark:`; ham `<button>`/`<input>`; hardcoded metin (`messages.ts` dışında); yeni `components/ui/` bileşeni (gerekirse önce kullanıcıya sorulur).

## Faz 5 · Yönetici uyarı ekranı + öğrenci detayı + veli kartı

**Ne yapılacak:**

1. `/attendance/alerts` rotası (`React.lazy`) — izin `attendance.alerts`; üç sekme: Bekleyen / Gönderilen / Hatalı-İptal (`sekme-cubugu` + `?sekme=` adresleme kalıbı). Bekleyen satırda: çocuk, kural, gün sayısı, alıcı (yoksa "alıcı yok" uyarısı — D4), kanal; aksiyonlar "Onayla ve gönder" (SMS) / "Yazıyı üret" (resmî yazı — önce önizleme diyaloğu: render edilmiş TAM metin gösterilir, yönetici NE imzalayacağını görür) / "İptal" (zorunlu not — ham Dialog, bekleyen-mazeretler emsali). Gönderilende: `test_modu` → "TEST" rozeti (neutral); resmî yazıda "Üretildi — elden teslim" etiketi + imzalı indirme. Hatalıda: `hata_mesaji` görünür + yeniden dene (durum `hata`→EF tekrar; unique'e takılmaz çünkü kayıt aynı).
2. Sidebar: `nav-items.ts` kataloğuna öğe (`ogrenci-takibi` kategorisi, `YOKLAMA_GECMISI` ardı, `izin:'attendance.alerts'`); bekleyen sayısı rozeti (sidebar rozet kalıbı — doğrudan import, 60 sn poll mevcut mekanizma).
3. Öğrenci detayına "Devamsızlık uyarıları" bölümü: o çocuğun uyarı geçmişi (durum rozetleriyle) + dönem içi devamsızlık sayısı.
4. Veli paneli: `MazeretKarti` komşusu küçük "Devamsızlık" kartı — çocuğun dönem içi toplam devamsız günü (D11 — attendance veli dalından sayım; uyarı kayıtları GÖSTERİLMEZ). Cross-feature kuralı: yapısal tipleme, `VeliCocuk` ithal edilmez.
5. Durum→tone haritası: `bekliyor→warning, gonderildi→success, hata→danger, iptal→neutral` (`satisfies Record` kalıbı); kanal etiketi accent pill (semantic tone YASAK).

**Doğrulama:** vitest ekran/api testleri (4 durum dahil); bundle `check:bundle` yeşil (KRİTİK — 0.73 KB); design-guard yeşil.
**YAPMA:** giriş chunk'ına import sızdırma; DataTable'a yeni bağımlılık; veliye uyarı kaydı gösterme.

## Faz 6 · Guard'lar, dokümantasyon, kapanış

**Ne yapılacak:**

1. `apps/web/tests/sms-guard.test.ts` — `firebase-guard.test.ts` (68 satır) KLONLANIR: kapsamlar `apps/web/src` + `packages/shared/src` + paket dosyaları; regex `/netgsm|NETGSM_|msgheader|usercode/i`; kör-tarama sigortası + mekanizma öz-testi AYNEN. Kabul kriteri "SMS anahtarı istemci paketinde geçmiyor" ayrıca build sonrası `dist/` grep'iyle elle doğrulanıp rapora yazılır.
2. `teknik-mimari.md`: §19 revizyonu (Faz 0 madde 3), yeni tabloların §4 listesine eklenmesi, G24 bölümü (şema + akış + test modu + 🔒 secret adımları).
3. `docs/audit/24-devamsizlik-uyari.md` — denetim raporu (kabul kriterleri eşleme tablosu + kapsam dışı bulgular + D12 İYS notu + `guardian_court_orders` bildirim-bayrağı boşluğu notu).
4. Tam koşum: `npm run lint` → `npm run typecheck` → `npm run test` → `npm run build` → `npm run check:bundle` → `npm run check:headers` → `npx supabase test db`. Çıktılar rapora.

**Kabul kriterleri eşlemesi (karttan):**

| Kriter | Kanıt fazı |
|---|---|
| 6 soru cevaplandı | §0 (bu plan) |
| Eşikler ayarlanabilir | Faz 1 (rules tablosu) + Faz 4 (UI) |
| Aynı uyarı iki kez gönderilemiyor (DB kısıtı) | Faz 1 unique + Faz 2 pgTAP idempotans |
| SMS anahtarı istemci paketinde yok | Faz 6 guard + dist grep |
| Resmî yazı sabit şablondan | Faz 3 (render + AI yok) + Faz 5 önizleme |
| Her gönderim kaydı arşivde | Faz 1 (alerts append) + Faz 3 (belge_path) |
| Hata yönetici görüyor | Faz 5 (Hatalı sekmesi) |
| Test modunda gerçek SMS yok | Faz 3 D5 + Faz 6 rapor kanıtı |
| `npm run build` hatasız | Faz 6 |

**🔒 Kullanıcı adımları (kapanışta listelenir, ajan YAPMAZ):**
- Netgsm hesabı açma + gönderici başlığı (msgheader) tahsisi + İYS kaydı (mevzuat oturumu ayrı).
- Supabase secret'ları girme: `npx supabase secrets set NETGSM_USERCODE=... NETGSM_PASSWORD=... NETGSM_MSGHEADER=... SMS_MODE=live` (dev projede `SMS_MODE` GİRİLMEZ → test modu).
- Canlı duman testi (test modunda uçtan uca + gerçek numaraya tek kontrollü SMS kararı).

---

## Yürütme düzeni

- Orkestrasyon: Fable (plan/onay) → Opus (görev kartları + inceleme) → Sonnet (kod). SDD döngüsü `.superpowers/sdd/24-devamsizlik-uyari/` (yerel SDD defteri — repoya dahil değildir) altında; her faz sonunda Opus incelemesi.
- Oturum önerisi: O1 = Faz 1-2 · O2 = Faz 3 · O3 = Faz 4-5 · O4 = Faz 6 + dal-geneli final inceleme.
- Commit dili Türkçe, tipler `feat|fix|docs|test|refactor|chore`; push YOK (toplu push politikası).
