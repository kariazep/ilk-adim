# legal/ — Hukuki metinlerin yeri

Bu klasör yalnız iki belge tutar; asıl metinler başka yerde yaşar (tek kaynak ilkesi, kopya YOK):

| Metin | Kaynak | Sürüm | Gösterim |
|---|---|---|---|
| Okul aydınlatma metni + fotoğraf/sağlık açık rızaları (okul = veri sorumlusu) | DB `legal_texts` tablosu, org başına sürümlü. Güncel varsayılanlar (G96, 2026-09-28): aydınlatma **v4.0-2026-09**, sağlık rızası v3.0-2026-09, fotoğraf rızası v2.0-2026-08 — `supabase/migrations/20260928100000_g96_hukuki_metin_v4.sql` (`upgrade_legal_texts_v4`). Önceki sürümler: v3 `20260904100000_g45_hukuki_metin_v3.sql`, v2 `20260826100000_g31_hukuki_metin_v2.sql` | `legal_texts.surum` | `/settings/kayit/kvkk` (owner), veli portalı "Onaylarım", ön kayıt sihirbazı |
| Platform Aydınlatma Metni + Kullanım Koşulları (platform = hesap sahibinin verisinde veri sorumlusu) | `apps/web/src/features/legal/metinler.ts` (koda gömülü, düz metin) | `apps/web/src/features/legal/surumler.ts` (Platform Aydınlatma `v0.3-2026-10` — G108; Kullanım Koşulları `v0.3-2026-10` — G103) | Auth ekranlarının altbilgisinden herkese açık `/hukuki/aydinlatma` ve `/hukuki/kosullar` sayfaları (G108); `/register`, `/invite/:token` ve `/auth/hukuki-onay` onay kutularındaki "Oku" düğmesi modal açar; onay kaydı `user_legal_acceptances` (teknik-mimari §7.2u) |
| KVKK veri sorumlusuna başvuru formu | `legal/kvkk-basvuru.md` | TASLAK v0 | Belge (ekranda değil) |
| Veri ihlali olay planı | `docs/runbooks/ihlal-olay-plani.md` | — | Runbook (teknik-mimari §16) |

**Sürüm kuralı:** `v<majör>.<minör>-<yıl>-<ay>` (desen `^v\d+\.\d+-\d{4}-\d{2}$`, üç yerde aynı: SQL CHECK, EF `_shared/hukuki-surum.ts`,
istemci `surumler.ts`; bekçi `apps/web/tests/legal-sql-paritesi.test.ts`). Metin değişince sürüm yükselir; eski metin git geçmişindedir.

**G96 değişikliği (2026-09-28) — hukukçunun bakması gereken yeni içerik:** yapay zekâ sağlayıcısı anlatımı "Google Gemini"den
"Google'ın Gemini API üzerinden sunduğu Gemma modeli"ne çevrildi; Yardım Merkezi (tüm rollere açık soru-yanıt) ikinci kullanım
amacı olarak eklendi; **ücretsiz hizmet katmanında iletilen metnin sağlayıcı tarafından ürün geliştirmede kullanılabileceği ve insan
incelemesinden geçebileceği** açıkça yazıldı (yurt dışına aktarım). Okul aydınlatma metni sürümü yükseldiği için mevcut velilerin
aydınlatma onayı "Güncellenmeli" durumuna düşer (kullanıcı kararı).

**G97 değişikliği (2026-09-29):** okul aydınlatma metni v4.0'daki "Sentry ve Netgsm … AKTİF DEĞİLDİR" birleşik maddesi ikiye bölündü.
Sentry artık "uygulama hatalarının teşhisi için, Avrupa Birliği içinde, sınırlı ve teknik nitelikte hata kayıtları işler" diye
yazılıdır (canlıda etkin; platform metniyle aynı anlatım); Netgsm "etkin değil" olarak kalır. Metin henüz yayınlanmadığı için sürüm
numarası (v4.0-2026-09) değişmedi. Hukukçunun bakması gereken nokta: Sentry'ye giden teknik hata kaydının kapsamı ve saklama süresi.

**G108 değişikliği (2026-10-14) — hukukçunun bakması gereken yeni içerik:** Platform Aydınlatma Metni'ne "Google ile Giriş" bölümü
eklendi; sürüm `v0.3-2026-10` oldu (Kullanım Koşulları değişmedi). Bölüm şunları söyler: Google'dan ad, e-posta adresi, Google hesap
tanımlayıcısı ve varsa profil fotoğrafının bağlantısı alınır; Google şifresi platforma iletilmez; Google'ın verdiği geçici erişim
anahtarı yalnız kullanıcının tarayıcısında, oturum bilgisiyle birlikte saklanır; Google giriş sırasında ayrı bir veri sorumlusudur ve
bu, yurt dışına aktarım sayılabilir. Girişten sonra açılan onay ekranı, güncel sürümü onaylamamış MEVCUT hesap sahiplerinden de
onayı bir kez yeniden alır (kayıt `user_legal_acceptances`, kanal `oturum`). Hukukçunun bakması gereken nokta: Google'ın ayrı veri
sorumlusu sıfatı ve yurt dışına aktarım anlatımı.

**Hukukçu kapısı (🔒 U1, yol haritası Faz 0):** tüm metinler "mevzuat aktarımına dayalı en iyi çaba, hukuki tavsiye değildir" çerçevesinde
yayındadır; ikinci müşteriye satıştan önce avukat onayı ZORUNLU (teknik-mimari §15.2). Platform metinlerinde işletmeci unvan/adres yok —
modal ve /hukuki/* sayfalarındaki işletmeci satırı `URUN_ADI` + `DESTEK_EPOSTA` gösterir; unvan hukukçu turunda eklenir.
