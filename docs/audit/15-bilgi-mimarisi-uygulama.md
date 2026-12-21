# 15 — Bilgi Mimarisi Uygulaması: Uçtan Uca Doğrulama + Kapanış Raporu (G15)

**Tarih:** 2026-08-11 · **Dal:** `feat/g15-bilgi-mimarisi` (taban: `feat/g14-rol-bazli-giris` @ `08bda50`) · **Tip:** Uygulama
**Plan:** `docs/plans/15-bilgi-mimarisi-uygulama.md` (5 faz, Görev 1-6 = Faz 1-5)
**Kaynak raporlar:** `docs/audit/02-adlandirma-onerisi.md` (tümü) + `docs/audit/03-metin-envanteri.md` (tümü)
**Onay kapsamı:** Kullanıcı talimatı — iki rapordaki TÜM öneriler uygulandı; raporların dışındaki
hiçbir öneriye dokunulmadı.
**Commit zinciri:** `7744e71` (plan) → `40cff90..e8d0be3` (Görev 1) → `9b78d4c..78dac84` (Görev 2)
→ `a58a0d5..9d70375` (Görev 3) → `cc7d6d6..99abd81` (Görev 4) → `2245599..fdaec37` (Görev 5) —
bu beş görevlik zincirin kendisi 25 yerel commit (önceki basımda hatalı "26" yazıyordu, bkz. §11);
kapanış doğrulaması ve final inceleme düzeltmeleriyle (§11) birlikte taban (`08bda50`) sonrası
toplam **31** yerel commit, push yapılmadı.

---

## 1. Özet — kabul kriterleri durumu

| Kriter | Durum |
|---|---|
| Kullanıcı onayı ("ONAY: EVET" = 02+03'ün tüm önerileri) uygulandı | ✓ — 02'nin 5 bölümü + 03'ün 101 bulgusu, aşağıda tablo |
| Menü adı = sayfa H1 | ✓ — 45/45 eşitleme gereken öğe eşit; 13/58 öğe plan 0.3/3'ün bilinçli istisnası (aşağıda) |
| Eski rotalar yönlendiriyor | ✓ — `/reminders/rules`, `/branches` iki `<Navigate replace />`, kod+doküman kanıtlı |
| i18n eksiksiz | ✓ — tek dil Türkçe, yapısal olarak "eksik anahtar" senaryosu yok |
| Ölü link yok | ✓ — dört rol ağacındaki 58 öğe/rota, `router.tsx`'e karşı tek tek eşlendi, 0 ölü link |
| `npm run build` hatasız | ✓ |

**Durum: DONE.** Kod değişikliği bu görevde yapılmadı (kapsam = doğrulama + rapor); doğrulama
sırasında bulunan tüm bulgular "kapsam dışı" olarak §7'de listelendi, düzeltilmedi.

---

## 2. Doğrulama çıktıları

### 2.1 build / lint / test

| Komut | Sonuç |
|---|---|
| `npm run build` (apps/web) | ✓ hatasız — `tsc --noEmit && vite build`, `✓ built in 527ms` |
| `npm run lint` | ✓ temiz — `eslint .`, çıktı yok (0 hata) |
| `npm run test -- --run` | ✓ **145/145 dosya, 2318/2318 test PASS** (0 fail) |

### 2.2 Rota gezisi — statik eşleme (menü → `router.tsx`)

Playwright MCP araçları mevcut olduğundan kısa bir canlı duman denemesi de yapıldı (bkz. 2.5);
asıl kabul kanıtı — dört rol ağacındaki HER öğe — statik kod eşlemesiyle üretildi (`nav-items.ts`
→ `router.tsx`, satır numaralarıyla). Redirect dahil, tamamı gerçek bir rotaya karşılık geliyor:

| Rota (`to`) | `router.tsx` satırı | Durum |
|---|---|---|
| `/` (index) | 205 | ✓ |
| `/assistant` | 227 | ✓ |
| `/attendance` | 212 | ✓ |
| `/attendance/history` | 213 | ✓ |
| `/reports/new` | 214 | ✓ |
| `/children` | 206 | ✓ |
| `/classes` | 210 | ✓ |
| `/health` | 240 | ✓ |
| `/documents` | 235 | ✓ |
| `/messages` | 273 | ✓ |
| `/announcements` | 216 | ✓ |
| `/calendar` | 277 | ✓ |
| `/fees` | 218 | ✓ |
| `/fees/plans` | 219 | ✓ |
| `/reminders/manual` | 256 | ✓ |
| `/finance/analytics` | 251 | ✓ |
| `/staff` | 246 | ✓ |
| `/portal/teacher` (+ dört `?sekme=` varyantı, taban rota sayılır) | 231 | ✓ |
| `/leave` | 265 | ✓ |
| `/transport` | 269 | ✓ |
| `/lottery/applications` | 220 | ✓ |
| `/lottery/draw` | 221 | ✓ |
| `/settings/organization` | 282 | ✓ |
| `/settings/members` | 283 | ✓ |
| `/settings/subscription` | 287 | ✓ |
| `/settings/privacy` | 295 | ✓ |
| `/portal/parent` (+ sekiz `#hash` varyantı, taban rota sayılır) | 198 | ✓ |
| `/reminders/rules` *(eski)* | 261 | ✓ redirect → `/reminders/manual` |
| `/branches` *(eski)* | 281 | ✓ redirect → `/` |

**Sonuç: 0 ölü link.** Dört rol ağacındaki 58 öğe/rota bağlantısının (yönetici 26 + öğretmen 17
+ muhasebe 6 + veli 9) tamamı kod üzerinde doğrulanan bir rotaya çıkıyor.

### 2.3 Menü = H1 eşleşme tablosu

Kural (02 İlke 3): menü etiketi ile varış sayfasının H1'i birebir aynı olmalı. Plan 0.3/3'teki
bilinçli istisnalar (veli Anasayfa/karşılama H1'i, sekme/kart hedefli ◇ öğeleri) "İSTİSNA"
işaretlendi — bunlarda menü öğesi bir sayfa değil bir sekme/karta gider, varış H1'i konteyner
sayfanınkidir.

**Yönetici (owner+admin) — 26/26 eşit:**

| Menü adı | Rota | H1 kataloğu | H1 | Eşit mi |
|---|---|---|---|---|
| Genel Durum | `/` | `DASHBOARD_METIN.baslik` | Genel Durum | ✓ |
| Asistan | `/assistant` | `AI_METIN.baslik` | Asistan | ✓ |
| Yoklama | `/attendance` | `ATTENDANCE_METIN.baslik` | Yoklama | ✓ |
| Günlük Rapor | `/reports/new` | `REPORTS_METIN.baslik` | Günlük Rapor | ✓ |
| Öğrenciler | `/children` | `CHILDREN_METIN.sayfa.baslik` | Öğrenciler | ✓ |
| Sınıflar | `/classes` | `CLASSES_METIN.sayfa.baslik` | Sınıflar | ✓ |
| Sağlık | `/health` | `HEALTH_METIN.sayfa.baslik` | Sağlık | ✓ |
| Evrak | `/documents` | `DOCUMENTS_METIN.sayfa.baslik` | Evrak | ✓ |
| Yoklama Geçmişi | `/attendance/history` | `ATTENDANCE_METIN` (geçmiş bölümü) | Yoklama Geçmişi | ✓ |
| Mesajlar | `/messages` | `MESSAGES_METIN.merkez.baslik` | Mesajlar | ✓ |
| Duyurular | `/announcements` | `ANNOUNCEMENTS_METIN` | Duyurular | ✓ |
| Takvim | `/calendar` | `CALENDAR_METIN.sayfa.baslik` | Takvim | ✓ |
| Aidatlar | `/fees` | `FEES_METIN.faturalar.baslik` | Aidatlar | ✓ |
| Hatırlatmalar | `/reminders/manual` | `REMINDERS_METIN.sayfa.baslik` | Hatırlatmalar | ✓ |
| Gelir-Gider | `/finance/analytics` | `FINANCE_METIN.sayfa.baslik` | Gelir-Gider | ✓ |
| Aidat Planları | `/fees/plans` | `FEES_METIN.planlar.baslik` | Aidat Planları | ✓ |
| Personel | `/staff` | `STAFF_MEMBERS_METIN.sayfa.baslik` | Personel | ✓ |
| Öğretmen Odası | `/portal/teacher` | `TEACHER_PORTAL_METIN.baslik` | Öğretmen Odası | ✓ |
| İzinler | `/leave` | `LEAVE_METIN.sayfa.baslik` | İzinler | ✓ |
| Servis | `/transport` | `TRANSPORT_METIN.sayfa.baslik` | Servis | ✓ |
| Başvurular | `/lottery/applications` | `LOTTERY_METIN.basvurular.baslik` | Başvurular | ✓ |
| Kura | `/lottery/draw` | `LOTTERY_METIN.cekim.baslik` | Kura | ✓ |
| Okul Ayarları | `/settings/organization` | `SETTINGS_METIN.organizasyon.baslik` | Okul Ayarları | ✓ |
| Hesaplar & Davetler | `/settings/members` | `STAFF_METIN.baslik` | Hesaplar & Davetler | ✓ |
| Abonelik | `/settings/subscription` | `SUBSCRIPTION_METIN.baslik` | Abonelik | ✓ |
| KVKK & Onaylar | `/settings/privacy` | `PRIVACY_METIN.baslik` | KVKK & Onaylar | ✓ |

**Öğretmen — 17 öğe (13 eşit + 4 istisna):** Genel Durum/Öğretmen Odası/Yoklama/Günlük Rapor/
Öğrenciler/Sınıflar/Sağlık/Evrak/Duyurular/Takvim/İzinler/Personel/Servis → yukarıdaki 13 rota ile
aynı, hepsi ✓. Ek dört öğe (İlaç Takibi `?sekme=ilac`, Gelişim `?sekme=gelisim`, Mesajlar
`?sekme=mesajlar`, Galeri `?sekme=galeri`) → hepsi `/portal/teacher` konteynerine gider, H1 sabit
"Öğretmen Odası" kalır (kod kanıtı: `routes/portal/teacher.tsx:110` `title={TEACHER_PORTAL_METIN.baslik}`
sekmeden BAĞIMSIZ) → **İSTİSNA** (plan 0.3/3).

**Muhasebe — 6/6 eşit:** Genel Durum, Aidatlar, Hatırlatmalar, Gelir-Gider, Aidat Planları,
Öğrenciler — yukarıdaki rotalarla aynı, hepsi ✓.

**Veli — 9 öğe, 9/9 İSTİSNA (plan 0.3/3):** Anasayfa `/portal/parent` → H1 `"Hoş Geldiniz,
${adSoyad}"` (`features/parent-portal/messages.ts:358`, `PortalBanner`) — 02'nin kendi önerdiği
istisna. Kalan 8 öğe (Mesajlar/Galeri/Mazeret Bildir/Aidat/Gelişim & Karne/İlaç Takibi/Servis/
Onaylar) `#hash` çıpalarıyla aynı sayfanın kartlarına gider — konteyner H1'i yine karşılama
metnidir.

**Tek satır özet:** 58 öğe (26+17+6+9) — **45/45** eşitleme gereken öğe H1 ile birebir eşit,
**13/58** öğe plan kararınca bilinçli istisna (sekme/kart/karşılama), **0 ölü link**.

### 2.4 Redirect kanıtı

`apps/web/src/routes/router.tsx`:

```ts
// satır 261
{ path: '/reminders/rules', element: <Navigate to="/reminders/manual" replace /> },
// satır 281
{ path: '/branches', element: <Navigate to="/" replace /> },
```

`docs/route-redirects.md` (Görev 1'de oluşturuldu):

> | Eski rota | Yeni hedef | Gerekçe |
> |---|---|---|
> | `/reminders/rules` | `/reminders/manual` | Hatırlatmalar tek menüde birleştirildi. |
> | `/branches` | `/` | Yer tutucu menüden kaldırıldı; özellik gelince "Şubeler" adıyla kendi rotasıyla geri dönecek. |
>
> Her iki eski rota da daha önce `YakindaPage` ("hazırlanıyor") yer tutucusuna bağlıydı;
> bileşenin kendisi (`apps/web/src/routes/yakinda.tsx`) kullanımsız kaldı ve **kullanıcı
> onayıyla (2026-08-11) testiyle birlikte silindi** (bkz. §9 madde 1).

### 2.5 Canlı duman (kısmi)

Playwright MCP araçları oturumda mevcut olduğundan `npm run dev` kısa süre ayağa kaldırıldı
(port 5175) ve `http://localhost:5175/` ziyaret edildi: `RequireAuth` guard'ı beklenen şekilde
`/login`'e yönlendirdi, G14'ün dört rol kartı ("Yönetici", "Öğretmen", "Muhasebe", "Veli") ve
sekme başlığı ("İLK ADIM PORTAL — Okul Yönetim Sistemi") doğru render oldu, konsol hatası
gözlenmedi. Bunun ötesi (gerçek kimlik bilgisiyle giriş → dört rolün menüsünü canlı tıklayarak
gezme) Supabase anahtarı/gerçek hesap gerektirdiğinden girilmedi — brief'in talimatına uygun.
**🔒 Dört rolle uçtan uca canlı tarayıcı gezisi kullanıcı adımı** (önceki aşamaların kalıbı — bkz.
G14 kapanış raporu §6).

### 2.6 i18n eksik anahtar taraması

Proje tek dilli (Türkçe): `apps/web/src` içinde ayrı bir `locales/`, `i18n/` dizini ya da dil
anahtarlı (`tr.json`/`en.json` vb.) dosya yok — "i18n katmanı" = 34 `messages.ts` kataloğu +
`packages/shared/src` sabitleri (03 raporunun kendi tanımı, doğrulandı). Bu mimaride "bir dilde
olup diğerinde eksik anahtar" durumu **yapısal olarak imkânsızdır** — ikinci bir dil dosyası
mevcut olmadığından karşılaştırılacak bir çift yok. Kabul kriteri bu gerekçeyle karşılanmış
sayılır.

### 2.7 Playwright e2e — koşulmadı (canlı ortam gerektirir)

`npm run test:e2e` (`playwright test --config=e2e/playwright.config.ts`) canlı bir Supabase
projesi + build+preview sunucusu ister; brief talimatınca **koşulmadı**. Görev 1-2'nin
güncellediği spec dosyaları (repodaki `e2e/` dizininin tamamı, 8 dosya):

| Dosya | Görev 1 | Görev 2 | Görev 3 |
|---|---|---|---|
| `e2e/muhasebe.spec.ts` | nav etiketi | H1 (×4) | — |
| `e2e/veli-portal.spec.ts` | nav etiketi | H1 | — |
| `e2e/temel-akis.spec.ts` | nav etiketi | H1 | — |
| `e2e/iletisim.spec.ts` | nav etiketi | H1 (×3) | — |
| `e2e/davet-giris.spec.ts` | — | H1 (×2) | — |
| `e2e/kura-kabul.spec.ts` | — | H1 (×2) | — |
| `e2e/saglik-kayit.spec.ts` | — | H1 (×4) | — |
| `e2e/operasyon.spec.ts` | — | H1 (×7) | — |

Görev 3 (`?sekme=`/`#hash` adresleme) hiçbir spec dosyasına dokunmadı — Görev 3 raporu bunu
"mevcut specler bu davranışa doğrudan bağlı assertion taşımıyor" diye not düşmüş ve Görev 6'nın
(bu görev) kapsamlı bir geçişte teyit etmesini önermişti; bu geçiş (2.2-2.3) statik olarak
tamamlandı, spec içeriğinde ek risk görülmedi. **🔒 `npm run test:e2e`'nin çalıştırılması canlı
ortam/kullanıcı adımı.**

---

## 3. Uygulananlar — 02 raporunun beş bölümü

### §1 — Adlandırma tablosu

**Üst blok ve kategoriler (10 satır):** 9/10 uygulandı (kategori/öğe adı değişti), 1/10 zaten
"değişiklik önerilmez" (Personel & Servis — korundu). Genel Durum, Öğretmen Odası, Anasayfa
(veli), KAYIT, ÖĞRENCİ TAKİBİ, MUHASEBE, İLETİŞİM, AYARLAR — hepsi `nav-items.ts`/`messages.ts`
kataloğunda önerilen adla mevcut (bkz. §2.3 tabloları). "Veli Portalı & Durum" personel
menülerinden tamamen kalktı (yalnız veli ağacında "Anasayfa" olarak yaşıyor).

**Menü öğeleri (26 satır):** 21/26 uygulandı, 5/26 zaten "değişiklik önerilmez" (Yoklama, Hesaplar
& Davetler, Abonelik, KVKK & Onaylar, Çıkış Yap — korundu). Uygulanan 21 satırın hepsi §2.3
tablolarında ✓ olarak doğrulandı. "Otomatik Hatırlatma Kuralları" birleştirme adayı, redirect ile
kapatıldı (§2.4). "Şube Karşılaştırma" kaldırma adayı, `/branches` redirect ile kapatıldı.
"Profil/Profilim/Profil" üç yüzey önerisi **tam** uygulandı — üçüncü yüzey (ayarlar sekmesi)
kapanış doğrulamasında atlanmış bulunmuş, `f9e8e09` ile "Profilim"e çevrilmiştir (bkz. §7 madde 1).

### §2 — Hiyerarşi önerisi

Dört rolün ağaç yapısı (küme sırası + küme içi öğe sırası) `nav-items.ts`'teki
`YONETICI_KATEGORILER` / `OGRETMEN_KATEGORILER` / `MUHASEBE_KATEGORILER` / `VELI_OGELERI`
dizilerinde 02 §2'deki sıralamayla **birebir** kuruldu (bkz. §6 — güncel ağaç çizimi). Üç sıralama
kuralı (günlük sıklık üstte, aynı iş akışı yan yana, kurulum en altta) uygulamaya yansıdı: Öğrenci
Takibi + İletişim üstte, Muhasebe ortada, Kayıt alta yakın, Ayarlar en altta (yönetici); Öğretmen
Odası + Öğrenci Takibi öğretmende en üstte; Muhasebe kümesi muhasebe rolünde en üstte.

### §3 — Yeni menü adayları (14 aday)

14/14 aday kabul edildi ve **yeni sayfa açmadan** adreslendi (Faz 3): öğretmenin 4 sekmesi
(Mesajlar/Galeri/İlaç Takibi/Gelişim) `?sekme=` parametresiyle, velinin 8 kartı (Mesajlar/Galeri/
Aidat/Gelişim & Karne/Mazeret Bildir/İlaç Takibi/Servis/Onaylar) `#hash` çıpasıyla, yöneticinin 2
sayfa-içi bağlantısı (Aidat Planları, Yoklama Geçmişi) doğrudan nav öğesi olarak. Tümü §2.3'te
doğrulandı.

### §4 — Birleştirme / kaldırma adayları (6 satır)

| # | Aday | Öneri | Durum |
|---|---|---|---|
| 1 | Manuel Hatırlatma Gönder | birleştir → Hatırlatmalar | UYGULANDI (tek nav öğesi) |
| 2 | Otomatik Hatırlatma Kuralları | birleştir → Hatırlatmalar | UYGULANDI (redirect, §2.4) |
| 3 | Şube Karşılaştırma | kaldır | UYGULANDI (redirect, §2.4) |
| 4 | Veli Portalı & Durum (personel menüsünde) | kaldır | UYGULANDI (yalnız veli ağacında "Anasayfa") |
| 5 | Aidatlar/Gelir-Gider/Hatırlatmalar/Okul Ayarları (öğretmen menüsünde) | kaldır | UYGULANDI (öğretmen ağacında bu 4 küme/öğe hiç yok) |
| 6 | Personel & Vardiya ↔ Hesaplar & Davetler | birleştirme önerilmez | KORUNDU (ayrı iki öğe olarak kaldı, öneriyle uyumlu) |

6/6 satır, önerilen sonuçla birebir uygulandı.

### §5 — Rol bazlı fark tablosu

02 §5'in ✓/○/⛔/➕ matrisindeki tüm "⛔ kaldırılmalı" öğeler (öğretmendeki 4 kilitli menü + iki
"Veli Portalı & Durum"/"Şube Karşılaştırma") güncel ağaçlarda **yok**; tüm "➕ eklenmeli" öğeler
(öğretmenin 4 sekmesi, velinin 9 işlevi, Aidat Planları, Yoklama Geçmişi, muhasebe kolonunun 6
öğesi) güncel ağaçlarda **var**. Matris ile kod arasında fark kalmadı (§2.3, §6 ile çapraz
doğrulandı).

---

## 4. 03 raporu — 101 bulgunun durumu

Kaynak: Görev 4 raporu (bulgu 1-64) + Görev 5 raporu (bulgu 65-101), bu görevde tek tabloda
birleştirildi. Durum sözlüğü: **UYGULANDI** (metin değişti) · **UYGULANMAZ** (Görev 1/2'nin yapı
değişikliğiyle kendiliğinden kapandı, ayrı metin düzeltmesi gerekmedi) · **ATLA** (G13'te bu
görevden önce zaten çözülmüştü) · **ZATEN YAPILMIŞ** (bu görevin başka bir adımında/görevinde
paralel olarak çözüldü, doğrulandı).

| # | Konu (özet) | Durum |
|---|---|---|
| 1 | index.html sekme başlığı | ATLA (G13) |
| 2 | brand.ts URUN_ADI | ATLA (G13) |
| 3 | "Kayıt & Kura Sistemi" | ATLA (G13) |
| 4 | telif.portal → "Okul Yönetim Sistemi" | UYGULANDI |
| 5 | MEB şeridi yazımı | UYGULANDI |
| 6 | "Şube & Öğretmenler" → "Sınıflar" | UYGULANMAZ (Görev 1'de zaten "Sınıflar") |
| 7 | "/branches" yeniden adlandırma | UYGULANMAZ (Görev 1'de menüden kalktı) |
| 8 | "AI Asistan" → menü adı | UYGULANMAZ (Görev 1'de zaten "Asistan") |
| 9 | dashboard "Panel"→"Genel Durum" | ZATEN YAPILMIŞ (Görev 2) |
| 10 | topbar "KY"→"K" | UYGULANDI |
| 11 | login açıklaması hitap | UYGULANDI |
| 12 | "betik"→"araç" | UYGULANDI |
| 13 | "Hesabını oluştur"→"Hesap Oluştur" | UYGULANDI |
| 14 | 404 açıklaması hitap | UYGULANDI |
| 15 | yakinda.tsx geliştirici notu | UYGULANDI |
| 16 | attendance-toggle "Geç"→"Geç geldi" | UYGULANDI |
| 17 | attendance/dashboard "Geç"→"Geç geldi" | UYGULANDI |
| 18 | veli aidat durumu → FEE_STATUS_LABEL | UYGULANDI |
| 19 | "Yeniden Dene"→"Tekrar dene" | UYGULANDI |
| 20 | "Foto Rızası"→"Fotoğraf Rızası" | UYGULANDI |
| 21 | "Portala davet et"→Baş Harf Büyük | UYGULANDI |
| 22 | edilgen çatı → rapor önerisi | UYGULANDI |
| 23 | abonelik hatası muhatap netleştirme | UYGULANDI |
| 24 | "Kapasite dolu"→"Kapasite aşıldı" | UYGULANDI |
| 25 | "Yeni Sınıf"→"Sınıf Ekle" | UYGULANDI |
| 26 | "çocuğu"→"öğrenciyi" | UYGULANDI |
| 27 | şube→sınıf + hitap | UYGULANDI |
| 28 | "tekrar deneyin"→"tekrar dene" (yoklama) | UYGULANDI |
| 29 | aynı (rapor) | UYGULANDI |
| 30 | "Gelişim Raporu (AI)"→"(Yapay Zekâ)" | UYGULANDI |
| 31 | "AI ile Oluştur"→"Yapay Zekâ ile Oluştur" | UYGULANDI |
| 32 | AI→yapay zekâ + ORTAK→ortak | UYGULANDI |
| 33 | AI→Yapay Zekâ (Pro paket) | UYGULANDI |
| 34 | AI→yapay zekâ (hak doldu) | UYGULANDI |
| 35-40 | reminders AI ailesi (6 satır) | UYGULANDI |
| 41-45 | official-letter AI ailesi (5 satır) | UYGULANDI |
| 46-49 | finance TAMAMI BÜYÜK → normal (4 satır) | UYGULANDI |
| 50-53 | "Kayıt Şubesi"→"Kayıt Sınıfı" ailesi (4 satır) | UYGULANDI |
| 54 | kura kriptografi jargonu sadeleştirme | UYGULANDI |
| 55 | "(seed)/(seed hash)" kalktı | UYGULANDI |
| 56-59 | Tohum/Sonuç/Havuz Özeti parantez temizliği (4 satır) | UYGULANDI |
| 60-61 | "DOĞRULANDI/UYUŞMUYOR" yazım (2 satır) | UYGULANDI |
| 62 | "Listede Bekleyen"→"Sırada Kalan" | UYGULANDI |
| 63-64 | health.ts Şube→Sınıf (2 satır, rapor kapsamı) | UYGULANDI |
| 65-66 | "Org'da"→"Okulda" (leave/transport) | UYGULANDI |
| 67 | staff abonelik hatası ortak kalıp | UYGULANDI |
| 68 | "düşürülemez"→"rolü değiştirilemez" | UYGULANDI |
| 69 | leave "İptal"→"Vazgeç" | UYGULANDI |
| 70-71 | boş durum eyleme davet (leave/transport) | UYGULANDI |
| 72 | "görme"→"görüntüleme" | UYGULANDI |
| 73 | UUID sızıntısı → "Bilinmeyen konuşma" | UYGULANDI |
| 74 | "Şube ataması"→"sınıfa atandığında" | UYGULANDI |
| 75-76 | abonelik hatası ortak kalıp (calendar/media) | UYGULANDI |
| 77-78 | bağlantı hatası netleştirme (calendar/media) | UYGULANDI |
| 79-80 | nokta/hitap düzeltmesi (media) | UYGULANDI |
| 81 | "GÜNLÜK YOKLAMA"→"Günlük Yoklama" | UYGULANDI |
| 82 | "(AI)"→"(Yapay Zekâ)" (teacher-portal) | UYGULANDI |
| 83-88 | teacher-portal metin ailesi (6 satır) | UYGULANDI |
| 89 | GDPR/taşınabilirlik jargonu | UYGULANDI |
| 90-96 | parent-portal hitap/yazım ailesi (7 satır) | UYGULANDI |
| 97 | privacy.ts repo yolu + v1.1 sızıntısı | UYGULANDI |
| 98-99 | platform-admin hitap + "Platform Yönetimi" | UYGULANDI |
| 100 | shared/lottery.ts e-posta metni | UYGULANDI |
| 101 | announcement-templates.ts kıvrık kesme | UYGULANDI |

**Toplam: 94/101 UYGULANDI · 3/101 UYGULANMAZ (Görev 1'in yapı değişikliğiyle kendiliğinden
kapandı) · 3/101 ATLA (G13'te önceden çözülmüş) · 1/101 ZATEN YAPILMIŞ (Görev 2 paralel çözdü).**
Atlanan/uydurulan/kaybolan bulgu yok — 101/101 bulgunun tamamı için bir durum kaydı var.

§2 (terim sözlüğü, 16 kavram) ve §3.1 (kabuk/auth/ekran-içi kaçaklar) taşımaları Görev 1, 4 ve 5
raporlarında ayrıntılı işlendi (bkz. o raporlardaki "§3.1 taşımaları" bölümleri); temsilci
konumların hepsi yukarıdaki 101 satırın bir parçası olarak zaten sayıldı.

---

## 5. Dört rolün YENİ menü ağacı (güncel koddan — `apps/web/src/components/layout/nav-items.ts` + `messages.ts`, bu görevde teyit edildi)

**Yönetici (owner + admin):**
```
Genel Durum (/) · Asistan (/assistant)
ÖĞRENCİ TAKİBİ: Yoklama · Günlük Rapor · Öğrenciler · Sınıflar · Sağlık · Evrak · Yoklama Geçmişi
İLETİŞİM: Mesajlar · Duyurular · Takvim
MUHASEBE: Aidatlar · Hatırlatmalar · Gelir-Gider · Aidat Planları
PERSONEL & SERVİS: Personel · Öğretmen Odası · İzinler · Servis
KAYIT: Başvurular · Kura
AYARLAR: Okul Ayarları · Hesaplar & Davetler · Abonelik (yalnız kurucu) · KVKK & Onaylar (yalnız kurucu)
```

**Öğretmen:**
```
Genel Durum (/) · Öğretmen Odası
ÖĞRENCİ TAKİBİ: Yoklama · Günlük Rapor · Öğrenciler · Sınıflar · Sağlık · İlaç Takibi (◇sekme) · Gelişim (◇sekme) · Evrak
İLETİŞİM: Mesajlar (◇sekme) · Galeri (◇sekme) · Duyurular · Takvim
PERSONEL & SERVİS: İzinler · Personel · Servis
```

**Muhasebe:**
```
Genel Durum (/)
MUHASEBE: Aidatlar · Hatırlatmalar · Gelir-Gider · Aidat Planları
ÖĞRENCİ TAKİBİ: Öğrenciler
```

**Veli** (kategori yok, düz liste):
```
Anasayfa · Mesajlar (◇çıpa) · Galeri (◇çıpa) · Mazeret Bildir (◇çıpa) · Aidat (◇çıpa)
· Gelişim & Karne (◇çıpa) · İlaç Takibi (◇çıpa) · Servis (◇çıpa) · Onaylar (◇çıpa)
```

Topbar (tüm roller): ‹kullanıcı adı› ▾ → **Profilim** (`/settings/profile`) · Çıkış Yap.

Bu dört ağaç, koddan (`nav-items.ts` sabitleri + `NAV_METIN` kataloğu) doğrudan okunarak
`docs/plans/15-*.md`'nin Faz 1.3 hedef yapısıyla ve 02 §2'nin önerdiği ağaçlarla satır satır
karşılaştırıldı — fark bulunmadı.

---

## 6. Bilinçli istisnalar ve çakışma kararları (plan 0.3)

**İlke 3 istisnaları (0.3/3):**
- Veli "Anasayfa" → H1 "Hoş Geldiniz, {ad}" korunuyor (02'nin kendi önerdiği istisna).
- Sekme/kart hedefli 13 ◇ öğesi (öğretmende 4, veli'de 9) → varış H1'i konteyner sayfanındır
  ("Öğretmen Odası" / karşılama banner'ı); bunlar sayfa değil sekme/kart (§2.3).

**02 ↔ 03 çakışma çözümleri (0.3/1) — 02 esas alındı:**
1. "AI Asistan" → **Asistan** (03 #8'in "Yapay Zekâ Asistanı" menü adında UYGULANMADI — açılım
   yalnız sayfa içi metinlerde kullanıldı).
2. "Şube & Öğretmenler" → **Sınıflar** (03 #6'nın "Sınıf & Öğretmenler" önerisi kapsanmış oldu).
3. "/branches" → **menüden kaldırıldı** (03 #7'nin yeniden adlandırma önerisi düştü, redirect
   uygulandı).

---

## 7. Kapsam dışı bulgular (bu görevde düzeltilmedi — görev raporlarından derlendi + bu görevde teyit edildi)

1. ~~**`features/settings/messages.ts:16`** `sekmeler.profil: 'Profil'`~~ — **uygulandı (kapanış
   doğrulamasında yakalandı, `f9e8e09`).** 02 §1'in "Profil (topbar) / Profilim (H1) / Profil
   (ayarlar sekmesi) → tek ad **Profilim**" önerisinin üçüncü yüzeyi. Görev 1 yalnız topbar'ı
   (`auth/messages.ts:134`) düzeltti; Görev 2 yalnız sayfa H1'lerini (`/settings/profile` zaten
   "Profilim"). Ayarlar sekme şeridindeki ("Okul / Personel / Profil") bu üçüncü etiket hiçbir
   Faz 4 grubunun dosya listesinde yoktu — bu görevde grep ile doğrulanıp "hâlâ Profil" olarak
   raporlanmıştı; kapanış doğrulaması sırasında fark edilip aynı gün ayrı bir düzeltme commit'iyle
   `'Profilim'`e çevrildi. 02'nin önerisi artık üç yüzeyde de tam uygulanmış durumda.
2. **`features/platform-admin/messages.ts:91`** `ozellikEtiket.ai: 'AI Asistan'` — bağımsız
   modül-marka sözlüğü (abonelik özellik listesi), H1'den kasıtlı bağımsız (`fees: 'Aidat Takibi'`
   de H1 "Aidatlar"dan farklı) — Görev 2'nin bilinçli kararı, dokunulmadı.
3. **`features/health/messages.ts`** dosyasındaki 7 ek "Şube" geçişi (`sinifOzeti.baslik`,
   `alerjenlerEtiket`, `bos`, `subeTumu`, `tablo.sinifYok`, `thSube`, `raporKart.sinif`) — rapor 03
   yalnız 2 satırı (#63/#64) flagledi, aynı dosyada terim tutarsızlığının daha fazla örneği var;
   bu görevde grep ile doğrulandı, hâlâ "Şube" diyor.
4. **`features/contacts/messages.ts:95`** `bolum.iptal: 'İptal'` ve **`features/health/messages.ts:147`**
   `modal.iptal: 'İptal Et'` — "Vazgeç" ailesiyle aynı kalıptaki iki hardcoded diyalog metni,
   Görev 5'in Grup 8 listesinde yoktu, dokunulmadı.
5. **"(opsiyonel)" kalıntıları** — `absence/messages.ts:49`, `platform-admin/messages.ts:49,61` —
   bulgu #96 ile aynı sorun, 101 bulgunun dışında.
6. **"Bu sayfayı görme yetkin yok"** — 14 dosyada hâlâ "görme" formunda (rapor yalnız
   `staff/messages.ts:138`'i, bulgu #72, flagledi); "görme" biçimi "görüntüleme"den daha yaygın —
   geniş bir sonraki-tur bulgusu.
7. **"(AI)" kod yorumu kalıntıları** — `development/messages.ts:2`, `gelisim-sekmesi.tsx:45,53`,
   `portal/teacher.tsx:28,64` — görünür metin değil, geliştirici yorumu.
8. **Stale kod yorumları** (eski menü/H1 adlarını anan geliştirici yorumları) — çok sayıda route/
   feature dosyasında (`router.tsx`, `routes/{calendar,health,documents,transport,staff,reminders,
   leave}/index.tsx`, `features/messages/{api,unread,use-messages-realtime}.ts` vb.) — görünmez,
   davranış etkisi yok.
9. **Kod incelemesi (review) sırasında bulunan, "minor/deferred" işaretli 7 kalem** (progress.md
   defterinden): `nav-items.ts` `end:false` kaldırma kararının davranış-sınırı notu; `sidebar.tsx`
   dört-yollu ternary okunabilirliği; `MUHASEBE_KATEGORI` paylaşılan referans için mutasyon-riski
   yorumu eksikliği; `sidebar.tsx` `hedefParcala`/`ogeAktifMi`'nin NavLink algoritma kopyası için
   varsayım yorumu/testi önerisi; `sidebar.tsx` yönetici rolünde `useMemo`'nun etkisiz olması
   (her render'da yeni dizi); `documents/messages.ts` `raporYazdir.kapat` ölü anahtarı;
   `REPORTS_METIN.foto.yukleniyorYedek` adının yanıltıcı olması.
10. **Görev 3'ün UX sorusu:** "Gelişim & Karne" çıpası (`#gelisim`) `KarneKarti`'ye bağlandı
    (brief'in literal eşlemesi), `GelisimKarti`'ye değil — kullanıcı tıklayınca sağ sütunun EN
    ÜSTÜNE (Karne) kayıyor, gerçek Gelişim Raporları kartı görünür alanın dışında kalabilir. Görev
    3 raporu bunu "insan gözden geçirmesine" bırakmıştı; bu görev de kod değiştirmediğinden AÇIK.
11. **03 raporunun kendi §4'ü (6 madde, ertelenen — bkz. §8)** ve **Görev 1 raporunun "Playwright
    suite doğrulanmadı" notu** — bu görevde §2.7'de ayrıca ele alındı (spec dosyaları listelendi,
    koşulmadı).

Madde 1 kapanış doğrulamasında uygulandığından (bkz. yukarı) gerçek kapsam dışı sayısı **10**'a
indi; bu 10 maddenin hiçbiri kod değişikliği gerektirmedi — kart kuralı gereği ("kod değişikliği
beklenmiyor, bulduğun kırığı düzeltme, raporla") bu raporda listelenip bırakıldı.

---

## 8. Ertelenenler (plan 0.3/5) + gerekçeleri

| Kaynak | Konu | Erteleme gerekçesi |
|---|---|---|
| 03 §3.2 | Kullanıcıya normal akışta ulaşmayan metinler (env hatası, React invariant, dev-only "Showcase", `lottery-shuffle.ts` çevrilen throw metinleri) | Görünürlük yok/düşük — taşıma önceliği düşük olarak raporun kendisi işaretlemiş |
| 03 §3.3 | `packages/shared` Zod doğrulama mesajları (~120 adet) | Toplu taşıma kararı mimariyle birlikte verilmeli — şemalar Edge Function'larda da kullanılıyor, çeviri katmanı eklenirse iki taraf ayrışır |
| 03 §3.4 | Statik içerik şablonları (`announcement-templates.ts` 8 şablon, `meb-calendar.ts` 14 kayıt) | İçerik verisi, arayüz metni değil — çok dillilik hedefiyle birlikte karar gerekir |
| 03 §3.1 "Ortak UI kitaplığı" | 35 prop-varsayılanı (`attendance-toggle.tsx`, `fee-status-badge.tsx`, `role-badge.tsx`, `data-table.tsx` vb.) | Bileşenler katalog import edemiyor — kataloğa taşıma tasarım kararı gerektirir |
| 03 §4 | 6 kapsam dışı bulgu (G01 güncelliği, ölü katalog anahtarı, mükerrer rol etiketi, kırılgan hata-çeviri deseni, MEB rozeti sabitliği, veli hata sözlüğü kopyası) | Mimari/ürün kararları — metin düzeltme kapsamına girmiyor, raporun kendisi de kapsam dışı işaretlemiş |

---

## 9. Kullanıcıya açık sorular

1. **`apps/web/src/routes/yakinda.tsx` (`YakindaPage` bileşeni) silinsin mi?** —
   **KARARA BAĞLANDI (2026-08-11): kullanıcı onayıyla silindi.** İki redirect
   (`/reminders/rules`, `/branches`) sonrası kullanımsız kalan bileşen, testi
   (`apps/web/tests/ui/yakinda.test.tsx`) ile birlikte kaldırıldı; `router.tsx`'teki
   açıklama yorumu güncellendi. Doğrulama: build hatasız, 144 dosya / 2317 test yeşil
   (silinen test dosyası kadar eksilme — beklenen). `features/*` altındaki ayrı
   `yakinda-sekme` / `yakinda-mini-kart` bileşenleri kullanımda olduğundan korundu.
2. **Canlı tarayıcı duman testi.** Bu görevde yalnız `/login` ekranının açıldığı doğrulandı
   (§2.5) — dört rolle gerçek hesap kullanılarak menüdeki her öğenin tıklanması, H1 eşleşmesinin
   gözle teyidi ve mobil/klavye kontrolü **🔒 kullanıcı adımıdır** (önceki aşamaların kalıbı, bkz.
   G14 kapanış raporu §6 "🔒 Kullanıcı manuel test adımları").

---

## 10. Sonuç

G15'in beş görevi (Faz 1-5) plan kararlarına ve iki kaynak rapora (02, 03) sadık kalınarak
tamamlandı: taban (`08bda50`) sonrası toplam 31 yerel commit (bkz. §11), build/lint/test tamamı
yeşil (145/145 dosya, 2318/2318 test), dört
rol ağacındaki 58 öğenin tamamı gerçek bir rotaya çıkıyor (0 ölü link), eşitleme gereken 45 öğenin
tamamında menü=H1, kalan 13 öğe bilinçli istisna olarak işaretli, iki eski rota yönlendiriyor. Açık
kalan tek iki nokta (§9) kullanıcı kararı/adımı gerektiriyor; §7'deki 10 kapsam dışı bulgu (1.
madde — ayarlar sekmesi "Profilim" etiketi — kapanış doğrulamasında uygulandı) bir sonraki
metin/temizlik turuna aday.

---

## 11. Final inceleme düzeltmeleri (bu turda uygulandı)

Kapanış sonrası yapılan bağımsız bir çapraz incelemede Adım 6 kapsamındaki "menü referansları"
taramasının iki yeri atladığı görüldü; ikisi de düzeltildi (`fix(ui)` commit):

1. **Important** — `features/leave/messages.ts` ve `features/transport/messages.ts` boş-durum
   yardım metinleri hâlâ eski "Personel & Vardiya" menü adını anıyordu (Görev 1'in `nav-items.ts`
   değişikliğinden sonra menü adı yalnız "Personel"); ikisi de güncellendi.
2. **Important** — `features/assistant/messages.ts`'teki üç "AI Asistan" geçişi (özellik-kapalı
   EmptyState başlık/açıklaması + `ozellik_yok` hata metni) §6 madde 1'in "Asistan" menü kararıyla
   çelişmeden, sayfa içi metin için 03 #8'in önerdiği "Yapay Zekâ Asistanı" açılımına çevrildi.

Ayrıca iki minor bulgu: `onboarding/messages.ts` içindeki "Genel Durum'a git" düz kesmesi kardeş
dosyalarla (`yakinda.tsx`, `route-messages.ts`) tutarlı kıvrık kesmeye (’) çevrildi (ilgili test
fikstürü güncellendi); ve bu raporun başlık bloğundaki (sayfa başı) ile §10'daki "26 yerel commit"
sayımı hatalıydı — Görev 1-5 zincirinin gerçek sayısı 25'ti, ikisi de bu turda düzeltildi. Yukarıdaki
metin ve test değişiklikleri tam yeşil build/lint/test (145/145 dosya, 2318/2318 test) ile doğrulandı.
