# G12 — Dil Seçici Düzenlemesi (Kapanış Raporu)

- **Tarih:** 2026-08-10
- **Dal:** `feat/g12-dil-secici`
- **Uygulama commit'i:** yok (kod değişikliği yapılmadı)
- **Kart:** `docs/gorev-kartlari/G12-dil-secici.md`
- **Sonuç:** **UYGULANAMAZ — DOĞRULANAMADI.** Kullanıcı kararıyla (2026-08-10)
  değişiklik yapılmadan kapatıldı.

Kart, üst çubuktaki bir dil seçicinin açılır menüye çevrilmesini ve sol panelin
altındaki tekrar eden ikinci seçicinin kaldırılmasını istiyordu. Mevcut
uygulamada bu öğelerin hiçbiri yok; kartın dayandığı gözlem büyük olasılıkla
2026-08-04'te sökülen eski uygulamadan kalma (G11 Düzeltme 2/3 ile aynı durum).

## Doğrulama (tam repo taraması)

1. **Üst çubukta dil seçici yok.** `apps/web/src/components/layout/topbar.tsx`
   içeriğinin tamamı: mobil menü butonu (Sheet), masaüstü menü butonu, MEB
   rozeti + `/` ayracı + okul adı, Sabah/Öğle sayaçları, kullanıcı hesap menüsü
   (Profil / Çıkış Yap). Dünya ikonu, TR/EN kodu veya dil listesi geçmiyor.
2. **Sol panelin altında dil seçici yok.** `apps/web/src/components/layout/`
   `sidebar.tsx:341-359` alt bloğu: kullanıcı kartı (avatar + ad + rol rozeti),
   tema düğmesi (`ThemeToggle`) ve telif metni. İkinci bir seçici yok.
3. **i18n yapılandırma dosyası yok.** Repoda `i18n*` adlı dosya yalnız
   `node_modules` altında (üçüncü parti); `apps/web/package.json`'da
   `i18next` / `react-i18next` / `intl` bağımlılığı yok; kod tabanında
   `changeLanguage` / `setLanguage` / `LanguageSelector` / `Globe` ikonu /
   "Türkçe", "English", "العربية" dizgileri hiç geçmiyor.
4. **Uygulama tek dilli (Türkçe).** Tüm ekran metinleri feature başına
   `messages.ts` sabit dosyalarından gelir (teknik-mimari.md §9.4 kalıbı);
   çok dillilik altyapısı hiç kurulmamış, dolayısıyla localStorage'da
   korunacak bir dil tercihi de yok.

## Neden "uygulanıp kapatılmadı"

Kartı uygulamak, var olmayan bir çok dillilik altyapısını sıfırdan kurmayı
gerektirirdi: yeni npm bağımlılığı (i18next — CLAUDE.md gereği önce kullanıcı
onayı), yüzlerce `messages.ts` sabitinin çeviri anahtarına dönüştürülmesi ve
çeviri dosyalarının yazılması. Bu, kartın KAPSAM bölümünü (üst çubuk + sol
panel + i18n yapılandırması) çok aşar; kartın kendi YAPMA listesi ("Yeni dil
ekleme", "Çeviri dosyalarındaki metinleri düzenleme") de var olan bir
altyapıyı varsaydığını gösterir.

**Kullanıcı kararı (2026-08-10):** Kart "uygulanamaz — doğrulanamadı" olarak
kapatıldı. Çok dillilik istenirse ayrı bir özellik olarak planlanacak
(brainstorming → plan → onay döngüsüyle); bu kartın kapsamı değil.

## Kabul kriterleri durumu

| Kriter | Durum |
|---|---|
| Üst çubukta açılır menü çalışıyor | Uygulanmadı — dönüştürülecek seçici yok |
| Sol panelde dil seçici kalmadı | Zaten sağlanıyor — hiç yoktu |
| Diller kendi dillerinde yazılı | Uygulanmadı — dil listesi yok |
| Seçim sayfa yenilendikten sonra korunuyor | Uygulanmadı — dil tercihi kavramı yok |
| Klavye ile tamamen kullanılabiliyor | Uygulanmadı — öğe yok |
| Menü dört rolün de arayüzünde çalışıyor | Uygulanmadı — öğe yok |
| `npm run build` hatasız | Çalıştırılmadı — kod değişikliği yapılmadı |
