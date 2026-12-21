# G26 · KVKK Düzeltmeleri — Bölüm 4: Rıza Altyapısı (Uygulama Planı)

**Tarih:** 2026-08-17 · **Kaynak:** `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md` (yalnız "4. RIZA ALTYAPISI" başlığı, satır 34-40) + `docs/audit/08-kvkk-envanteri.md`
**Dal:** `feat/g26-kvkk-duzeltmeleri` (Bölüm 3 ucu a199001 üstüne, aynı dal devam)
**Kapsam dışı:** Kartın 5-7 başlıkları (saklama, veri sahibi hakları, erişim logu) bu planda YOK.
Kartın YAPMA maddeleri bağlayıcı: hukuki metinler YAZILMAZ (altyapı kurulur, metin alanı
taslak/boş kalır — kullanıcı hukukçuyla dolduracak); mevcut veri SİLİNMEZ/anonimleştirilmez;
uyumluluk beyanı YAZILMAZ.

---

## Faz 0 · Keşif özeti (3 salt-okunur ajan, 2026-08-17)

### Doğrulanan gerçekler (dosya:satır kanıtlı)

1. **`consents` tablosu ZATEN VAR ve sağlam.** `20260804110000_consents.sql:47-68` —
   `subject_type/subject_id` (child|guardian), `consent_type` CHECK
   (`photo|health_data|kvkk_aydinlatma`), `text_version`, `granted_by`, `channel`
   (panel|paper), `granted_at`, `revoked_at`; tek-açık-satır kısmi unique
   (`consents_tek_acik_uq`). Hiç `ALTER TABLE consents` yok — bu bölüm ilk ALTER'ı yapacak.
   İki SELECT politikası: owner/admin (`:76-82`) + veli kendi çocuğu/kendisi
   (`20260804220414_veli_portali_sema.sql:47-53`). Yazma yalnız `set_consent`
   SECURITY DEFINER; **güncel tanım `20260812140000_g20_lokasyon_yetki.sql:1291-1420`**
   (org.admin kapısı + G20 lokasyon kapısı; `20260804110000`'daki eski gövdeden kopyalamak
   YASAK — kapılar kaybolur). ÜÇ KAPI bilinçli yok (KVKK yükümlülüğü aboneliğe
   bağlanamaz, `20260804110000:7-12`).
2. **Kart şartına göre eksikler:** (a) **IP kolonu YOK** — repoda "IP → DB" canlı emsali
   de yok (`audit_log.ip` ölü: 182 `insert into audit_log` çağrısının hiçbiri ip yazmıyor;
   x-forwarded-for okuma emsali yalnız rate-limit: `lottery-verify/index.ts:53-54`).
   (b) **Sürüm değişince yeniden-onay YOK** — bilinen köşe olarak migration'da belgeli
   (`20260804110000:37-41`); aktif sürüm koddaki sabit
   `ACTIVE_TEXT_VERSION='v0-taslak'` (`features/privacy/api.ts:19`), metnin kendisi DB'de
   değil, `legal/aydinlatma.md` + `legal/acik-riza.md` (ikisi de TASLAK v0, ekrana hiç
   bağlanmamış). (c) **Kayıt/başvuru akışında rıza adımı YOK** — başvuru formunu YALNIZ
   personel giriyor (`lottery/components/application-form-dialog.tsx`; public başvuru
   rotası repoda yok), `applicationSchema`'da rıza alanı yok
   (`packages/shared/src/lottery.ts:167-195`), `enroll_application`
   (`20260803140000_kura_islem_rpc.sql:651-789`, tek tanım) rızasız çocuk kaydı üretiyor.
3. **G08 bulguları — bu bölümün hedef listesi:** #2 Kritik "aydınlatma metni hiç
   gösterilmiyor, checkbox'lar metne bağlantısız" (`08-kvkk-envanteri.md:842`, ayrıntı
   `:772`); #10 Orta "text_version değişince yeniden-onay yok" (`:850`); #7 Orta "veli
   rızayı portaldan kendisi veremiyor/geri çekemiyor — set_consent owner/admin kilitli"
   (`:847`); numarasız ama raporun "(A) EN KRİTİK" dediği çift-kaynak: `photo_consent`
   hem `set_consent`'ten (consents'le senkron) hem `upsert_child_with_guardians`'tan
   (consents'e HİÇ dokunmadan) yazılabiliyor (`:775, :784`); #3 Yüksek Gemini'ye filtresiz
   kişisel veri (`:843` — çocuk adı 3 aksiyonda rutin, chat + resmî-yazı "amaç" serbest
   metni redaksiyonsuz; ekrandaki şerit `routes/assistant.tsx:126-131` yalnız UYARI, onay
   değil; Gemini çağrısı öncesi hiçbir teknik filtre yok, `ai-assistant/index.ts:172-192`).
4. **"Geri çekilince işlem durur" bugün foto kapılarında ÇALIŞIYOR:**
   `manage-bulletin-photos` roster-geneli gerçek rıza kapısı (`index.ts:363-394`; çift
   kapı `:451-453` + `:520-525`, finalize'da reddedilirse nesne silinir) ve `manage-media`
   tekil kapı + beyan alternatifi (`index.ts:262-301`; çift kapı `:340-341` + `:406-408`).
   Sağlık tarafı `get_child_health_summary`/`log_medication` rıza-şartlı
   (`08-kvkk-envanteri.md:171-187`). Tek gedik yukarıdaki çift-kaynak + `set_child_photo`'nun
   kopya kolona bakması (`20260812140000:1219-1247` — set_consent senkronu sayesinde
   pratikte tutarlı, pgTAP 22 test 51-55).
5. **Kısıtlar:** bundle boşluğu 0.61 KB (259.39/260, DSN'siz ölçüm) — giriş chunk'ına
   dokunan her iş bloklu, tüm yeni UI lazy chunk'ta kalmalı
   (`check-bundle-budget.mjs:36-65` yalnız giriş ölçer; lazy emsal `router.tsx:19-20,50-64`).
   pgTAP son dosya `69_g26_maskeleme_log.sql` → sıradaki 70. Son migration
   `20260818130000_g26_maskeleme_log.sql` → yeni seri `20260819*`. Audit kataloğu kapalı
   liste (`packages/shared/src/audit-actions.ts:49-50` — `consent.granted/revoked` var).
6. **PostgREST `request.headers` GUC'u** ile SQL içinden `x-forwarded-for` okunabilir
   (Supabase belgeli; repoda emsali YOK — ilk kullanım). pgTAP'ta
   `set_config('request.headers','{"x-forwarded-for":"..."}',true)` ile test edilebilir.
   Bu yol, istemcinin IP'yi parametreyle sahteleyebilmesini de engeller.

### İzinli API / kalıp listesi (kopyalanacak kaynaklar)

| İhtiyaç | Kaynak |
|---|---|
| `set_consent` GÜNCEL gövdesi (taban alınacak tek kaynak) | `20260812140000_g20_lokasyon_yetki.sql:1291-1420` |
| Sürümlü/tekil-satır metin tablosu deseni (unique(org,tip) + CHECK + dar grant) | `20260816100000_g24_uyari_sema.sql:99-119` |
| Admin serbest-metin editörü (Textarea + zod + RHF + kaydet RPC) | `features/attendance-alerts/components/sablon-duzenleyici.tsx` |
| Ayarlar sekme/arama kaydı | `features/settings/components/settings-tabs.tsx:35-68` + `ayar-dizini.ts:60-77` (KVKK girdileri zaten var) |
| Rıza checkbox + anlık RPC kalıbı | `features/children/components/health-card.tsx:41-99`; form kartı `child-form.tsx:262-285` |
| Veli tarafı rıza görüntüleme + talep formu | `features/parent-portal/components/kvkk-karti.tsx` (durum hesabı `revokedAt` üzerinden) |
| EF rıza kapısı çift-kapı deseni | `manage-bulletin-photos/index.ts:363-394,451-453,520-525` |
| "Açık rıza var mı" SQL kalıbı | `20260815130000_g23_bulten_rpc.sql:692-707` (`not exists ... granted and revoked_at is null`) |
| x-forwarded-for ayrıştırma (ilk değer istemci) | `supabase/functions/lottery-verify/index.ts:53-54` |
| pgTAP consents paketi (güncellenecek ana dosya) | `supabase/tests/database/22_consents.sql` (plan(55)) |
| Vitest EF↔shared↔SQL üçlü senkron bekçisi (`?raw` + kör-tarama sigortası) | `apps/web/tests/shared/attendance-alerts.test.ts:330-393` |
| ConsentBadge üç-durumlu rozet | `components/ui/consent-badge.tsx` |
| Rollback yorumu kalıbı | `20260816100000_g24_uyari_sema.sql:53-62` |

**Var OLMAYAN şeyler (anti-pattern listesi):** IP'yi RPC parametresiyle istemciden almak
(sahtelenebilir — GUC'tan okunur); `set_consent`'i `20260804110000`'daki İLK tanımdan
kopyalamak (lokasyon+org.admin kapıları kaybolur); `consent_type` CHECK'indeki MEVCUT
değerleri değiştirmek (CLAUDE.md enum kuralı — yalnız EKLEME serbest, etiket label map'te);
hukuki metin İÇERİĞİ yazmak (kart YAPMA maddesi); rıza RPC'lerine ÜÇ KAPI eklemek
(bilinçli sapma korunur); yeni UI'ı giriş chunk'ına import etmek (bundle 0.61 KB);
`children.photo_consent`'i kanonik kaynak sanmak (kanonik = `consents`).

---

## Görevler (SDD döngüsü — her görev ayrı commit, Opus kartlarıyla)

### Görev 1 · `legal_texts` tablosu + `consents.ip` kolonu (şema)

**Ne:** Yeni migration `20260819100000_g26_riza_sema.sql` (başta rollback yorumu):
- `alter table consents add column ip inet;` (nullable — kâğıt kanalında ve header
  yokluğunda boş kalır; mevcut satırlar null, backfill YOK).
- Yeni tablo `legal_texts`: `organization_id` (ilk kolon, not null, FK) + `consent_type`
  (consents ile AYNI 3 değerli CHECK — `kvkk_aydinlatma` = aydınlatma metni,
  `photo`/`health_data` = açık rıza metinleri) + `surum text` + `icerik text`
  (≤20000 CHECK) + `yayinlandi_at` + `created_by`; `unique (organization_id,
  consent_type, surum)`; aktif sürüm = en son `yayinlandi_at` (taslak durumu YOK —
  kaydet=yayınla, tarihçe satırlarla). RLS: SELECT owner/admin + veli (aktif metni
  görecek — `consents_guardian_select` benzeri dar dal yerine `authenticated`-genel
  SELECT DEĞİL, rol/veli dalları ayrı politika); yazma politikası YOK (yalnız RPC).
  Dar grant (attendance_alert_templates kalıbı `20260816100000:117-119`).
- `save_legal_text(p_organization_id, p_consent_type, p_surum, p_icerik)` DEFINER RPC —
  `org.privacy` kapısı (yalnız owner, mevcut ekranla tutarlı); aynı (org,tip,surum)
  varsa `gecersiz_girdi`; audit `legal_text.published` (audit-actions.ts'e yeni anahtar).
- Seed: `legal/aydinlatma.md` + `acik-riza.md` taslakları `surum='v0-taslak'` olarak
  demo org'a (yalnız yerel geliştirme kolaylığı; İÇERİK mevcut taslaklardan aynen,
  yeni metin yazılmaz).

**Test (aynı görevde):** Yeni `supabase/tests/database/70_g26_riza_sema.sql` —
iki-org izolasyon + veli/öğretmen negatifleri + yazma reddi + `save_legal_text`
rol kapısı/mükerrer sürüm negatifi + K4 pozitif eşler; `22_consents.sql`'e `ip`
kolon-varlık assert'i (plan sayısı güncellenir).

**Doğrulama:** `npx supabase db reset && npx supabase test db` yeşil (70 dosya);
`rg "alter table consents" supabase/migrations` yalnız yeni migration'ı gösterir.

**Yapma:** `legal_texts`'e org'suz "platform şablonu" satırı (çok kiracılılık kuralı —
her org kendi metni; taslağı UI'dan yapıştırmak yeterli); mevcut CHECK değerlerini
değiştirme; `icerik`'e gerçek hukuki metin yazma (taslak dosyalardan kopya hariç).

### Görev 2 · `set_consent` yeni tanımı: IP + aktif sürüm + çift-kaynak kapatma

**Ne:** Yeni migration `20260819110000_g26_riza_rpc.sql`:
- `set_consent` yeniden tanımı — TABAN `20260812140000:1291-1420` (güncel gövde aynen,
  kapılar korunur), eklenenler: (a) `v_ip` — `current_setting('request.headers', true)`
  → `x-forwarded-for` ilk değeri, cast hatasında null (fail-open; 22003 cast-sarma
  dersi); grant satırına `ip` yazılır; (b) `p_text_version` parametresi KALKAR — sürüm
  artık `legal_texts`'teki aktif sürümden okunur; aktif metin yoksa `'v0-taslak'`
  fallback (geçiş dönemi, karar kaydı); (c) açık satır varken FARKLI sürümle grant →
  eski satır `revoked_at` ile kapanır + yeni sürümle yeni satır (yeniden-onay
  semantiği; `20260804110000:37-41`'deki bilinen köşe kapanır). Frontend
  `ACTIVE_TEXT_VERSION` sabiti ve `p_text_version` gönderimi kalkar
  (`features/privacy/api.ts:19,141-165`).
- `upsert_child_with_guardians` çift-kaynağı kapanır: `photoConsent` alanı geldiğinde
  RPC, `children.photo_consent`'i doğrudan yazmak YERİNE `set_consent` mantığıyla
  `consents`'i günceller (children kolonu senkron kopyaya döner). Opus kartı önce
  çağıran rolleri doğrular: upsert'i kullanan rol kümesi `set_consent`'in org.admin
  kapısıyla uyumsuzsa ortak iç yardımcı fonksiyona ayrıştırılır (kapı gevşetilmez).
- `get_stale_consents(p_organization_id)` — açık olup `text_version` ≠ aktif sürüm olan
  rıza satırları (owner/admin; yeniden-onay çalışma listesi — D3).

**Test:** `22_consents.sql` genişler: GUC ile IP yazımı pozitifi + header-yokken null +
sürüm-değişince eski satır kapanıp yenisi açılıyor (+tarihçe korunuyor) + upsert yolunun
artık `consents` satırı ürettiği/kapattığı + `get_stale_consents` pozitif/negatif;
09_children'ın mevcut assert'leri DEĞİŞMEDEN yeşil kalmalı (geri uyum kanıtı).

**Doğrulama:** pgTAP tüm dosyalar yeşil; `rg ACTIVE_TEXT_VERSION apps/web` = 0.

**Yapma:** IP'yi RPC parametresi yapmak; `granted` kolon semantiğini değiştirmek
(durum hesabı `revokedAt` üzerinden — `consent-badge.tsx` kırılır); eski tanımdan
kopyalamak; audit anahtarlarını katalogsuz eklemek.

### Görev 3 · Kayıt/başvuru akışına rıza adımı

**Ne:** (D6) Başvuru dialoguna "KVKK Onayları" fieldset'i (child-form `:262-285` kalıbı):
aydınlatma metni sunuldu onayı + foto/sağlık açık rıza kutuları + kanal (panel/paper —
kâğıt kanıt ayrımı zaten şemada). Yeni migration `20260819120000_g26_basvuru_riza.sql`:
`applications`'a dar rıza kolonları (Opus kartında kesinleşir; öneri: üç tip için
onay+kanal+tarih) + `saveApplication`/`applicationSchema` genişlemesi
(`packages/shared/src/lottery.ts:167-195`) + `enroll_application` yeni tanımı: kayda
dönüştürürken başvurudaki onayları `consents` satırlarına taşır (granted_by = işlemi
yapan; aktif sürümle) — G22'nin "kura kaydında otomatik veli bağı" emsalinin rıza ikizi.
Rıza YOKSA kayıt ENGELLENMEZ (aydınlatma onayı işlem şartı değil, kanıt kaydıdır;
foto/sağlık rızası zaten opsiyonel) — sadece kayıt altına alınır.

**Test:** `enroll_application`'ın pgTAP dosyasına (Opus kartı mevcut kura test dosyasını
belirler) rıza-taşıma pozitif/negatifleri; vitest'te applicationSchema round-trip.

**Doğrulama:** pgTAP + vitest yeşil; başvuru→kura→kayıt zincirinde consents satırları
`db reset` sonrası elle SQL ile kanıtlanır (rapor için çıktı saklanır).

**Yapma:** Public başvuru formu icat etmek (repoda yok, kapsam dışı); rızayı kayıt
önkoşulu yapmak (operasyonu kilitler — kart istemiyor); `subject_type`'a 'application'
eklemek (rıza her zaman child/guardian öznesine yazılır).

### Görev 4 · Veli self-servis rıza (#7) — D2 onayına bağlı

**Ne:** `set_consent`'e dar VELİ dalı (yalnız kendi çocuğu için `photo`/`health_data` +
kendi `guardian` öznesi için `kvkk_aydinlatma`; `current_guardian_child_ids()` doğrulama;
kanal 'panel'; org.admin yolu aynen kalır) VEYA ayrı `set_own_consent` RPC (Opus kartı
karar verir — mevcut RPC'nin kapı karmaşıklığına göre). `kvkk-karti.tsx` salt-okunur
rozetlerden onay/geri çekme butonlu hâle gelir (ConfirmDialog + ConsentBadge korunur);
aktif metin linki (Görev 5 modalı). Audit mevcut `consent.granted/revoked` anahtarları.

**Test:** pgTAP — veli kendi çocuğuna verir/çeker, BAŞKASININ çocuğuna 42501/`yetki_yok`
negatifi, çapraz-org negatifi, K4 pozitif eşler; vitest ekran testleri 4 durum.

**Doğrulama:** pgTAP + vitest + `npm run check:bundle` (veli portal chunk lazy — giriş
ölçümü DEĞİŞMEMELİ).

**Yapma:** Veliye `staff` ekranı açmak; teacher'a rıza yazma yetkisi; geri çekmede
onay diyalogsuz tek tık.

### Görev 5 · Hukuki metin yönetimi + gösterim UI (#2'nin altyapı yarısı)

**Ne:** (a) `/settings/privacy` ekranına "Hukuki Metinler" bölümü (owner;
sablon-duzenleyici kalıbı): tip başına aktif sürüm + içerik editörü + "Yeni sürüm
yayınla" (save_legal_text) + sürüm tarihçesi + `get_stale_consents` "yeniden onay
bekleyenler" listesi (D3 gereği bilgi/çalışma listesi, otomatik kapama YOK).
(b) Aydınlatma/açık rıza metni görüntüleme modalı (ortak bileşen, lazy): veli KVKK kartı
+ başvuru fieldset'i + child-form KVKK kartı checkbox'ları metne LİNKLİ olur ("metin
sunuldu" kanıt zincirinin ekran ayağı). Metin yoksa modal taslak-uyarısı gösterir
("Metin henüz yayınlanmadı" boş durumu). ayar-dizini araması güncellenir.

**Test:** vitest — editör kaydet/mükerrer sürüm hatası/4 durum; modal boş/dolu; bekçi:
`legal_texts` CHECK değerleri ↔ shared `CONSENT_TYPES` senkron (üçlü-senkron bekçisi
kalıbı `attendance-alerts.test.ts:330-393`).

**Doğrulama:** `npm run build` + `npm run lint` + `check:bundle` (giriş DEĞİŞMEDİ) +
design-guard; `/dev/showcase` gerekiyorsa yeni bileşen durumları.

**Yapma:** Hukuki metin İÇERİĞİ yazmak/iyileştirmek; `dark:` öneki/ham hex/ham buton;
hardcoded metin (tümü messages üzerinden); giriş chunk'ına import.

### Görev 6 · #3 Gemini teknik kapatma — D1 onayına bağlı

**Ne:** `supabase/functions/ai-assistant/index.ts`:
- (a) **Ad hiç gitmesin:** `development-report`/`finance-reminder`/`official-letter`
  prompt kurucularında çocuk/veli adı yerine sabit belirteç (`{{COCUK}}`, `{{VELI}}`);
  Gemini yanıtında EF belirteci gerçek adla değiştirir — kişisel ad Google'a HİÇ gitmez
  (`buildDevelopmentPrompt:231-243`, `buildFinanceReminderPrompt:582-601`,
  `buildOfficialLetterPrompt:785-792`).
- (b) **Serbest metin redaksiyonu:** `chat` mesajları + `official-letter` "amaç" alanına
  desen-redaksiyonu (TCKN 11 hane, telefon, IBAN, e-posta desenleri maskelenir —
  Bölüm 3 `beforeBreadcrumb` kırpma felsefesi: kategorisiz fail-closed); şerit metni
  `messages.ts:35` redaksiyonun sınırını da söyler (ad/serbest anlatı desenle
  yakalanamaz — uyarı kalır).
- (c) Aydınlatma metni ALANI Gemini alt-yüklenici bilgisini taşıyabilir durumda (Görev
  1-5 altyapısı yeterli; metni hukukçu yazar — `08-kvkk-envanteri.md:809,827` ham
  malzeme). Google veri işleme yeri teyidi 🔒 kullanıcı adımı.

**Test:** vitest `?raw` kaynak-tarama bekçisi (sentry-ctx-guard kalıbı): prompt kurucu
gövdelerinde ad-interpolasyonu YOK; redaksiyon birim testleri (TCKN/telefon/IBAN
pozitif + temiz metin değişmez negatifi); belirteç-değiştirme round-trip.

**Doğrulama:** vitest yeşil; EF'te `deno check` yerel koşulamıyorsa (Deno kurulu değil —
G21 dersi) mevcut vitest kaynak-tarama kapılarıyla yetinilir, rapora yazılır.

**Yapma:** Gemini SDK'sı eklemek (REST kalır); chat içeriğini LLM'le sınıflandırmak
(ikinci sızıntı kanalı); `SYSTEM_INSTRUCTION`'ı koruma sanmak (yönerge ≠ filtre);
model/anahtar yönetimine dokunmak.

### Görev 7 · Doğrulama raporu + kapanış

**Ne:** `docs/audit/26-riza.md`:
- Kart 4 maddesinin her biri × kanıt (dosya:satır + koşulan komut çıktısı); kabul
  kriteri "Rıza kayıtları sürümlü tutuluyor" kanıtı (sürüm-değişimi → yeni satır pgTAP
  çıktısı).
- Kapanan G08 bulguları: #2'nin altyapı yarısı (metin gösterim mekanizması — metnin
  KENDİSİ 🔒 hukukçu), #7 (D2 ile), #10, numarasız çift-kaynak, #3 (D1 ile).
  Karar kayıtları: D3-D6 + #9 kapsam-dışı gerekçesi.
- teknik-mimari §7.2 serisine "G26-4 rıza altyapısı" eki.
- 🔒 kullanıcı adımları: hukukçu metinleri (aydınlatma + 2 açık rıza; Gemini
  alt-yüklenici cümlesi dahil) → `/settings/privacy`'den yayınlama; Google veri işleme
  yeri teyidi; canlı duman listesi.

**Doğrulama (kapanış kontrol listesi):**
- [ ] pgTAP tümü yeşil (beklenen: 70+ dosya), vitest tümü yeşil
- [ ] `npm run build` + `npm run lint` + `npm run check:bundle` temiz; giriş chunk
      ölçümü büyümedi (lazy disiplin)
- [ ] `rg ACTIVE_TEXT_VERSION apps/web` = 0; `rg "alter table consents"` tek migration
- [ ] Kart kabul maddesi "Rıza kayıtları sürümlü tutuluyor" kanıtlı
- [ ] Rapor kullanıcıya sunuldu → ONAY BEKLE, Bölüm 5'e (saklama) GEÇME

---

## Kararlar (2026-08-17 kullanıcı onayı: PLAN ONAYLANDI; D1 DAHİL, D2 DAHİL — D3-D7 önerildiği gibi)

| # | Konu | Öneri |
|---|---|---|
| D1 | Bulgu #3 (Gemini, Yüksek) bu bölümde mi? | **EVET — Görev 6** (belirteç + redaksiyon). Kabul kriteri "Kritik/Yüksek kalmadı" ancak böyle kapanabilir; Bölüm 3 raporu #3'ü açıkça bu katmana bağladı. Hayır dersen Görev 6 düşer, #3 AÇIK kalır ve kabul kriteri yine tamamlanmaz |
| D2 | Veli self-servis rıza (#7 Orta) dahil mi? | **EVET — Görev 4 (dar kapsam)**. "Rızayı personel işliyor, kanıt zinciri kurulamıyor" (#2) ancak veli kendi onayını verince tam kapanır. Hayır dersen Görev 4 düşer, #7 Bölüm 6'ya devreder |
| D3 | Metin sürümü değişince ESKİ açık rızaların akıbeti | Geçerli KALIR + "yeniden onay bekleyenler" çalışma listesi (fail-open). Sert kapama (eski-sürümlü rızayı geçersiz sayıp foto/sağlık kapılarını kilitlemek) operasyonu durdurur — hukukçu talimatıyla ayrı karar |
| D4 | Hukuki metin org-bazlı mı platform-genel mi? | ORG-BAZLI (her okul kendi veri sorumlusu; taslak metni owner UI'dan yapıştırır). Platform-genel tek metin çok-kiracılık doktrinine aykırı |
| D5 | Kâğıt (paper) kanalında IP | İşlemi giren personelin IP'si yazılır (velinin değil) — kanıt değeri sınırlı, karar kaydı olarak rapora |
| D6 | Başvuru akışı rıza adımının biçimi | Başvuru dialoguna fieldset + `enroll_application`'da consents'e taşıma (Görev 3). Alternatif (yalnız kayıt-sonrası child-form) kart şartını karşılamaz |
| D7 | #9 (sınıf-geneli medya "beyan" yolu, Orta) | KAPSAM DIŞI karar kaydı — `manage-media`'nın beyan alternatifi G23'te bilinçli fark olarak belgeli; bülten-tarzı gerçek rıza kapısına geçirmek ayrı kart |

## Yürütme düzeni

Onay sonrası: aynı dal `feat/g26-kvkk-duzeltmeleri` üzerinde devam → Opus keşif-teyidi +
görev kartları (G1→G2→G3 sıralı; G4-G6 kart onaylarına göre; G7 kapanış) → her görev
Sonnet'te kodlanır, Opus inceler → kapanışta rapor + kullanıcı onayı. Push/PR YOK (toplu
push politikası). Prod'a migration UYGULANMAZ (yalnız yerel `db reset` + pgTAP; yerel
Supabase Hyper-V port çözümü: scratchpad kopyası 55xxx). Bölüm 3'ün DSN/bundle devir
notları geçerli — bundle ölçümü her UI görevinde koşulur.
