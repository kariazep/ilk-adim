# v1.1 Sertleştirme Paketi — Tasarım

**Tarih:** 2026-08-06 · **Dal:** feat/asama-16 (devam) · **Durum:** Onaylı tasarım
**Kaynak:** Aşama 16'nın altı dalga ledger'ında (D0/D0.5/D1/D2/D3/D4) devredilen takip
maddelerinin tamamı — kullanıcı talebi: "hiyerarşik ve anlamlı sıraya koyarak halledelim".

## 1. Bağlam ve amaç

Aşama 16 kapanışında altı SDD ledger'ı (c)-kategorisi takip maddeleri, minor'lar ve
ürün-kararı bekleyen bulgular biriktirdi. Bu paket, bilinçli-kabul hükümlerine
DOKUNMADAN, aksiyon bekleyen maddelerin tamamını tek spec + tek plan + tek SDD
döngüsüyle kapatır. Push/PR aşama-kapanış kararı etkilenmez (paket sonunda karar yine
kullanıcıda).

## 2. Bağlayıcı kararlar (kullanıcı, 2026-08-06)

1. **Kapsam = A kümesi tamamı:** 6 katman / 16 görev. B kümesi (bilinçli-kabul
   hükümleri) yeniden AÇILMAZ; C kümesi (görsel tur + push kararı) kapsam dışı.
2. **Teacher rota-sayım asimetrisi → dar sayım RPC'si:** `get_org_route_child_counts`
   (PII'siz, SECURITY DEFINER; `get_org_health_consent_status` emsali).
3. **Oran-format kuralı → 0-100'e migrasyon + kural:** `tahsilat_orani` 0-100 yüzde
   puanına çevrilir; teknik-mimari'ye tek kural yazılır: **"RPC oran alanları 0-100
   yüzde puanıdır"** (`attendance_rate` zaten uyumlu).
4. **Accent işleri İKİSİ DE bu pakette:** `accent-gold`→`accent-amber` adlandırması VE
   5 accent ailesine koyu-tema override'ı — ampirik WCAG kontrast testiyle; nihai
   görsel onay kullanıcının görsel turunda.

## 3. Keşif düzeltmeleri (backlog'u değiştiren bulgular)

- **DÜŞTÜ — yazdırma-popup assert'i:** zaten var (`apps/web/e2e/saglik-kayit.spec.ts:292-298`,
  `waitForEvent('popup')` + h1/pre içerik assert'leri). Yeniden yapılmaz.
- **KÜÇÜLDÜ — medya moderasyonu:** `manage-media` delete zaten `isOwnerOrAdmin ||
  isUploader` (`supabase/functions/manage-media/index.ts:507-510`). Eksik yalnız UI
  görünürlük koşulu → G8 saf UI görevi.
- **BÜYÜDÜ — kontrast testi:** depoda gerçek WCAG kontrast hesabı yapan test YOK
  (`apps/web/tests/tokens.test.ts` yalnız hex-string eşleşmesi). G12 gerçek
  göreli-parlaklık hesaplı ilk kontrast testini ekler.
- **TZ kalıbı hazır:** depoda 8+ RPC `(now() at time zone 'Europe/Istanbul')::date`
  kullanıyor (ör. `20260801110000_payments_overdue.sql:47`); `create_absence_notice`
  çıplak `current_date` ile sapıyor (`20260806110000_mazeret_sema.sql:184-186`).

## 4. Yapı taşları — 6 katman / 16 görev

### Katman 1 — Karar uygulamaları

**G1 · `get_org_route_child_counts(p_org uuid)` (yeni migration).**
SECURITY DEFINER; döner: `(route_id uuid, cocuk_sayisi int)` kümesi — PII YOK.
Kapılar: org-korelasyon + rol `owner/admin/teacher` değilse `yetkisiz` (veli tarafının
kendi dar RPC'si var: `get_child_route_info`); abonelik kapısız (salt-okunur agrega —
`unread_summary`/sağlık-özeti emsali). Sayım ölçütü istemcideki mevcut ölçütle birebir:
`children.service_route_id = route.id AND deleted_at IS NULL AND status IN
('active','on_leave')`. Kendi grant bloğu: revoke public → grant authenticated +
service_role. İstemci: `features/transport/api.ts`'e sayım fonksiyonu; kapasite
banner'ı + rota kartı sayımları RPC'den beslenir (teacher'ın eksik-küme istemci hesabı
tamamen kalkar). pgTAP: org-izolasyon (yabancı org boş) · parent → `yetkisiz` ·
**asimetri-kapanış kanıtı:** teacher'ın kendi-sınıfı-DIŞI çocuğu da sayımda.

**G2 · `tahsilat_orani` 0-100 migrasyonu (yeni migration, create or replace
`get_finance_summary`).** `v_tahsilat_orani` → `numeric(5,2)`,
`round(v_collected_toplam * 100.0 / v_due_toplam, 2)`; payda-0 dalı 0 kalır.
pgTAP: mevcut `0.8333` assert'i (`supabase/tests/database/40_expenses.sql:462-464`)
`83.33`'e güncellenir + **payda-0 → 0** yeni assert (keşifte eksik bulundu).
İstemci: `tahsilatYuzdesi` yardımcısı kaldırılır
(`apps/web/src/features/finance/api.ts:150-155`); `finans-istatistik.tsx:45`
`` `%${Math.round(summary.tahsilat_orani)}` `` gösterir (görüntü aynı: %80).
Vitest: `finance-api.test.ts` tahsilatYuzdesi testleri kalkar;
`finance-analytics.test.tsx` fixture `0.8` → `80`, `%80` assert'i kalır.

### Katman 2 — DB/EF sertleştirme

**G3 · `save_attendance` + `save_daily_reports` açık rol kapısı (yeni migration,
create or replace).** Gövde başına: `v_role := coalesce(public.current_role(v_org),
''); if v_role not in ('owner','admin','teacher') then raise exception 'yetkisiz'`.
SECURITY INVOKER + mevcut RLS-görünürlük kontrolü (classes exists) AYNEN KALIR —
derinlemesine savunma; teacher'ın kendi-sınıf daraltması RLS'te yaşamaya devam eder.
Dış davranış değişmez (parent önceden RLS-görünmezlikten, şimdi açık kapıdan aynı
`yetkisiz` literal'ine düşer). pgTAP: parent → `yetkisiz` · suspended → `yetkisiz` ·
teacher kendi-sınıf OK · teacher yabancı-sınıf → `yetkisiz`.

**G4 · `create_absence_notice` İstanbul-TZ (yeni migration, create or replace).**
`p_from < current_date - 30` → `p_from < (now() at time zone 'Europe/Istanbul')::date
- 30` (yerleşik kalıp). `save_attendance`/`save_daily_reports`'un bilinçli `+1
tolerans` yaklaşımı DOKUNULMAZ. pgTAP mevcut 30-gün sınır davranışını korur; gün-sınırı
penceresi deterministik test edilemediğinden dosya-içi yorum sözleşmeyi taşır.

**G5 · Magic-byte doğrulaması (İKİ EF birlikte: `manage-media` +
`manage-child-documents` finalize).** Nesne-varlığı kontrolünden sonra: service client
imzalı URL + `Range: bytes=0-31` fetch → content-type'a göre imza:
JPEG `FF D8 FF` · PNG `89 50 4E 47 0D 0A 1A 0A` · WebP `RIFF`@0 + `WEBP`@8 ·
MP4 `ftyp`@4 · WebM `1A 45 DF A3` · PDF `%PDF-`. Uyuşmazlıkta nesne storage'dan
silinir + `gecersiz_girdi` (child-documents boyut-aşımı telafi emsali AYNEN).
Kanıt: canlı duman — doğru uzantı/yanlış içerik reddedilir VE storage temiz kalır;
gerçek dosya kabul edilir.

**G6 · `manage-media` telafi — DB çifti atomikleşir (yeni migration + EF değişikliği).**
İki dar DEFINER RPC: `finalize_media_row` (media_items insert + audit_log insert TEK
transaction) ve `delete_media_row` (delete + audit TEK transaction). Grant: **yalnız
service_role** (authenticated dahil herkese revoke) — §19 kalıcı service_role-grant
dersi baştan uygulanır, pgTAP pozitif grant testi (`set local role service_role` +
`lives_ok`) + authenticated-revoke negatif testi. EF akışları: finalize → doğrulamalar
→ RPC (atomik) → RPC hatasında storage nesnesi telafi-silinir; delete → satır okuma →
RPC (atomik) → storage remove BEST-EFFORT EN SONA (başarısızlık yalnız yetim storage
nesnesi bırakır — mevcut sıralamanın bıraktığı "kırık UI satırı" durumu imkânsızlaşır).
Kanıt: pgTAP (atomiklik + grant) + canlı duman.

**G7 · Küçük pgTAP sertleştirmeleri.** (a) `40_expenses.sql`'e vaka: `save_expense`
soft-silik id ile → `gecersiz_girdi` (bilinçli davranışın kilidi; SQL DEĞİŞMEZ —
`delete_expense`'in `gecersiz_durum` ayrımı zaten ayrı dal). (b) `save_service_route`
yeni migration'la yeniden oluşturulur: `capacity`/`active` ikinci okuma `p_data`'dan
değil `v_capacity_raw`/`v_active_raw`'dan (`(v_capacity_raw)::text::integer`) —
davranış birebir, mevcut 55 assert yeşil kalır.

### Katman 3 — Ürün eksikleri (UI)

**G8 · Medya moderasyon butonu (saf UI).**
`galeri-sekmesi.tsx:240-247` görünürlük koşulu: `kendiYuklemesiMi` →
`kendiYuklemesiMi || rolOwnerAdmin` (rol portal'ın mevcut membership context'inden).
Silme akışı/mutation AYNEN. Vitest rol-matrisi: teacher başkasının medyasında buton
YOK · owner/admin herkesinkinde VAR · kendi yüklemesinde herkes.

**G9 · İletişim-logu tür filtresi.** `fetchCommunicationLogs(orgId, limit=50)` →
opsiyonel `logType?: 'tebligat'|'hatirlatma'|'resmi_yazi'` parametresi; verilirse
sunucuda `.eq('log_type', logType)`; parametresiz davranış AYNEN (geriye-uyumlu).
`communicationKeys.list` anahtarına tür girer. `GecmisTablosu` tüketicisi (reminders)
sorguyu `'hatirlatma'` ile çağırır; istemci filtresi (`gecmis-tablosu.tsx:31`) kalkar —
50'lik pencere artık TÜR-İÇİ. Vitest: wire-filtre assert'i + parametresiz geriye-uyum.

**G10 · `BugunIzinliKarti` dürüst hata.** `routes/staff/index.tsx`'te yutulmakta olan
`leaveQuery.isError` karta `hata?: boolean` prop'u olarak iner; kartta yeni sözlük
metni `izinliKarti.hata: 'İzin bilgisi yüklenemedi.'` boş-durum metninden ayrışır.
Test: `staff.test.tsx`'e KALICI `mockRejectedValue` + uzun timeout senaryosu (D3
dersi — retry:1 tuzağı).

**G11 · Sağlık listesi tek-RPC (yeni migration + istemci).**
`fetchHealthProfiles`'ın 3-paralel isteği + Map-birleştirmesi
(`features/health/api.ts:229-241`) tek DEFINER RPC `get_org_health_roster(p_org)`'a
iner: children roster ölçütü (`deleted_at IS NULL`, `status IN ('active','on_leave')`,
isme sıralı) + listenin bugün tükettiği profil alanları + `riza_var` TEK sorguda.
Teacher daraltması `get_org_health_consent_status`'un mantığıyla HARF-HARF aynı
(`current_teacher_child_ids`). Kapılar + grant bloğu G1 ile aynı disiplin. pgTAP:
izolasyon · teacher-daraltma · parent → `yetkisiz`. Görev içinde
`get_org_health_consent_status`'un başka tüketicisi kalmadığı doğrulanırsa RPC +
pgTAP'ları KALDIRILIR (prod'a hiç çıkmadı — temiz yüzey); tüketicisi varsa korunur.

### Katman 4 — Tema

**G12 · accent-amber + koyu-tema override + kontrast kapısı.**
(a) `--color-accent-gold`/`-bg` → `--color-accent-amber`/`-bg` (app.css:58 + 10
dosya/11 kullanım + showcase + tokens.test.ts adları). (b) `.dark` bloğuna
(app.css:170-193) 5 ailenin override'ı — metin 300-tonu / zemin 950-tonu:

| Aile | Koyu metin | Koyu zemin |
|---|---|---|
| amber | `#fcd34d` | `#451a03` |
| purple | `#d8b4fe` | `#3b0764` |
| orange | `#fdba74` | `#431407` |
| pink | `#f9a8d4` | `#500724` |
| sky | `#7dd3fc` | `#082f49` |

(c) Yeni `apps/web/tests/kontrast.test.ts`: app.css'ten çiftleri okuyup GERÇEK WCAG
göreli-parlaklık formülüyle oran hesaplar; açık-tema 5 + koyu-tema 5 accent çifti
≥ 4.5:1 ampirik kapı (depodaki ilk gerçek kontrast testi). Ham hex yalnız app.css
@theme/.dark içinde — design-guard ihlalsiz. Nihai görsel onay kullanıcının turunda.

### Katman 5 — Test altyapısı

**G13 · e2e altyapısı.** (a) `apps/web/e2e/global-setup.ts` (+ config `globalSetup`
anahtarı): yerel Supabase yığınını uyandıran ısınma — REST sorgusu + bir EF invoke +
storage list; 180s soğuk-başlangıç riskini CI dahil kapatır. (b) Realtime sertleştirme
KÖK-NEDENDEN: `use-messages-realtime.ts` `SUBSCRIBED` callback'inde akış köküne
`data-realtime="ready"` işareti; `iletisim.spec.ts` mesaj GÖNDERMEDEN ÖNCE işareti
bekler (flake nedeni: abonelik kurulmadan gönderim). 20s assert'ler AYNEN — test hâlâ
"yenilemesiz canlı teslim"i kanıtlar.

**G14 · Veri-paketi testleri.** Yeni `apps/web/tests/features/parent-portal-api.test.ts`:
`fetchVeliKarneListesi`/`fetchVeliYoklamaListesi` sorgu-şekli assert'leri (select/
filtre/sıralama, mock supabase) + `veriPaketiIndir` birleşim testi (4 yardımcı mock;
paket içeriği + indirme tetiği; `URL.createObjectURL` mock).

### Katman 6 — Kapanış

**G15 · Kozmetik süpürme (TEK commit, 8 madde).**
1. `/settings/members` başlığı: `STAFF_METIN.baslik` → "Hesaplar & Davetler"
   (nav ile hizalanır; diğer tüketiciler görevde taranır).
2. `resmi-yazi-modal.tsx:392` hep-true `open &&` sadeleştirmesi (Dialog `open` prop'u
   KALIR; `useEffect` bağımlılığı da sadeleşir).
3. `packages/shared/src/leave.ts:42-44` yorumu gerçek kalıbı anlatır (emsal şemalarda
   alan HİÇ yok; buradaki `.optional()` farklı bir tasarım).
4. `gelisim-karti.tsx` `acikId` çocuk değişince sıfırlanır (`useEffect` +
   `seciliCocukId`).
5. Ölü anahtar `announcements/messages.ts:189` `seciciEtiketi` silinir.
6. `sidebar.tsx:150` `ul` `mt-1` kalkar (`space-y-1` yeter; D0.5 hükmü — görsel fark
   sıfır).
7. Showcase `tokens-section.tsx` "(Dalga 0.5 G1)" ekleri sadeleşir (4 satır).
8. `index.html` `theme-init.js` head'e taşınır (FOUC testleri yeşil kalır).

**G16 · Doc-sync + tam kapı.** teknik-mimari: §19'a paket kararları (oran kuralı ·
attendance/daily-reports açık rol kapısı · TZ kalıbı absence'a uygulandı · magic-byte ·
media DB-çifti RPC'leri + service_role-only grant · accent-amber + koyu override +
kontrast kapısı · Realtime ready-işareti · rota-sayım RPC'si · sağlık tek-RPC);
§9 tema güncellemesi; §7 RPC envanteri (yeni/kaldırılan RPC'ler). Zorunlu-kalem
checklist disipliniyle (D2 dersi). Tam kapı koşumu.

## 5. Kapsam DIŞI (bilinçli)

- **B kümesi (hükümle kabul):** name/phone tablo-CHECK · SQL email regex · seed-org
  pgTAP istisnası · ctid fallback · staff_leaves tarih indeksi · capacity `''` kuirki ·
  Stat sky tonu · audit-jsonb şekil assert'i · rapor-only kozmetikler · D0.5
  hover/portal parked'ları · gelişim istatistik-kartı başlığı. YENİDEN AÇILMAZ.
- **C kümesi (kullanıcı adımı):** görsel doğrulama turu · aşama-kapanış push/PR kararı.
- Ürün kararı bekleyenler dışında YENİ özellik yok (YAGNI).

## 6. Kabul ölçütleri

1. Teacher rota-sayım doğruluğu pgTAP-kanıtlı (kendi-sınıf-dışı çocuk sayımda).
2. `tahsilat_orani` 0-100; pgTAP 83.33 + payda-0 assert'leri; UI %80 görüntüsü değişmez.
3. 10 accent kontrast çifti ≥ 4.5:1 — gerçek WCAG hesabıyla, vitest'te.
4. Magic-byte canlı duman: sahte içerik RED + storage temiz; gerçek dosya kabul.
5. media DB-çifti RPC'leri: pgTAP atomiklik + service_role-only grant kanıtı.
6. Warm-up'lı TAM e2e takımı yeşil (7 spec); Realtime senaryosu ready-işaretiyle.
7. Tam kapı: pgTAP · vitest · Playwright 7/7 · bundle ≤ 260KB (yeni eager kod yok) ·
   headers · design-guard · tsc/eslint.
8. Hata sözlüğü kanonik kalır; her yeni/yeniden-oluşturulan RPC kendi revoke+grant
   bloğunu taşır.

## 7. Test stratejisi özeti

- **pgTAP:** G1/G2/G3/G4/G6/G7/G11 — yeni vakalar mevcut dosya-konvansiyonuyla
  (aynı-tablo→genişlet, yeni-tablo/RPC→yeni dosya).
- **Vitest:** G2/G8/G9/G10/G12(kontrast)/G14 — kalıcı-reject dersi, wire-assert
  kalıpları, JSON round-trip gerektiğinde.
- **Canlı duman:** G5/G6 (EF akışları) — SDD raporunda komut+çıktı kanıtı.
- **e2e:** G13 değişiklikleri sonrası tam takım koşumu (7/7) zorunlu kapı.

## 8. Kapanış (2026-08-06/07 — TAMAMLANDI)

16 görevin TAMAMI (Katman 1-6, G1-G16) uygulandı — SDD döngüsü kapandı. Uygulanan commit
aralığı: `1ebed39` (bu paketin plan commit'i) → bu dipnotu taşıyan `docs(mimari):`
kapanış commit'i (Görev 16), arada G1-G15'in TÜMÜ ayrı yerel commit'ler halinde
(`0dbf722`..`b8d0516` — tek istisna yok, her görev kendi commit'inde). Kabul ölçütleri
(§6) tam kapı koşumuyla doğrulandı — sayılar `.superpowers/sdd/2026-08-06-v1-1-
sertlestirme-paketi/task-16-report.md`'de (yerel SDD defteri — repoya dahil değildir). Zorunlu-kalem tablosu (task-16-brief.md)
üzerinden teknik-mimari.md §7.4 (RPC/EF envanteri) + §9.2 (accent-amber/kontrast) + §19
(karar kaydı) senkronlandı; `get_org_health_consent_status` DROP kararı da §7.2c/§7.4'te
belgeli. PUSH/PR bu paketin kapsamı DIŞINDA (CLAUDE.md toplu-push politikası) — kullanıcı
kararını bekler.
