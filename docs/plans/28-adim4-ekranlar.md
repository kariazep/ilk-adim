# 28 · G28 Adım 4 — Ekranlar planı (ONAYLI, rol bazlı 4 tur)

**Tarih:** 2026-08-18 · **Dal:** `feat/g28-tasarim-uygulama` (Adım 3 üstüne, uç `77f1ff4`)
**Kullanıcı kararları (2026-08-18):**
1. Plan + tur sırası ONAYLI: **Muhasebe → Yönetici → Öğretmen → Veli**; her tur sonunda ekran
   görüntüleriyle durulur, kullanıcı onayıyla sonraki tura geçilir.
2. Öğretmen sabah rutini: **dashboard'a Yön 3 dilinde büyük "Yoklama al" eylem kartı**
   (mevcut işlevin görünür hâli); portal varsayılan sekmesi (Mesajlar) DEĞİŞMEZ.
3. Beş yapısal iş **G28 DIŞINDA ayrı görev kartı** (G29+ adayları): tablo sistemi kararı
   (DataTable yayılımı, 12 rota) · sekme dili tekleştirme + URL · tarih biçimlendirme
   merkezileştirmesi · veli portalının menülere bölünmesi (G02) · "süresi yaklaşan" metriği (SQL).

**Keşif düzeltmeleri (2026-08-18, koda karşı doğrulandı):** menü↔H1 12 çiftinin 11'i G15'te
çözülmüş (kalan: veli portal başlığı); öğretmen dashboard'unda yoklama eylemi HİÇ yok (denetimin
"ikincil buton" iddiası bayat); /fees özet metriklerinden geciken+bu-ay hazır
(`dashboardKeys.stats` cache paylaşımlı), bekleyen sayısı yalnız sayfanın çektiği listeden
türetilebiliyorsa eklenir; elle-kart listesi 9→13 dosyaya büyüdü; parent iskeleti tek doğru
emsal; sağa-hizalı mono emsali `belge-govde.tsx:352-362`.

## Tur 1 · Muhasebe
- `/fees` tepesine özet şeridi: Geciken ₺ (Stat tone=danger, >0'da /fees zaten burası — Link'siz)
  + Bu Ay Tahsilat; bekleyen sayısı yalnız mevcut sayfa verisinden türetilebiliyorsa. Mevcut
  `fetchDashboardStats` + `formatTutar` yeniden kullanılır; YENİ sorgu/SQL YOK.
- Mühür-rozet İLK gerçek bağlama: fees tablosunda `FeeStatusBadge` → `MuhurRozet` (tone eşlemesi
  fee-status-badge.tsx'ten; lazy rota — entry etkilenmez).
- Tutar/vade/kalan kolonları sağa hizalı + `tabular-mono` (fees/index 3 kolon + plans 1 + th'ler).
- Fees iskeleti gerçek yerleşime (parent.tsx:89-101 kalıbı emsal).
- Fees + plans elle tablo-kartı → Card; satır eylemleri sm→md; muhasebe-liste.tsx aynı.

## Tur 2 · Yönetici
- Dashboard hiyerarşi: istisnalar (raporsuz sınıf + aidat kartları) ÜSTE, yoklama şeridi +
  envanter Stat'ları ALTA; iskelet gerçek yerleşime.
- Elle kart süpürmesi (13 dosya listesi keşif raporunda; messages rounded-3xl override dahil).
- Satır-içi primary → secondary: lottery/draw, izin-listesi, evrak-matrisi (+ evrak-ozet/saglik
  "Yazdır" ikilisi tek primary'ye).
- Satır eylemleri sm→md süpürmesi (keşifteki tablo-bağlamı listesi ~20 dosya).
- Sağlık/evrak ızgaraları Stat'a (`action` yuvası); evrak %-ilerleme kartı için yerinde karar
  (Stat'a sığmıyorsa ızgara dışına).
- Badge `danger` AA borcu: `bg-semantic-danger/10` → `bg-semantic-danger-bg` (badge.tsx:14) +
  kontrast kapısı; 4 üretim kopyası (toast/evrak-matrisi/sofor-detay/bulten-foto) değerlendirilir.

## Tur 3 · Öğretmen
- Dashboard'a büyük "Yoklama al" eylem kartı (karar md.2; Yön 3 dili; /attendance'a gider).
- Portal ekran rötuşları: satır eylemleri, boşluk ritmi, gelisim-sekmesi sm'leri.
- Varsayılan sekme DEĞİŞMEZ.

## Tur 4 · Veli
- Patika şeridi İLK gerçek bağlama: portal tepesine "bugün" özeti (AdimPatikasi; path-info
  değerlendirilir — bilgi/veli yüzeyi rolü).
- Kart sırası: iki "Yakında" kartı EN ALTA; Mesajlar/Aidat üste (sol kolonun telefondaki önceliği).
- Veli portal başlığı (kalan tek menü↔H1 çifti) — banner H1'i ile çözümü Opus değerlendirir.
- Veli iskeleti DOKUNULMAZ (tek doğru emsal).

## Ortak kurallar (her tur)
- İmza bileşenleri YALNIZ lazy rotalardan import (AppShell/layout YASAK — K4-C disiplini).
- space-y kalıntıları dokunulan dosyada gap'e çevrilir; dokunulmayana süpürme YOK.
- Her tur: build+lint+vitest+check:bundle (taban 218.46; DUR eşiği +1.00 KB) + Playwright
  görüntüleri kullanıcıya + Opus incelemesi.
- İş mantığı/veri akışı DEĞİŞMEZ (tek istisna karar md.2 eylem kartı — yeni sorgu içermez).
- Davranış-eşitliği: mevcut testler kırmızı olamaz; sınıf-iddiası güncellemeleri gerekçeli.

## Yapma
- Yapısal beş iş YOK (karar md.3). DataTable'a geçiş YOK — elle tablolar yalnız Card sarmalayıcı
  + hücre sınıfı düzeyinde iyileşir. Sekme davranışı/URL YOK. Yeni SQL/view YOK. Yeni paket YOK.
