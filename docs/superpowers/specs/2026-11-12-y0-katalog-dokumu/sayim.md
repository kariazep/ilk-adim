# Y0 katalog dökümü — sayımlar

> Üretildi: 2026-11-11T18:06:37.363Z · Araç: `node .claude/araclar/katalog-dok.mjs` (salt okunur) · Kaynak: Docker `supabase_db_anaokulu` (`npx -y supabase@2.122.0 db reset` sonrası; son migration damgası `20261020130000`). Tarihli belge (G107 ölçülmez).
> Gövde kaynağı: `fonksiyonlar.sql` (1167176 bayt, 303 işlev başlığı) — Y2–Y5 kartları gövdeyi buradan ya da
> yerel katalogdan alır; migration metninden değil (tasarım belgesi §5 "Gövde kaynağı").

## Nesne sayımları

| Nesne | Sayı |
|---|---|
| tablo (public) | 90 |
| işlev (public, prokind f) | 303 |
| işlev dışı rutin (public: prosedür / toplam / pencere) | 0 |
| politika (public) | 251 |
| politika (storage) | 19 |
| tetikleyici (public tablolar, dahili olmayan) | 175 |
| tetikleyici (public + auth + storage, dahili olmayan; deneme paritesi tanımı) | 184 (public 175 + auth 1 + storage 8; ayrı sorguyla ölçüldü, araca sonradan eklendi) |
| view (public) | 2 |
| sequence (public) | 3 |
| uygulanan migration (supabase_migrations.schema_migrations) | 267 |
| son migration damgası | 20261020130000 |
| cron işi (cron.job) | 10 |

Parite notu: teknik deneme D2/D4a (dev ↔ gömülü PostgreSQL; `spike/yerel-windows/README.md` D2 tablosu) 90 tablo / 303
işlev / 270 politika (public + storage) / 184 tetikleyici (public + auth + storage) saydı. Bu döküm aynı değerleri verir:
politika 251 + 19 = 270; tetikleyici 175 + 1 + 8 = 184. Sayım kilidi (Y0 planı Görev 4 Adım 3) tutuyor; fark yok.

## Abonelik ölçümleri (Y2 planı "Ölçülen olgular" ile aynı sorgular)

| Ölçüm | Değer |
|---|---|
| abonelik_yok fırlatan işlev | 94 |
| dönemli kanonik blok taşıyan işlev | 70 |
| abonelik_donemi_gecerli çağrı toplamı | 87 |
| kapı-2 kanonik blok taşıyan işlev | 11 |
| ozellik_yok fırlatan işlev | 26 |
| ozellik_yok kanonik blok taşıyan işlev | 26 |
| effective_feature çağıran işlev | 29 |
| abonelik tablolarına başvuran işlev | 115 |
| limit_asildi / personel_limiti içeren işlev | 11 |
| abonelik_yazma_bekci tetikleyicisi taşıyan tablo | 9 |
