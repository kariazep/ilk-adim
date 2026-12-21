# Rapor 90 — C3 QR Kiosk İPTAL · Öğretmen Portalı "Giriş Kontrol (QR)" Yakında Sekmesinin Kaldırılması (Envanter Rev. 2 C3)

**Tarih:** 2026-09-23 · **Spec:** yok (kiosk iptal edildi; sekme kaldırma bounded) · **Plan:**
`docs/superpowers/plans/2026-09-23-g90-giris-kontrol-sekmesi-kaldirma.md` · **Koşu:** `wf_46fe9409` (kabul tur 0; 4 ajan
≈ 0,44 M token / ≈ 9 dk) · **Commit'ler:** `e1952ad4` (docs — iptal) · `0d729e9c` (refactor — sekme kaldırma) · kapanış docs.

## §1 Özet

Envanter Rev. 2'nin son C paketi G90 C3 QR kiosk için brainstorming (architectural yol) başlatıldı. İlk soruda kullanıcı
"ikisi birden" (kiosk kamerayla okutur + veli telefonuyla okutur) seçti; ikinci soruda (kiosk cihaz kimliği) kararını
değiştirip **"kiosk işini iptal edip planlardan silelim"** dedi. Kiosk için spec, plan ve kod üretilmedi; iptal dokümana
işlendi (`e1952ad4`). Ardından iptal edilen özelliği "yakında" diye vaat eden öğretmen portalı **"Giriş Kontrol (QR)"**
Yakında sekmesi, kullanıcının "Kaldır" onayıyla tek Workflow koşusunda söküldü (`0d729e9c`): sekme çubuğu 8 → **7 sekme**,
hepsi gerçek içerik; teacher-portal `YakindaSekme` bileşeni ve `TEACHER_PORTAL_METIN.yakinda` sözlüğü ölü kod olarak silindi.
**C paketinin kod kalemleri tamamen kapalı**; kalan yalnız kapılı C1-E2 (A1) / C11 (A3) / C12 (Netgsm) / C13 (v1.2+) /
C14 (v1.2) + A 🔒 kullanıcı adımları.

## §2 Kapsam ve kararlar

| # | Kalem | Sonuç |
|---|---|---|
| K1 | Okuma yönü (kiosk okutur / veli okutur / ikisi) | Kullanıcı "ikisi birden" seçti — kararın ardından iş iptal edildiği için uygulanmadı; tarihçe olarak §19'da |
| K2 | Kiosk cihaz kimliği (eşleşmiş cihaz jetonu / personel oturumu + PIN) | Soruya yanıt: **"kiosk işini iptal edip planlardan silelim"** → C3 İPTAL (gerekçe belirtilmedi) |
| K3 | Dokümandan silme | teknik-mimari §11.1 #31 `/kiosk` ❌ · §7.3 `checkin_tokens` ertelenmiş tablo listesinden · §14.1 / §14.3 kapsam-dışı listeleri · §15.1 v1.1 satırı · §19 2026-09-23 satırı · envanter Rev. 2 C3 + G90 satırları (`e1952ad4`) |
| K4 | Öğretmen portalı Yakında sekmesi | Kullanıcı **"Kaldır"** (AskUserQuestion) → `giris` sekmesi, `QrCode` ikonu, `YakindaSekme` (teacher-portal), `sekmeler.giris` + `yakinda` sözlüğü kaldırıldı; `features/announcements/components/yakinda-sekme.tsx` BAĞIMSIZ bileşen KALIR (Toplu İletişim sekmesi hâlâ Yakında), yalnız yorum atfı düzeltildi |
| K5 | Eski `?sekme=giris` yer imleri | Yönlendirme/alias EKLENMEDİ — `teacher.tsx`'in mevcut "tanınmayan değer → Mesajlar" kuralıyla düşer; testle ölçüldü |
| K | Kapsam dışı | kiosk keşif bulguları (§5) yalnız kayıt; `components/ui/sekme-cubugu.tsx`, showcase, e2e, `_headers`, migration dokunulmadı |

## §3 Commit'ler

| Commit | Tip | İçerik |
|---|---|---|
| `e1952ad4` | docs | C3 QR kiosk İPTAL — teknik-mimari (§7.3, §9.7, §11.1 #29a/#31, §14.1, §14.3, §15.1, §19) + envanter Rev. 2 (GÜNCELLEME 2026-09-23, C3, G90) |
| `0d729e9c` | refactor | Sonnet-A: `sekme-cubugu.tsx` (`giris` birleşim/`SEKMELER`, `QrCode` import'u, yorumlar) · `routes/portal/teacher.tsx` (zincir `SubeTaslaklariSekmesi` ile kapanır, `YakindaSekme` import'u + else dalı) · `teacher-portal/components/yakinda-sekme.tsx` SİLİNDİ · `teacher-portal/messages.ts` (`sekmeler.giris`, `yakinda` bloğu, "bracket erişimi ZORUNLU" yorumları) · announcements 2 dosya yalnız yorum. Sonnet-B: `teacher-portal.test.tsx` (`it.each(giris)` silindi; G90 negatif testi 7 sekme + `/Giriş Kontrol/` YOK; `?sekme=giris` → Mesajlar; "8 sekme" başlığı 7) · `teacher-portal-gelisim/gunluk-akis/ilac.test.tsx` `yakinda.aciklama` negatif satırları |
| (kapanış) | docs | rapor 90 + plan dosyası + teknik-mimari (§9.7, §11.1 #29a, §19 G90 satırı devamı) + envanter Rev. 2 (GÜNCELLEME, C3, G90) + hafıza |

## §4 Koşular ve kapılar

| Koşu | Ajan | Token | Süre | Sonuç |
|---|---|---|---|---|
| `wf_46fe9409` | Opus böl → Sonnet-A ‖ Sonnet-B → Opus denetim (4 ajan) | ≈ 0,44 M | ≈ 9 dk | **kabul tur 0**; 3 düşük bulgu: B mutasyon kanıtını koşmadı (çıkarım deterministik: `e1952ad4` ağacında 8 sekme vardı) · `grep -c "'giris'"` = 1 sayımı URL değil yorum satırından · plan dosyası docs commit'ine |

Opus denetimi kendi koştu: sahiplik `git diff --name-only` 10 dosya tamamı kapsamda · kabul grep'leri 0/0/0/0/0 ·
`git diff -U0` announcements yalnız `//` satırları · `tsc --noEmit` 0 · `eslint` 9 dosya `--max-warnings=0` 0 · hedefli vitest
4 dosya 98 / 98 · TAM vitest 416 / **7516** (G89 kapanışı 7515; net +1 = 1 silinen, 2 yeni test).

Fable kapısı (`0d729e9c` öncesi): `npm run build` ✓ (2,22 s) · `npm run lint` 0 · TAM vitest 416 / 7516 (100 s) ·
`check:bundle` 243,13 KB / 260 KB (G89: 243,14 — sekme çubuğu tembel `teacher` chunk'ında, ilk yük etkilenmedi). Migration yok,
EF yok, pgTAP/deno/e2e etkilenmedi (e2e yalnız `sekmeler.taslaklar`ı kullanır — `sube-dagitimi.spec.ts`).

## §5 Kapsam dışı / devirler

- **Kiosk keşif bulguları (ileride gündeme gelirse; hafıza `qr-kiosk-iptal`):** `apps/web/public/_headers`
  `Permissions-Policy: camera=()` tüm sitede kamerayı kapatır — kiosk kamera isteseydi `/kiosk` yoluna özel `camera=(self)` gerekirdi
  (SPA içi geçişte belge başlığı değişmez, tam yeniden yükleme şart) · repoda QR kütüphanesi yok; iPad Safari `BarcodeDetector`
  desteklemez → tarama (ör. `qr-scanner`) + üretim (`qrcode`) yeni bağımlılık · `save_attendance` INVOKER öğretmeni kendi sınıfına
  daraltır; kapı kiosku sınıf-bağımsız yazmak için eşleşmiş cihaz jetonu (`kiosk_devices`) + `verify_jwt=false` EF (`/kura/:kod`
  emsali) gerekirdi.
- **Docs devri (bu turda dokunulmadı):** teknik-mimari §15.1 v1.1 satırında "analitik raporlar (+StatDelta) (⬜ talep gelince)"
  işareti bayat — G87 kapattı (rapor 87); bir sonraki envanter senkronunda ✅ yapılmalı.
- `features/announcements/components/yakinda-sekme.tsx` (Toplu İletişim Yakında bloğu) KALIR — C1-E2 (A1) kapandığında değerlendirilir.
- Eski uygulamanın kiosk tasarım notları (`docs/arsiv/eski-uygulama/ROADMAP.md:165`, PRELAUNCH_AUDIT FAZ-F2) arşivde; taşınmaz.

## §6 Dersler

1. **Brainstorming'in ilk iki sorusu iptal kararı üretebilir:** okuma yönü + cihaz kimliği soruları kiosk'un gerçek yükünü
   (kamera izni + yeni bağımlılık + cihaz kimliği + sınıf-bağımsız yazma yolu) görünür kıldı; kullanıcı işi iptal etti. İptal de
   bir teslimattır: doküman (tek doğru kaynak) ve envanter aynı turda güncellenir, "talep gelince" kaydı bırakılmaz.
2. **İptal edilen özelliğin arayüz izleri ayrı soruyla kapatılır:** "Yakında" yer tutucusu iptal edilen bir özelliği vaat ediyordu;
   kaldırma kararı kullanıcıya açıkça soruldu (kod silme = kullanıcı onayı, CLAUDE.md).
3. **Grep ölçütü yine yorum saydı:** `grep -c "'giris'" ≤ 1` sayımı URL literalini değil yorum satırını yakaladı (URL `?sekme=giris`
   tırnaklı desene uymaz). Ölçüt kod-desenli yazılmalı (`id: 'giris'`, `sekme=giris` gibi) — rapor 75/76 dersinin tekrarı.
4. **Mutasyon kanıtı istendiğinde koşulmalı:** Sonnet-B "stash/patch koşulmadı" diyerek çıkarım yazdı; bu kez deterministikti ama
   kart açıkça "kırmızı gözlemi" istiyorsa kanıtsız beyan bulgudur (Opus düşük düzeyde işaretledi).
5. **Küçük iş ölçeği:** 10 dosyalık kaldırma tek koşu, tur 0, ≈ 0,44 M token / 9 dk — G89 dalgalarının (≈ 1–1,9 M) 1/3'ü;
   Fable'ın plan kartında dosya gerçeklerini satır numarasıyla vermesi Opus bölmesini ve Sonnet keşfini kısalttı.
