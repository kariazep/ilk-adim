# Sürüm G95–G97 — deploy kullanıcı adımları (🔒)

> **Durum:** **CANLIDA 2026-09-29 16:56 (Europe/Istanbul).** dev→main PR #132 merge edildi (`5d970932`, merge commit;
> 38 commit, 1 migration `20260928100000`, 1 yeni Edge Function `help-center`). Ön kapı yeşil: push CI `36568154127`,
> PR CI `36568739966` (pgTAP 140 / 6 639), e2e `36571366159` (46/46). Yayın koşusu (`deploy`) bu birleştirmede
> BAŞLAMADI (§0); kullanıcı kararı "Yeniden tetikle" ile PR #133 (`ce38d51c`, merge commit; tek commit, yalnız bu belge)
> birleştirildi. Actions `deploy` `36578536450` **ilk denemede YEŞİL** (≈ 3 dk): 1 migration uygulandı, 25 Edge Function
> yüklendi (yeni `help-center`, 852 kB), Netlify canlı (`index-DFEweMU_.js`). Kimliksiz duman yeşil (§1). Oturumlu duman
> kullanıcıda (§2).

Sürümün içeriği: G95 (telefonda giriş ekranı), G96 (Yardım Merkezi + Gemma 4 modeli), G97 (G96 devirleri). Raporlar:
`docs/audit/95-mobil-giris-marka-paneli.md`, `docs/audit/96-yardim-merkezi.md`, `docs/audit/97-g96-devirleri.md`.

## §0 Yayın koşusunun başlamaması (2026-09-29)

| Olgu | Değer |
|---|---|
| PR #132 birleştirme anı | 2026-09-29 13:05:38 UTC (16:05 Europe/Istanbul) |
| `main` dalının ucu | `5d970932` (birleştirme yerinde; `dev` ile içerik farkı yok) |
| `5d970932` için Actions koşusu | 45 dakika boyunca hiç oluşmadı (`actions/runs?head_sha=…` → 0) |
| Dal etkinlik kaydı (`activity?ref=refs/heads/main`) | son satır 2026-09-28 (PR #131); PR #132 birleştirmesi kayda düşmedi |
| Depo `pushed_at` | 2026-09-29 12:26:45 UTC (`dev` gönderimi); birleştirme yansımadı |
| GitHub durum sayfası | "All Systems Operational", açık olay yok |
| İş akışı dosyası | `saas-deploy.yml` PR #131'deki ile aynı (blob `86d20db6`); `deploy` iş akışı `active` |
| Önceki sürümde gecikme | PR #131: birleştirme 14:18:38 → koşu 14:18:42 (4 saniye) |

Değerlendirme: birleştirme GitHub'da gerçekleşti, ancak GitHub bu gönderimin ardından çalışması gereken işlemleri
(etkinlik kaydı, `push` olayı, Actions tetiklemesi) yürütmedi. Depo tarafında bir neden bulunmadı. `deploy` iş akışı
yalnız `main` dalına gönderimle çalışır, elle başlatma tetikleyicisi yoktur; bu yüzden yeniden tetikleme yeni bir
birleştirme gerektirir. GitHub ilk gönderimi sonradan işlerse yayın iki kez çalışır: aynı içerik yayınlanır, migration
yalnız bir kez uygulanır (`db push` uygulanmışı atlar).

**Sonuç:** yeniden tetikleme çalıştı.

| Adım | Değer |
|---|---|
| Kullanıcı kararı | "Yeniden tetikle (Önerilen)" — 2026-09-29 |
| `dev` gönderimi | `5b90f667..b10350fc`, 13:52:37 UTC; dal etkinlik kaydına aynı saniyede düştü |
| PR #133 | tek commit, tek dosya (bu belge); yalnız `.md` olduğu için CI çalışmadı (`paths-ignore`) |
| PR #133 birleştirme | 13:53:51 UTC, `ce38d51c` |
| `deploy` koşusu | `36578536450`, 13:53:54 → 13:56:58 UTC, yeşil |
| `5d970932` için koşu | yayın bittiğinde hâlâ 0; dal etkinlik kaydında `94abc87b→5d970932` satırı yok, `5d970932→ce38d51c` var |

Yayın günlüğünden: `db push` yalnız `20260928100000_g96_hukuki_metin_v4.sql` dosyasını uyguladı. İşlev yayını sırasında
çalışma zamanı imajı indirilirken kayıt deposu üç kez "toomanyrequests: Rate exceeded" döndü; CLI kendiliğinden yeniden
denedi ve indirdi (yayına etkisi olmadı).

## §1 Kimliksiz duman (Fable) — YEŞİL (2026-09-29 13:58 UTC)

Oturum açmadan, canlıya yazmadan yapılan denetim. "Yayın öncesi" sütunu 2026-09-29 12:55 UTC ölçümüdür.

| Kontrol | Yayın öncesi | Yayın sonrası |
|---|---|---|
| `/`, `/login`, `/help`, `/assistant` | hepsi 200 | hepsi 200 |
| Canlı giriş paketinde "Bu ekranda yardım" metni | yok | var (`/assets/index-DFEweMU_.js`) |
| `health` işlevi `sha` | `94abc87b…` | `ce38d51c…` (yayın commit'i) |
| `help-center` başlıksız POST | 404 (işlev yok) | 401 |
| `help-center` anon jetonuyla POST | 404 `NOT_FOUND` | 401 `{"error":"yetkisiz"}` |
| `help-center` anon jetonu + bozuk okul kimliği | 404 `NOT_FOUND` | 400 `{"error":"gecersiz_girdi"}` |
| `ai-assistant` anon jetonuyla POST | 401 `{"error":"yetkisiz"}` | 401 `{"error":"yetkisiz"}` |

Ölçülmeyen: migration'ın canlı veritabanındaki etkisi doğrudan sorgulanmadı (ajan canlı veritabanına bağlanmaz); kanıt
yayın günlüğündeki "Applying migration 20260928100000_g96_hukuki_metin_v4.sql" ve "Finished supabase db push" satırlarıdır.
Gerçek modelle soru-yanıt canlıda denenmedi (oturum gerekir); §2'nin 4, 5 ve 13. maddeleri bunu kapsar.

## §2 Oturumlu duman — bu sürümün yenilikleri (🔒 kullanıcı)

Canlıda `https://ilkadimportal.netlify.app` adresinde, yayın bittikten sonra. Her madde görülmesi beklenen davranıştır;
farklı bir şey görürseniz ekran görüntüsüyle Fable'a iletin.

### Kurucu hesabıyla (bilgisayarda)

1. **Menü:** sol menünün en üstünde "Genel Durum"un altında **Yardım Merkezi** görünür; "Asistan" yoktur.
2. **Yardım Merkezi ekranı:** üç sekme vardır: Soru sor, Konular, Yazı taslağı. Sağ sütunda "Bugünkü soru hakkınız"
   kartında 20 / 20 yazar.
3. **Sık sorulanlar:** "Yoklamayı nasıl alırım?" satırına tıklayın. Yanıt hemen gelir, altında "Hazır yanıt" yazar, soru
   hakkı düşmez.
4. **Normal soru:** kutuya `Okul takvimine etkinlik nasıl eklerim?` yazıp "Sor" düğmesine basın. Birkaç saniye içinde
   özet, numaralı adımlar ve "Takvim ekranını aç" düğmesi gelir; soru hakkı 19 / 20 olur.
5. **Uygulamada olmayan iş:** `Yemek menüsünü nereden yüklerim?` yazın. Yanıt bu iş için yardım içeriği bulunmadığını
   söyler; adım ve ekran düğmesi ÇIKMAZ.
6. **Üst çubuk düğmesi:** Öğrenciler ekranına gidin, sağ üstteki soru işareti simgesine ("Bu ekranda yardım") basın.
   Yardım Merkezi'nin Konular sekmesi açılır ve "Öğrenci kaydı ekleme ve listeleme" konusu açık gelir.
7. **Eski adres:** tarayıcı adres çubuğuna `https://ilkadimportal.netlify.app/assistant` yazın. Yardım Merkezi'nin Yazı
   taslağı sekmesi açılır.
8. **Yazı taslağı:** "Duyuru taslağı" çipine basın; kutuya hazır bir cümle gelir. Sonuna konuyu yazıp gönderin; taslak
   gelir. Okulun paketi Pro değilse sekmede taslak yerine "Yapay Zekâ Asistanı paketinde yok" bilgisi görünür.
9. **Aidat hatırlatma:** Muhasebe › Hatırlatmalar ekranında gecikmiş ödemesi olan bir öğrenci seçip "Yapay Zekâ ile
   Taslak Üret" düğmesine basın; taslak en geç 25 saniye içinde gelir.

### Öğretmen hesabıyla

10. Menüde Yardım Merkezi görünür; ekranda iki sekme vardır (Yazı taslağı YOKTUR). `Yoklamayı nereden alırım?` sorusu
    Yoklama ekranını gösterir.

### Muhasebe hesabıyla

11. Menüde Yardım Merkezi görünür. `Velinin yüklediği dekontu nasıl onaylarım?` sorusu Dekont Onayları ekranını
    gösterir.

### Veli hesabıyla (telefonda)

12. Alt çubuktaki "Menü" düğmesinden Yardım Merkezi açılır; iki sekme vardır; soru hakkı 10 / 10'dur.
13. `Çocuğum bugün ne yedi?` sorusu: yanıt yemek bilgisini VERMEZ, Günlük Akış ekranını gösterir.
14. Sekme çubuğunun altında kaydırma çubuğu görünmez; ekran yana taşmaz.
15. **Onaylar ekranı:** aydınlatma metni için "Güncellenmeli" durumu görünür. Bu beklenen yan etkidir (metin sürümü
    v4.0'a yükseldi); veli yeni metni onaylayınca durum düzelir.

### Giriş ekranı (telefonda, oturum kapalı)

16. `https://ilkadimportal.netlify.app/login` adresinde üstte yeşil marka şeridi, altında giriş formu, en altta tanıtım
    paneli ve "Nasıl çalışır?" adımları görünür.

**Önceki sürümlerin oturumlu duman listeleri hâlâ açık:** sürüm G90–G94 (PR #131) için dört madde: `/attendance/alerts`
yönetici hesabıyla, veli hesabıyla telefonda alt gezinme çubuğu, `/admin` girişi doğrulama koduyla, bir yazdırma
çıktısı; `2026-09-23-surum-g80-g89-deploy-kullanici-adimlari.md` §2; `2026-09-22-surum-g75-g79-deploy-kullanici-adimlari.md` §2.

## §3 Bu sürümle açılan 🔒 kalemler

- **Gemma 4 sınırları:** `https://aistudio.google.com/rate-limit` adresinde `gemma-4-26b-a4b-it` modelinin dakikalık ve
  günlük istek sınırları. Günlük sınır 1000'in altındaysa Fable'a bildirin; `AI_YARDIM_GUNLUK_TAVAN` değeri indirilir.
- **Hukukçu incelemesi:** okul aydınlatma metni v4.0 ve platform metinleri v0.2 taslaktır. Bakılacak noktalar: ücretsiz
  katmanda iletilen metnin sağlayıcıca kullanılabileceği cümlesi; Sentry'ye giden teknik hata kaydının kapsamı ve
  saklama süresi.
- **Eski gizli değer:** Supabase panelindeki `GEMINI_MODEL` gizli değeri artık okunmuyor; silinebilir (zorunlu değil).

**Bu sürümle değişmeyen kalıcı 🔒 kalemler:** `2026-09-23-surum-g80-g89-deploy-kullanici-adimlari.md` §3.
