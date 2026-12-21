# 28 · G28 Frontend Tasarım Uygulaması — Seri Kapanış Raporu

**Tarih:** 2026-08-18 · **Dal:** `feat/g28-tasarim-uygulama` (g27 `7d82afa` üstüne, **49 yerel commit**, uç `1616846`)
**Kaynak:** görev kartı `docs/gorev-kartlari/G28-tasarim-uygulama.md` · denetim `docs/audit/10-tasarim-denetimi.md`
**Planlar:** `docs/plans/28-token-katmani.md` · `28-adim2-bilesenler.md` · `28-adim3-duzen.md` · `28-adim4-ekranlar.md` · `28-adim5-durum.md`
**Süreç:** üç katmanlı orkestrasyon (Fable plan/rapor · Opus kart/inceleme · Sonnet kod); her adım kullanıcı-onaylı
planla açıldı, her Sonnet çıktısı Opus incelemesinden geçti, her tur kullanıcı onayıyla kapandı.

## 1 · Seçilen yön ve adımlar

**Yön (kullanıcı kararı):** KOMPOZİSYON — B "Patika" tüm ürünün token tabanı; A "Mühürlü Defter"in
mono-veri disiplini para/veri ekranlarında; C "Avuç"un dolu-blok dili yoklama yüzeyinde.

| Adım | İçerik | Commit aralığı |
|---|---|---|
| 1 + 1.5 | Token katmanı: 7 değer çam/süt/kum/bal + 8 yeni token (path-*/attendance-*) + tabular-mono + h1-h6 700 + cream/hover sıcak merdiven; İlkadım klon kararı bilinçli terk | `ffae854`…`9991002` |
| 2 | Temel bileşenler: odak/44px kalite tabanı + Stat action+mono + ROZET_BICIM + gölge çam + ÜÇ İMZA (adim-patikasi · muhur-rozet · dolu-blok AttendanceToggle h-12) | `af483ee`…`c51fd03` |
| 3 + K4-C | Düzen: çift-h1 kökü (sidebar h1→p + kırmızı-kanıtlı kapı) + kabuk 44px + §9.2 boşluk sözleşmesi + p-4 md:p-6 + showcase türetilmiş liste; **K4-C AppShell lazy: bundle 259.83→218.45 KB** | `b581253`…`77f1ff4` |
| 4 | Ekranlar, 4 rol turu: muhasebe (özet şeridi + damga + mono kolonlar) · yönetici (istisnalar-üste + 14 kart + ~30 buton + **Badge danger AA borcu kapandı** + damga konsolidasyonu) · öğretmen (YoklamaEylemKarti — tek primary) · veli (kart sırası + §9.4 md.11) | `b814d8f`…`ad8963c` |
| 5 | Durum denetimi + auth dalı (yeniden çerçeveli): auth h1 sözleşmesi (titleAs, 6+6 dal, kapı 14 iddia kırmızı-kanıtlı) + eylemsiz çıkmazlara çıkış + boş-durum eylem borcu (dar) + **sessiz hata görünür kılındı** + dar-alan hata kalıbı belgelendi + showcase 4-durum vitrini | `97c9edf`…`1616846` |

## 2 · Kapanış kapı değerleri

- vitest **197 dosya / 3568 test** yeşil (seri başı 193/3449 → +4 dosya/+119 test; kontrast kapıları, kaynak bekçileri, h1 sözleşmeleri dahil)
- bundle **218.47 KB / 260.00 KB** (boşluk 41.53 — seri başında 0.44 KB idi; K4-C graf etkisi −41.4)
- entry 11 dosya, K4-C'den beri sabit; imza bileşenleri yalnız lazy rotalarda (üçlü kanıtla doğrulandı)
- CSS 87.6 KB ham / 17.9 gzip · lint 0 · build 0
- Görsel kapılar: showcase üzerinden açık+koyu (Adım 2/3), #domain damga+danger (Tur 2), yoklama kartı
  (Tur 3), 4-durum vitrini (Adım 5) — görüntüler oturum scratchpad'inde

## 3 · Plan sapmaları (hepsi gerekçeli, Opus onaylı)

1. **"Geciken ₺" → adet** (Tur 1): `overdue_invoices` sayaç; tutar yeni SQL ister → G29.
2. **Patika bağlaması ertelendi** (Tur 4): veli sayfasının verisi durağan künye; yolculuk verisi yeni
   sorgu ister; sahte patika = dekor → G29 "veli yolculuk özeti".
3. **Stat action → "ızgara yalnız metrik taşır"** (Tur 2): araç çubukları ızgara dışına.
4. Tur 3 kart konumu ilk-çocuk (abonelik şeridi owner/admin-only — fiilen aynı DOM).
5. fees header butonu boş listede gizlendi (children/index emsali; çift-özdeş-buton önlendi).
6. Kart A 6-dal listesi eksikti → hata/ara dalları B0 ile kapatıldı (kapı 8→14).
7. `EmptyState.titleAs` guards eager zincirinde → entry +0.02 KB (semantik doğruluk için bilinçli takas).
8. Yoklama denetim hex'leri (present/late) beyaz-etiket AA için koyulaştırıldı (Adım 1).
9. tabular-mono "kullanılmadan üretilmez" öncülü yanlıştı (tanım=üretim) — belgelendi (Adım 2).

## 4 · 🔒 Canlı duman listesi (kullanıcı adımı)

**Genel:** giriş→kabuk ilk geçişte FullPageLoading süresi (K4-C; tek deneme yeter) · danger rozetlerinin
yeni `danger-bg` zemini tüm üründe ("renk değişmiş" hissi = beklenen) · dashboard yeni sırası 4 rolde.
**Muhasebe:** damganın tablo satırı hizası · 68px satır hissi (py-2 kararı buna bağlı) · özet şeridinin
filtreden bağımsızlığı.
**Yönetici:** sofor-listesi tek kart kenarı · Stat/araç ayrımı (sağlık+evrak).
**Öğretmen:** "18 / 24 işaretlendi" okunurluğu · lg buton oranı · istatistiklerin aşağı kayması.
**Veli:** ilk viewport'ta ölü kart kalmadığı · Aidat konumu · **KVKK karolarında md düğme taşması**
(sm-md kırılımında bak).
**Kabuk (Adım 3):** sidebar 360px dikey sığma (iki adımdır öğeler büyüdü — birikim) · mobil Sheet ·
hamburger h-11 · p-4/PageHeader çift boşluk hissi.
**Auth (Adım 5):** başlıkların yeni h1 hâli görsel fark yaratmadı mı · "Girişe dön" fallback'leri ·
"Öğrenci Ekle" düğmelerinin tek tıkta forma indiği.

## 5 · G29 aday havuzu

**Beş yapısal (kullanıcı kararı, G28 dışı):** tablo sistemi (DataTable yayılımı, 12 rota) · sekme dili
tekleştirme + URL · tarih biçimlendirme merkezileştirme (20+ dosya) · veli portalının menülere
bölünmesi (G02) · "süresi yaklaşan" metriği (SQL).

**Seri içinde doğanlar:**
1. Veli yolculuk özeti — parent-yüzü ilerleme sorgusu/view + AdimPatikasi bağlaması (sapma 2)
2. `path-info` kararı — bağla ya da §9.2 tanımını "gelecek için ayrıldı" yap (0 kullanımda)
3. Geciken ₺ — tutar toplamı view/kolonu (sapma 1)
4. `size-7` daire toggle dokunma hedefi ×2 (evrak-matrisi:406 + sofor-detay-dialog)
5. `evrak-ozet` `p-5` — §9.2 ölçek dışı
6. Satır dolgusu `py-3`→`py-2` kararı (68px satır; canlı duman sonrası, tüm tablolara birden)
7. Bütçe tavanı kalibrasyonu (218/260 → ör. 230; erken-uyarı geri gelir) — kullanıcı kararı
8. `development/messages.ts:24` "Öğrenci Bulunamadı" dil düzeltmesi (medication ikizi kapandı)
9. `finans-grafikler` testid-seçici çapası (kırılgan)
10. C-dar dışında kalan boş-durum noktaları (Adım 5 keşif listesi) + galeri-karti sınıfsız/boş ayrımı
11. "Öğrenci Ekle" benzeri etiket/hedef taraması (documents/health kapandı; başka var mı)
12. Showcase koyu-tema token sergisi 40/53 (Adım 1 devri, N1)

## 6 · Kabul kriterleri durumu (görev kartı)

- [x] Seçilen yönün paleti + tipografisi token katmanında (Adım 1)
- [x] Bileşenlerde sabit renk/boyut süpürmesi — design-guard yeşil; kalan ölçek-dışılar (p-5) G29 kayıtlı
- [x] Tüm bileşen durumları tanımlı + showcase'te (4-durum vitrini dahil)
- [x] Dört rolün ekranları güncellendi (Adım 4, rol-onaylı 4 tur)
- [~] Mobil 360px: bileşen/token katmanında tamam; canlı görsel tur 🔒 kullanıcıda
- [x] Klavye + odak: kanonik halka her odaklanabilir öğede (SekmeCubugu/DEV linki dahil)
- [x] İki temada aynı kalite — kontrast kapıları iki temada; koyu override disiplini korundu
- [x] Hiçbir işlev değişmedi — davranış testleri kırmızısız; tek geriye-uyumlu ekler (Stat action,
      EmptyState titleAs, fallback Link'ler) raporlu
- [x] npm run build hatasız (her commit'te)

## 7 · Süreç notları

49 commit'in tamamı yerel (push/PR kullanıcı kararına tabi — toplu push politikası). Opus inceleme
turları: her kart sonrası + nihai damgalar; iki kez "hollow kapı" sınıfı bulgu (h1 kapıları) kırmızı-kanıt
turlarıyla kapatıldı; bir kez Tur 1 kararı (damga doğrudan bağlama) Tur 2'de bilinçli revize edildi
(konsolidasyon). Görsel kapılar Supabase'siz showcase üzerinden alındı; oturum gerektiren ekranlar
canlı duman maddesi.
