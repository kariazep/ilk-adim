# Koşu Y4-4 — Belge ekle: paket kartı

> **Aşama planı:** `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (ONAYLI 2026-11-17).
> **Düzen:** CLAUDE.md "Çalışma düzeni" — üç Opus 5.5 işçi oturumu (`start_session`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`), lider Fable 5.2 (`high`; `get_session` ile ölçüldü).
> **DURUM: ONAYLI 2026-11-22 — kullanıcı "Onaylıyorum" (üç paket, kabul ölçütleri, F1–F10 itirazsız; kart 2026-11-18'de
> yazıldı, onay günü HEAD ve çalışma ağacı yeniden ölçüldü: `b7048601`, yalnız bu kart izlenmiyor).**
> Taban: HEAD `b7048601` · vitest 424 / 7 991 · pgTAP 119 / 5 536 · public işlev 217 · tablo 79 · politika 151 ·
> e2e 31 spec dosyası · son migration damgası `20261118110000`.

**İş:** velinin yüklediği dekontu onaylama kuyruğu, yöneticinin aidata kendi eklediği ödeme belgesine dönüşür
(tasarım §5 "Aidatlar … satırda Belge ekle"; K-Y4-8). (1) Aidatlar › Faturalar satırında "Belge ekle": yönetici dekont /
makbuz fotoğrafını ya da PDF'ini aidata ekler, görüntüler, kaldırır; onay adımı yoktur. (2) "Dekont onayları" sekmesi,
onay / ret işlevi, zil satırı, menü rozeti, pano bloğu ve Veli özetindeki dekont bloğu kalkar. Veli portalı ve velinin
dekont yükleme yolu bu koşuda DEĞİŞMEZ (Y4-9 / Y4-10).

## Kanıt (lider ölçtü, 2026-11-18)

| Bulgu | Kanıt |
|---|---|
| Dekontu yalnız veli yükleyebiliyor | `submit_payment_receipt` katalog gövdesi: `if v_role <> 'parent' then raise exception 'yetkisiz'`; `child_id in (select public.current_guardian_child_ids())` |
| Veli portalı yüklemeyi hâlâ çağırıyor | `features/parent-portal/api.ts` `uploadReceiptFile` → EF `finalize` → `submit_payment_receipt`; `routes/portal/parent/odemeler.tsx` `<DekontYukle />` |
| Onay / ret yalnız kuyruk ekranından | `resolve_payment_receipt` çağıranı tek: `features/fees/api.ts` `resolveReceipt` ← `dekont-kuyrugu.tsx`; katalogda bu adı anan başka işlev yok |
| Tablo onaysız belgeyi taşıyabiliyor | `payment_receipts_resolution_check`: `onaylandi` için yalnız `resolved_by` + `resolved_at` zorunlu, `payment_id` boş olabilir; `invoice_id` NOT NULL |
| Tabloya yazma yalnız işlevlerle | `authenticated` yalnız SELECT; politikalar `payment_receipts_staff_select` (`fees.manage` + kampüs) ve `…_parent_select` |
| Sunucu programı silmeyi "bekliyor"a kilitliyor | `manage-payment-receipts/index.ts` `handleDelete`: `status !== 'bekliyor'` → `gecersiz_durum`; kim: yükleyen ya da kurucu / yönetici |
| Kova hazır | `payment-receipts`: gizli, 10 MB, PDF / JPEG / PNG / WebP |
| Tohumda dekont satırı yok | `grep payment_receipt supabase/seed.sql` → 0 |
| Kuyruk verisinin tüketicileri | `routes/fees/receipts.tsx`, `features/fees/components/dekont-kuyrugu.tsx`, `features/dashboard/components/muhasebeci-bloklari.tsx` (`BekleyenDekontlar`, yalnız muhasebe panosu), `routes/ozet/veli.tsx` + `features/summaries/components/veli-ozet-dekontlar.tsx` |
| Sekme, zil, rozet | `sekme-katalogu.ts` aidatlar grubu 4 sekme (`dekontOnaylari` → `/fees/receipts`; toplam 17, test `toEqual([4, 4, 2, 4, 3])`); `satir-katalogu.ts` yönetici ve muhasebe dalında `dekont` satırı; `sidebar.tsx` `harita['/fees'] = bekleyenSayaclar?.dekont` |
| Sayaç SQL'i | `get_pending_counts` yönetici ve muhasebe dalları `dekont` sayıyor; pgTAP `80` dört iddiada anahtarı bekliyor |
| Aidat satırı eylemleri | `routes/fees/index.tsx` `InvoiceTableRow` + `InvoiceKart`: "Tahsilat Gir", "İptal", "Kalemleri düzenle", resmî yazı simgesi |
| Yardım içeriği eski yolu gösteriyor | `konular-yonetici.ts` `yonetici-dekont-onaylari`, `konular-muhasebe.ts` `muhasebe-dekont-onaylari` (`yol: '/fees/receipts'`), `sss.ts` "Dekontu nasıl onaylarım?" |
| Bekçiler | `dekont-bucket-guard` (kova adı yalnız `RECEIPT_BUCKET` sabitiyle, tek metot `uploadToSignedUrl`), `eski-yol-yonlendirme` (14 çift, literal 2), `appshell-lazy-guard` (`suspendedIcerik(<` 54), `e2e-import-zinciri-bekcisi` |
| e2e dosya yükleme emsali | `e2e/gelir-gider.spec.ts`: `setInputFiles({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%e2e\n') })` |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Yeni işlev açılmaz, `submit_payment_receipt` yönetici dalı kazanır** (Y4-3'te `create_absence_notice` için
  onaylanan kalıp). Veli dalı aynen kalır ve Y4-10'da düşer. Aşama planındaki "`submit_payment_receipt` düşer"
  cümlesi buna göre düzeltilir: veli portalı Y4-9'a dek bu işlevi çağırıyor; ikinci bir işlev sunucu programında role
  göre çatallanma isterdi. *Öbür seçenek:* işlevi şimdi kaldırıp velinin dekont kartını da şimdi sökmek — Y4-9'da zaten
  silinecek 6 dosyada ek iş.
- **F2 — Yöneticinin eklediği belge tek adımda kayıtlıdır:** onay adımı yok; satır "Onaylandı" durumunda doğar. Belge
  eklemek tahsilat kaydı OLUŞTURMAZ — tahsilat "Tahsilat Gir" ile ayrıca girilir.
- **F3 — Hangi aidata:** iptal edilmiş olanlar dışında hepsine, ödenmiş olanlar dahil (asıl kullanım: tahsilatı girip
  dekontu eklemek). Bir aidata birden çok belge eklenebilir (kısmi ödemeler).
- **F4 — Kim:** ekleme aidatı yönetebilen herkes (kurucu, yönetici, muhasebe); kaldırma belgeyi ekleyen kişi ya da
  kurucu / yönetici (mevcut kural). Onaylanıp tahsilata bağlanmış eski veli dekontu kaldırılamaz (denetim izi).
- **F5 — Arayüz:** satırda ataş simgeli düğme (resmî yazı simgesinin yanında; üzerine gelince "Belge ekle"). Tıklayınca
  "Ödeme Belgeleri" penceresi: eklenmiş belgeler (tür, eklenme günü, "Görüntüle", "Kaldır") ve "Belge ekle" dosya
  seçimi (PDF, JPG, PNG, WebP; en çok 10 MB). İptal edilmiş aidatta düğme görünmez. Satırda "belgesi var" işareti bu
  koşuda YOK (istenirse ayrı iş).
- **F6 — Kalkanlar:** "Dekont onayları" sekmesi (Aidatlar 4 → 3 sekme; eski adres `/fees/receipts` → `/fees`), zildeki
  "Bekleyen dekontlar" satırı, menüde Aidatlar rozeti, muhasebe panosundaki "Bekleyen Dekontlar" bloğu, Veli özetindeki
  "Son Dekontlar" bloğu ve "Bekleyen dekont" ölçütü.
- **F7 — `resolve_payment_receipt` düşer** (işlev 217 → 216). Geçiş notu: veli portalı Y4-9'a dek dekont yükleyebilir;
  bu dekontlar "Bekliyor" kalır ve Ödeme Belgeleri penceresinde görünür, onaylanamaz. Üründe gerçek veli yok.
- **F8 — `get_pending_counts` içindeki `dekont` sayacı bu koşuda SQL'de kalır** (arayüz okumaz); işlev Y4-5'te okundu
  izleri için zaten yeniden yazılacak, anahtar orada düşer. pgTAP `80` bu koşuda değişmez.
- **F9 — Yardım Merkezi:** "Veli dekontlarını onaylama" konusu "Aidata ödeme belgesi ekleme" olarak yeniden yazılır
  (yönetici ve muhasebe); sık sorulan "Dekontu nasıl onaylarım?" → "Aidata ödeme belgesini nasıl eklerim?".
- **F10 — İki tur:** 1. turda üç paket koşut; P3 yalnız EKLER. Lider `db reset` + edge runtime yeniden başlatma + build
  yaptıktan sonra 2. turda P3 kendi dosyalarındaki kuyruk kalıntısını siler ve e2e'yi koşar.

## Paketler arası arayüz (önceden sabit)

**Veritabanı (P1):**
- `submit_payment_receipt(p_org uuid, p_receipt uuid, p_data jsonb) returns uuid` — imza DEĞİŞMEZ. Dal seçimi:
  `v_role = 'parent'` → bugünkü gövde AYNEN; `role_can(v_role, 'fees.manage')` → yönetici dalı; öbürleri `yetkisiz`.
  Yönetici dalı: `invoiceId` uuid değilse `gecersiz_girdi`; fatura bu okulda ve silinmemiş değilse `gecersiz_girdi`;
  faturanın kampüsü `current_location_ids(p_org)` içinde değilse `yetkisiz`; fatura `cancelled` ise `gecersiz_durum`;
  `filePath` / `fileMime` kuralı veli dalıyla aynı; `filePath` `<p_org>/<invoiceId>/` ile başlamıyorsa `gecersiz_girdi`;
  `declaredAmount` anahtarı dolu gelirse `gecersiz_girdi`; "zaten bekleyen dekont var" kapısı uygulanmaz. Satır
  `status = 'onaylandi'`, `resolved_by = auth.uid()`, `resolved_at = now()`, `payment_id` ve `resolution_note` boş doğar.
  Audit `receipt.submitted`, `diff = {receipt_id, invoice_id, status: 'onaylandi', kayit: 'yonetici'}`.
- `drop function public.resolve_payment_receipt(uuid, uuid, jsonb)`.
- Tablo, CHECK'ler, politikalar, kova ve `get_pending_counts` DEĞİŞMEZ.

**Sunucu programı (P1) — `manage-payment-receipts`:** yalnız `handleDelete` değişir: silinebilir satır = `bekliyor` YA DA
(`onaylandi` ve `payment_id` boş); "yükleyen ya da kurucu / yönetici" kuralı aynen; silme güncellemesi okunan durumla
koşullanır. `request-upload`, `finalize`, `sign-view` davranışı değişmez (yorumları güncellenir).

**İstemci (P3) — `features/fees/api.ts` yeni dışa aktarımlar:**
- `feeKeys.invoiceDocuments(orgId, invoiceId)` → `['org', orgId, 'fees', 'invoice-documents', invoiceId]`
- `interface InvoiceDocument { id: string; filePath: string; fileMime: string; createdAt: string; status: ReceiptStatus; paymentId: string | null; submittedBy: string }`
- `fetchInvoiceDocuments(orgId: string, invoiceId: string): Promise<InvoiceDocument[]>` (silinmemişler, yeniden eskiye)
- `uploadInvoiceDocument(orgId: string, invoiceId: string, file: File): Promise<string>` — üç adım (`request-upload` →
  `uploadToSignedUrl` → `finalize`); tür ve boyut ön kontrolü `@shared/receipts` sabitleriyle; kova adı bu dosyada
  `RECEIPT_BUCKET` adlı sabitle (bekçi bu adı arar); `declared_amount` gönderilmez.
- `deleteInvoiceDocument(path: string): Promise<void>`; görüntüleme mevcut `signReceiptView(path)` ile.
- Bileşen `OdemeBelgeleriDialog` (`features/fees/components/odeme-belgeleri-dialog.tsx`), prop'lar
  `{ open: boolean; onOpenChange: (open: boolean) => void; orgId: string; invoice: InvoiceRow | null }`.

**Metinler (P3 yazar; P2 ve yardım konuları bu adlara dayanır):** düğme "Belge ekle" · düğme erişilebilir adı
"`<çocuk adı soyadı>` için belge ekle" · pencere başlığı "Ödeme Belgeleri" · boş durum "Bu aidata henüz belge
eklenmedi." · satır eylemleri "Görüntüle", "Kaldır" · başarı "Belge eklendi." / "Belge kaldırıldı." · tür hatası
"Yalnız PDF, JPG, PNG ya da WebP dosyası eklenebilir." · boyut hatası "Dosya en fazla 10 MB olabilir." ·
`gecersiz_durum` → "İptal edilmiş aidata belge eklenemez."

**Kabuk (P2):** `sekme-katalogu.ts` aidatlar grubu `faturalar · planlar · hatirlatmalar`; `router.tsx`
`{ path: '/fees/receipts', element: <Navigate to="/fees" replace /> }`.

## Paketler (dosyalar çakışmaz; yollar depo köküne göre)

### P1 — Veritabanı + sunucu programı + pgTAP + belge · efor `high` · veritabanı komutlarının TEK sahibi

**Dosyalar (tam liste):**
- Yeni: `supabase/migrations/20261118120000_y4_belge_ekle.sql`
- Değişir: `supabase/functions/manage-payment-receipts/index.ts`, `supabase/tests/database/83_g30_dekont.sql`,
  `teknik-mimari.md` (§13 ve §19 HARİÇ)

**İş:** arayüz bölümündeki veritabanı ve sunucu programı değişiklikleri. `submit_payment_receipt` gövdesi yerel
KATALOGDAN alınır (`create or replace`; ACL korunur, grant / revoke yazılmaz). Başta geri alma yorumu. pgTAP `83`
kırmızı-önce: kurucu ÖDENMİŞ aidata belge ekler → satır `onaylandi`, `resolved_by` dolu, `payment_id` boş, audit
`kayit = yonetici`; yönetici ekler; muhasebe ekler; aynı aidata ikinci belge eklenir; öğretmen `yetkisiz`; başka okulun
faturası `gecersiz_girdi`; kampüsü dışındaki fatura `yetkisiz`; iptal edilmiş fatura `gecersiz_durum`; `declaredAmount`
verilirse `gecersiz_girdi`; yol öneki tutmazsa `gecersiz_girdi`; veli dalının mevcut iddiaları yeşil kalır;
`resolve_payment_receipt` iddiaları gerekçeli kalkar ve yerine "işlev artık yok" iddiası gelir. `teknik-mimari.md`:
§7.2n dekont anlatımı, RPC / sunucu programı tablosu satırları, rota tablosunda dekont kuyruğu satırı, menü / sekme /
zil / rozet anlatımı (Aidatlar 3 sekme, toplam 16 sekme, `/fees/receipts` yönlendirme).

**Kabul ölçütü:**
- `npx -y supabase@2.122.0 db reset` hatasız; `npx -y supabase@2.122.0 test db` → `Files=119`, `Result: PASS` (rapor
  `Tests=` sayısını ve `83`'ün eski → yeni `plan()` değerini gerekçesiyle yazar).
- `docker exec supabase_db_anaokulu psql -U postgres -d postgres -At -c "select (select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f'), to_regprocedure('public.resolve_payment_receipt(uuid,uuid,jsonb)') is null, (select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f' and pg_get_functiondef(p.oid) ~ 'resolve_payment_receipt'), (select proacl::text from pg_proc where proname='submit_payment_receipt')"`
  → `216|t|0|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}`.
- Depo kökünde `npx -y deno@2.9.6 check supabase/functions/manage-payment-receipts/index.ts` → çıkış 0;
  `grep -c "resolve_payment_receipt" supabase/functions/manage-payment-receipts/index.ts` → `0` (başlık yorumu dahil).
- `cd apps/web && npx vitest run tests/migration-not-in-guard.test.ts tests/satir-atif-bekcisi.test.ts tests/ef-cors-guard.test.ts tests/functions` → 0 fail.
- `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0.

### P2 — Kuyruk sökümü: sekme, zil, rozet, pano, özet · efor `medium` · `frontend-design` devrede

**Silinir (kart onayı = silme onayı; `apps/web/` altında):** `src/routes/fees/receipts.tsx`,
`src/features/fees/components/dekont-kuyrugu.tsx`, `src/features/summaries/components/veli-ozet-dekontlar.tsx`,
`tests/routes/fees-receipts.test.tsx`, `tests/features/fees/dekont-kuyrugu-kart.test.tsx`

**Değişir (tam liste, `apps/web/` altında; son satır depo kökünde):**
- `src/routes/router.tsx`, `src/components/layout/sekme-katalogu.ts`, `src/components/layout/messages.ts`,
  `src/components/layout/nav-items.ts` (yalnız bayatlayan yorum), `src/components/layout/sidebar.tsx`,
  `src/features/notifications/satir-katalogu.ts`, `src/features/notifications/api.ts`,
  `src/hooks/use-bekleyen-sayaclar.ts` (yalnız yorum), `src/routes/dashboard.tsx`,
  `src/features/dashboard/components/muhasebeci-bloklari.tsx`, `src/features/dashboard/messages.ts`,
  `src/routes/ozet/veli.tsx`, `src/features/summaries/messages.ts`, `src/features/summaries/disa-aktarim.ts`
- `scripts/ui-tarama.mjs`, `scripts/buton-tarama.mjs`, `scripts/satir-olc.mjs` (yalnız rota listesi), `e2e/muhasebe.spec.ts`
- `tests/components/sekme-katalogu.test.ts`, `tests/components/komut-kutusu-mantik.test.ts`,
  `tests/components/komut-kutusu.test.tsx`, `tests/nav-items-ozet.test.ts`, `tests/ui/sidebar.test.tsx`,
  `tests/features/notifications/satir-katalogu.test.ts`, `tests/routes/dashboard.test.tsx`,
  `tests/routes/ozet-veli.test.tsx`, `tests/features/summaries-disa-aktarim.test.ts`,
  `tests/routes/eski-yol-yonlendirme.test.tsx`, `tests/appshell-lazy-guard.test.ts`
- `docs/route-redirects.md`

**İş:** F6'daki her şey. Sekme ve yönlendirme arayüz bölümündeki gibi; `NAV_METIN` içinde tüketicisi kalmayan
`dekontOnaylari` ve zil `dekont` etiketleri silinir; zil kataloğunda yönetici ve muhasebe dalından `dekont` satırı,
`PendingCounts` tipinden `dekont` anahtarı, menüde `/fees` rozeti kalkar. Panoda `BekleyenDekontlar` bileşeni,
kullanımı ve metinleri kalkar (`HizliBaglantilar` DOKUNULMAZ). Veli özetinde dekont sorgusu, "Son Dekontlar" bloğu,
"Bekleyen dekont" ölçütü ve dışa aktarma satırı kalkar; kalan "etkileşim" bloğu ızgarada tek başına düzgün durmalı.
`docs/route-redirects.md`: yeni yönlendirme satırı + G113 paragrafı (Dekont Onayları artık sekme değil, yönlendirme;
sekme toplamı bugün 17, bu koşudan sonra 16 — belgedeki sayı koda göre yazılır; bekçi 14 → 15 çift). `e2e/muhasebe.spec.ts`: "Dekont onayları" sekme iddiası kalkar (spec'i KOŞMA; 2. turda P3 koşar).
`src/features/fees/**`, `src/features/help/**`, `packages/shared/**` ve `features/parent-portal/**` P2'nin DEĞİLDİR.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/components/sekme-katalogu.test.ts tests/components/komut-kutusu-mantik.test.ts tests/components/komut-kutusu.test.tsx tests/nav-items-ozet.test.ts tests/ui/sidebar.test.tsx tests/features/notifications tests/features/dikkat-href-senkron.test.tsx tests/features/veli-rota-senkron.test.tsx tests/routes/dashboard.test.tsx tests/routes/ozet-veli.test.tsx tests/features/summaries-disa-aktarim.test.ts tests/routes/eski-yol-yonlendirme.test.tsx tests/appshell-lazy-guard.test.ts tests/h1-parite-guard.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts tests/e2e-import-zinciri-bekcisi.test.ts`
  → 0 fail. Sayım iddiaları gerekçeli güncellenir (rapor eski → yeni: sekme 17 → 16 ve `[4, 4, 2, 4, 3]` →
  `[4, 3, 2, 4, 3]`, yönlendirme 14 → 15 ve literal 2 → 3, `appshell-lazy-guard` içerik rotası sayımları bir azalır).
  `tests/features/yardim-icerik.test.ts` bu turda `/fees/receipts` yolu yüzünden kırmızı OLABİLİR (P3 düzeltir) — dokunma.
- `grep -rnE "fees/receipts|dekontOnaylari|BekleyenDekontlar|VeliOzetDekontlar|bekleyenDekont" src scripts --exclude-dir=fees --exclude-dir=help`
  → tek satır: `src/routes/router.tsx` içindeki yönlendirme.
- `npx eslint src/routes src/components/layout src/features/notifications src/features/dashboard src/features/summaries src/hooks e2e/muhasebe.spec.ts` → 0 hata.

### P3 — "Belge ekle" penceresi + yardım + e2e · efor `medium` · `frontend-design` devrede

**1. tur dosyaları (tam liste, `apps/web/` altında):**
- Yeni: `src/features/fees/components/odeme-belgeleri-dialog.tsx`,
  `tests/features/fees/odeme-belgeleri-dialog.test.tsx`, `e2e/aidat-belge.spec.ts`
- Değişir: `src/features/fees/api.ts`, `src/features/fees/messages.ts`, `src/routes/fees/index.tsx`,
  `src/features/help/icerik/konular-yonetici.ts`, `src/features/help/icerik/konular-muhasebe.ts`,
  `src/features/help/icerik/sss.ts`, `tests/features/fees-api.test.ts`, `tests/features/fees-messages.test.ts`,
  `tests/routes/fees-index.test.tsx`, `tests/routes/fees-kart.test.tsx`, `tests/features/yardim-icerik.test.ts` (yalnız
  sayım / kimlik iddiası bozulursa), `tests/dekont-bucket-guard.test.ts` (yalnız sayım iddiası bozulursa)

**2. turda eklenen dosyalar:** `packages/shared/src/receipts.ts`, `apps/web/tests/shared/receipts.test.ts`

**1. tur işi (yalnız EKLE; kuyruk işlevlerini ve `FEES_METIN.kuyruk` bloğunu SİLME):** arayüz bölümündeki dışa
aktarımlar ve `OdemeBelgeleriDialog` (F5): yükleniyor / boş / hata durumları; liste satırında tür, eklenme günü,
"Görüntüle" (imzalı adres yeni sekmede), "Kaldır" (onay penceresiyle; yalnız F4'ün izin verdiği satırda: durum
`bekliyor` ya da [`onaylandi` ve `paymentId` boş] VE [ekleyen kişi ya da kurucu / yönetici]); dosya seçimi
`components/ui/file-trigger` ile, tür ve boyut ön kontrolü seçim anında; ekleme / kaldırma sonrası belge sorgusu
tazelenir. `routes/fees/index.tsx`: `InvoiceTableRow` ve `InvoiceKart`a ataş simgeli düğme (`canManage` ve fatura
`cancelled` değilken), sayfaya pencere bağlanır. Yardım (F9): iki konu ve SSS sorusu yeniden yazılır, `ekran.yol`
`/fees`, etiketler "Aidatlar", "Belge ekle", "Ödeme Belgeleri". e2e (yaz, 1. turda KOŞMA; `../src/` değer içe
aktarması YOK — `e2e-import-zinciri-bekcisi`): yönetici girer ("Genel Durum" başlığını bekler) → Aidatlar → bir
satırda "… için belge ekle" → pencerede boş durum → PDF seçer (`gelir-gider.spec.ts` emsali) → "Belge eklendi." →
listede bir satır → "Görüntüle" yeni sekmede `payment-receipts` içeren imzalı adres açar → "Kaldır" + onay → boş
durum; `/fees/receipts` adresi `/fees` olur ve sekme satırında "Dekont onayları" yoktur.

**Kabul ölçütü (1. tur):**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/features/fees tests/features/fees-api.test.ts tests/features/fees-messages.test.ts tests/routes/fees-index.test.tsx tests/routes/fees-kart.test.tsx tests/features/yardim-icerik.test.ts tests/dekont-bucket-guard.test.ts tests/design-guard.test.ts tests/e2e-import-zinciri-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 fail (`tests/features/fees/dekont-kuyrugu-kart.test.tsx` P2 silmeden önce koşarsa yeşil kalmalı). Yeni testler:
  üç durum · dosya seçimi `request-upload` → `finalize` zincirini `declared_amount` olmadan çağırır · yanlış tür ve
  10 MB üstü dosya ağa çıkmadan kartın metniyle reddedilir · "Kaldır" yalnız izinli satırda görünür ve
  `manage-payment-receipts` `delete` eylemini çağırır · iptal edilmiş faturada satır düğmesi yok · `gecersiz_durum` metni.
- `npx eslint src/routes/fees src/features/fees src/features/help e2e/aidat-belge.spec.ts` → 0 hata.

**2. tur işi (lider "koş" deyince; P1 ve P2 bitmiş, lider `db reset` + edge runtime + build yapmış olur):**
(a) kendi dosyalarında kuyruk kalıntısı: `features/fees/api.ts`ten `fetchReceiptQueue`, `resolveReceipt`,
`ReceiptQueueRow`, `feeKeys.receiptQueue` ve bayatlayan yorumlar; `features/fees/messages.ts`ten `kuyruk` bloğu ve
tüketicisi kalmayan hata eşlemeleri; `packages/shared/src/receipts.ts`ten `dekontOnaylaSchema`, `dekontReddetSchema`,
`dekontKararSchema` ve tipleri (veli portalının kullandığı `dekontYukleSchema` ve sabitler KALIR); ilgili test
bölümleri. (b) e2e.

**Kabul ölçütü (2. tur):**
- `npx tsc --noEmit` → 0 hata; 1. tur vitest komutu + `tests/shared/receipts.test.ts tests/routes/parent-portal.test.tsx` → 0 fail.
- `grep -rnE "fetchReceiptQueue|resolveReceipt|ReceiptQueueRow|receiptQueue|dekontOnaylaSchema|dekontReddetSchema|dekontKararSchema|fees/receipts|resolve_payment_receipt" src/features/fees src/features/help ../../packages/shared/src` → 0 satır.
- `npx playwright test --config=e2e/playwright.config.ts aidat-belge muhasebe aidat-kalemler` → 0 failed. Kırmızı
  `muhasebe.spec.ts` içindeyse (P2'nin dosyası) dokunma, lidere bildir.

> **Dosya listesi genişlemesi (2026-11-22, kullanıcı onayı "Evet, dördü de") — lider kusuru:** kart yazılırken
> `FEES_METIN.kuyruk` metnini sayan test ve silinen kodu anan yorumlar ölçülmedi (arama yalnız `dekont` / `receipt`
> sözcükleriyle yapıldı, `kuyruk` anahtarı ve yorum atıfları kaçtı). P3 durup sordu. P3 listesine dört dosya eklendi,
> her birinde yalnız yazılan değişiklik (`apps/web/` altında): `tests/features/sayfa-aciklama-uzunlugu.test.ts`
> (`fees.kuyruk.aciklama` liste satırı silinir) · `src/features/documents/api.ts` (`resolveReceipt`i anan yorum) ·
> `src/features/documents/components/uretilen-belgeler.tsx` (`dekont-kuyrugu.tsx`i anan yorum) ·
> `src/features/parent-portal/messages.ts` (`mapReceiptError`ı anan yorum).

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read); yeni dosya Write ile. Silme yalnız P2'de, yalnız karttaki beş dosya
  (`rm`). Kabul komutunda adı geçen bir test dosyasında yalnız sayım / liste iddiası güncellenecekse lidere bildirip
  güncelleyebilirsin (CLAUDE.md istisnası); başka her dosya için DUR ve sor.
- Commit, dal, push, `npm install`, `npm run build`, e2e YOK (P3 2. tur hariç). Veritabanı komutları yalnız P1.
  `tsc --noEmit` başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Arayüz metni i18n anahtarıyla; veritabanı değeri etiket eşlemesiyle; tasarım token'ları; ham `<button>` / `<input>` yok;
  `dark:` yok; yoruma ve test başlığına satır numarası yazılmaz; istenmemiş özellik / soyutlama / komşu kod
  "iyileştirmesi" yok. Kendi değişikliğinin kullanılmaz bıraktığı import / değişken / metin anahtarı silinir. Brief ile
  bu kartın "Lider kararları" çelişirse KART geçerlidir — çelişkiyi lidere bildir.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz. Rapor: değişen dosyaların tam listesi + her kabul
  ölçütü için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Yönetici dalı veli kapılarını delmesin:** veli, yönetici dalına düşemez; öğretmen hiçbir dala giremez → pgTAP `83`.
2. **Yol sahteciliği:** yönetici dalında `filePath` başka okulun / başka faturanın nesnesini gösteremez → pgTAP önek iddiası.
3. **Tahsilata bağlı dekont silinemez:** `payment_id` dolu satırda sunucu programı `gecersiz_durum` döner → lider elle ölçer
   (psql ile bir satıra `payment_id` yazıp `delete` çağrısı) ya da e2e öncesi tek istek.
4. **Yetim nesne:** `finalize` reddedilirse kovadaki dosya silinir (mevcut davranış; iptal edilmiş faturada ölçülür).
5. **Ölü bağlantı:** zil, komut kutusu, yardım ve taramalarda `/fees/receipts` kalmaz → son `grep` + yönlendirme testi.

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ üç paket listesi + onaylı genişleme (fazla / eksik dosya 0; silinen 5 dosya birebir)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `db reset` + `test db` (119 dosya, PASS) · katalog sorgusu `216|t|0|…` · `submit_payment_receipt` gövde farkı yalnız
      kartın tarif ettiği dal · `npx -y deno@2.9.6 check` 18 program
- [x] Yığın `stop` + `start` (edge runtime yeni kodla) → 2. tur: P3 kalıntı temizliği + e2e; lider ayrıca `aidat-belge` +
      `muhasebe` + `aidat-kalemler` + `temel-akis` + `komut-kutusu` + `yardim-merkezi`
- [~] `grep -rnE "fees/receipts|resolve_payment_receipt" apps/web/src apps/web/scripts packages/shared/src supabase/functions`
      → `router.tsx` yönlendirme satırı + liste dışı üç dosyada tarihçe yorumu (aşağıda; Y4-11'e devir)
- [x] Görsel tur (açık + koyu): Aidatlar satırında ataş düğmesi (masaüstü tablo + 375 kart), Ödeme Belgeleri penceresi
      boş / dolu, Aidatlar 3 sekme, Veli özeti dekont bloğu olmadan, zil listesi
- [x] `ui:tara` yönetici (375 / 1280) temiz · CLAUDE.md migration damgası `20261118120000` (lider) · aşama planı Y4-4
      satırı ve K-Y4-8 cümlesinde F1 düzeltmesi (lider)

> **Koşu kaydı Y4-4 (2026-11-22) — üç paket; geri gönderim 0, liste genişlemesi 1 (kullanıcı onaylı, dört dosya), devir 3;
> commit kullanıcı onayıyla atıldı, push yok.**
> **Kapsam:** üç paket listesi + onaylı genişleme = 49 değişen (P1 3 · P2 30 · P3 16), 5 silinen, 4 yeni yol (+ lider: CLAUDE.md, aşama planı, bu
> kart); fazla / eksik 0.
> **Lider ölçümleri (işçi raporuna dayanılmadı):** `tsc --noEmit` 0 hata · tam vitest 423 dosya / 7 970 test (taban 424 /
> 7 991; iki test dosyası silindi, biri eklendi) · `npm run lint` çıkış 0 · build + `check:bundle` 254,29 KB (bütçe 296) +
> `check:headers` · yığın `stop` + `start` + `db reset` + `test db` 119 dosya / 5 535 iddia PASS (taban 5 536; `83` plan
> 59 → 58: 16 onay / ret iddiası kalktı, 15 yönetici dalı iddiası geldi) · katalog sorgusu
> `216|t|0|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}` (işlev 217 → 216; tablo 79, politika 151
> aynı) · `deno check` 18 program çıkış 0 · e2e (lider, `db reset` sonrası güncel build'e karşı) `aidat-belge` + `muhasebe` +
> `aidat-kalemler` + `temel-akis` + `komut-kutusu` + `yardim-merkezi` 19 / 19 · `ui:tara` yönetici × 375 / 1280, 58 rota
> (59'dan; `/fees/receipts` listeden çıktı): yatay taşma 0, h1≠1 0, kırpılan eylem 0, başlık atlaması 4 (eski, Y9 kalemleri).
> **İkinci tur:** (a) P3 kalıntı temizliği (`fees/api.ts`, `fees/messages.ts`, `packages/shared/src/receipts.ts`, testler +
> onaylı dört dosya); (b) P3 e2e `aidat-belge` + `muhasebe` + `aidat-kalemler` ilk koşuda 4 / 4, dosya değişmedi.
> **Görsel tur (geçici betik, iki tema, konsol / sayfa hatası 0):** Aidatlar üç sekme (Faturalar · Planlar · Hatırlatmalar),
> üç satırın üçünde ataş düğmesi; Ödeme Belgeleri penceresi boş ve dolu (tür, eklenme günü, "Görüntüle", "Kaldır", alt
> satırda ipucu + "Belge ekle"), kaldırma onayı; 375'te kart görünümünde ataş ve alttan açılan pencere; zilde yalnız
> "Bekleyen mazeretler" ve "Bekleyen izin talepleri"; Veli özetinde dekont metni 0; `/fees/receipts` → `/fees`; muhasebe
> panosunda "Bekleyen Dekontlar" 0. **Review Focus 3 çalışan sistemde ölçüldü:** pencere açıkken belge psql ile bir
> tahsilata bağlandı, "Kaldır" + onay → sunucu programı reddetti, satır veritabanında silinmeden kaldı (ekranda genel hata
> iletisi çıktı — bkz. bulgu 3). **Turun kapsamadığı:** `admin` hesabı tohumda yok (yönetici rolü yalnız pgTAP'te);
> "Görüntüle"nin açtığı imzalı adres yerelde edge runtime'ın iç kökünü taşıdığı için yeni sekmede dosyanın kendisi görülmedi
> (adres e2e'de yakalandı).
> **Lider kusuru:** `kuyruk` metnini sayan `sayfa-aciklama-uzunlugu.test.ts` ve silinen kodu anan üç yorum kart yazılırken
> ölçülmedi (genişleme notu).
> **Kapsam dışı bulgular (düzeltilmedi):** (1) 1280 genişlikte, kenar çubuğu açıkken, hiç ödemesi olmayan "Beklemede"
> satırında dört metinli eylem + iki simge tabloya sığmıyor; ataş simgesi tablonun kendi yatay kaydırmasıyla görünüyor
> (ödenmiş satırda sığıyor — görüldü; kısmi ödemeli satır ölçülmedi; resmî yazı simgesi bu koşudan önce de sınırdaydı) → Y9 arayüz cilası; (2)
> `resolve_payment_receipt` adı üç tarihçe yorumunda duruyor: `apps/web/src/features/audit/etiketler.ts`,
> `apps/web/src/features/parent-portal/messages.ts`, `packages/shared/src/audit-actions.ts` (denetim etiketi
> `receipt.resolved` eski kayıtlar için kalıyor) → Y4-11 yorum süpürmesi; (3) kaldırma sırasında sunucu `gecersiz_durum`
> dönerse ekranda genel "Bir şeyler ters gitti" iletisi çıkıyor — onay yolu kalktığı için arayüzden üretilemeyen durum,
> özel metin yazılmadı; (4) `teknik-mimari.md` §19'da HEAD'de de var olan bir "EKSİK hücre" (P1 bildirdi).
> **Dersler:** (1) bir metin bloğu ya da işlev silen kartta arama yalnız alan sözcüğüyle (`dekont`) değil, silinecek
> ANAHTAR ve SİMGE adlarıyla da yapılır (`FEES_METIN.kuyruk`, `resolveReceipt`, `mapReceiptError`, dosya adı) — testler ve
> yorumlar dahil; (2) "yalnız EKLE" 1. tur + "kalıntı sil ve e2e" 2. tur ayrımı, ortak dosyası olan söküm + ekleme işinde
> paketler arası geçici kırmızıyı sıfırladı (geri gönderim 0); (3) satıra eylem ekleyen kartta tablo genişliği 1280'de en
> kalabalık satır durumunda ÖNCEDEN ölçülür; (4) oturum birkaç gün açık kaldıysa Docker kapalı olabilir — işçi açmadan
> önce `docker info`.

- [x] 5 satırlık özet → kullanıcı onayı (2026-11-22: "Çalışma ağacındaki değişiklikleri anlamlı bir mesajla commit edin.") → tek commit:
      `feat(yerel): aidata ödeme belgesi ekleme, dekont onay kuyruğu kalktı (Y4-4)`

## Sonraki kartlara devirler

- `get_pending_counts` `dekont` sayacı (yönetici + muhasebe dalı) ve pgTAP `80` iddiaları → Y4-5 (F8).
- `submit_payment_receipt` veli dalı, `payment_receipts_parent_select` kullanımı, velinin "Dekont Yükle" kartı ve
  `dekontYukleSchema` → Y4-9 / Y4-10; `konular-muhasebe.ts` ve muhasebe panosu blokları → Y4-8 / Y4-9.
- Aidat satırında "belgesi var" işareti → istenirse ayrı iş (F5).
