# G19 · Çıktı ve Dışa Aktarım Düzeltmeleri — Uygulama Planı

> **KAPANIŞ ŞERHİ 2026-08-21:** TARİHSEL BELGE — buradaki `git checkout -b feat/…` adımları
> 2026-08-20 tarihli dal politikasıyla YÜRÜRLÜKTEN KALKTI: repoda yalnız `dev` ve `main` yaşar,
> feature dalı AÇILMAZ, tüm iş doğrudan `dev`'de yapılır ve her iş kendi commit'iyle kapanır
> (bkz. `CLAUDE.md` → "Süreç: push/deploy"). Komut satırları kayıt olarak DEĞİŞTİRİLMEDİ.

> **Ajanlar için:** Bu plan superpowers:subagent-driven-development döngüsüyle, görev görev
> uygulanır. Adımlar onay kutusu (`- [ ]`) sözdizimiyle izlenir. Orkestrasyon: Fable planlar
> (bu belge), Opus görev kartlarını dağıtır/denetler, TÜM kod Sonnet tarafından yazılır.
> Aynı anda en fazla 3 ajan. UI işlerinde frontend-design ilkeleri geçerli (mevcut rapor
> kalıplarıyla tutarlılık; yeni görsel icat YOK).

**Hedef:** docs/audit/06-cikti-denetimi.md raporundaki açık bulguları düzeltmek (görev kartı:
docs/gorev-kartlari/G19-cikti-duzeltmeleri.md) + kullanıcı kararıyla üç genişletme:
filtre-izleyen yazdırma (B5), kura tutanağına logo (C4), Excel dışa aktarma (yeni özellik).

**Mimari yaklaşım:** Yazdırma altyapısı düzeltmeleri ortak katmanlarda çözülür (print.css,
page-header.tsx, dialog.tsx, yeni `lib/print.ts` başlık yardımcısı) — ekran ekran yama YOK.
Koşulsuz print alanları saglik-tablosu.tsx'in G18'de düzeltilen `printChildId` kalıbına
(state + useEffect + sıfırlama) çekilir. Excel tek yardımcıda (`lib/excel.ts`, dynamic
import'lu exceljs) toplanır; iki liste ekranı onu çağırır.

**Teknoloji:** React 19 + TypeScript + TanStack Query + vitest; sunucu PDF: pdf-lib (Deno EF).
i18n: her feature'ın kendi `messages.ts` METIN sabitleri (ham string YASAK).
**Yeni bağımlılık (onay bekliyor):** `exceljs` — gerekçe Görev 16'da.

## Küresel Kısıtlar (görev kartından — her görev için geçerli)

- Kütüphane DEĞİŞTİRİLMEZ (jsPDF'e vb. geçiş yok); tek EKLEME kullanıcı onaylı exceljs.
- Çıktılara yeni sütun/veri eklenmez — Excel kolonları mevcut yazdırma raporlarını aynalar
  (istisnalar kullanıcı kararlı: filtre satırı, tarih satırı A5, toplam kayıt B6, logo C4).
- Rapor sayfalarının EKRAN tasarımına dokunulmaz (yalnız print-alanı/print: sınıfları).
- Arayüz metni koda gömülmez — METIN sabitlerinden gelir. DB enum değişmez.
- Commit'ler Türkçe, izinli tipler: `feat|fix|docs|test|refactor|chore`, trailer:
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. Push YOK — yalnız yerel commit.
- Dal: `feat/g19-cikti-duzeltmeleri` (feat/g18-buton-duzeltmeleri üzerine).

## Bulgu → Görev eşlemesi

| Bulgu | Önem | Durum | Görev |
|---|---|---|---|
| Türkçe karakter (Öncelik 1) | — | ✅ SORUN YOK (bu oturumda doğrulandı: @fontsource latin-ext gömülü, CSP font-src 'self', EF Inter TTF subset:false) | — (rapora işlenir) |
| A1 koyu tema × print rengi | Yüksek | ✅ G17 T21'de kapanmış (print.css:38-42) | — (rapora işlenir) |
| B1 printChildId sıfırlanmıyor | Yüksek | ✅ G18 S14'te kapanmış (saglik-tablosu.tsx:73-78) | — |
| B1 koşulsuz print alanları | Yüksek | AÇIK | Görev 1 |
| B3 tebligat MEB imzası | Yüksek | AÇIK | Görev 2 |
| B2+A2 PageHeader çıktıya karışıyor | Yüksek | AÇIK (okunurluk G17'yle çözüldü, içerik kirliliği duruyor) | Görev 3 |
| A3 DialogContent print:hidden | Orta | AÇIK | Görev 4 |
| B4 satır bölünme + thead; A6 kenarlık | Orta+Düşük | AÇIK | Görev 5 |
| A4/B7 document.title | Orta | AÇIK | Görev 6 |
| C1 tutanak dosya adı | Orta | AÇIK | Görev 7 |
| B5 filtre-izleyen yazdırma (karar: izlesin) | Orta | AÇIK | Görev 8-9 |
| D1 popup sessiz düşme | Orta | AÇIK | Görev 10 |
| A5 hatırlatma tarih satırı | Düşük | AÇIK | Görev 11 |
| A7 pano vurgusu print'te | Düşük | AÇIK | Görev 11 |
| B6 "Toplam kayıt: N" | Düşük | AÇIK | Görev 11 |
| C5 JSON MIME `;` | Düşük | AÇIK | Görev 11 |
| C2 wrap tek-kelime taşması | Düşük | AÇIK | Görev 12 |
| C3 TIER_KEY_PHRASES tipi | Düşük | AÇIK | Görev 12 |
| C4 kura tutanağı logosu (karar: bu kartta) | Düşük | AÇIK | Görev 13 |
| Excel dışa aktarma (karar: ekle) | — | YENİ ÖZELLİK | Görev 14-16 |
| Kapanış: test/build/rapor | — | — | Görev 17 |

**Kart maddelerinden bilinçli kapsam dışı bırakılanlar (kapanış raporuna işlenir):**
"5000+ satırda parça parça işleme / ilerleme göstergesi" — anaokulu ölçeğinde (yüzlerce
öğrenci) bu eşik oluşmaz; büyük-veri davranışı elle test listesinde kalır. "Geniş tablolar
için yatay yönlendirme" — denetimde yatay gerektiren tablo bulunmadı. "Evrak/sağlık rapor
üst bilgisine logo" — denetim bulgusu değil; duyuru antetinde logo zaten var, kura tutanağı
logosu C4'te ekleniyor; diğer raporlara logo ayrı ürün kararı.

---

### Görev 0: Dal aç

- [ ] `git checkout -b feat/g19-cikti-duzeltmeleri` (feat/g18-buton-duzeltmeleri üzerindeyken)

### Görev 1: Koşulsuz print alanlarını koşullu yap (B1 — KVKK)

**Dosyalar:**
- Değiştir: `apps/web/src/features/health/components/saglik-istatistik.tsx` (148 civarı + Yazdır butonu 74)
- Değiştir: `apps/web/src/features/documents/components/evrak-ozet.tsx` (89 civarı + Yazdır butonu 78)
- Test: `apps/web/tests/print-alanlari.test.tsx` (yeni)

**Sorun:** `hidden print:block` blokları (YemekhaneRaporu, TopluRapor) DOM'da her an duruyor;
aynı sayfadaki HERHANGİ bir `window.print()` (tek öğrencinin sağlık kartı, tebligat modalı)
bu alanları da basıyor → KVKK veri sızıntısı.

**Kalıp (saglik-tablosu.tsx:73-78'in G18'de düzeltilen deseniyle AYNI):**

```tsx
const [listeYazdir, setListeYazdir] = useState(false);
useEffect(() => {
  if (listeYazdir) {
    window.print();
    setListeYazdir(false);
  }
}, [listeYazdir]);
// Buton: onClick={() => setListeYazdir(true)}
// Print alanı: {listeYazdir ? <div className="hidden print:block" data-print-area>...</div> : null}
```

- [ ] **Adım 1: Başarısız test** — render sonrası `data-print-area` DOM'da YOK; Yazdır
      tıklanınca (window.print `vi.stubGlobal` ile mock) alan render edilir, print çağrılır,
      ardından alan yeniden kaybolur. İki bileşen için de aynı senaryo.
- [ ] **Adım 2: Testin FAIL verdiğini gör** (`npx vitest run tests/print-alanlari.test.tsx`)
- [ ] **Adım 3: İki bileşeni kalıba çevir; testler PASS**
- [ ] **Adım 4: Commit** — `fix(cikti): yazdirma alanlari eyleme kosullu render edildi (B1)`

### Görev 2: Tebligat metninden sahte MEB kimliği kaldırılsın (B3 — hukuki)

**Dosyalar:**
- Değiştir: `apps/web/src/features/documents/messages.ts` (buildTebligatMetni, 206-235)
- Değiştir: `apps/web/src/features/documents/components/tebligat-modal.tsx:64` (çağrı imzası)
- Test: `apps/web/tests/tebligat-metni.test.ts` (yeni)

**Karar (official-letter/messages.ts:18-39 emsaline paralel):**
- `Sayı : M.E.B.EY.{yıl} / EVRAK-TEBLİĞ` → official-letter'ın evrakNo kalıbı:
  `Sayı : EVR-{childId tire'siz son 6, büyük harf}-{yıl}` — imza değişir:
  `buildTebligatMetni(orgAdi, veliAdi, grup, ogrenciAdi, eksikler, childId)`.
- Kapanış imzası `Okul Müdürlüğü\nT.C. Millî Eğitim Bakanlığı` → `${orgAdi}\nOkul Müdürlüğü`.
- Gövdedeki "Millî Eğitim Bakanlığı Okul Öncesi Eğitim Kurumları Yönetmeliği" atfı KALIR
  (mevzuat atfı serbest — denetim kararı).

- [ ] **Adım 1: Başarısız test** — üretilen metinde: `M.E.B.EY` GEÇMEZ; son satırlar
      `${orgAdi}` + `Okul Müdürlüğü`; "Bakanlığı" yalnız yönetmelik cümlesinde geçer;
      `Sayı : EVR-` öneki childId son-6'yı içerir.
- [ ] **Adım 2: FAIL gör → uygula → PASS**
- [ ] **Adım 3: Commit** — `fix(tebligat): MEB kurum kimligi kaldirildi, imza org adina cevrildi (B3)`

### Görev 3: PageHeader çıktıdan gizlensin (B2 — A2'yi kökten kapatır)

**Dosyalar:**
- Değiştir: `apps/web/src/components/ui/page-header.tsx:20` (kök div'e `print:hidden`)
- Test: `apps/web/tests/design-guard.test.ts` (kural ekle) VEYA yeni bileşen testi

Başlık her raporun kendi gövdesinde zaten tekrar ediyor; PageHeader hiçbir print alanının
içinde değil → kök div'e koşulsuz `print:hidden` güvenli.

- [ ] **Adım 1: Başarısız test** — PageHeader kök sınıfında `print:hidden` bekle
- [ ] **Adım 2: Uygula → PASS → Commit** — `fix(yazdirma): sayfa basligi ciktidan gizlendi (B2/A2)`

### Görev 4: DialogContent varsayılan print:hidden (A3)

**Dosyalar:**
- Değiştir: `apps/web/src/components/ui/dialog.tsx:32-41` (Content sınıflarına `print:hidden`)
- Değiştir: `apps/web/src/features/documents/components/tebligat-modal.tsx` +
  `apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx` — artık gereksiz
  kalan elle eklenmiş `print:hidden`'lar KALDIRILMAZ, yoruma "varsayılan dialog.tsx'te" notu
  düşülür (zararsız yineleme; dokunuş küçük tutulur)
- Test: `apps/web/tests/design-guard.test.ts` — "DialogContent print:hidden taşır" kuralı

- [ ] **Adım 1: Başarısız test → Adım 2: Uygula → PASS**
- [ ] **Adım 3: Commit** — `fix(dialog): modal panel varsayilan olarak ciktidan gizlendi (A3)`

### Görev 5: print.css — tablo bölünmesi + thead tekrarı + nötr kenarlık (B4+A6, Öncelik 3-4)

**Dosyalar:**
- Değiştir: `apps/web/src/styles/print.css` (`@media print` bloğuna ekle)

```css
/* B4 — çok sayfalı tablolar: satır sayfa sınırında bölünmesin, başlık
 * her sayfada tekrar etsin (tarayıcı varsayılanına emanet edilmez). */
[data-print-area] tr { break-inside: avoid; }
[data-print-area] thead { display: table-header-group; }
/* A6 — koyu tema kenarlık rengi (#1E2A24 vb.) kağıda taşınmasın. */
[data-print-area] * { border-color: gray !important; }
```

- [ ] **Adım 1: Kuralları ekle** (A4 + 15mm `@page` ZATEN var — dokunma)
- [ ] **Adım 2: `npm run build` yeşil → Commit** — `fix(yazdirma): tablo bolunme/thead/kenarlik kurallari (B4, A6)`

### Görev 6: Anlamlı PDF dosya adı — document.title yardımcısı (A4/B7)

**Dosyalar:**
- Oluştur: `apps/web/src/lib/print.ts`
- Test: `apps/web/tests/print-baslik.test.ts` (yeni)
- Değiştir (7 çağrı noktası `window.print()` → `belgeAdiylaYazdir(...)`):
  yazdir-onizleme.tsx:52, saglik-tablosu.tsx:75, saglik-istatistik.tsx:74 (Görev 1 sonrası
  useEffect içinde), evrak-ozet.tsx:78 (aynı), tebligat-modal.tsx:83, resmi-yazi-modal.tsx:165,
  hatirlatma-taslak.tsx:86
- Değiştir: `gelisim-karti.tsx` — popup belgesine `dok.title = ...` (aynı ad kalıbı)
- Değiştir: ilgili feature `messages.ts` dosyalarına belge-adı üreticileri (ham string yasak)

**Arayüz (sonraki görevler buna bağımlı):**
`belgeAdiylaYazdir(belgeAdi: string): void` — orijinal `document.title` saklanır;
`document.title = `${belgeAdi} — ${gg.aa.yyyy}`` yapılır; `window.print()` çağrılır;
`afterprint` (once:true) orijinal başlığı geri koyar. Ad örnekleri: "Sağlık Kartı — Ayşe Yılmaz",
"Veli Tebligatı — Ali Kaya", "Duyuru — {başlık}", "Yemekhane ve Revir Listesi".

- [ ] **Adım 1: Başarısız test** — mock print sırasında title değişir, afterprint sonrası
      eski title döner
- [ ] **Adım 2: Uygula (7 nokta + popup) → PASS**
- [ ] **Adım 3: Commit** — `feat(yazdirma): PDF kaydetmede anlamli dosya adi (A4/B7)`

### Görev 7: Kura tutanağı indirme adı (C1)

**Dosyalar:**
- Değiştir: `apps/web/src/features/lottery/api.ts:509-513` —
  `getLotteryMinutesUrl(path: string, indirmeAdi: string)` →
  `createSignedUrl(path, 3600, { download: indirmeAdi })`
- Değiştir: `apps/web/src/routes/lottery/results.tsx:111-148` — çağrıya
  `kura-tutanagi-{donem-slug}.pdf` geçir (dönem etiketi ekranda zaten var; Türkçe karakterler
  dosya adında ASCII'ye sadeleştirilir: ğ→g, ş→s, ı→i, ç→c, ö→o, ü→u)

- [ ] **Adım 1: Uygula (basit imza değişikliği; mevcut lottery testleri kırılmasın)**
- [ ] **Adım 2: Commit** — `fix(kura): tutanak indirme adi anlamli hale getirildi (C1)`

### Görev 8: /health — filtre-izleyen yazdırma (B5, kullanıcı kararı)

**Dosyalar:**
- Değiştir: `apps/web/src/features/health/components/saglik-paneli.tsx` — filtre state'i
  (search/classId/shift/condition) SaglikTablosu'ndan BURAYA taşınır; `filteredRows` +
  aktif filtre özeti metni her iki alt bileşene iner
- Değiştir: `saglik-tablosu.tsx` (state'i props'tan alır), `saglik-istatistik.tsx`
  (YemekhaneRaporu filteredRows ∩ rowsWithIssue basar; rapor üst bilgisine filtre satırı)
- Değiştir: `apps/web/src/features/health/messages.ts` — filtre özeti metinleri
  ("Filtreler: Şube {ad} · Grup {sabah/öğle} · Arama \"{q}\"" / "Filtre yok — tam liste")
- Test: `apps/web/tests/print-alanlari.test.tsx` — filtre uygulanınca yazdırma alanında
  yalnız filtreli satırlar + filtre satırı görünür

**Kısıt:** Ekran istatistik kartları TAM listeden hesaplanmaya devam eder (ekran tasarımına
dokunma) — yalnız YAZDIRMA alanı filtreyi izler.

- [ ] **Adım 1: Başarısız test → Adım 2: State kaldırma + uygulama → PASS**
- [ ] **Adım 3: Commit** — `feat(saglik): yazdirma aktif filtreleri izler, filtreler ust bilgide (B5)`

### Görev 9: /documents — filtre-izleyen yazdırma (B5 devamı)

**Dosyalar:**
- Değiştir: `apps/web/src/routes/documents/index.tsx:89-90` — filtre state'i EvrakMatrisi'nden
  buraya kaldırılır; `filteredRows` + filtre özeti EvrakOzet'e iner
- Değiştir: `evrak-ozet.tsx` (TopluRapor filteredRows basar + filtre satırı; kopyala metni de
  aynı filtreli kümeyi kullanır — çıktı/kopya tutarlılığı), `evrak-matrisi.tsx`,
  `documents/messages.ts`
- Test: aynı test dosyasına senaryo eklenir

- [ ] **Adım 1: Başarısız test → Adım 2: Uygula → PASS**
- [ ] **Adım 3: Commit** — `feat(evrak): rapor ve kopya aktif filtreleri izler (B5)`

### Görev 10: Gelişim raporu popup engeli geri bildirimi (D1)

**Dosyalar:**
- Değiştir: `apps/web/src/features/parent-portal/components/gelisim-karti.tsx:39,75-78` —
  `if (!pencere)` ve `catch` dallarında `toast.error(PARENT_PORTAL_METIN.gelisim.popupEngellendi)`
- Değiştir: `apps/web/src/features/parent-portal/messages.ts` — veli diliyle sade metin:
  "Tarayıcınız yazdırma penceresini engelledi. Adres çubuğundaki açılır pencere iznini verip
  tekrar deneyin."
- Test: mevcut parent-portal test dosyasına senaryo (window.open null döndürünce toast)

- [ ] **Adım 1: Başarısız test → Adım 2: Uygula → PASS**
- [ ] **Adım 3: Commit** — `fix(veli): gelisim raporu popup engelinde Turkce uyari (D1)`

### Görev 11: Küçük çıktı düzeltmeleri paketi (A5, A7, B6, C5)

**Dosyalar:**
- Değiştir: `hatirlatma-taslak.tsx` HatirlatmaYazdirmaAlani — üst bilgiye tr-TR gg.aa.yyyy
  tarih satırı (A5; announcements `belgeTarihi` muadili, METIN'den)
- Değiştir: `yazdir-onizleme.tsx:63` — pano vurgusuna `print:ring-0 print:border-4` eklenir
  (ring box-shadow'du, print.css siliyordu; kenarlık rengi Görev 5'in nötr kuralından) (A7)
- Değiştir: `evrak-ozet.tsx` TopluRapor + `saglik-istatistik.tsx` YemekhaneRaporu alt bilgisine
  "Toplam kayıt: {N}" satırı (B6, METIN'den)
- Değiştir: `apps/web/src/features/parent-portal/api.ts:757` — MIME
  `'application/json;charset=utf-8'` (sondaki `;` kalkar) (C5)

- [ ] **Adım 1: Uygula (B6 için print-alanlari.test.tsx'e assert eklenir)**
- [ ] **Adım 2: Commit** — `fix(cikti): tarih satiri, pano cerceve, toplam kayit, JSON MIME (A5,A7,B6,C5)`

### Görev 12: Kura tutanağı EF — uzun kelime + tier tipi (C2, C3)

**Dosyalar:**
- Değiştir: `supabase/functions/lottery-report/index.ts:188-203` — `wrap()` içinde tek kelime
  `maxWidth`'i aşarsa karakter bazlı bölme fallback'i (chunkHex'in yaklaşımıyla tutarlı) (C2)
- Değiştir: aynı dosya 100-109 — `type TierKey = 'sibling' | 'staff_child'` +
  `Record<TierKey, string>`; çalışma zamanı `?? key` fallback'i KALIR (veri DB'den gelir) (C3)

- [ ] **Adım 1: Uygula; EF birim test altyapısı yoksa mantık Opus incelemesiyle doğrulanır**
- [ ] **Adım 2: Commit** — `fix(kura-ef): uzun kelime satir taskini ve tier tip guvencesi (C2, C3)`

### Görev 13: Kura tutanağına okul logosu (C4 — kullanıcı kararı: bu kartta)

**Dosyalar:**
- Değiştir: `supabase/functions/lottery-report/index.ts` (üst bilgi bölümü, ~307-310)

**Yaklaşım:** Görev başında şema keşfi zorunlu: organizations tablosunda logo yolu kolonu +
org-logos bucket düzeni (Aşama 6 kararları) okunur. EF service-role client'ıyla logo indirilir;
`embedPng`/`embedJpg` ile üst bilgiye okul adının yanına yerleştirilir (yükseklik ~40pt,
oran korunur). **Fail-open:** logo yoksa, SVG ise (pdf-lib SVG gömemez) veya indirme hata
verirse tutanak MEVCUT düzeniyle logosuz üretilir — tutanak üretimi logo yüzünden ASLA
başarısız olmaz.

- [ ] **Adım 1: Şema keşfi (kolon adı + bucket yolu) → Adım 2: Uygula (fail-open)**
- [ ] **Adım 3: Commit** — `feat(kura-ef): tutanak ust bilgisine okul logosu (C4)`

### Görev 14: exceljs bağımlılığı + Excel yardımcısı (`lib/excel.ts`)

**Dosyalar:**
- Değiştir: `apps/web/package.json` — `exceljs` (dependency)
- Oluştur: `apps/web/src/lib/excel.ts`
- Test: `apps/web/tests/excel.test.ts` (yeni)

**Bağımlılık gerekçesi (kullanıcı onayına sunuldu):** exceljs — hücre tipleri (sayı/tarih),
freeze pane, kolon genişliği desteği eksiksiz; aktif bakımlı. Alternatif SheetJS'in (xlsx)
npm sürümü eski ve bilinen güvenlik uyarıları taşıyor. Paket **dynamic import** ile yalnız
"Excel İndir" tıklanınca yüklenir — ana bundle büyümez.

**Arayüz (Görev 15-16 buna bağımlı):**

```ts
export interface ExcelKolon<T> {
  baslik: string;
  deger: (satir: T) => string | number | Date | null;
  tip: 'metin' | 'sayi' | 'tarih';
  genislik?: number; // verilmezse içerikten hesaplanır (min 10, max 60 karakter)
}
export async function xlsxIndir<T>(opts: {
  dosyaAdiGovdesi: string;        // "evrak-raporu" → evrak-raporu_2026-08-11.xlsx
  sayfaAdi: string;
  baslikSatirlari: string[];      // rapor adı + org adı + filtre özeti + tarih
  kolonlar: ExcelKolon<T>[];
  satirlar: T[];
}): Promise<void>
```

Davranış: tablo başlık satırı dondurulur (`views: [{ state: 'frozen', ySplit: <başlık satırı> }]`);
sayı kolonları `number`, tarih kolonları `Date` hücre tipiyle yazılır (tr-TR görünüm
`numFmt: 'dd.mm.yyyy'` / `#,##0.00`); dosya Blob + `URL.createObjectURL` ile indirilir
(KVKK JSON kalıbı; revokeObjectURL çağrılır). Formül enjeksiyonu: exceljs string hücreleri
HİÇBİR ZAMAN formül olarak yazmaz (formül ancak `cell.formula` ile mümkün) — kartın istediği
koruma yapısal olarak sağlanır ve testle KANITLANIR.

- [ ] **Adım 1: Başarısız test** — üretilen workbook'u exceljs ile GERİ OKU: sayı hücresi
      `typeof number`; tarih hücresi Date; `"=1+1"` değeri metin kalır (formula alanı boş);
      "Şğı İıĞüÖçŞ" bozulmadan döner; başlık satırı frozen view'da.
- [ ] **Adım 2: `npm install exceljs` (yalnız bu paket) → uygula → PASS**
- [ ] **Adım 3: Commit** — `feat(excel): exceljs tabanli xlsx indirme yardimcisi`

### Görev 15: /documents "Excel İndir" (evrak raporu)

**Dosyalar:**
- Değiştir: `evrak-ozet.tsx` — Yazdır/Kopyala'nın yanına `Button variant="secondary"`
  "Excel İndir" (lucide `FileSpreadsheet` ikonu); Görev 9'un filtreli satırları + filtre
  özeti başlık satırlarına geçirilir
- Değiştir: `documents/messages.ts` — buton + sayfa/kolon başlıkları
- Test: `apps/web/tests/excel.test.ts`'e ekran senaryosu (kolonlar TopluRapor'u aynalar)

Kolonlar TopluRapor'un gösterdiği alanları AYNALAR (yeni veri yok): öğrenci adı, grup,
eksik belge sayısı (sayı tipi), eksik belgeler (virgüllü metin). Dosya adı:
`evrak-raporu_YYYY-AA-GG.xlsx`.

- [ ] **Adım 1: Başarısız test → Adım 2: Uygula → PASS**
- [ ] **Adım 3: Commit** — `feat(evrak): filtre-izleyen Excel disa aktarma`

### Görev 16: /health "Excel İndir" (yemekhane & revir listesi)

**Dosyalar:**
- Değiştir: `saglik-istatistik.tsx` — Yazdır kartına ikinci buton "Excel İndir";
  Görev 8'in filtreli satırları kullanılır
- Değiştir: `health/messages.ts`
- Test: `apps/web/tests/excel.test.ts`'e senaryo

Kolonlar YemekhaneRaporu'nu AYNALAR: öğrenci adı, sınıf, alerjiler, hastalıklar (metin).
Dosya adı: `saglik-listesi_YYYY-AA-GG.xlsx`.

- [ ] **Adım 1: Başarısız test → Adım 2: Uygula → PASS**
- [ ] **Adım 3: Commit** — `feat(saglik): filtre-izleyen Excel disa aktarma`

### Görev 17: Kapanış — tam doğrulama + rapor

- [ ] **Adım 1:** `npm run build` + `npm run lint` + `npx vitest run` (apps/web) — üçü de yeşil,
      çıktılar rapora
- [ ] **Adım 2:** Opus tam-dal incelemesi (tüm görevler; bulgular düzeltilip yeniden koşulur)
- [ ] **Adım 3:** `docs/audit/19-cikti-duzeltmeleri-uygulama.md` — bulgu-bazlı kapanış tablosu
      (zaten-kapalı A1/B1-kısmi dahil), elle test listesi: 06 raporu §6'dan hâlâ geçerli
      maddeler + yeni maddeler (Excel'i Excel'de aç: Türkçe karakter/sayı toplama/freeze;
      filtreli yazdırma; PDF dosya adları; tutanak logosu; popup uyarısı)
- [ ] **Adım 4: Commit** — `docs(audit): G19 cikti duzeltmeleri kapanis raporu`

## Kabul kriterleri (karttan + kararlardan)

- [ ] Test metni "Şişli İlkokulu — Çağrı Öğüt, Ğ ğ İ ı Ş ş Ç ç Ö ö Ü ü" PDF/Excel'de eksiksiz (🔒 elle)
- [ ] Font projeye gömülü, CDN bağımlılığı yok (✅ bu oturumda kanıtlandı)
- [ ] Yazdırma/Excel aktif filtreleri izliyor; filtreler çıktı üst bilgisinde
- [ ] Tablo başlığı her PDF sayfasında; satırlar bölünmüyor
- [ ] Excel'de sayılar toplanabiliyor; başlık dondurulmuş; `=`li hücre formül DEĞİL
- [ ] Yazdırma önizlemesi = çıktı (print alanları koşullu; başlık/modal sızmıyor)
- [ ] Her çıktı türü elle indirilip açıldı (🔒 kullanıcı — elle test listesi)
