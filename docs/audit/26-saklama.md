# G26 — KVKK Bölüm 5: Saklama ve İmha kapanış denetim raporu

Tarih: 2026-08-17 · Dal: `feat/g26-kvkk-duzeltmeleri` (Görev 1-4 yerel commit'lenmiş uçta,
taban `942e09e` — Bölüm 4 kapanışı) · Kart: `.superpowers/sdd/26-kvkk-saklama/task-5-brief.md`
(oturum artefaktı; izlenen kaynak: `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md`) · Kaynak denetim: `docs/audit/08-kvkk-envanteri.md` bulgu **#1
(Kritik)**.

Commit zinciri: `de3d9d1` (plan) → `108b0fb` (G1 şema) → `459114d`+`9ce44ed` (G2 imha fn +
düzeltme turu) → `000931b` (G3 RPC'ler) → `c77ea10`+`bc27d36` (G4 UI + düzeltme turu). Bu
görev **kod yazmaz** — kapanış raporunu ve mimari eki yazar.

⚠ **Uyumluluk beyanı YOK.** Bu rapor "KVKK'ya uyumluyuz" demez; yalnız NE YAPILDIĞI + KANIT +
NE KALDIĞI'nı kaydeder.

---

## 1. Kart 5. maddesinin üç şartı × kanıt

Kaynak: `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md:42-45`.

| Şart | Kanıt (dosya:satır) | Hangi test kanıtlıyor |
|---|---|---|
| "Her veri kategorisi için saklama süresi alanı" | `retention_policies` tablosu (org+kategori başına `retention_months`, NULLABLE, DEFAULT YOK — `supabase/migrations/20260820100000_g26_saklama_sema.sql:69-76`) + `save_retention_policy(p jsonb)` upsert RPC'si (`20260820120000_g26_saklama_rpc.sql:148-225`) + UI süre alanı (`apps/web/src/routes/settings/privacy.tsx:518-534`, kayıtlı değerle prefill — `bc27d36`) | `72_g26_saklama.sql` bölüm A (yapı, satır 63-179) + bölüm E RPC testleri (satır 607+) |
| "Süresi dolan kayıtlar için imha/anonimleştirme mekanizması" | `purge_departed_children() returns integer` DEFINER fonksiyonu — hedef küme yalnız `deleted_at is not null` + süresi dolmuş (`20260820110000_g26_saklama_imha.sql:120-134`), gerçek `delete from children` cascade ile (satır 185-188), `pg_cron` kaydı `purge-departed-children` günlük 02:00 UTC (satır 242-243) | `72_g26_saklama.sql` bölüm D (imha davranışı, satır 289-605) — R1 (NO ACTION FK'ler bloklamıyor), R7 (consents korunuyor) dahil |
| "İmha kaydı log'lansın" | Org başına TEK `audit_log('data.deleted')` satırı, gerçek silinen kümeden (`returning organization_id`) hesaplanır, `diff` yalnız sayı taşır — PII yok (`20260820110000_g26_saklama_imha.sql:204-211`) | `72_g26_saklama.sql` bölüm D imha senaryoları (audit satırı assert'leri) |

---

## 2. Kabul kriteri ilanı — bulgu #1 (Kritik) KAPANDI

**#1 (Kritik) — KAPANDI.** İki yarısı:
- **(i) Süreli otomatik imha mekanizması kuruldu** (G2 — `purge_departed_children()` +
  `purge-departed-children` cron).
- **(ii) Silme talebi "işlendi" denmeden çocuğun silinmiş olması zorunlu kılındı** (G3 —
  `resolve_kvkk_request`'in yeni `cocuk_silinmemis` doğrulama kapısı,
  `20260820120000_g26_saklama_rpc.sql:103-112`).

Bu, **G26'nın "Kritik ve Yüksek kalmadı" kabul kriterinin SON parçasıdır** — Bölüm 1
(erişim), Bölüm 2 (maskeleme), Bölüm 3 (sızıntı), Bölüm 4 (rıza) kapanışlarıyla birlikte
G08'in tüm Kritik/Yüksek bulguları artık kapalı. (Storage tarafı için bkz. D4 + §6.1 —
fiziksel dosya imhası devrediyor.)

**#11 — KAPSAM DIŞI beyanıyla** (D7, aşağıda): `audit_log`'un kendi saklama süresi → Bölüm
7'ye bırakıldı; `lottery_snapshots.payload` PII'si → v1.1 açık konu; mevcut kura
anonimleştirme cron'una dokunulmadı.

---

## 3. Karar kayıtları

### D1-D7 (plan onayında kullanıcı tarafından onaylandı)

| # | Karar |
|---|---|
| **D1** | **İmha modu = GERÇEK DELETE (cascade)**, alan-alan anonimleştirme DEĞİL. FK'ler bu senaryoya bilinçli kurulmuştu (`teknik-mimari.md` §7.2f Ö12). `consents` korunur (R7). |
| **D2** | **İmha kapsamı v1 = yalnız `deleted_at` dolu (soft-deleted) çocuk zinciri.** `status='left'` ama silinmemiş çocuk okulun bilinçli tuttuğu görünür kayıttır; imha edilmez, özette "ayrılmış-silinmemiş" bilgi sayısı olarak görünür (`get_retention_summary`, `20260820120000_g26_saklama_rpc.sql:296-299`). |
| **D3** | **Fail-safe varsayılan: süre girilmedikçe imha KAPALI** (cron kayıtlı ama no-op). Süreyi hukukçu onayı sonrası kullanıcı girer. Prod'da hiçbir mevcut satır etkilenmez (`retention_policies.retention_months` DEFAULT YOK). |
| **D4** | **Storage imhası = yalnız `purge_queue` kuyruğu**; dosyayı fiilen silen Edge Function AYRI bir görevin konusu. SQL'den fiziksel dosya silinemez — bu **DEVİR maddesi** (§6 madde 1). |
| **D5** | **UI yerleşimi = `/settings/privacy` içine kart** (`org.privacy`, owner-only). Yeni sekme açılmadı — `ayar-dizini.ts:112-118` mevcut "KVKK ve Onaylar" sekmesine eklendi. |
| **D6** | **`resolve_kvkk_request` silme-doğrulama kapısı (`cocuk_silinmemis`)** — otomatik silme DEĞİL, yalnız "silinmeden 'işlendi' denemez" kapısı (`20260820120000_g26_saklama_rpc.sql:94-112`). |
| **D7** | **Kapsam-dışı beyanları:** `audit_log`'un kendi saklama süresi → **Bölüm 7**; `lottery_snapshots.payload` PII'si → **v1.1 AÇIK KONU** (hash-kanıt zinciri, `teknik-mimari.md` §16); mevcut kura anonimleştirme cron'una **DOKUNULMADI**. |

### Bölüm 4'ten devreden karar kaydı — K1 (kapanış)

> **K1 (G26 Bölüm 4 kapanışı):** Rozet terminolojisi **kullanıcı kararıyla OLDUĞU GİBİ
> bırakıldı** — `components/ui/consent-badge.tsx` ("Rıza var / Geri çekildi / Rıza yok",
> personel ekranları) ile veli portalı dili ("Verildi / Geri çekildi / Kayıt yok") arasındaki
> fark **kasıtlıdır**, birleştirilmedi (2026-08-17).

### Bölüm 5'in YENİ karar kayıtları (Opus keşif-teyidinden)

| # | Karar |
|---|---|
| **K2** | **`kvkk_requests` satırı imhada cascade ile SİLİNİR — bilinçli.** `kvkk_requests.child_id` `on delete cascade`'dir (`supabase/migrations/20260804220414_veli_portali_sema.sql:18`, doğrulandı). Talep satırı `guardian_id` + serbest metin `note`/`resolution_note` taşır, yani **kendisi de kişisel veridir**; çocuğun verisi imha edilirken kalması çelişki olurdu. İzlenebilirlik `audit_log`'ta korunur (`kvkk_request.resolved` + `data.deleted` satırları; `audit_log`'un `children`'a FK'si yoktur). `consents` gibi korunmasına gerek görülmedi. |
| **K3** | **`consents` için FK değişikliği GEREKMEDİ.** Plan "cascade ise `set null`'a çevir" öngörüyordu; teyit `consents.subject_id`'nin **hiç FK olmadığını** (polimorfik soft referans, `20260804110000_consents.sql:47-51`, doğrulandı) gösterdi. R7 kendiliğinden sağlanır; G2'ye regresyon assert'i eklendi (`72_g26_saklama.sql` satır 467-470, "R7 SİGORTASI"). |
| **K4** | **RESTRICT FK'si yok → imha-öncesi silme sırası gerekmedi.** İki tabloda (`class_memberships`, `attendance_alerts`) bileşik NO ACTION FK'si var; G2 bunların imhayı bloklamadığını **ampirik olarak** doğruladı (pgTAP R1, `72_g26_saklama.sql` satır 434-466). |

**⚠ K4 üzerine not:** görev kartı "G2 raporunda aksi çıktıysa bu maddeyi gerçek sonuca göre
yaz" uyarısı taşıyordu. G2'nin commit gövdesi (`459114d`) ve pgTAP dosyasındaki R1 bloğu
(`72_g26_saklama.sql:446-466`) birbiriyle tutarlı: cascade tetikleyicisi bileşik NO ACTION
kontrolünden ÖNCE koşuyor, ayrı bir ön-silme adımı **gerekmedi**. K4 metni değiştirilmedi.

### Görev 4 düzeltme turundan devreden karar kaydı — K5 (KULLANICI KARARI)

> **K5 (G26 Bölüm 5 Görev 4 düzeltme turu, `bc27d36`):** Saklama süresi alanı
> `/settings/privacy`'de **kayıtlı politikayla dolu gelir** (prefill) — sistem **hiçbir
> zaman kendiliğinden bir sayı önermez**, yalnız kullanıcının kendi kaydettiği değer geri
> gösterilir (politika yokken alan boş kalır). Alanı **elle boşaltmak**, otomatik imhayı
> **kapatmanın kasıtlı yoludur**. Gerekçe: prefill OLMADAN kayıtlı bir politikası olan owner
> sayfayı açıp hiçbir şey yazmadan "Kaydet"e bassaydı politika **sessizce kapanırdı** — bu
> tuzak prefill ile kapatıldı. Diğer D1-D7/K1-K4 kayıtlarından farklı olarak bu bir **ajan
> kararı DEĞİL, kullanıcı kararıdır** (2026-08-17, Görev 4 inceleme turu 1, kullanıcı onaylı)
> — ayrı statüde tutulur, ajan tarafında verilen D/K kararlarıyla karıştırılmasın.

---

## 4. `teknik-mimari.md` eki

`### 7.2k G26 Bölüm 5 — Saklama ve imha` başlığı `### 7.3`'ten HEMEN ÖNCE eklendi (güncel
dosyada `### 7.2j`'nin ardı, `### 7.3`'ün öncesi — dosya açılıp güncel satır bulundu,
körlemesine eski satır numarasına güvenilmedi). İçerik `### 7.2j`'nin üslubunu taklit eder:
iki tablonun şeması + fail-safe duruş + imha fonksiyonunun akışı + cron adı/zamanı +
`consents`/`kvkk_requests` ayrımı (R7/K2) + `purge_queue`'nun işlenmediği (D4, devir) + üç
RPC'nin imzaları/hata sözlüğü + iki audit anahtarı.

§16'daki "Saklama süresi: ayrılan çocuk için süre + otomatik anonimleştirme/silme işi
(`pg_cron`); silme eylemi `audit_log('data.deleted')` ile izlenir." cümlesinin (satır 3846 —
kart hazırlanırken beklenen "3765-3766 civarı" değil; bu görevin kendi §7.2k eklemesi §16'dan
önceki metni ~80 satır kaydırdığı için satır numarası buna göre kaymıştır) yanına
**"UYGULANDI — §7.2k"** notu düşüldü — cümlenin kendisi yeniden yazılmadı.

---

## 5. 🔒 KULLANICI ADIMLARI

1. **Saklama sürelerinin hukukçu onayıyla girilmesi** — bugün alan BOŞ, imha KAPALI. Süre
   girilene kadar hiçbir veri silinmez (`retention_policies.retention_months` DEFAULT YOK).
   (`legal/aydinlatma.md:105-114` placeholder'ları da hukukçuyla dolacak.)
2. **Canlı duman turu:** `/settings/privacy` → süre gir → özet sayıları gör → süreyi boşalt
   (KAPALI rozeti). ⚠ **PROD'DA İMHA KOŞTURULMAZ** — imha davranışının kanıtı yalnız
   yereldeki pgTAP'tir (§7 bu raporda).
3. **Aydınlatma metninin saklama bölümünün güncellenmesi** — hukukçuda.
4. **Push/PR kararı** kullanıcıda (toplu push politikası).

---

## 6. Devir / açık maddeler

1. **`purge_queue` işleyen Edge Function** — kuyruk doluyor ama fiziksel dosyalar
   silinmiyor (D4). `manage-media` EF'i emsal; `service_role` + `storage.remove` + admin
   tetikleyicisi. ⚠ Bu iş yapılana kadar imha **DB'de tam, storage'da eksiktir**. Ayrıca
   **eş zamanlı çağrıda mükerrer `purge_queue` satırı olabilir** — zararsız (kuyruk-işleyen
   EF'in "aynı yolu iki kez görebilirim, `storage.remove` idempotenttir" varsayımıyla
   yazılması gerekir).
2. **`audit_log` saklama süresi** → Bölüm 7 (D7).
3. **`lottery_snapshots.payload` PII'si** → v1.1 açık konu (D7, `teknik-mimari.md` §16).
4. **`applications` `set null` sonucu** — `applications.child_id` `on delete set null`'dır
   (`20260803110000_kura_sema.sql:83`, doğrulandı); imha sonrası başvuru satırı PII'siyle
   (`child_first_name`, `guardian_phone` vb.) **ayakta kalır**. `anonimize_lottery_applications`
   bunu yalnız `status='waitlisted'` satırlar için çözer (`20260804110000_consents.sql:312`) —
   **`enrolled` başvurular süresiz kalır.** D7 gereği bu cron'a dokunulmadı; **açık madde**.
5. **`resolve_kvkk_request` audit diff'i serbest metin taşır** — `resolution_note` (personel
   yazımı, PII içerebilir) `audit_log.diff`'e yazılıyor
   (`20260820120000_g26_saklama_rpc.sql:121-124`). Bölüm 4'ün serbest-metin redaksiyonu
   Gemini yüzeyine odaklıydı, audit diff'ini kapsamadı. Bölüm 6/7 adayı.
6. **`§7.2c` katalog senkron borcu** sürüyor (Bölüm 2'den devir) — `driver.*`/
   `child_guardian.court_document_updated`/`bulletin.*`/`attendance_alert.*`/`member.2fa_*`
   ve şimdi `data.deleted`/`retention.policy_updated` de eklenmeli; bu rapor kataloğu
   senkronlamadı, yalnız §7.2k ekiyle belgeledi.
7. **`purge_queue.organization_id` cascade** — org hard-delete edilirse kuyruk satırları
   gider, dosyalar storage'da kalır (üründe org silme akışı yok, düşük öncelik).
8. **prefill effect'inde dirty-guard yok** (`routes/settings/privacy.tsx:180-186`) — bugün
   erişilemez (`refetchOnWindowFocus:false` + `staleTime` 30sn + structural sharing),
   refetch ayarı değişirse eklenmeli.
9. **`retention_months` NULL iken `imha_bekleyen`/`yaklasan` yapısal 0** — "süre girersen
   şu kadar kayıt etkilenir" önizlemesi ileriye iyileştirme önerisi.
10. **`children.status` CHECK kısıtı yok** — izinli değerler yalnız yorumda
    (`20260727221226_domain_core.sql:54`). D2'nin `'left'` süzgeci bu yorum-sözleşmesine
    dayanır.
11. **Eşik ifadesi iki dosyada kopyalanmış, sınır testi yok** — `purge_departed_children`
    (`20260820110000_g26_saklama_imha.sql:133-134`) ile `get_retention_summary`
    (`20260820120000_g26_saklama_rpc.sql:286`) AYNI eşik hesabını (`deleted_at + ay <=
    bugün`) elle senkron iki kopya olarak taşır; hiçbir fikstür tam eşik gününe denk
    gelmediğinden biri `<=`'yi `<` yapsa/ay aritmetiğini değiştirse hiçbir test kırılmaz —
    ekran yalan sayı gösterir (cron silme için yine otoritedir, veri kaybı DEĞİL).
    Sertleştirme önerisi: `deleted_at` tam eşik gününe denk gelen bir çocuk fikstürü —
    hem purge'ün onu sildiğini hem `imha_bekleyen`'in 1 saydığını assert eden çift.

---

## 7. §Doğrulama — komutlar + GERÇEK çıktılar

Scratchpad kopyası yöntemi (Hyper-V port sorunu) — Görev 1-4 ile aynı yöntem, bu oturumda
BİZZAT koşuldu:
`C:\Users\omrko\AppData\Local\Temp\claude\e--Proje-Kay-t\28dd64af-ea94-40c2-a5e2-ac1b19db423e\scratchpad\g26b5\`
— `project_id = "anaokulu_g26b5_scratch"`, portlar 55xxx (55321/55322/55320/55329/55323/
55324/55327/55383). Depodaki `supabase/config.toml`'a **dokunulmadı** (`git status` temiz
doğrulandı). Koşu sonrası `npx supabase stop --no-backup` + scratchpad kopyası silindi.

### `npx supabase start` (tüm migrationlar temiz uygulandı)

Son satır (JSON bağlantı bilgisi) — tüm 20260727'den 20260820120000'e kadar migration
"Applying migration …" ile hatasız geçti, `Seeding data from supabase/seed.sql...` sonrası
bağlantı bilgisi döndü.

### `npx supabase db reset`

```
Applying migration 20260820100000_g26_saklama_sema.sql...
Applying migration 20260820110000_g26_saklama_imha.sql...
Applying migration 20260820120000_g26_saklama_rpc.sql...
Seeding data from supabase/seed.sql...
Restarting containers...
Finished supabase db reset on branch main.
{"target":"local","version":"","message":"Reset local database."}
```

### `npx supabase test db`

```
.../72_g26_saklama.sql ...................... ok
.../veli_portali.sql ................................. ok
All tests successful.
Files=72, Tests=3147,  6 wallclock secs ( 0.29 usr  0.08 sys +  0.49 cusr  0.32 csys =  1.18 CPU)
Result: PASS
```

**Files=72** (değişmedi — Bölüm 5 hiçbir yeni pgTAP dosyası açmadı, mevcut
`72_g26_saklama.sql`'i genişletti). **Tests=3147** — taban (Bölüm 4 kapanışı, `942e09e`)
**2966** + Bölüm 5'in üç göreve yayılan assert eklemeleri (G1 `plan(64)` yeni dosya, G2 D
bölümü `plan(64→113)`, G3 E bölümü `plan(113→181)`) = **181** toplam plan sayısı
`72_g26_saklama.sql`'de (`select plan(181)`, satır 3, doğrulandı) — `Tests=3147` bu oturumda
BİZZAT ölçüldü, karttan/önceki rapordan kopyalanmadı.

### `cd apps/web && npm test`

```
 Test Files  188 passed (188)
      Tests  3266 passed (3266)
   Duration  52.82s
```

Taban (Bölüm 4 kapanışı) **188 dosya / 3257 test** — Bölüm 5 hiçbir yeni test dosyası açmadı
ama `settings-privacy.test.tsx`'e "Saklama ve İmha" describe bloğu eklendi (Görev 4, 9 yeni
`it` — `apps/web/tests/routes/settings-privacy.test.tsx:420-542` doğrulandı) →
**3257+9=3266**, birebir örtüşüyor.

### `npm run build`

```
✓ built in 556ms
```

Sıfır TypeScript hatası. (Bilinen büyük-chunk uyarısı — `exceljs.min`/`analytics`/`index` —
bu görevin ürettiği bir hata DEĞİL, önceki görevlerden devreden borç.)

### `npm run check:bundle`

```
  Toplam (ilk yükleme) : 259.36 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI: ilk yükleme JS toplam gzip boyutu (259.36 KB) bütçe içinde (<= 260.00 KB).
```

Taban (Bölüm 4 kapanışı) **259.34 KB / boşluk 0.66 KB** → bu oturumda ölçülen **259.36 KB /
boşluk 0.64 KB**. Fark (+0.02 KB) ölçüm gürültüsü düzeyinde — Bölüm 5'in yeni "Saklama ve
İmha" kartı (`routes/settings/privacy.tsx`) GİRİŞ chunk'ında DEĞİL, `privacy` lazy chunk'ı
içinde kalıyor (`dist/assets/privacy-DLwP8Zi-.js`, `npm run build` çıktısında ayrı satır);
giriş chunk listesinde (`check:bundle` çıktısı) `privacy`/`retention` string'i geçmiyor —
gerçek sızıntı olmadığının kanıtı entry listesinin bu dosyaları İÇERMEMESİdir.

### `rg` kapıları

```
$ rg -n "data\.deleted" supabase/migrations packages/shared/src/audit-actions.ts
supabase/migrations/20260804110000_consents.sql:281: (yorum, önceki referans)
supabase/migrations/20260820110000_g26_saklama_imha.sql:66,206  (kullanım + INSERT)
supabase/migrations/20260820120000_g26_saklama_rpc.sql:303,305  (son_imha_at sorgusu)
packages/shared/src/audit-actions.ts:52,295  (katalog + yorum)
```

`data.deleted`'in **artık migration'da kullanıldığı** doğrulandı — katalog (G1'de
önceden hazırlanmıştı) ve kod (G2'de gerçek `insert into audit_log`) senkron.

```
$ rg -n "retention\.policy_updated" supabase/migrations packages/shared/src/audit-actions.ts
supabase/migrations/20260820100000_g26_saklama_sema.sql:50  (geri alma notu)
supabase/migrations/20260820120000_g26_saklama_rpc.sql:32,217,222  (kullanım + INSERT)
packages/shared/src/audit-actions.ts:300  (katalog)
```

Katalog + kod senkron.

```
$ rg -n "purge-departed-children" supabase/migrations
supabase/migrations/20260820110000_g26_saklama_imha.sql:73,79,236,237,242
```

Cron kayıtlı (`cron.schedule('purge-departed-children', '0 2 * * *', ...)`,
satır 242-243).

---

## Self-review

- **K4'ün "aksi çıktıysa yeniden yaz" koşulu kontrol edildi** — G2 commit gövdesi ve pgTAP
  R1 bloğu tutarlı, metin değiştirilmedi (§3 not).
- **Ölçülmeden hiçbir sayı yazılmadı** — bu rapordaki HER pgTAP/vitest/bundle rakamı bu
  oturumda scratchpad kopyasında bizzat koşuldu (§7); karttan/önceki rapordan kopyalanmadı.
- **FK iddiaları (K2/K3/K4, applications set null) tek tek dosya:satır okunarak doğrulandı**
  — `kvkk_requests.child_id on delete cascade`, `consents.subject_id`'nin FK OLMADIĞI,
  `applications.child_id on delete set null` — üçü de bu oturumda `grep`/`Read` ile ayrıca
  teyit edildi, kart metninden kopyalanmadı.
- **Uyumluluk beyanı yazılmadı** — rapor yalnız ne yapıldığını ve neyin açık kaldığını
  anlatır (kart §5 yasağı).
- **Kod dosyasına dokunulmadı** — yalnız bu rapor (`docs/audit/26-saklama.md`, YENİ) ve
  `teknik-mimari.md` (§7.2k eki + §16 tek notu) değişti.

---

## Kapsam dışı bulgular

Bu görev sırasında fark edilen ama **DÜZELTİLMEYEN** (kart kapsamı dışı) noktalar — devir
listesindeki (§6) maddelerin ötesinde yeni bir bulgu yok; §6 madde 6 ve 7 zaten kapsam-dışı
bulgu niteliğinde kayıtlıdır.

---

## Değişen dosyalar (özet)

| Dosya | İşlem |
|---|---|
| `docs/audit/26-saklama.md` | YENİ (bu rapor) |
| `teknik-mimari.md` | §7.2k eki (`### 7.3`'ten önce) + §16'ya tek "UYGULANDI — §7.2k" notu |

*Rapor: G26 Bölüm 5 (Saklama ve İmha) kapanış kartı Görev 5 · Uygulayan: Sonnet (üç katmanlı
protokol) · Kanıt biçimi: dosya:satır + gerçek komut çıktısı — her sayı bu oturumda bizzat
ölçüldü, hiçbiri kart/plandan kopyalanmadı. **Rapor kullanıcıya sunuldu → ONAY BEKLE, Bölüm
6'ya (veri sahibi hakları) GEÇME.***
