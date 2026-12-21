# G11 — Etiket ve Terminoloji Düzeltmeleri (Kapanış Raporu)

- **Tarih:** 2026-08-10
- **Dal:** `feat/g11-etiketler`
- **Uygulama commit'i:** `cfeca0c` (Düzeltme 1)
- **Kart:** `docs/gorev-kartlari/G11-etiket-duzeltmeleri.md`

Kartın üç düzeltmesinden yalnız birincisi kod tabanında karşılık buldu ve uygulandı.
İkinci ve üçüncü düzeltmelerin dayandığı gözlemler mevcut uygulamada doğrulanamadı
(büyük olasılıkla 2026-08-04'te sökülen eski uygulamadan kalma tespitler); ikisi de
kullanıcı kararıyla değişiklik yapılmadan kapatıldı.

## Düzeltme 1 — Menü ve panel adları (UYGULANDI)

| Eski etiket | Yeni etiket | Dokunulan yerler |
|---|---|---|
| Başvurular & Bekleme | Başvurular & Ön Kayıt | `apps/web/src/components/layout/nav-items.ts:38`; `apps/web/tests/ui/sidebar.test.tsx`; `apps/web/tests/ui/layout.test.tsx` (7 yer) |
| Şube Karşılaştırma | Şube Yönetimi | `apps/web/src/components/layout/nav-items.ts:97`; `apps/web/src/routes/router.tsx:266` (/branches YakindaPage başlığı); `apps/web/tests/ui/sidebar.test.tsx` (2 yer) |

Toplam 4 dosya, 14 satır. Rota (`/lottery/applications`, `/branches`) ve veritabanı
değişmedi. Menü etiketi tek kaynaktan (nav-items.ts) geldiği için sayfa başlığı,
sekme ve mobil menü otomatik olarak yeni adı gösterir.

**Bilinçli kapsam dışı:** "Beklemede" kelimesi (aidat/izin/başvuru ekranlarındaki
`pending` durum rozetinin Türkçe etiketi) farklı bir sözcüktür ve karta konu
"bekleme listesi" anlamını taşımaz — dokunulmadı.

### Doğrulama

- `grep '\bBekleme\b' apps/web/src` → 0 sonuç (bağımsız "Bekleme" kalmadı)
- `grep 'Şube Karşılaştırma' apps/web` → 0 sonuç
- İlgili test dosyaları: 72/72 geçti (`vitest run tests/ui/sidebar.test.tsx tests/ui/layout.test.tsx`)
- `npm run build` (tsc + vite) hatasız; `npm run lint` temiz
- Rol görünürlüğü mevcut testlerle kanıtlı: izin-kapılı "Başvurular & Ön Kayıt"
  teacher/parent'ta görünmez, owner/admin'de görünür (sidebar/layout testleri)

## Düzeltme 2 — Sağ üstteki yönetici bilgi kutusu (KAPANDI, değişiklik yok)

Başvurular sayfasında (`apps/web/src/routes/lottery/applications.tsx`) sağ üst
köşede sistem yöneticisi bilgisi gösteren bir bölüm YOK; sayfanın sağ üstündeki
tek öğe koşullu "Yeni Başvuru" butonudur. Tarife en yakın öğe
`apps/web/src/components/layout/topbar.tsx:180-197`'deki hesap menüsüdür
(avatar + ad, açılınca Profil / Çıkış Yap); ancak bu:

- sayfaya özgü değil, AppShell üzerinden **tüm iç ekranlarda** görünen ortak kabuk parçası;
- yönetici bilgisi değil, oturum açan kullanıcının kendi hesap menüsü (rol adı gösterilmiyor);
- kaldırılması uygulama genelinde Profil ve Çıkış Yap erişimini yok eder.

**Kullanıcı kararı (2026-08-10): hiçbir şey kaldırılmadı.**

## Düzeltme 3 — Alt çizgili durum etiketleri (KAPANDI, "zaten sağlanıyor")

Karttaki `KURAYA_HAZIR` / `EVRAK_ONAYLANDI` değerleri kod tabanında hiç yok.
Tam tarama (packages/shared 32 dosya + supabase/migrations 76 dosya +
apps/web/src 282 dosya; ~30 enum/sabit kümesi) sonucu: üretim ekranlarında
etiket eşlemesi olmadan ham gösterilen TEK BİR enum değeri bulunamadı. Mevcut
konvansiyon kartın istediği çözümün kendisidir: her enum, feature başına
`messages.ts` içindeki `Record<Enum, string>` eşlemesiyle (ör. `ApplicationStatus`
→ `LOTTERY_METIN.basvurular.durum`, `FeeStatus` → `FEE_STATUS_LABEL`, roller →
`ROL_ADLARI`) cümle düzeni Türkçe etiketle gösteriliyor; filtre menüleri, rozetler
ve tablo hücreleri dahil.

Kenar notlar (bulgu değil):

- `/dev/showcase` geliştirici sayfası tone/size adlarını ("success", "sm")
  dokümantasyon amacıyla bilerek ham gösterir; son kullanıcıya açık değildir.
- Duyuru şablon kategorisi DB enum'u değil serbest Türkçe metin sütunudur —
  çevrilecek slug yok.
- Birkaç yerde `ETIKET[deger] ?? deger` savunmacı fallback'i var; `Record`
  eşlemeleri TS düzeyinde eksiksiz olduğundan bu dal pratikte tetiklenmez.
  İleride DB şema kayması olursa ham slug sızdırabilir — izlenecek not.

**Kullanıcı kararı (2026-08-10): değişiklik gereksiz, madde "zaten sağlanıyor"
olarak kapatıldı.** Yeni merkezi `src/lib/labels/` dosyası açılmadı — mevcut
messages.ts kalıbına paralel ikinci kaynak tutarsızlık riski yaratırdı.

## Kabul kriterleri durumu

- [x] "Bekleme" bağımsız kelime olarak arayüzde geçmiyor (grep kanıtı yukarıda;
      "Beklemede" pending etiketi bilinçli kapsam dışı)
- [x] "Şube Karşılaştırma" hiçbir yerde geçmiyor
- [x] Alt çizgili hiçbir etiket kullanıcıya görünmüyor (tarama kanıtı: zaten yoktu)
- [x] Veritabanı enum değerleri değişmedi (migration dosyası yok)
- [x] Etiketler koda gömülü değil (mevcut nav-items.ts / messages.ts tek-kaynak
      kalıbı korundu; yeni gömülü metin eklenmedi)
- [x] `npm run build` hatasız
- [x] Dört rolün ekran görünürlüğü test kanıtlı (owner/admin/teacher/parent
      sidebar/layout testleri geçti)
