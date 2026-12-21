# Rapor 94 — G94: Açık kalemler — `/attendance/alerts` PostgREST gömme belirsizliği (HTTP 300), e2e regresyon kapısı, eski AdminTablo yorumu

Tarih: 2026-09-25 · Dal: `dev` (yerel; push aşama kapanışında) · Plan `docs/superpowers/plans/2026-09-25-g94-acik-kalemler.md` (`4cb48239`) · Önceki: rapor 93.
Kod commit: `5ccd41f1`. Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet` (`wf_67061873`, 4 ajan, 26 dk, ≈0,66 M; kabul tur 0).

## 1. Kapsam ve karar

Rapor 93 §6'daki iki açık kalem ("Önce açık kalemleri halledelim", 2026-09-25; plan onayı: "Onayla, koşuyu başlat").

| # | Kalem | Sonuç |
|---|---|---|
| 1 | `/attendance/alerts` yönetici oturumunda "Uyarılar yüklenemedi" | Kök neden bulundu ve giderildi (§2); e2e regresyon kapısı eklendi |
| 2 | `e2e/platform-duyuru-realtime.spec.ts:128-131` eski `AdminTablo` yorumu | G93-G sözleşmesine çekildi (yalnız yorum) |

## 2. Kök neden (systematic-debugging, kanıtlı)

- Ağ izi: `GET /rest/v1/attendance_alerts?select=…,children(…),attendance_alert_rules(…),guardians(…)` → **HTTP 300**; konsol/HTTP ≥ 400 yok (istemci hatayı "yüklenemedi" diye gösteriyordu).
- Şema (G24, `20260816100000_g24_uyari_sema.sql`): `attendance_alerts` → `children` ve → `attendance_alert_rules` için ikişer yabancı anahtar (basit + org izolasyonu için bileşik). PostgREST birden çok ilişki görünce gömmeyi belirsiz sayar (`PGRST201`).
- Sorgu: `features/attendance-alerts/api.ts` `ATTENDANCE_ALERT_DETAY_SELECT` (G24 Faz 5, `db35baf8`, 2026-08-15) ipucusuz gömüyordu; tüketiciler uyarı ekranı (3 sekme) ve öğrenci detayı devamsızlık bölümü. Yani sayfa G24'ten beri bozuktu; `main` aynı kodu taşır → **canlıda da bozuk** (e2e kapsamı yoktu, vitest istemciyi taklit eder).
- Hipotez testi (curl, kurucu JWT): ipucusuz → 300; `children!attendance_alerts_child_id_fkey(...)` + `attendance_alert_rules!attendance_alerts_rule_id_fkey(...)` → 200.
- Yayılım: `pg_constraint`'te aynı hedefe ≥ 2 FK olan 24 tablo çifti tarandı; frontend'de ipucusuz gömme yalnız bu iki satır (`data-export/paketler.ts` zaten ipucu kullanıyor).

## 3. Yapılanlar

- `api.ts`: iki gömmeye ilişki ipucu; mapper/tipler/imzalar aynı; bölüm yorumu G94.
- `tests/features/attendance-alerts-api.test.ts`: ipucu bekçisi (`select` argümanı iki ipucunu içerir, ipucusuz desen yok); mevcut iddia ipuçlu forma sıkılaştı.
- `e2e/uyarilar.spec.ts` (yeni) + `helpers/kurulum.ts` (yalnız ekleme): okul + sınıf + çocuk + kural + uyarı fikstürü (servis rolü) → kurucu `/attendance/alerts` Bekleyen sekmesinde uyarı, üç sekmede hata başlığı 0, `/children/:id` devamsızlık bölümünde uyarı. Kırmızı-önce kanıtı Opus'ça yeniden üretildi: ipucusuz build ile spec kırmızı ("Uyarılar yüklenemedi"), ipuçlu build ile yeşil.
- `e2e/platform-duyuru-realtime.spec.ts`: yalnız yorum.

## 4. Kapı (Fable)

| Kapı | Sonuç |
|---|---|
| build / lint / tsc | 0 |
| vitest | 461 dosya / 7 816 |
| pgTAP | 139 dosya / 6 620 PASS |
| e2e (`db reset → test db → e2e`, 33 spec) | 32/32 (yeni `uyarilar.spec` dahil) |
| Tarayıcı (dev sunucu, seed yönetici) `/attendance/alerts` | sorgu 200 (ipuçlu), "Bekleyen uyarı yok" boş durumu; hata metni yok |

## 5. Dersler

1. PostgREST'te bir tabloya aynı hedefe ikinci bir FK (bileşik izolasyon anahtarı) eklendiğinde o hedefe TÜM gömmeler `!fkey` ipucu almalıdır; ipucusuz gömme sessiz 300'dür (konsolda hata yok). Yeni bileşik FK ekleyen migration'ın kabul ölçütüne "ilgili select'ler ipucu taşır" yazılır.
2. Bu sınıf hata yalnız gerçek PostgREST'e karşı görünür: kritik okuma ekranları için en az bir e2e dumanı şart (vitest mock'u yakalayamaz).
3. Önizleme sunucusu (4173) eski `dist/` ile ayakta kalabilir; e2e kapısından önce port kontrolü + yeniden build.

## 6. Açık kalemler

- Canlıda `/attendance/alerts` bu commit dev'e push edilip `main`'e alınmadan düzelmez (kullanıcı kararı: push/PR zamanı).
- Diğer 23 çift-FK tablo çiftinde bugün ipucusuz gömme yok; ileride eklenecek gömmeler için ders 1 geçerlidir.
