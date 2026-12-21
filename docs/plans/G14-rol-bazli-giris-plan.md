# G14 — Rol Bazlı Giriş Ekranı: Uygulama Planı

> Kaynak kart: `docs/gorev-kartlari/G14-rol-bazli-giris.md`
> Hazırlanma: 2026-08-10 · Keşif: 3 paralel ajan raporu (auth akışı, tasarım sistemi, rol modeli/güvenlik)
> Dal: `feat/g14-rol-bazli-giris` · Push YOK, yalnız yerel commit (CLAUDE.md süreç kuralı)
> Her faz ayrı oturumda, tek başına çalıştırılabilir şekilde yazıldı. Fazlar sıralıdır.

---

## FAZ 0 — Keşif Özeti ve İzinli API Listesi (TAMAMLANDI — okumak yeterli, kod yok)

### Mevcut mimari (doğrulanmış)

| Konu | Gerçek | Kaynak |
|---|---|---|
| Giriş sayfası | `/login`, RHF + `zodResolver(loginSchema)`, submit → `signIn(values)` → başarıda `navigate(from ?? '/')` | `apps/web/src/routes/auth/login.tsx:15-28` |
| `signIn` imzası | `signIn(input: LoginInput): Promise<void>` → `supabase.auth.signInWithPassword(input)` — **yalnız email+password alır, rol parametresi YOKTUR ve EKLENMEYECEKTİR** | `apps/web/src/features/auth/api.ts:11-14` |
| Rolün gerçek kaynağı | JWT claim DEĞİL — `organization_members` tablosu sorgusu (`fetchMemberships`); JWT custom claim hook'u `config.toml`'da kapalı | `apps/web/src/hooks/use-organization.tsx:35-54`, `supabase/config.toml:294-297` |
| Rol tipi | `Role = 'owner'\|'admin'\|'teacher'\|'parent'\|'accounting'` (5 değer) | `packages/shared/src/roles.ts:3-4` |
| Giriş sonrası yönlendirme | `RequireStaff`: `role === 'parent'` → `/portal/parent`; diğer 4 rol → AppShell | `apps/web/src/routes/guards.tsx:61-66` |
| Hata mesajları | `mapAuthError` sözlüğü; `invalid_credentials: 'E-posta veya şifre hatalı.'` — jenerik, sızdırmaz | `apps/web/src/features/auth/messages.ts:117-139` |
| Metin mekanizması | Merkezi i18n kütüphanesi YOK; feature başına `messages.ts` (`as const` Türkçe sözlük). Kartın "i18n dosyaları" kapsamı = `features/auth/messages.ts` | `apps/web/src/features/auth/messages.ts` |
| Rol Türkçe etiketleri | `ROL_ADLARI` (messages.ts:9-18) ve `ROLE_LABELS` (role-badge.tsx:18-24) — ui→feature import yasağı nedeniyle bilinçli çift kopya | her iki dosya |
| localStorage kalıbı | Üst düzey `const` anahtar, `anaokulu.<kebab-ad>` öneki, try/catch sessiz varsayılan | `use-organization.tsx:27`, `lib/theme.ts:11-33`, `use-sidebar.ts:14-24` |
| Auth kabuğu | `AuthLayout`: `<Logo size={64}/>` + ürün adı + kart | `apps/web/src/components/layout/auth-layout.tsx:15-18` |
| Parolamı unuttum | Var: `/forgot-password` → `sendPasswordReset` (nötr mesaj, sızdırmaz) | `routes/auth/forgot-password.tsx`, `api.ts:39-44` |

### İzinli API'ler / bileşenler (yalnız bunlar kullanılacak)

- `Button` — variant: `primary/secondary/ghost/danger`; size: `sm/md/lg`; `loading?: boolean` (dahili spinner + `aria-busy`) — `components/ui/button.tsx:41`
- `Input` — `error?: boolean` — `components/ui/input.tsx:26`
- `Card` + `CardHeader/CardTitle/CardContent` — `interactive?: boolean` (hover-lift) — `components/ui/card.tsx:16-56`
- `Label` (Radix), `FormField` (RHF Controller sarmalayıcı, render-prop) — `components/ui/label.tsx:10`, `form-field.tsx:45`
- `toast` (sonner) — `toast.error / toast.info` — `components/ui/toast.tsx:22`
- `Logo` — `{ size?: number; variant?: 'mark'|'full'; className?: string }` — `components/brand/Logo.tsx:11-17,56`
- lucide-react `^1.27.0` ikonları — kalıp: `<İkon size={N} aria-hidden />`. Rol ikonları önerisi: Yönetici `ShieldCheck`, Öğretmen `GraduationCap`, Muhasebe `Wallet`, Veli `Heart` (veya `Users`) — paket zaten bağımlı, yeni bağımlılık YOK.
- Token'lar: `natural-*` yüzey/metin, `accent-purple/orange/pink/sky/amber/blue` (kimlik rengi — rol kartları BUNLARDAN seçer, semantic-* ASLA), `--spacing-touch: 44px` (dokunma hedefi), `--radius-*`, `--shadow-card` — `apps/web/src/styles/app.css:7-136`
- Odak halkası kalıbı: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent` — `button.tsx:13`

### Var olmayanlar (uydurma yasak — anti-pattern listesi)

- ❌ `signIn`'e `role` parametresi — yok, eklenmeyecek (KRİTİK güvenlik kuralı)
- ❌ react-i18next / dil dosyası — yok; metinler `AUTH_METIN`'e eklenir
- ❌ `Alert`/`Banner` bileşeni — yok; bilgilendirme `toast.info`, sayfa-durumu `EmptyState`
- ❌ Postgres rol ENUM'u — rol `text` + CHECK constraint; DB'ye DOKUNULMAZ (kapsamda migration yok)
- ❌ `dark:` öneki, ham hex, `w-[..px]`, ham Tailwind renk ailesi, `bg-white` — design-guard testi kırar (`apps/web/tests/design-guard.test.ts`)

### Karar kayıtları (plan varsayılanları)

1. **5 rol → 4 kart:** `owner` + `admin` tek "Yönetici" kartında. Gerekçe: seçim tamamen kozmetik (gerçek rol DB'den), kart metni açıkça 4 kart istiyor. `owner` kullanıcı Yönetici kartından girer, kendi paneline düşer.
2. **Kart→rol eşlemesi:** Yönetici → `['owner','admin']`, Öğretmen → `['teacher']`, Muhasebe → `['accounting']`, Veli → `['parent']`.
3. **localStorage anahtarı:** `anaokulu.secilen-giris-rolu` (mevcut adlandırma kalıbı).
4. **Uyuşmazlık bildirimi:** giriş BAŞARILI olduktan ve üyelik yüklendikten sonra, seçilen kart gerçek rolü kapsamıyorsa `toast.info` ile tek seferlik bilgilendirme. Yönlendirmeyi mevcut guard'lar yapar (değişmez) — mesaj yalnız bilgidir.
5. **Tasarım imzası (frontend-design):** dört kartın her biri kendi accent kimlik rengiyle (role-badge'deki eşlemeyle tutarlı) yumuşak renkli ikon rozeti taşır; seçim sonrası form başlığında aynı rozet + rol adı + geri oku görünür. Yeni estetik icat edilmez — mevcut natural/accent token dünyasının içinde kalınır (ürün ekranı, vitrin değil).

---

## FAZ 1 — Metinler ve Rol Kartı Sabitleri

**Oturum başında oku:** bu dosyanın Faz 0 bölümü + `apps/web/src/features/auth/messages.ts` + `packages/shared/src/roles.ts`.

### Ne yapılacak

1. `apps/web/src/features/auth/messages.ts` içine `AUTH_METIN.rolSecimi` bölümü ekle (mevcut `as const` düzenini kopyala, `messages.ts:20-28` kalıbı):
   - Ekran başlığı/açıklaması, "geri" etiketi, uyuşmazlık bilgi mesajı şablonu.
   - Dört kartın: rol adı (mevcut `ROL_ADLARI` değerleriyle tutarlı), tek cümle açıklama — kart metinleri G14 kartından aynen: "Okul yönetimi ve raporlar", "Sınıf, yoklama ve veli iletişimi", "Aidat ve ödeme takibi", "Çocuğunuza ait bilgiler".
2. Aynı dosyada (veya `features/auth/` altında yeni `giris-rolleri.ts`) rol kartı yapılandırma sabiti:
   ```
   GIRIS_ROL_KARTLARI: { id: 'yonetici'|'ogretmen'|'muhasebe'|'veli';
     roller: Role[]; ikon: LucideIcon; renkSinifi: string }[]
   ```
   — `renkSinifi` accent çiftlerinden (`role-badge.tsx:10-16` eşlemesini emsal al; ui→feature import YASAK olduğundan kopya sabit, `messages.ts:6-8` yorumundaki gerekçeyle).
3. localStorage anahtarı: `const SECILEN_ROL_ANAHTARI = 'anaokulu.secilen-giris-rolu'` + try/catch'li `okuSecilenRol()/yazSecilenRol()` yardımcıları (`use-sidebar.ts:14-24` kalıbını kopyala).
4. **Fırsat düzeltmesi (kapsam içi — kart "i18n dosyaları"nı kapsıyor):** `login.tsx:36,48`'deki gömülü `label="E-posta"` / `label="Şifre"` metinlerini `AUTH_METIN`'e taşı.

### Doğrulama

- [ ] `npm run build` (apps/web içinde) hatasız
- [ ] `npx vitest run tests/design-guard.test.ts` geçiyor
- [ ] `grep`: `login.tsx` içinde `label="E-posta"` kalmadı; yeni metinlerin hiçbiri JSX'e gömülü değil
- [ ] Yerel commit: `feat(ui): G14 rol seçimi metinleri ve kart sabitleri`

### Yapma

- `ROL_ADLARI`/`ROLE_LABELS` çift-kopya düzenini "birleştirme" — bilinçli mimari karar (`messages.ts:6-8`)
- Yeni npm paketi; DB/enum değişikliği; signup metinlerine dokunma

---

## FAZ 2 — Rol Kartlı Giriş Ekranı (UI)

**Oturum başında oku:** Faz 0 + `apps/web/src/routes/auth/login.tsx` (tamamı, 79 satır) + `components/layout/auth-layout.tsx` + Faz 1 çıktıları.

### Ne yapılacak

1. `login.tsx`'i iki adımlı hale getir (**tek dosya, tek form bileşeni** — dört ayrı form YASAK):
   - **Adım A — rol kartları:** 4 `Card interactive` (veya `<button>` semantiği taşıyan kart — ekranda ham `<button>` yasak olduğundan `Button asChild` ya da Card'ı `role`/`tabIndex` ile değil GERÇEK `<button>` olarak saran mevcut ui bileşeniyle çöz; en temizi: kartın tamamını `<button type="button">` yapan küçük yerel sarmalayıcı, stiller Card sınıflarıyla). Her kartta: accent rozetli ikon (`size={28}` civarı, `aria-hidden`), rol adı, tek cümle açıklama. Izgara: mobil `grid-cols-1`, `sm:grid-cols-2`; dokunma hedefi `min-h-touch` (44px token).
   - **Adım B — form:** mevcut RHF+zod formu AYNEN korunur (`login.tsx:15-28` — `signIn(values)` çağrısı ve payload'ı DEĞİŞMEZ). Üstte: seçilen rolün rozeti + adı + geri butonu (`Button variant="ghost"` + `ArrowLeft`). "Parolamı unuttum" bağlantısı korunur (`AUTH_METIN.login.sifreLink`).
   - Adım durumu: `useState<GirisRolKartiId | null>`; ilk yüklemede `okuSecilenRol()` ile ön-seçim (Adım B açık gelir ama geri dönülebilir). Karta tıklayınca `yazSecilenRol(id)`.
2. Klavye: kartlar gerçek `<button>` olduğundan Tab ile gezilir; odak halkası kalıbı (`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent`). Enter ile form gönderimi RHF `handleSubmit` ile zaten çalışır — bozma.
3. Erişilebilirlik: adım geçişinde başlık (`h1` düzeyi) güncellenir; geri butonu `aria-label`'lı değil GÖRÜNÜR metinli.
4. `signIn` submit'inde ek olarak yalnız `yazSecilenRol(secilen)` teyidi — **rol, isteğe/başlığa/body'ye ASLA eklenmez.**

### Doğrulama

- [ ] `npm run build` hatasız; design-guard geçiyor
- [ ] Kodda doğrula (kabul kriteri): `git diff` içinde `signInWithPassword` çağrısına giden payload'da yalnız `email`/`password` var
- [ ] Tarayıcı (kullanıcı manuel): 4 kart görünür; kart→form→geri akışı çalışır; sayfa yenilenince son rol ön-seçili; mobil genişlikte (375px) kartlar alt alta ve rahat dokunulur; yalnız klavyeyle uçtan uca giriş yapılabiliyor
- [ ] Yerel commit: `feat(ui): G14 rol kartlı iki adımlı giriş ekranı`

### Yapma

- Dört ayrı form bileşeni; signup/`register.tsx`'e dokunma; `AuthLayout`'u başka sayfaları etkileyecek şekilde değiştirme (gerekirse yalnız login'e özel genişlik ayarı `login.tsx` içinde kalır)
- Ham hex / rastgele px / `dark:` / semantic tone'u rol kimliği için kullanmak (accent şart)
- Yeni `components/ui/` bileşeni açma (rol kartı route-yerel kompozisyondur; ui'a taşımak kapsam genişlemesi)

---

## FAZ 3 — Rol Uyuşmazlığı Bilgilendirmesi + Yönlendirme Teyidi

**Oturum başında oku:** Faz 0 + `apps/web/src/routes/guards.tsx:29-66` + `hooks/use-organization.tsx:108-112` + Faz 1-2 çıktıları.

### Ne yapılacak

1. Küçük bir hook/etki: giriş sonrası üyelik yüklendiğinde (`useOrganization().status === 'ready'` benzeri mevcut durum alanını keşfet ve kullan) `okuSecilenRol()` ile gerçek `organization.role` karşılaştırılır:
   - Seçilen kartın `roller` listesi gerçek rolü KAPSIYORSA: hiçbir şey yapma.
   - Kapsamıyorsa: `toast.info(AUTH_METIN.rolSecimi.uyusmazlik(gercekRolAdi))` — TEK SEFER. Tek-seferlik tetik: submit anında yazılan oturumluk bayrak (`sessionStorage` ya da module-level ref; localStorage'daki kalıcı tercih SİLİNMEZ — sonraki girişte ön-seçim olarak kalır, kart 3. madde).
2. Yerleşim: `AppShell` ve `/portal/parent` her ikisini de kapsayan en dar ortak noktaya (aday: `RequireOrg` sonrası layout; keşifte en az invaziv noktayı seç — guard'ların yönlendirme MANTIĞINA dokunma).
3. Yönlendirme değişikliği YOK: veli zaten `RequireStaff` ile `/portal/parent`'a düşer (`guards.tsx:61-66`); personel AppShell'e. Bu faz yalnız MESAJ ekler.

### Doğrulama

- [ ] `npm run build` hatasız
- [ ] Manuel senaryo (kullanıcı): veli hesabıyla "Yönetici" kartından gir → veli portalına düşer + bilgi mesajı görünür; doğru karttan girişte mesaj YOK; sayfa yenilemede mesaj tekrarlamaz
- [ ] Kodda doğrula: guard yönlendirme koşulları diff'te değişmemiş
- [ ] Yerel commit: `feat(ui): G14 rol uyuşmazlığı bilgilendirmesi`

### Yapma

- Guard'ların yönlendirme koşullarını değiştirme; seçilen rolü yetki kararında kullanma; `organization_members` sorgusunu değiştirme

---

## FAZ 4 — Son Doğrulama ve Kapanış

1. `apps/web` içinde: `npm run build` + `npm run lint` (varsa) + tüm test paketi (`npx vitest run`) — çıktıları kullanıcıya göster.
2. Anti-pattern taramaları (hepsi 0 sonuç dönmeli):
   - `grep -rn "role" apps/web/src/features/auth/api.ts` → `signIn` imzasında rol yok
   - `grep -rn "Bu e-posta" apps/web/src` → rol/hesap sızdıran yeni mesaj yok
   - design-guard testi yeşil
3. G14 kabul kriterleri listesini tek tek işaretle (kart `docs/gorev-kartlari/G14-rol-bazli-giris.md:53-60`); tarayıcı doğrulamaları kullanıcıdan istenir (Claude butona tıklayamaz — kartın oturum protokolü).
4. Kapanış raporu: `docs/audit/14-rol-bazli-giris-uygulama.md` (yapılanlar, kararlar, kapsam dışı bulgular).
5. Yerel commit: `docs(audit): G14 kapanış raporu`. Push YOK.

---

## Kapsam Dışı Bulgular (G14'te DOKUNULMAZ — kayıt için)

1. **Register enumeration riski:** `messages.ts:120-121` `user_already_exists/email_exists → 'Bu e-posta ile bir hesap zaten var.'` hesap varlığını açık eder; forgot-password'un koşullu mesajıyla tutarsız. G27 adayı.
2. **G09 Bulgu #6 (ORTA):** Turnstile captcha üretimde pasif — giriş ekranı brute-force koruması yalnız GoTrue hız sınırı. G27 kapsamı.
3. **G09 Bulgu #4 (YÜKSEK):** sunucu parola politikası zayıf (min 6, sızmış-parola koruması kapalı). Kartta açıkça "parola politikası G27'de".
4. **G10 raporu:** auth sayfaları `PageContainer` yerine ham `<h1>` kullanıyor (`docs/audit/10-tasarim-denetimi.md:54`) — G28 tasarım uygulamasına devreder.
5. **G09 KRİTİK #1 hâlâ canlıda açık:** `finalize_media_row/delete_media_row` anon'a açık. G14 ile ilgisiz ama en yüksek öncelikli bekleyen iş.
