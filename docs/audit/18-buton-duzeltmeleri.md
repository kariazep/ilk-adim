# G18 · Buton Düzeltmeleri — Kapanış Raporu

- **Tarih:** 2026-08-11 · **Dal:** `feat/g18-buton-duzeltmeleri` (g17 üzerine) · **Görev kartı:** docs/gorev-kartlari/G18-buton-duzeltmeleri.md
- **Kaynak rapor:** docs/audit/04-buton-envanteri.md (22 kesin sorunlu bulgu + §3 kaldırma kararları)
- **Plan:** docs/plans/18-buton-duzeltmeleri.md (kullanıcı onayı 2026-08-11)
- **Yöntem:** Üç katmanlı orkestrasyon — Fable plan/rapor, Opus görev kartları + bağımsız
  inceleme, tüm kod Sonnet (3 paket + 1 sertleştirme turu). TDD: pano yardımcısı önce
  kırmızı testle doğrulandı.

## Özet

- 22 kesin sorunlu bulgunun **22'si de kapatıldı** (S01-S22); hiçbiri kullanıcıya sorulmayı
  gerektirecek belirsizlikte çıkmadı — tek açık karar (S17-S22 showcase butonları) plan
  onayında soruldu, "demo toast bağla" kararı uygulandı.
- §3.1'deki 3 kaldırma kararının **2'si uygulandı, 1'i zaten uygulanmış** çıktı (aşağıda).
- Opus bağımsız incelemesi: **ONAY** — 23/23 kontrol maddesi geçti, kapsam sızıntısı yok;
  2 opsiyonel regresyon-sertleştirme önerisi de uygulandı (Ö1+Ö2).
- 8 yerel commit; push YOK (toplu-push politikası).

## 1. Bulgu → çözüm eşlemesi

### Aşama 1 — kesin sorunlular (22/22)

| Bulgu | Tip | Çözüm | Commit |
|---|---|---|---|
| S01 Davet Kabul → Çıkış Yap ve Giriş Yap | YAKALANMAYAN | `catch { toast.error(AUTH_METIN.hata.genel) }` eklendi (topbar kalıbı) | e1a5f2b |
| S02 Organizasyon Yok → Çıkış Yap | YAKALANMAYAN | Aynı kalıp + `toast` import'u | e1a5f2b |
| S03 Abonelik Süresi Bitti → Çıkış Yap | YAKALANMAYAN | Aynı kalıp + `toast` import'u | e1a5f2b |
| S04 Onboarding → Bağlantıyı Kopyala | YAKALANMAYAN | `panoyaKopyala` yardımcısına taşındı | bbaf97c+dcb0a28 |
| S05/S06 Personel Davetler → Kopyala (satır + diyalog) | YAKALANMAYAN | Paylaşılan `kopyala` yardımcıya taşındı | dcb0a28 |
| S07 Personel Davetler → Yeniden Gönder | GERI_BILDIRIMSIZ | Satır-bazlı `loading` (`.variables?.id` kalıbı) | c732972 |
| S08 Öğrenci Detayı → Davet Et | YAKALANMAYAN | onSuccess'teki kopyalama yardımcıya taşındı; `invalidateQueries` artık kopyalama hatasında da çalışır | dcb0a28 |
| S09 Manuel Hatırlatma → Kopyala | YAKALANMAYAN | Yardımcıya taşındı; log yalnız başarıda | dcb0a28 |
| S10 Kura Çekimi → Bilgileri Kopyala | YAKALANMAYAN | Yardımcıya taşındı | dcb0a28 |
| S11 Evrak Takibi → Metin Kopyala | YAKALANMAYAN | Yardımcıya taşındı | dcb0a28 |
| S12 Tebligat Modalı → Taslağı Kopyala | YAKALANMAYAN | Yardımcıya taşındı; log yalnız başarıda | dcb0a28 |
| S13 Resmi Yazı Modalı → Kopyala | YAKALANMAYAN | Yardımcıya taşındı; log yalnız başarıda | dcb0a28 |
| S14 Sağlık → satır Yazdır | GERI_BILDIRIMSIZ | `window.print()` sonrası `setPrintChildId(null)` — art arda tıklama her seferinde çalışır | c732972 |
| S15 Platform Admin → Çıkış Yap | GERI_BILDIRIMSIZ | `signingOut` state + `loading` prop (catch zaten vardı, korundu) | e1a5f2b |
| S16 Takvim → çift "Yeni Etkinlik" | CIFT | Liste boşken üst buton gizli (`events.length > 0`) — /classes'taki kullanıcı kararıyla aynı kalıp | c732972 |
| S17-S22 /dev/showcase 6 ölü demo butonu | OLU | Kullanıcı kararı (2026-08-11): `ORNEK_BUTON_TOAST` sabitiyle `toast.info` bağlandı | 12c727d |

Kaynak rapordaki KIRIK_ROTA / TANIMSIZ / BOS-TODO / ERISILEMEZ kategorilerinde bulgu yoktu
(04 raporu Yöntem notları) — bu tiplerde iş çıkmadı.

### Aşama 2 — kaldırma kararları (§3.1, 2026-08-08 kullanıcı kararları)

| Madde | Karar | Durum |
|---|---|---|
| 1. Deneme şeridi 'Aboneliği Görüntüle' linki | Şerit yalnız metin olsun | UYGULANDI — link + `usePermission`/`Link` temizliği (app-shell.tsx), 19ba138 |
| 2. Panel öğretmen kısayolları (Yoklama Al, Rapor Yaz) | Kaldırılsın | UYGULANDI — blok + 2 METIN anahtarı silindi (dashboard), 19ba138 |
| 3. /classes boşken üst 'Yeni Sınıf' gizlensin | Gizlensin | **ZATEN UYGULANMIŞ** — `classes/index.tsx:89`'da `canManage && classes.length > 0` koşulu bu dalda mevcuttu (denetim, 04 raporunun kesildiği eski dal durumuna göre yazılmıştı); kod değişikliği yapılmadı, yalnız doğrulandı |

"KALSIN" kararlı 5 maddeye (Tümünü Gör, Geciken Fatura kartı, Yeni Duyuru, Sonuçlara Git,
GÜNLÜK YOKLAMA sekmesi) dokunulmadı.

## 2. Teknik değişiklik özeti

- **Yeni:** `apps/web/src/lib/clipboard.ts` — `panoyaKopyala(metin, basariMesaji, hataMesaji): Promise<boolean>`;
  başarıda `toast.success`, hatada `toast.error`, asla throw etmez. Birim testi:
  `apps/web/tests/clipboard.test.ts` (TDD — önce kırmızı koşu kanıtlandı, sonra 2 test yeşil).
- 8 kopyala noktası yardımcıya taşındı; `apps/web/src` altında `clipboard.writeText` artık
  YALNIZ `lib/clipboard.ts`'te geçiyor (Opus doğrulaması).
- 7 messages.ts dosyasına 8 `kopyalanamadi` anahtarı (bağlantı/metin varyantları) — ham
  string yok, i18n kuralına uygun.
- İletişim logu yazan 3 kopyala noktasında (hatırlatma, tebligat, resmi yazı) log artık
  yalnız kopyalama BAŞARILIYSA yazılır.
- 3 test dosyası kaldırma kararlarının doğal sonucu olarak uyarlandı
  (dashboard/calendar/layout testleri); Opus niyet-koruma incelemesinden geçti, ardından
  Ö1+Ö2 ile iki negatif assertion eklendi (kaldırılan butonlar geri sızarsa test kırılır), 25444e7.

## 3. Commit listesi (8, hepsi yerel)

1. `e1a5f2b` fix(oturum): cikis hatasi kullaniciya bildiriliyor (S01-S03, S15)
2. `bbaf97c` feat(pano): panoya kopyalama yardimcisi hata bildirimiyle eklendi
3. `dcb0a28` fix(butonlar): pano kopyalama hatalari kullaniciya bildiriliyor (S04-S13)
4. `c732972` fix(butonlar): yeniden-gonder yukleniyor durumu, yazdir tekrar tiklama, takvim cift buton (S07, S14, S16)
5. `19ba138` fix(panel): karar geregi yinelenen butonlar kaldirildi (serit linki, ogretmen kisayollari)
6. `12c727d` fix(showcase): olu demo butonlarina ornek toast geri bildirimi baglandi (S17-S22)
7. `25444e7` test(butonlar): G18 kaldirma kararlarina regresyon korumasi eklendi
8. (bu rapor + plan + elle test listesi güncellemesi — docs commit'i)

## 4. Doğrulama

Son durum (`apps/web`, 2026-08-11):

- `npm run build` → `tsc --noEmit` + vite build hatasız (✓ built in 510ms)
- `npm run lint` → temiz (çıktı yok)
- `npm run test` → **145 dosya / 2350 test, tamamı geçti** (38.36s)

Opus bağımsız incelemesi ayrıca kendi koşularıyla aynı sonuçları doğruladı; kontrol
listeleri: Paket A 8/8, Paket B 7/7, Paket C 8/8. `git diff --stat` 32 dosya = kart
kapsamlarının birleşimi, sızıntı yok.

## 5. Kabul kriterleri (görev kartı G18)

- [x] Raporda "kesin sorunlu" listesindeki her madde çözüldü veya soruldu (22/22 çözüldü;
      S17-S22 kararı plan onayında soruldu)
- [x] Sadece onaylanan butonlar kaldırıldı (§3.1 madde 1-2; madde 3 zaten uygulanmıştı)
- [x] Her async butonda hata yakalama var (S01-S13 kapsamındaki tüm noktalar)
- [x] Her uzun işlemde yükleniyor durumu var (S07, S15)
- [x] Sadece ikon içeren her butonda aria-label var (04 raporunda ERISILEMEZ bulgusu yoktu;
      ikon-tek butonların aria-label'ları denetimde doğrulanmıştı)
- [x] `npm run build` hatasız
- [x] Elle test listesi güncellendi (04 raporu §4 — 17 madde yeni beklenen davranışa çevrildi)

## 6. Kapsam dışı bulgular

- `apps/web/src/routes/settings/privacy.tsx:480` — 'İptal' metni hardcoded (04 raporu #59
  notunda da kayıtlı). G18 kapsamına girmediği için dokunulmadı.
- Opus nit'i (bloklayıcı değil): `tests/ui/layout.test.tsx`'teki `/Deneme süren/` regex
  çapası METIN sabiti yerine ham desen kullanıyor — metin değişirse test kırılır; mevcut
  dosya geleneğine uygun bırakıldı.

## 7. Kalan işler

- 🔒 **Kullanıcı adımı — canlı duman testi:** pano izni reddi senaryosu (herhangi bir
  Kopyala butonu, tarayıcıda pano izni engelliyken kırmızı toast görünmeli), çıkış
  butonlarında ağ hatası toast'ı, /health satır Yazdır'a art arda tıklama, /calendar boş
  listede tek buton, /dev/showcase'de 6 demo butonunun toast'ı. Güncel elle test listesi:
  docs/audit/04-buton-envanteri.md §4.
- Buton stil/tasarım işleri bilinçli olarak dışarıda bırakıldı — G28'in kapsamı.
