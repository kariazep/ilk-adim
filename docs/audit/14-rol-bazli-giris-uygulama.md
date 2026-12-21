# G14 — Rol Bazlı Giriş Ekranı: Uygulama Kapanış Raporu

**Tarih:** 2026-08-10 · **Dal:** `feat/g14-rol-bazli-giris` · **Tip:** Uygulama
**Plan:** `docs/plans/G14-rol-bazli-giris-plan.md` (4 faz, keşif 3 paralel ajan raporuna dayalı)
**Commit zinciri:** `726a2b1` (metinler+sabitler) → `efe08d2` (iki adımlı ekran) → `22595e9` (uyuşmazlık+testler) → `789b3f3` (inceleme düzeltmeleri)

## 1. Ne yapıldı

| Faz | İçerik | Dosyalar |
|---|---|---|
| 1 | `AUTH_METIN.rolSecimi` sözlüğü (kart metinleri G14 kartından aynen); login'e gömülü "E-posta"/"Şifre" etiketleri sözlüğe taşındı; 4 kart yapılandırması + localStorage/sessionStorage yardımcıları | `features/auth/messages.ts`, `features/auth/giris-rolleri.ts` (yeni) |
| 2 | İki adımlı giriş: (A) 4 rol kartı — accent rozetli ikon + ad + tek cümle açıklama, alt alta, ≥44px dokunma hedefi, Tab ile gezilebilir; (B) tek paylaşımlı RHF+zod formu — üstte seçilen rol rozeti + geri butonu; son tercih ön-seçili | `routes/auth/login.tsx` |
| 3 | Uyuşmazlık bilgilendirmesi: üyelik `ready` olunca sessionStorage işareti tüketilir; seçilen kart gerçek rolü kapsamıyorsa tek seferlik `toast.info` | `features/auth/use-giris-rol-kontrolu.ts` (yeni), `routes/guards.tsx` (`RequireOrg`) |
| 4 | Çapraz inceleme (3 Sonnet denetçi + bulgu başına karşıt hakem) → 3 doğrulanmış bulgu düzeltildi; build + lint + test + anti-pattern taramaları | bkz. §3 |

## 2. Güvenlik kuralları — kanıt

- **Rol seçimi yetki DEĞİL:** `signIn` imzası değişmedi (`features/auth/api.ts` ve `routes/guards.tsx` yönlendirme koşulları kümülatif diff'te YOK; `git diff d98139a..789b3f3` 7 dosya, ikisi de listede değil). Test kanıtı: `login.test.tsx` — "signIn YALNIZ email+password ile çağrılır (rol GÖNDERİLMEZ)". Gerçek rol `organization_members` sorgusundan gelir (mimari zaten böyleydi; JWT claim hook'u `config.toml`'da kapalı).
- **Enumeration yok:** giriş hatası her durumda `invalid_credentials → 'E-posta veya şifre hatalı.'` (değişmedi). Yeni eklenen tek mesaj (uyuşmazlık) giriş BAŞARILI olduktan sonra kullanıcının kendi rolünü söyler — sızıntı değil (güvenlik denetçisi + hakem teyidi).
- **Depo değerleri doğrulanır:** localStorage/sessionStorage'dan okunan değer kart id listesine karşı süzülür (`gecerliKartId`); bozuk/enjekte değer sessizce yok sayılır (test: "bozuk localStorage değeri sessizce yok sayılır").

## 3. Çapraz inceleme sonucu (3 ham bulgu → 3 doğrulandı → 3 düzeltildi, `789b3f3`)

1. **ORTA — kapsam:** hook çağrısı `app-shell.tsx`'e (kart KAPSAM'ı dışı) konmuştu → `RequireOrg` guard'ına taşındı (kartın izinli "route guard" kalemi); `app-shell.tsx` diff'ten tamamen çıktı.
2. **ORTA — bayat işaret:** üyeliksiz kullanıcı `/no-organization` → onboarding → ilk panelde dakikalar önceki işaret yanıltıcı mesaj üretebiliyordu → işaret artık `ready` anında org olmasa da tüketiliyor (test: "üyeliksiz kullanıcıda işareti SESSİZCE tüketir").
3. **DÜŞÜK — owner etiketi:** mesaj kart grubu etiketi ("Yönetici") yerine gerçek rol etiketi (`ROL_ADLARI`: owner → "Kurucu") kullanıyor — sidebar rozetiyle tutarlı (test: "owner uyuşmazlığında etiket gerçek rolden gelir").

## 4. Karar kayıtları

- **5 rol → 4 kart:** `owner`+`admin` tek "Yönetici" kartında (seçim kozmetik; owner Yönetici kartından girince uyuşmazlık mesajı ÇIKMAZ — kart kapsama testi kanıtlı).
- **Kart yerleşimi:** `AuthLayout` `max-w-sm` panelinde 4 kart her genişlikte alt alta (yatay dizilim dar panelde açıklamaları kırpardı; "mobilde alt alta" kriteri fazlasıyla karşılanır). `AuthLayout` bilinçli olarak DEĞİŞTİRİLMEDİ (diğer auth sayfalarını etkilerdi).
- **i18n:** merkezi i18n kütüphanesi repoda yok (G12 teyidi); kartın "i18n dosyaları" kapsamı proje kalıbı olan `features/auth/messages.ts` sözlüğüne uygulandı.
- **localStorage anahtarı:** `anaokulu.secilen-giris-rolu`; tek-seferlik kontrol işareti sekme ömürlü `anaokulu.giris-rol-kontrol` (sessionStorage).

## 5. Doğrulama çıktıları

- `npm run build` ✓ (hatasız, 545ms civarı) · `npm run lint` ✓ (eslint sessiz)
- Test: **2305 test / 145 dosya** — G14 testleri 21/21 yeşil (login 9 + hook 8 + design-guard 10 etkilenmedi... ayrıntı: login.test 9, use-giris-rol-kontrolu.test 8). Tam pakette 1 İLGİSİZ kırmızı: bkz. §7/1.
- design-guard ✓ (ham hex / rastgele px / `dark:` / ham renk ailesi yok; rol kimliği accent pill).

## 6. Kabul kriterleri durumu

| Kriter | Durum |
|---|---|
| Dört rol kartı görünüyor ve çalışıyor | ✓ test kanıtlı · 🔒 tarayıcı manuel doğrulama kullanıcıda |
| Yanlış rolden giren gerçek paneline yönlendiriliyor | ✓ guard mantığı değişmedi + uyuşmazlık mesajı test kanıtlı · 🔒 manuel |
| Hata mesajı rol/hesap sızdırmıyor | ✓ (jenerik mesaj korunmuş, denetçi teyidi) |
| Seçilen rol istemciden yetki olarak gönderilmiyor | ✓ kodda doğrulandı (api.ts diff dışı + payload testi) |
| Mobilde kullanılabiliyor | ✓ tasarım (alt alta, ≥44px) · 🔒 375px manuel kontrol kullanıcıda |
| Klavye ile tamamen kullanılabiliyor | ✓ gerçek `<Button>` + focus-visible + Enter submit · 🔒 manuel |
| `npm run build` hatasız | ✓ |

**🔒 Kullanıcı manuel test adımları:** `apps/web` içinde `npm run dev` → tarayıcıda `/login`: (1) 4 kartı gör, birine tıkla, formu gör, geri dön; (2) sayfayı yenile — son rol ön-seçili gelmeli; (3) yanlış rol kartından gerçek hesapla gir — kendi panelin + bilgi mesajı; (4) pencereyi 375px'e daralt; (5) yalnız Tab/Enter ile uçtan uca giriş.

## 7. Kapsam dışı bulgular (dokunulmadı)

1. **YENİ — kırılgan test:** `tests/routes/teacher-portal.test.tsx` › "sınıf sorgusu hatasında hata + Tekrar dene gösterir" tam pakette yük altında zaman aşımıyla düşebiliyor (izole ✓; G14 değişiklikleri stash'lenmiş BASELINE'da da aynı test düştü — 1 failed/2302 passed — nedensellik dışlandı; `findByText` 1000ms varsayılan zaman aşımı şüpheli).
2. Register akışı `user_already_exists/email_exists → 'Bu e-posta ile bir hesap zaten var.'` hesap varlığını açık ediyor (forgot-password'un koşullu mesajıyla tutarsız) — G27 adayı.
3. Turnstile captcha üretimde pasif (G09 #6, ORTA) — G27.
4. Sunucu parola politikası zayıf: min 6, sızmış-parola koruması kapalı (G09 #4, YÜKSEK) — G27 (kart da "parola politikası G27'de" der).
5. Auth sayfaları `PageContainer` yerine ham `<h1>` (G10 raporu satır 54) — G28'e devreder.
6. **G09 KRİTİK #1 hâlâ canlıda:** `finalize_media_row`/`delete_media_row` anon'a açık — en yüksek öncelikli bekleyen iş (G27).
