# G26 · KVKK Düzeltmeleri — Bölüm 6: Veri Sahibi Hakları (Uygulama Planı)

**Tarih:** 2026-08-17 · **Kaynak:** `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md` (yalnız "6. VERİ SAHİBİ HAKLARI" başlığı, satır 47-52) + `docs/audit/08-kvkk-envanteri.md` (bulgu #8; §4.1 madde 5; §4 "Veri sahibi başvuru yolu KISMEN") + `docs/audit/26-saklama.md` devir maddeleri 4-5
**Dal:** `feat/g26-kvkk-duzeltmeleri` (devam, taban `2856cc4`)
**Kapsam dışı:** Kartın 7. başlığı (erişim log'u ekranı — Bölüm 7). Ayrıca: `audit_log` retention (Bölüm 7), `purge_queue` işleyen EF (Bölüm 5 devri, ayrı görev), MFA asimetrisi K5 (aal1 veli `consents` okuyamaz — G25'ten beri açık, dokunulmaz), `lottery_snapshots` (v1.1), personel veri paketi indirme (v1.1 — yalnız GÖRME ekranı bu turda, D5).

Kartın YAPMA maddeleri aynen bağlayıcı: hukuki metin yazılmaz (talep süreleri/mevzuat atfı `legal/kvkk-basvuru.md` taslağında, hukukçu onayı 🔒); mevcut veri silinmez/anonimleştirilmez; uyumluluk beyanı yazılmaz.

---

## Faz 0 · Keşif özeti (3 salt-okunur ajan, 2026-08-17)

### Doğrulanan gerçekler (dosya:satır kanıtlı)

1. **ÇELİŞKİ — planın ana gerekçesi.** Veliye ekranda verilen söz: "Silme talebi, yasal olarak saklanması zorunlu mali kayıtları (makbuzlar) kapsamaz" (`apps/web/src/features/parent-portal/messages.ts:142`, G03 #89'dan). Ama Bölüm 5 imhası `invoices`'ı cascade ile SİLİYOR: `invoices.child_id → on delete cascade` (`20260727224120_fees.sql:28`), `payments → invoices` cascade; `purge_departed_children` tek bulk `delete from children` (`20260820110000_g26_saklama_imha.sql:185-188`). "Erişim kısıtlama" kavramı repoda YALNIZ görev kartında geçiyor — şema/RLS/karar kaydı yok, sıfırdan tasarlanacak.

2. **Talep akışının güncel hâli.** `kvkk_requests` şeması `20260804220414_veli_portali_sema.sql:14-29` (tip CHECK yalnız `silme|duzeltme` `:19`; **`child_id NOT NULL` cascade — veli KENDİ guardian verisi için talep açamaz**; hiç ALTER edilmemiş; veli policy'si `guardian_id` bazlı `:32-33` — child'a değil). `create_kvkk_request` tek tanım `20260805110000_veli_portali_rpc.sql:135-182` — **audit YAZMAZ**; mükerrer kilidi çocuk+tip bazlı `:168-174`. `resolve_kvkk_request` güncel taban `20260820120000_g26_saklama_rpc.sql:62-129` — silme kapısı `:104-113`; **`duzeltme` dalı BOŞ** — düzeltme tamamen idari, doğrulama yok; audit diff'i `resolution_note` serbest metnini taşıyor (`:121-124` — 26-saklama devir #5, "Bölüm 6/7 adayı"). `guardians.deleted_at` kolonu VAR (`20260727221226_domain_core.sql:72`) ama **guardian soft-delete eden hiçbir yol YOK**.

3. **Dışa aktarma.** `veriPaketiIndir` `apps/web/src/features/parent-portal/api.ts:759-806` — tamamen istemci-taraflı JSON Blob (`veri-paketi-YYYY-MM-DD.json`), **audit ÇAĞRISI YOK**; `data.exported` katalogda tanımlı (`audit-actions.ts:51`) ama repo genelinde SIFIR kullanım. Paket 6 bölüm; sağlık BİLEREK dışarıda (TODO `:778-782` — G08 #8 Orta) ve ekrandaki kapsam vaadi (`messages.ts:150-157` "mesajlaşma içerikleri", "sınıf medyası") paketle ÇELİŞİYOR — mesaj/medya/kişiler/servis/gelişim/devamsızlık/veli-kendi-verisi pakette yok. CSV/Excel kütüphanesi repoda yok; Excel v1.1 rezervli (`teknik-mimari.md:3758`; oran-sınırı kovası `export:{org_id}` 20/saat rezerve `:2438`).

4. **"Kendi verisini görme" zemini.** Veli portalı `/portal/parent` lazy, 16 kart, hash-çıpalı (`routes/portal/parent.tsx:186-264`) — fiilî görme ekranı, AMA çocuk-merkezli: velinin KENDİ `guardians` satırı hiçbir kartta ve pakette yok. RLS zaten izinli: `guardians_select` `user_id = auth.uid()` dalı (`20260808110000_merkez_policyler_a.sql:83-91`) — yeni RPC GEREKMEZ. **Personel için kendi-verisi yüzeyi YOK** (`/settings/profile` yalnız ad/e-posta/tema — `routes/settings/profile.tsx:131`); personelin kendi `staff_members`/`staff_leaves`/`organization_members` satırlarına RLS SELECT durumu Opus keşif-teyidinde doğrulanacak.

5. **Sağlık verisinin rıza-kapılı okuma yolu HAZIR:** `get_child_health_summary` (`20260805170000_saglik_rpc.sql:245+`) guardian dalı var; rıza yoksa `{null,false}` döner — paket entegrasyonu için birebir (maskeleme varlığını sızdırmama ilkesi `kunye-karti.tsx:19-25`).

6. **Bölüm 5'ten devralınan kalıplar:** `cocuk_silinmemis` fail-closed doğrulama kapısı (`20260820120000:104-113`) — düzeltme/kendi-veri kapılarının şablonu; `log_pii_view` audit-yazan DEFINER RPC (`20260818130000_g26_maskeleme_log.sql:45-97`) — `data.exported` RPC'sinin şablonu; RESTRICTIVE policy kalıbı (`20260820100000:96-104`) — erişim kısıtlamanın depoda kanıtlanmış tek "üstüne binen AND-katmanı" deseni; `archive_staff_member` aktiflik bayrağı (`20260812140000:663-712`).

7. **Sayısal kısıtlar:** migration serisi `20260821*` (son `20260820120000`); pgTAP son dosya 72 → **yeni dosya 73, Files 72→73 yetkisi bu kartta** (UUID öneki `73…`/`aaaaaa73-`); cron 6 iş, boş slot `0 3`/`30 2`; teknik-mimari eki `### 7.2l` (`### 7.3` şimdi satır 2090 — satıra körlemesine güvenme); bundle 259.36/260 (marj 0.64) — tüm yeni UI lazy chunk'larda (portal + privacy + profile lazy); eager `nav-items.ts`'e yeni ikon/öğe YASAK. `org.privacy` yalnız owner (`permissions.ts:14`). vitest: `settings-privacy.test.tsx` 39 it, `parent-portal.test.tsx` 117 it; **`cocuk_silinmemis` için vitest YOK** — hazır test borcu.

8. **Elle-senkron dörtlü uyarısı:** `set_consent`/`set_own_consent`/`upsert_child_with_guardians`/`enroll_application` rıza blokları birebir kopya (`20260819130000_g26_veli_riza.sql:158-170`) — bu plan `upsert_child_with_guardians`'a DOKUNMUYOR.

9. **Diğer:** `upsert_child_with_guardians` güncel taban `20260819110000_g26_riza_rpc.sql:338+` (repoda 7 tanım — eski-kopya tuzağı); `mark-overdue-invoices` (`20260801110000_payments_overdue.sql:317-339`) invoices üzerinde durum günceller — kısıtlamayla etkileşim Opus teyidinde.

### İzinli API / kalıp listesi (kopyalanacak kaynaklar)

| İhtiyaç | Kaynak |
|---|---|
| Audit-yazan DEFINER RPC (data.exported için) | `20260818130000_g26_maskeleme_log.sql:45-97, 104-107` |
| Veli kimlik kapısı zinciri (veli-çağrılabilir RPC) | `20260819130000_g26_veli_riza.sql:95-155`; `20260805110000:135-182` |
| Fail-closed doğrulama kapısı + kullanıcı-dönük hata | `20260820120000_g26_saklama_rpc.sql:104-113`; `features/privacy/messages.ts:265-279` |
| RESTRICTIVE policy (erişim kısıtlama katmanı) | `20260820100000_g26_saklama_sema.sql:96-104`; `20260817110000:104-118` |
| for update TOCTOU + durum makinesi | `20260820120000:76-93`; `20260812140000:688-700` |
| ÜÇ KAPI YOK doktrini | `20260804110000_consents.sql:7-12`; `teknik-mimari.md:1999-2004` |
| jsonb tek-parametre RPC + kapı sırası | `20260820120000:160-225` |
| İdempotent cron + GERİ ALMA yorumu | `20260820110000:232-243` |
| Grant dörtlüsü (revoke×3 AYRI + authenticated dahil) | `20260820100000` grant blokları; ders `20260819100000:135-147` |
| İstemci-taraflı JSON export + Blob testi | `parent-portal/api.ts:759-806`; `tests/features/parent-portal-api.test.ts:425-506` |
| Veli portalı kart iskeleti + lazy modal | `kvkk-karti.tsx:104-410`; yerleşim `routes/portal/parent.tsx:252-259` |
| Personel privacy kartı + zorunlu-not dialogu | `routes/settings/privacy.tsx:738-806, 858-909` |
| Ayar ekranı sekme/kart + arama dizini | `routes/settings/profile.tsx`; `features/settings/ayar-dizini.ts:83-88` |
| Sağlık rıza-kapılı okuma | `20260805170000_saglik_rpc.sql:245+`; tüketici `kunye-karti.tsx:19-25` |
| pgTAP izolasyon/ACL çiftleri + K4 sigortaları | `72_g26_saklama.sql:615-735, 993-996` |
| Kapanış raporu iskeleti | `docs/audit/26-saklama.md` §1-§7 + §Doğrulama + Self-review |

**Var OLMAYAN şeyler (anti-pattern listesi):** "Aşama 8 silme-serbest kararı"na atıf yapmak (yok); eski RPC tanımından kopyalamak (resolve tabanı `20260820120000`, create tabanı `20260805110000` — sonrası bu planın kendi görevleri); `NOT IN` süzgeci; serbest-metin audit action; CSV/Excel kütüphanesi eklemek; `nav-items.ts`/eager dosyalara ikon/import eklemek; velinin/personelin kendi verisi ekranına `MaskeliDeger` koymak (kendi verisi maskesiz — `26-maskeleme.md:230-232`); `upsert_child_with_guardians`'a dokunmak (elle-senkron dörtlü); guardian soft-delete YOLU açmak (yol yok, yalnız kapı kurulur — devir); hukuki süre/metin yazmak; i18n dosyası aramak.

---

## Görevler (SDD döngüsü — her görev ayrı commit, Opus kartlarıyla)

### Görev 1 · Erişim kısıtlama: mali kayıtlar imhada silinmez, kısıtlanır — D1

**Ne:** Opus keşif-teyidi ÖNCE: (a) `invoices`/`payments` tam şeması (child bağı hangi kolonlarda; payments'ta doğrudan child FK var mı), (b) `mark-overdue-invoices` cron'unun ve mevcut invoice listelerinin/RPC'lerinin kısıtlı satırlarla etkileşimi, (c) `invoices` veli-SELECT politikasının kısıt sonrası davranışı. Sonra `supabase/migrations/20260821100000_g26_haklar_kisitlama.sql`:
- `invoices.child_id` FK `on delete cascade` → `on delete set null` (kolon nullable'a çevrilir).
- `invoices`'a `restricted_at timestamptz` (null = normal). `payments` invoice üzerinden yaşar (Opus teyidi aksini derse ayrı kolon).
- `purge_departed_children` YENİ sürüm: çocuk DELETE'inden ÖNCE hedef çocukların invoices satırlarına `restricted_at = now()` (küme-bazlı UPDATE); DELETE sonrası FK set null bağı koparır. Audit diff'ine `kisitlanan_fatura: N` (PII yok). GERİ ALMA yorumları.
- RESTRICTIVE policy `invoices_kisit_kapisi`: `restricted_at is not null` satırları YALNIZ `role_can(...,'org.privacy')` (owner) görür. `payments` için aynı etki invoice-join teyidiyle.
- `mark-overdue-invoices` kısıtlı satırlara dokunmaz (`restricted_at is null` şartı — fonksiyon yeni sürüm).

**Test (aynı görevde):** `supabase/tests/database/73_g26_haklar.sql` AÇILIR (Files 72→73 yetkisi): FK davranış assert'i; purge sonrası fatura DURUR + `restricted_at` dolu + `child_id` null; kısıtlı satırı muhasebe/admin/veli GÖREMEZ (negatif ×3), owner GÖRÜR (K4 pozitif); `mark_overdue_invoices` kısıtlıyı atlar; 72 dosyası YEŞİL KALIR (beklenti güncellenirse gerekçesiyle).

**Doğrulama:** yerel `db reset` + pgTAP tam; `npm run test -- audit-actions`.

**Yapma:** payments/invoices satırı silmek; medication_logs'a dokunmak (D8 — hukukçu sorusu); retention_policies CHECK'ine kategori eklemek; seed'e dokunmak.

### Görev 2 · Talep akışı: sertleştirme + genişletme — D2/D6/D7

**Ne:** `packages/shared/src/audit-actions.ts`'e `kvkk_request.created`; `supabase/migrations/20260821110000_g26_haklar_talep.sql`:
- **Şema (D6+D7):** `kvkk_requests.child_id` NULLABLE yapılır — `child_id null` = talep velinin KENDİSİ hakkında; `topic text null check (topic in ('iletisim','kimlik','saglik','diger'))` kolonu (eski satırlarda null). Veli policy'si `guardian_id` bazlı — değişiklik GEREKMEZ (Opus teyidi).
- **`create_kvkk_request` YENİ sürüm** (taban `20260805110000:135-182`, kapılar AYNEN + genişleme): `p_child null` kabul (null'da velilik-bağı kapısı atlanır, kimlik kapısı yeter); `p_topic` parametresi (kapalı liste veya null); mükerrer kilidi ÖZNE bazlı (aynı guardian + aynı child-veya-null + aynı tip + bekliyor → `zaten_var`); sonuna audit `kvkk_request.created` (diff: tip+topic — not YAZILMAZ).
- **`resolve_kvkk_request` YENİ sürüm** (taban `20260820120000:62-129`): (a) `duzeltme`+`islendi` → fail-closed kapı `duzeltme_yapilmamis`: çocuk-talebi ise `children`/bağlı `guardians`/`child_contacts`, kendi-veri talebi ise ilgili `guardians` satırı — `updated_at > v_req.created_at` kanıtı yoksa hata (otomatik düzeltme YAPMAZ); (b) `silme`+`islendi` kendi-veri dalı → `guardians.deleted_at is not null` fail-closed (`veli_silinmemis`) — guardian soft-delete YOLU bu planda AÇILMAZ (devir: idari silme yolu ayrı görev; kapı yine de kurulur, çocuk dalı `cocuk_silinmemis` aynen); (c) audit diff'inden `resolution_note` ÇIKARILIR (yalnız `status`+`request_type`+`topic` — 26-saklama devir #5 kapanır).
- **Veli formu** (`kvkk-karti.tsx`): "Kimin için" seçimi (çocuğum X / kendim) + "Konu" Select (4 değer + boş) + mevcut tip/not alanları; "Taleplerim" listesi özne+konu gösterir. Metinler `parent-portal/messages.ts`.
- **Personel listesi** (`privacy.tsx` Veli Talepleri): özne sütunu ("Çocuk: Ayşe" / "Velinin kendisi") + konu rozeti (accent pill — semantic tone YASAK); `duzeltme_yapilmamis`/`veli_silinmemis` hata eşleyicileri.

**Test:** `73_g26_haklar.sql` ekleri — create: kendi-veri talebi açılır + audit satırı + diff'te not yok + mükerrer kilidi özne-bazlı (çocuk-talebi ile kendi-talebi birbirini kilitlemez); resolve: duzeltme kapısı throws/lives (çocuk + kendi-veri dalları), veli_silinmemis throws, silme/reddedildi dalları değişmedi, diff'te `resolution_note` YOK; topic CHECK negatifi. Vitest: form iki-özne akışı + yeni hata eşleyicileri + `cocuk_silinmemis` toast borcu bu görevde kapanır.

**Doğrulama:** `db reset` + pgTAP tam; `npm run test -- parent-portal settings-privacy audit-actions`.

**Yapma:** `upsert_child_with_guardians`'a dokunmak; guardian soft-delete RPC'si yazmak; eski tanımdan kopyalamak; topic'i zorunlu yapmak (eski satırlar null).

### Görev 3 · Dışa aktarma: audit + tam kapsam — D3/D4

**Ne:** `supabase/migrations/20260821120000_g26_haklar_export.sql`: `log_data_export(p_organization_id uuid, p_child_id uuid) returns void` — DEFINER, veli kimlik kapısı zinciri (`p_child null` = yalnız kendi-veri paketi), audit `data.exported` (İLK kullanım; diff yalnız `{"kapsam":"veli_paketi"}`), üçlü revoke + grant authenticated. Frontend `parent-portal/api.ts`:
- `veriPaketiIndir` başında `log_data_export` — **fail-closed: RPC başarısız olursa indirme YAPILMAZ** (MaskeliDeger emsali), hata toast'ı.
- Paket kapsamı vaatle EŞİTLENİR: + `saglikOzeti` (`get_child_health_summary` — rıza yoksa null, ekstra metin yok), + `mesajlar`, + `medyaListesi` (meta: ad/tarih/tür — imzalı URL YOK), + `acilKisiler`, + `servis`, + `gelisimRaporlari`, + `devamsizlikVeMazeret`, + `veli` bölümü (kendi `guardians` satırı). Hepsi mevcut veli-SELECT RLS'i üzerinden — yeni erişim açılmaz. G08 #8 KAPANIR.

**Test:** `73_g26_haklar.sql` — log_data_export kapı negatifleri (başka org velisi / velisi-olmayan çocuk / personel) + audit satırı + K4; `tests/features/parent-portal-api.test.ts` — genişleyen paket birleşim testi + fail-closed (RPC reddi → Blob üretilmez).

**Doğrulama:** `db reset` + pgTAP; `npm run test -- parent-portal`.

**Yapma:** Excel/CSV kütüphanesi; storage imzalı URL paketlemek; sağlık rıza kapısını atlamak; `data.exported`'ı okul-geneli export'a yaymak (v1.1).

### Görev 4 · Veli UI: "Bilgilerim" kartı + metin senkronu

**Ne:** (tümü lazy chunk'larda)
- Veli portalına **BilgilerimKarti** (`id="bilgilerim"`): kendi `guardians` satırı (ad/telefon/e-posta/adres/yakınlık) — PostgREST select, maskesiz; altına "bilgileriniz hatalıysa düzeltme talebi açın" yönlendirmesi (kvkk kartına çıpa). `parent.tsx` yerleşimi; `nav-items.ts`'e öğe EKLENMEZ.
- `kvkk-karti.tsx`: indirme akışı audit'li (loading + hata durumu); kapsam listesi paketle senkron.
- Personel `privacy.tsx`: "Veri dışa aktarma ve silme" bilgi kartındaki "v1.1'e ertelendi" metni GÜNCELLENİR (işlevsel metin — hukuki cümle değil).
- Vitest: BilgilerimKarti (yükleniyor/boş/hata + içerik) + indirme fail-closed UI + portal bölüm-envanteri testinin elle güncellenmesi.

**Doğrulama:** `npm run test` tam; `npm run build` + `npm run check:bundle` — giriş chunk'ı ≤ 259.36 tabanı (artış = eager sızıntı, bloklayıcı).

**Yapma:** yeni rota; eager dosyaya dokunmak; ham hex/`dark:`/ham input; hardcoded metin; `MaskeliDeger`; hukuki cümle.

### Görev 5 · Personel kendi-verisi: "Sistemdeki Verilerim" — D5

**Ne:** Opus keşif-teyidi ÖNCE: personelin kendi `staff_members`/`staff_leaves`/`organization_members` satırlarına RLS SELECT durumu (kendi satırını görebiliyor mu — göremiyorsa dar `user_id = auth.uid()` SELECT dalı migration'ı `20260821130000_g26_haklar_personel.sql`, mevcut politikaları DARALTMADAN ekleme). Sonra `/settings/profile`'a **"Sistemdeki Verilerim" kartı**: kendi `profiles` (ad/e-posta) + `organization_members` (rol/katılım tarihi) + varsa `staff_members` satırı (telefon/pozisyon/işe başlama) + kendi `staff_leaves` listesi — salt-okunur, maskesiz (kendi verisi); "düzeltme için yöneticinize başvurun" işlevsel notu. `ayar-dizini.ts`'e 1 kayıt (YEREL kopya). Personel veri paketi indirme YOK (v1.1 — kapsam dışı beyanı).

**Test:** varsa migration için `73_g26_haklar.sql` ekleri (kendi satırı pozitif + başka personelin satırı negatif + veli görmez); vitest `settings-profile.test.tsx` kart testleri (4 durum + içerik).

**Doğrulama:** `db reset` + pgTAP; `npm run test -- settings-profile`; `npm run build` + `npm run check:bundle`.

**Yapma:** staff_members düzenleme yolu açmak (salt-okunur); mevcut RLS politikalarını daraltmak/değiştirmek (yalnız dar EK dal); İK ekranlarına dokunmak.

### Görev 6 · Doğrulama raporu + kapanış

**Ne:** `docs/audit/26-haklar.md` (26-saklama iskeleti): kart 6. maddesi şart×kanıt (4 madde × kanıt); kapanan G08 bulguları (#8 + §4.1-5 düzeltme ayağı + `data.exported` ölü-anahtar + §4 "KISMEN" satırının kalan yarısı); karar kayıtları D1-D8 (D5/D6/D7 DAHİL — kullanıcı kararı 2026-08-17); teknik-mimari `### 7.2l` eki + `messages.ts:142` vaadinin DB davranışıyla tutarlılık kaydı; 🔒 kullanıcı adımları (hukukçu: kvkk-basvuru metni + kısıtlama kapsamı [yalnız mali] teyidi + medication_logs sorusu; canlı duman: paket indir → audit satırı + kısıtlı fatura görünmezliği + düzeltme kapısı + kendi-veri talebi + Bilgilerim + Sistemdeki Verilerim); devir maddeleri (guardian idari silme yolu; personel veri paketi v1.1; Bölüm 5 süregelenleri; audit_log retention → Bölüm 7).

**Doğrulama (kapanış kontrol listesi):**
- [ ] `db reset` + pgTAP tam (73 dosya) — GERÇEK çıktı rapora
- [ ] `npm run test` tam + `npm run build` + `npm run check:bundle` — sayılar rapora
- [ ] `grep`: `data.exported` kullanılıyor; `kvkk_request.created` senkron; resolve diff'inde `resolution_note` yok
- [ ] Rapor kullanıcıya sunuldu → ONAY BEKLE, Bölüm 7'ye (erişim log'u) GEÇME

---

## Kararlar (2026-08-17 kullanıcı onayı: PLAN ONAYLANDI — D1-D4 önerildiği gibi; D5/D6/D7 KULLANICI KARARIYLA DAHİL; D8 karar kaydı)

| # | Konu | Karar |
|---|---|---|
| D1 | Erişim kısıtlama modeli: imha mali kayıtları SİLMEZ — `restricted_at` + FK `set null` + RESTRICTIVE policy (yalnız owner) | **EVET — Görev 1** |
| D2 | Düzeltme doğrulama kapısı `duzeltme_yapilmamis` (otomatik düzeltme YOK) | **EVET — Görev 2** |
| D3 | Dışa aktarma audit'i fail-closed (`log_data_export` yazılamazsa indirme yok) | **EVET — Görev 3** |
| D4 | Paket formatı JSON; Excel v1.1 rezervi korunur | **EVET** |
| D5 | Personel kendi-verisi ekranı ("Sistemdeki Verilerim", salt-okunur; indirme v1.1) | **DAHİL — Görev 5 (kullanıcı kararı)** |
| D6 | Velinin KENDİ verisi için talep (`child_id` nullable + kendi-veri kapıları; guardian silme YOLU açılmaz — yalnız kapı) | **DAHİL — Görev 2 (kullanıcı kararı)** |
| D7 | Talep formuna yapılandırılmış "konu" seçimi (kapalı liste 4 değer, opsiyonel) | **DAHİL — Görev 2 (kullanıcı kararı)** |
| D8 | Kapsam-dışı beyanları: medication_logs 🔒 hukukçu sorusu; MFA asimetrisi K5 dokunulmaz; purge_queue EF ayrı görev; audit_log retention → Bölüm 7 | **EVET — karar kaydı rapora** |

## Yürütme düzeni

Onay alındı (2026-08-17). Aynı dalda devam: Opus keşif-teyidi (G1: invoices/payments şema + cron/liste etkileşimi + veli-SELECT davranışı; G2: kvkk_requests policy/child_id-null etkileri + mükerrer kilit; G5: personel RLS kendi-satır durumu) → görev kartları G1→G6 sırayla, her görev ayrı commit (Türkçe Conventional + trailer) → Sonnet kodlar, Opus inceler, düzeltme turları SDD kurallarıyla → kapanış raporu + kullanıcı onayı. Push/PR YOK; prod'a migration UYGULANMAZ (yalnız yerel db reset + pgTAP, Hyper-V scratchpad 55xxx yöntemi); bundle ölçümü her UI dokunuşundan sonra.
