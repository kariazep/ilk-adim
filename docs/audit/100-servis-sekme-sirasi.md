# Rapor 100 — G100: /transport sekme sırası Şoförler → Güzergahlar

Tarih: 2026-10-02 · Dal: `dev` (yerel; push kullanıcı talebiyle) · Yol: bounded (brainstorming) — spec/plan dosyası yok, tasarım sohbette onaylandı.
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet`, tek koşu `wf_3b8846b2` (dosya yoluyla çağrıldı; kabul tur 0; 3 ajan — Opus bölme, Sonnet-A, Opus denetim; ≈ 0,49 M token / 151 araç çağrısı / ≈ 28 dk). Kod commit'i: `54398a58`. Bu rapor: docs commit'i.

## 1. Kapsam ve karar

Kullanıcı talebi (2026-10-02): "Servis sekmesinde 'Şoförler' ve 'Güzergahlar' sekmelerinin yerleri değiştirilsin: hiyerarşik sıraya uygun olarak önce 'Şoförler', sonra 'Güzergahlar' gelsin."

Keşif: sıra tek dizide (`servis-sekme-cubugu.tsx` `SEKMELER`); varsayılan sekme parametresiz `/transport` için `'guzergahlar'` (`routes/transport/index.tsx`); öğretmen Şoförler sekmesini görmez (`soforlerGorunur=false`). e2e `operasyon.spec.ts` ve mevcut 18 vitest testi sekmeyi adla seçer, sıraya bağlı iddia yoktu.

| Soru | Kullanıcı yanıtı |
|---|---|
| Kapsam: yalnız sıra mı, varsayılan sekme de Şoförler mi | "Yalnız sıra değişsin (Recommended)" — varsayılan Güzergahlar KALIR |

Gerekçe (dar kapsam): varsayılanı Şoförler yapmak `index.tsx`'te role duyarlı geri dönüş, 2 mevcut test, e2e `operasyon.spec.ts` ve teknik-mimari §18c yeniden yazımı isterdi; talep "yerleri değiştirilsin" idi.

## 2. Değişen dosyalar (5)

| Dosya | Değişiklik |
|---|---|
| `apps/web/src/features/transport/components/servis-sekme-cubugu.tsx` | `SEKMELER` öğe sırası: `soforler`, `guzergahlar`; başlık yorumu ve G100 notu |
| `apps/web/src/features/drivers/messages.ts` | `sekmeler` anahtar sırası görünür sırayla hizalı (değerler birebir); yorum |
| `apps/web/src/routes/transport/index.tsx` | yalnız yorum (G21 Faz 5-A cümlesi + G100 notu); `: 'guzergahlar'` geri dönüşü aynen |
| `apps/web/tests/routes/transport-soforler.test.tsx` | yeni `describe('TransportPage — sekme sırası (G100)')`: owner `[Şoförler, Güzergahlar]`, teacher `[Güzergahlar]` (`getAllByRole('tab')` dizi sırası, `toEqual`); mevcut 18 test değişmedi |
| `teknik-mimari.md` | §18c satırına sıra notu; §19 karar satırı |

Değişmeyenler: sekme kimlikleri, `?sekme=` URL değerleri, i18n metinleri, varsayılan sekme, `soforlerGorunur` süzgeci, panel JSX'i, `components/ui/sekme-cubugu.tsx`, e2e spec'ler, `nav-items.ts`, `router.tsx`.

## 3. Koşu

| Koşu | Durum | Not |
|---|---|---|
| `wf_3b8846b2` | kabul tur 0 | Bölme Opus'u tek parça verdi (5 dosya ≈ 30 satır; kod ve test birbirine bağlı; Sonnet-B boş). Sonnet-A önce testi yazıp kırmızı gördü (owner sırası `['Güzergahlar','Şoförler']`), sonra diziyi çevirdi. Denetçi 3 düşük bulgu yazdı, hiçbiri ret nedeni değil; devir yok. |

Bölme notundan tarama (temiz): e2e `operasyon.spec.ts` yalnız varsayılana gider ve konumsal seçici kullanmaz; `scripts/ui-tarama.mjs` yalnız URL listesi; `login.test.tsx`/`yonlendirme.test.ts` yalnız `?sekme=soforler` dizesi; `DRIVERS_METIN.sekmeler` için anahtar sırasına duyarlı kullanım yok; Yardım Merkezi kataloğunda konuma dayalı sekme anlatımı yok; `audit-katalog-dokuman-paritesi.test.ts` teknik-mimari'den yalnız §7.2c okur. EOL korunmuş: `index.tsx` ve test dosyası `w/crlf`, öteki üç dosya `w/lf`.

## 4. Denetim bulguları

| # | Gideren | Ciddiyet | Bulgu | Sonuç |
|---|---|---|---|---|
| 1 | sonnet | düşük | İki kanıt özeti komutun üretmediği ek bilgi taşıyordu (G99 satır numarası kanıtına komşu satırlar; bayt sayımı kanıtına satır farkları). İçerik doğru, biçim kuralı ihlali. | Ret nedeni değil; denetçi ayrı komutla doğruladı. Ders: özet yalnız o komutun çıktısı. |
| 2 | fable | düşük | Plan K9 tabanı `(4)` yazıyordu; gerçek 5 (`soforlerGorunur` 2 yorum + 3 kod). | Bölme Opus'u kartta 5'e düzeltti; ölçütün özü ("öncekiyle aynı") karşılandı. Fable kusuru: taban sayısı plan yazılırken komut koşularak ölçülmeliydi. |
| 3 | fable | düşük | Plan K8 ölçüm ifadesi `awk -F'\|' 'NF'` hücre saymaz. | Kart `sed 's/[\][\|]//g' \| tr -cd '\|' \| wc -c` ölçüsünü kullandı (G100 satırı 4 yapısal çizgi = §19 başlığı). Fable kusuru: ölçüm komutu denenmeden yazıldı. |

`kartDisiYonlendirilen`: boş (devir yok).

## 5. Kapılar (Fable, kod commit'inden önce)

| Kapı | Sonuç |
|---|---|
| `npx vitest run tests/routes/transport-soforler.test.tsx` | 20/20 (taban 18) |
| `npx vitest run` (tüm paket) | 480 dosya / 8545 test yeşil (G99 kapanışı 8543 + 2) |
| `npx tsc --noEmit` | 0 hata |
| `npm run build` | yeşil (≈ 1 sn, chunk uyarısı bilinen) |
| `npm run lint` | yeşil |

🔒 Kullanıcı adımı: deploy kararı (sürüm toplu push politikası); canlıda `/transport` sekme sırası gözle kontrol.

## 6. Dersler

1. Kabul ölçütündeki her sayı ve her ölçüm komutu plan yazılırken gerçekten koşulur (K8/K9 kusurları iki Fable bulgusu üretti; bölme Opus'u telafi etti ama ölçüt kusuru Fable'ın işidir).
2. Bounded yol işe yaradı: spec/plan dosyası açılmadı, tasarım + tek karar sorusu sohbette çözüldü, tek koşu tur 0 kapandı.
