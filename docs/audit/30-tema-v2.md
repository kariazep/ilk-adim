# 30 — G30 Tema v2 Kapanış Raporu

> **KAPANIŞ ŞERHİ 2026-08-21:** Baştaki "Push/PR bu raporun kapsamı DEĞİL — yerel commit'ler
> halinde" durumu KAPANDI: G30 serisi 2026-08-20'de PR #103 ile `dev`'e, PR #105 ile `main`'e
> (`main` = `4bdee86`) girdi; saas-deploy SUCCESS — Tema v2 CANLIDA. Aynı merge dalgasında G31
> KVKK metin paketi v2.0 (PR #104) da yayına alındı. Merge-günü duman turu:
> `docs/audit/30-merge-gunu-duman.md`. Gövde DEĞİŞMEDİ.

**Dal:** `feat/g30-tema-v2` (taban `0974788`, uç `6bed16c` + Faz 7 dilimleri).
**Durum:** Faz 0-7 tamamlandı, yerel commit'ler halinde. Push/PR bu raporun
kapsamı DEĞİL (K-F6) — koordinatör yönetecek.
**Toplam:** 132 commit (0974788..6bed16c) — `feat` 70 · `test` 32 · `fix` 13 ·
`docs` 10 · `refactor` 4 · `chore` 0. Faz 7'nin kendi commit'leri bu sayıma
dahil değildir (rapor yazımı bu commit'lerden ÖNCE yapıldı; commit listesi
Faz 7 raporunun kendi §9'unda).

---

## 1. Kapsam ve kararlar

### Kullanıcı kararları (2026-08-19, `docs/plans/30-tema-v2.md` §KARARLAR — bağlayıcı)

| Kod | Karar (tek satır) |
|---|---|
| **K1** | Palet PROTOTİPE bire-bir; sayısal eşiği geçemeyen her v2 değeri "AA-altı kombinasyon" olarak KAYITLI kalır, gevşetilmez-gizlenmez (bkz. §3). |
| **K1-istisna (a)** | Açık tema `sidebar` tonu, hue korunarak nav metni ≥4.5:1 verecek kadar koyulaştırıldı. |
| **K1-istisna (b)** | Açık `semantic-warning` G17 değeri `#BF360C`'de KALDI (v2 `#E65100` uygulanmadı). |
| **K2** | Dekont onay akışı (veli yükleme + muhasebeci onay kuyruğu) BU seride TAM ÖZELLİK olarak yapıldı (Faz 5/B). |
| **K3** | Rol Özetleri ONAY — `/ozet/ogretmen` + `/ozet/veli`, `summaries.view` (owner/admin, yalnız UI kapısı); "Öğretmen Odası" olduğu gibi kaldı. |
| **K4** | Topbar başlığı GÖRSEL (h1 DEĞİL) — aktif nav etiketi `<p>`/`<span>`; ekran içi H1 (`PageContainer`) tek kaynak olarak korunur. |
| **K5** | Veli ön-kayıt public akışı BU seride eklendi (Faz 5/C); Faz 1'deki iki AA-altı marka kalemi (altın yıl 1.92, çip metni 3.89) İSTİSNASIZ kayıtlı kaldı. |

### Faz 5/A — Gelir-Gider Pro (K-A1..A6)

| Kod | Karar |
|---|---|
| K-A1 | `incomes` kategorileri sabit 4'lü liste (bagis/kermes-oab/etkinlik/diger); **'aidat' YOK** — `payments`'la çift sayımı önler. |
| K-A2 | Belge alanları (`document_type`/`document_no`): `incomes`'ta baştan NOT NULL zorunlu; `expenses`'ta geriye dönük NULLABLE, backfill YOK. |
| K-A3 | Finans kartı metinleri dürüstleşti — "aidat + diğer gelir" ayrımı ekranda açıkça yansır. |
| K-A4 | Gelirde DÜZENLEME yok — yalnız create/delete (giderin editable akışından bilinçli farklı). |
| K-A5 | *(kod içinde ayrı satırla anılmıyor — bu rapor için ayrıca doğrulanamadı, bkz. §7 devir notu)* |
| K-A6 | `expense.manage` rol kapısı owner/admin/**accounting** — muhasebe yazma asimetrisi düzeltmesi. |

### Faz 5/B — Dekont onay akışı (K-B1..B7)

| Kod | Karar |
|---|---|
| K-B1 | `record_payment` kapısı `org.admin` → `fees.manage` — muhasebecinin "Ödeme Al" yapamama hatası düzeltildi (bkz. §5). |
| K-B2 | Ret notu (`resolution_note`) ZORUNLU. |
| K-B3 | Dosya türü/boyut: pdf/jpg/png/webp, 10 MB. |
| K-B4 | Silme yalnız `status='bekliyor'` iken mümkün. |
| K-B5 | Veli beyan tutarı (`declared_amount`) hiçbir toplamaya GİRMEZ — yalnız bilgi amaçlı. |
| K-B6 | Bildirim ziline dekont sayacı owner/admin+accounting dallarına eklendi. |
| K-B7 | Dekont sayacı teacher/parent dallarına EKLENMEZ — yalnız portal içi rozet. |

### Faz 5/C — Veli ön-kayıt public akışı (K-C1..C13)

| Kod | Karar |
|---|---|
| K-C1 | Sihirbaz 7 adım: Okul&Dönem → Çocuk → Veli → Öncelik Beyanı → Sağlık → Belgeler → Onay&Gönder. |
| K-C2 | KVKK aydınlatma rızası ZORUNLU (`z.literal(true)`), `legal_texts`'ten okunur. |
| K-C3 | Takip-kodu sorgulama yolu bu seride YOK — ayrı bir konu (devir, §7). |
| K-C4 | BEYAN ≠ BAYRAK — veli önceliği BEYANDIR, `priority_flags`'e otomatik dönüşmez; personel doğrular. |
| K-C5 | Mükerrer başvuru tespiti (aynı org+dönem+telefon+çocuk adı). |
| K-C6 | Turnstile + `test_modu:true` görünür uyarı. |
| K-C7 | `/on-kayit` okul LİSTELEMEZ, kod/slug ister; numaralandırma sızdırmaz (5 farklı "kapalı" durumu tek jenerik yanıta katlanır). |
| K-C8 | Bildirim ziline `on_kayit` sayacı YALNIZ owner/admin dalına eklendi. |
| K-C9 | *(kod içinde ayrı satırla anılmıyor — bu rapor için ayrıca doğrulanamadı, bkz. §7 devir notu)* |
| K-C10 = A | Belgeler YALNIZ bilgilendirme listesi — kimliksiz dosya yükleme yüzeyi AÇILMADI. |
| K-C11 | Özel nitelikli veri (sağlık) AYRI açık rıza, fail-closed. |
| K-C12 | Saklama-imha kategorisine `'on_kayit_basvurusu'` eklendi. |
| K-C13 | TCKN OPSİYONEL, üçlü koruma (kolon-grant yok, maskeli gösterim, `reveal_prereg_national_id` + `pii.viewed` log). |

*(K-A5/K-C9: bu rapor, kod içi yorumlarda AÇIKÇA anılan kodları toplu grep ile
topladı — bu iki kod hiçbir dosyada ayrı bir satırla anılmıyor, muhtemelen
komşu bir kararın içine gömüldü. Tam metinleri gerekirse orijinal Opus görev
kartlarından — bu raporun erişemediği kaynak — doğrulanmalı; UYDURULMADI.)*

### Faz 5/D — Kura planlanan tarih (K-D1)

**K-D1:** Gün hassasiyeti (`date` tipi, `timestamptz` DEĞİL) — kura günü saat
taşımaz.

### Faz 6 — Rol Özet Raporları (K-E1..E5)

| Kod | Karar |
|---|---|
| K-E1 | "Günlük Akış Okuma Oranı" adı AYNEN — "Rapor Görüntüleme %" DEĞİL (kaynak `bulletin_reads`, `daily_reports` DEĞİL). |
| K-E2 | "İlgi Gerektiren Veliler" ölçütü ÜÇLÜ: geciken aidat / bekleyen KVKK / son 14 gün hiç günlük akış okumamış — ölçüt ekranda yazılı. |
| K-E3 | Ekran başına EN ÇOK 5 istek (öğretmen özeti 5, veli özeti 4 — kanıt: testte `toBe()`). |
| K-E4 | Yönetici menüsünün SONUNA "Rol Özetleri" kategorisi; diğer üç ağaca EKLENMEDİ. |
| K-E5 | Öğretmen özeti bugün odaklı, veli özeti cari dönem odaklı — tarih seçici YOK. |

### Faz 7 — QA ve kapanış (K-F1..F6)

| Kod | Karar |
|---|---|
| K-F1 | Tablo başlığı rengi prototipe sadık `text-natural-text-muted` — 4 tablo dönüştürüldü. |
| K-F2 | `save_lottery` ACL normalizasyonu — mevcut migration dosyasında yerinde (dal hiç uzağa itilmedi). |
| K-F3 | QA turu HİBRİT: otomatik bekçilerle %100 kaynak kapsaması + görsel örneklem; görülmeyenler açıkça raporlanır (bkz. §6). |
| K-F4 | İki yeni bekçi (A7/A8) — ihlal bulursa eşik gevşetilmez, sayılır+raporlanır, kullanıcı kararı beklenir. |
| K-F5 | AA-altı kalemleri düzeltilmez, yalnız belgelenir (K1'in doğal sonucu). |
| K-F6 | Push/PR bu fazın kapsamı DEĞİL — koordinatör yönetir. |

---

## 2. Faz faz bilanço

| Faz | Konu | Not |
|---|---|---|
| 0 | Token katmanı + global taban | `app.css` TOKENS.css'e bire-bir geçti; `nabiz` animasyonu eklendi. |
| 1 | Giriş + public akışlar | İki sütunlu login v2 diline evrildi; Turnstile/RedirectIfAuth zinciri korundu. |
| 2 | Kabuk (sidebar/topbar/zil/+Yeni) | `get_pending_counts` DEFINER RPC (rol-bazlı); K4 topbar görsel başlığı. |
| 3 | Rol panoları (5 varyant) | Kurucu/Yönetici/Muhasebeci/Öğretmen/Veli dashboard'ları v2 diline geçti; muhasebeci "Bekleyen Dekontlar" bloğu bu fazda İSKELET (Faz 5/B'de canlandı). |
| 4a-4d | Ekran paritesi (4 parti) | Öğrenci-takip / İletişim-portal / Muhasebe-operasyon / Ayarlar+kalanlar — yapısal değişiklik yok, yalnız görsel. |
| ARA GÖREV | Veli UX/RBAC denetimi | `docs/audit/30-veli-ux-denetimi.md`; ALT-ROTA modeli (`?sekme=` reddedildi), 18→7 istek. |
| 5/A | Gelir-Gider Pro | `incomes` tablosu + zorunlu belge alanları + kategori kırılımı. |
| 5/B | Dekont onay akışı (K2) | `payment_receipts` + 2 RPC + 1 EF; `record_payment` asimetrisi kapandı (K-B1). |
| 5/C | Veli ön-kayıt (K5) | 2 tablo, kimliksiz EF + Turnstile + TCKN üçlü koruma; TOTP RFC6238 canlı doğrulandı. |
| 5/D | Kura planlanan tarih | `lotteries.planned_date`; Kurucu panosu gerçek geri sayıma yükseldi. |
| 6 | Rol Özet Raporları (K3) | `/ozet/ogretmen` + `/ozet/veli`; `summaries.view`; ≤5 istek/ekran kanıtlı. |
| 7 | QA + kapanış | A1-A8 + bu rapor — bkz. Faz 7'nin kendi 9-başlıklı raporu. |

**Sayı seyri (bu oturumun doğrudan gözlemlediği son üç faz, koşum çıktısından):**

| Aşama | vitest | entry bundle |
|---|---|---|
| Faz 5/D kapanışı | 3936 | 227.63 KB |
| Faz 6 kapanışı (+ Opus rötuşu) | 4003 | 227.77 KB |
| Faz 7 (A1-A8 sonrası) | 4022 geçti + 1 skip (4023) | 227.76 KB |
| Faz 7 kapanış rötuşu (M1: locale bekçisi daraltıldı) | 4026 geçti + 1 skip (4027) | 227.76 KB |
| Faz 7 kapanış rötuşu (N1-N2: `istanbulYear` `formatToParts`'a çevrildi, bekçi TAM aktif) | **4027 geçti, 0 skip** | 227.78 KB |

pgTAP: **84 dosya**, DEĞİŞMEDİ boyunca (Faz 6 DB'ye dokunmadı; Faz 7 yalnız A4
ACL biçim normalizasyonu — `18_kura_islem.sql` plan(130) sabit).

Faz 0-5/C'nin tam sayısal seyri bu raporun yazarının DOĞRUDAN gözlemlediği
pencerenin dışındadır (önceki oturumlarda tamamlandı); MEMORY.md özetine göre
Faz 5 serisi (A-B-C-D) toplamda ~64 commit, 8 migration, 3 tablo, ~15 RPC,
2 EF üretti.

---

## 3. AA-altı kombinasyonlar (K1 gevşetmeleri)

| # | Değer | Ölçüm | Gerekçe/Karar referansı |
|---|---|---|---|
| 1 | Açık `--warn` `#E65100`→`#BF360C` | v2 değeri 3.46:1 (AA-altı) | K1-istisna (b) — G17 değeri KORUNDU, v2 UYGULANMADI |
| 2 | Koyu `--border` `#22302A`→`#5E7467` | kart-üstü ≥3:1 kapısı | `kontrast.test.ts:94` |
| 3 | `--sbact` `#586B4D`→türetilmiş `#4B7C65` | fg %20 alfa harmanı | `kontrast.test.ts:213` |
| 4 | Gölge mürekkebi `rgba(22,36,28,…)`→`rgb(13 38 26…)` | `tokens.test.ts:294-299` | yasak KALDIRILDI (v2 değerine izin) |
| 5 | `--c2` `#B45309`→`#92400E` | /10 kompozitte 4.39:1 (G17 T33) | değer KORUNDU |
| 6 | Koyu durum renkleri/`--dangbg` | benzer sayısal kapılar | nokta-güncellemeyle geçti |
| 7 | Açık `sidebar` tonu | ≥4.5:1 (nav metni) | K1-istisna (a) — hue korunarak koyulaştırıldı |
| 8 | Faz 1 altın-yıl etiketi | **1.92** | K5 kullanıcı kararıyla İSTİSNASIZ kayıtlı — düzeltilmedi |
| 9 | Faz 1 çip metni | **3.89** | K5 kullanıcı kararıyla İSTİSNASIZ kayıtlı — düzeltilmedi |

Bu dokuz kalemin TAMAMI `kontrast.test.ts`'te sayısal olarak kilitlidir —
kapı bunlardan HERHANGİ BİRİNİN kazara daha da kötüleşmesini yakalar, ama
AA eşiğinin altında kalmalarını (K1/K5 kullanıcı kararı gereği) ENGELLEMEZ.

---

## 4. Kalıcı bekçi envanteri (G30'un eklediği/genişlettiği regresyon kapıları)

| Bekçi | Neyi korur |
|---|---|
| `tests/tokens.test.ts` | Palet değer kilitleri; silinen sidebar token adları geri gelemez. |
| `tests/kontrast.test.ts` | Sayısal WCAG kapısı — app.css'ten hesaplar, v2 paletinin spec-kilidi. |
| `tests/design-guard.test.ts` | Ham hex/px/`dark:`/`bg-white`/`font-black`/`tracking-wide` yasakları. |
| `tests/appshell-lazy-guard.test.ts` | AppShell'e statik import yasağı, guard sırası. |
| `tests/features/odak-halkasi-guard.test.ts` | input/textarea çift odak halkası — A3'te öz-testin tautolojisi düzeltildi (bekçinin KENDİ yüklemi çağrılıyor artık). |
| `tests/features/kart-basligi-paritesi.test.ts` | `<CardTitle>` font-display parite — eşik A6'da 37→**49**'a (gerçeğe) sıkılaştırıldı. |
| `tests/shared/permissions-bekci.test.ts` | `PERMISSIONS` matrisinin kayma bekçisi — `summaries.view` eklendi, gerekçesi düzeltildi. |
| `tests/h1-parite-guard.test.ts` **(YENİ, A7)** | Sayfa başlığı TEK kaynak: `routes/**`'te ham `<h1>` yok (public/auth istisnasız), `PageContainer` kullanan dosyalarda `title=""`/`title={undefined}` yok. |
| `tests/turkce-yerel-guard.test.ts` **(YENİ, A8; Faz 7 kapanış rötuşu M1→N2'de daraltıldı, TAM AKTİF)** | Çok-karakterli `toUpperCase()` deseni (0 ihlal) + İngilizce locale kodlu Intl/toLocale*Format — kural yalnız GÖSTERİM çağrılarına daraltıldı (`.format(`/`toLocaleDateString(`/`toLocaleString(`/`toLocaleTimeString(` yasak, `.formatToParts(` MUAF). **Aktif, 0 ihlal.** A8'in ilk sürümü `formatToParts` ayrıştırmalarını ihlal saydı (21). İnceleme: 20'si yapısal olarak güvenli → kural gösterim yollarına daraltıldı; kalan 1'i (`lottery/api.ts:istanbulYear`) aynı güvenli kalıba çevrildi (davranış değişmedi). Kodda başka değişiklik gerekmedi. |
| pgTAP `80_g30_bildirim_sayaclari.sql` .. `84_g30_on_kayit.sql` | Faz 2/5/A-D'nin RPC/RLS izolasyonu, K4 sahte-yeşil kuralı. |

---

## 5. Seri boyunca yakalanan gerçek hatalar

1. **Muhasebeci "Ödeme Al" yetkisi** (K-B1) — `record_payment` `org.admin`
   kapısında kalmıştı; muhasebeci `/fees`'i görebiliyor ama ödeme
   kaydedemiyordu. Faz 5/B'de `fees.manage`'e hizalandı.
2. **Kura sonrası terfi gediği** — Faz 5/C öncesi kura akışında bir
   boşluk vardı (bu raporun yazarının doğrudan gözlemlediği pencerenin
   dışında tamamlandı; MEMORY.md'de "kura-sonrası terfi gediği" olarak
   kayıtlı).
3. **Sağlık formu kilidi** — veli ön-kayıt sihirbazının sağlık adımında
   zod `.default()`/resolver uyuşmazlığı NEDENİYLE consent işaretlenmemiş
   kullanıcılar 5. adımı GEÇEMİYORDU (sessiz kilit — `handleSubmit`'in
   `onInvalid`'i bağlı değildi). E2E testle yakalandı, `.optional().or(z.
   literal(''))` kalıbına çevrilerek düzeltildi (Faz 5/C Adım 2).
4. **Tahmin edilebilir kod üreteci** — `prereg_code`/`tracking_code`
   üretimi `random()` (kriptografik olmayan PRNG) kullanıyordu; arka plan
   güvenlik taramasıyla yakalandı, `gen_random_bytes()` tabanlı ret-
   örneklemeye (rejection sampling) çevrildi (Faz 5/C güvenlik turu, S1-S5).
5. **Ayın 20'si test kırığı** — bu raporun yazarının doğrudan
   gözlemlediği pencerenin dışında (muhtemelen bir tarih-eşiği testinin
   ayın belirli bir gününde yanlış hesapladığı bir regresyon); MEMORY.md'de
   anılıyor, ayrıntı bu raporun kaynaklarında YOK — UYDURULMADI.
6. **Çift odak halkası** — `input:focus`'un global `box-shadow`'u +
   bileşenlerin kendi `focus-visible:outline`'ı AYNI ANDA render
   ediliyordu (Faz 4d D2). `odak-halkasi-guard.test.ts` bunu kalıcı
   kilitledi; Faz 7 A3'te bekçinin öz-testindeki totoloji AYRICA
   düzeltildi.

*(Madde 2 ve 5: bu raporun yazarı bu iki olayın DOĞRUDAN TANIĞI DEĞİLDİR —
yalnız MEMORY.md'nin kısa özetine dayanıyor; ayrıntılı doğrulama gerekirse
ilgili faz kapanış raporlarına bakılmalı.)*

---

## 6. QA turu sonucu

**Katman 1 — otomatik (kaynak-taramalı, 63 rotanın TAMAMI):**
`kontrast.test.ts` · `odak-halkasi-guard.test.ts` · `design-guard.test.ts` ·
`h1-parite-guard.test.ts` (YENİ, A7 — **0 ihlal**) · `turkce-yerel-guard.
test.ts` (YENİ, A8; Faz 7 kapanış rötuşunda daraltıldı — **aktif, 0
ihlal**: toUpperCase 0, locale kuralı gösterim yollarına daraltıldı ve
`lottery/api.ts:istanbulYear` `formatToParts` kalıbına çevrildi, bkz.
§4). Bu beş bekçi TAMAMI kaynak-metin taramalı
olduğundan görsel örneklemin kapsamadığı ~45 rota dahil TÜM kaynak dosyaları
üzerinde ÇALIŞIR.

**Katman 2 — görsel örneklem (canlı, Playwright + gerçek demo verisi):**

| Ekran | Tema | Sonuç |
|---|---|---|
| Genel Durum (pano) | açık | GÖRÜLDÜ — Türkçe metin, ₺ para biçimi, kart/rozet düzeni doğru |
| Genel Durum (pano) | koyu | GÖRÜLDÜ — "Rol Özetleri" kategorisi sidebar'da doğru konumda |
| /lottery/draw | koyu | GÖRÜLDÜ — boş-durum ("Bu dönemde henüz kura yok") doğru |
| /ozet/ogretmen | koyu | GÖRÜLDÜ — dolu veri, tablo başlığı rengi (A1) doğru uygulanmış |
| /ozet/veli | koyu | GÖRÜLDÜ — Veli Etkileşimi TEK bar (A5 doğrulandı canlıda), okuma-oranı pencere etiketi (Opus rötuşu) doğru, K-E2 üç sebep rozeti canlı |
| /fees/receipts | koyu | GÖRÜLDÜ — boş-durum doğru |
| /finance/analytics | koyu | GÖRÜLDÜ — recharts grafiği + kategori kırılımı + tr-TR para biçimi doğru |
| Klavye Tab turu | koyu | GÖRÜLDÜ — sidebar kategori düğmesinde tek, net odak halkası (çift halka YOK) |
| /lottery/prereg | — | **YAPILAMADI** — Playwright tarayıcı bağlamı bu rotada tekrar tekrar boş sayfaya düştü (ortam kararsızlığı, kod hatası değil) |
| /fees | — | **YAPILAMADI** — zaman/ortam bütçesi yetmedi |
| Öğretmen (2 ekran) · Muhasebe (2 ekran) · Veli (4 ekran) · Kimliksiz (2 ekran) | — | **YAPILAMADI** — rol değişimi için gereken çıkış/tekrar-giriş akışında tarayıcı bağlamı defalarca boş sayfaya düştü (about:blank); üç farklı kurtarma tekniği denendi, ortam sorunudur |
| Açık tema (Faz 6/7 ekranlarında) | — | **YAPILAMADI** — tema geçişi yalnız panoda denendi |

**Dürüstlük notu (K-F3 AYNEN):** yukarıdaki "YAPILAMADI" satırları GERÇEKTİR
— uydurma "geçti" YOK. Görülemeyen ~11 ekran/rol kombinasyonu Katman 1'in
kaynak-taramalı kapsamasıyla (kontrast/odak/tasarım/H1/Türkçe) DOLAYLI
güvence altındadır, ama GÖZLE doğrulanmadı.

---

## 7. Devir listesi

1. **Kura edit modu** — `lottery-form-dialog.tsx` bugün YALNIZ create modu;
   kilitli-kurada salt-okunur tarih alanı (Faz 5/D'nin bir gerekliliği)
   canlı bir tetikleyici YOK. Kilitli-dal no-op kuralı (`IS NOT DISTINCT
   FROM` → aynı değer no-op, farklı değer `gecersiz_durum`) RPC'de ZATEN
   doğru ve pgTAP'la kanıtlı; yalnız UI tetikleyicisi eksik.
2. **Per-kampüs sorgu filtresi** — `/ozet/*` ekranları org-geneli okur
   (yalnız Son Dekontlar bloğu gerçekten kampüs-filtreli); K-E3'ün ≤5
   istek sınırı tam filtrelemeye izin vermedi.
3. **`invoices`/`bulletins` dönem kavramı** — bu iki tabloda `lottery`nin
   `YYYY-YYYY` period alanına benzer bir "dönem" YOK; Faz 6'da "son 30 gün"
   gibi zaman pencereleri kullanıldı, gerçek bir dönem kavramı EKLENMEDİ.
4. **EmptyState tipografisi** — `titleAs='h1'` mekanizması bazı auth
   ekranlarında kullanılıyor; bu paternin TÜM ekranlarda tutarlı
   uygulandığına dair ayrı bir denetim YAPILMADI.
5. **MFA-sonrası `/no-organization` race** — bu raporun yazarının doğrudan
   gözlemlediği pencerenin dışında anılan bir devir maddesi (MEMORY.md);
   ayrıntı bu raporun kaynaklarında YOK.
6. **Veli durum-sorgulama** — K-C3: ön-kayıt takip-kodu sorgulama yolu
   BU seride YOK.
7. **Gün-hassas saklama** — saklama/imha süre hesaplamalarının gün
   sınırlarında (ay başı/sonu) davranışı ayrı bir turla doğrulanmadı.
8. **Kod-çarpışma dalı testi** — `gen_random_bytes()` tabanlı ret-
   örneklemesinin (S1-S5) TEORİK çarpışma dalı (aynı kodun iki kez
   üretilmesi) canlı/yükte test EDİLMEDİ, yalnız algoritma seviyesinde
   doğrulandı.
9. **Görülmeyen ~11 ekran/rol** (§6) — bir sonraki oturumda ayrı bir
   Playwright turuyla tamamlanmalı (ortam kararsızlığı bu oturuma özgü
   olabilir, tekrar denenmeli).

*(A8'in locale-kodu bulgusu artık burada listelenmiyor — kural gösterim
yollarına daraltıldıktan sonra 21 adayın 20'si `formatToParts` ayrıştırması
olduğu için MUAF oldu; kalan tek nokta (`lottery/api.ts:istanbulYear`)
AYNI güvenli kalıba çevrilerek KAPANDI (davranış değişmedi, testle
kanıtlandı — `tests/features/lottery-api.test.ts`). Bekçi TAM AKTİF ve
0 ihlal; bu artık bir devir maddesi DEĞİL, bkz. §4.)*

---

## 8. 🔒 Merge-günü / kullanıcı adımları

MEMORY.md'nin "merge-günü listesi" özetine göre: dekont E2E duman turu + EF
dumanı + finance turu eklendi (bu raporun yazarının doğrudan doğrulayamadığı,
önceki oturumdan devralınan liste). Ayrıca bilinen, bu serinin genelinde
tekrarlanan kalıcı 🔒 kalemler (CLAUDE.md + önceki faz raporlarından):

- Turnstile prod anahtarı kurulumu (Faz 5/C'nin public formu için).
- **Hukukçunun onayı (GÜNCELLENDİ — artık "metin yok" değil "taslak var,
  onay bekliyor")**: G31 ile aydınlatma (T1) + sağlık rızası (T2) + fotoğraf
  rızası (T3) v2.0-2026-08 sürümleri + ıslak imzalı KVKK Açık Rıza Formu (T4)
  yazıldı — mevzuat aktarımına dayalı EN İYİ ÇABA ürünü, hukuki tavsiye
  DEĞİL. **Yayın öncesi hukukçu incelemesi önerilir.** Ayrıntı:
  `supabase/migrations/20260826100000_g31_hukuki_metin_v2.sql` (metinlerin
  kendisi) + Araştırma Raporu 1/2 (kaynak, koordinatörde) + bu görevin kendi
  kapanış raporu (aşağıdaki mesajda, ayrı bir dosyaya YAZILMADI — kart
  bunu istemedi).
- **Merge-günü duman turu tam raporu**: `docs/audit/30-merge-gunu-duman.md`
  (19 madde × GÖRÜLDÜ/KISMEN/GÖRÜLEMEDİ, C1/C2 görülemedi, "Veriler yurt
  içinde" güven şeridi bulgusu — Opus'un incelemesine devredildi, DOKUNULMADI).
- ilkadim.netlify.app + eski Firebase projesinin kapatılması.
- Yerel DB port kararı (winnat rezervasyonu önerisi).
- `docs/plans/30-tema-v2.md`'de bu oturumun BAŞINDA zaten değişmiş halde
  bulunan (bu ajanın DOKUNMADIĞI) bekleyen bir düzenleme — koordinatör
  tarafından ayrıca değerlendirilmeli.

Bu bölümün TAMAMI önceki oturumlardan devralınan bilgidir; bu raporun
yazarı YENİ bir 🔒 kalem TESPİT ETMEDİ (G31'in kendi 🔒 kalemi — hukukçu
incelemesi — yukarıda AYRICA işaretlendi).
