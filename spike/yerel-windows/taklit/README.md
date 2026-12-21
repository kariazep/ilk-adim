# taklit/ — Supabase platform kabuğunun gömülü PostgreSQL'deki taklidi

Bu klasör ÜRÜN KODU DEĞİLDİR (atılabilir deneme). Gömülü PostgreSQL 17.11 yalın bir veritabanıdır: Supabase'in rolleri, `auth` / `storage` / `realtime` şemaları, `pg_cron` ve `pgTAP` uzantıları yoktur. Projenin 267 migration'ı ve `supabase/seed.sql` bunları varsayar (`auth.uid()` 188 dosyada, `auth.users` 67, `storage.objects` 21, `cron.schedule` 15 dosyada). Migration ve seed DEĞİŞTİRİLMEZ; eksik yüzey burada taklit edilir. `node arac/goc.mjs taklit` bu klasörü sırayla uygular.

## Dosyalar ve sıra

| Sıra | Dosya | Kim yazar | İçerik |
|---|---|---|---|
| 1 | `00-roller.sql` | elle | 15 Supabase rolü, bayraklar, rol düzeyi ayarlar. `authenticator` parolası `${AUTHENTICATOR_PAROLA}` yer tutucusudur |
| 2 | `01-semalar.sql` | elle | `extensions` şeması + ACL, `public` ACL, `pgcrypto` (extensions içinde), `supabase_realtime` yayını, veritabanı düzeyi ayarlar (`${JWT_GIZLI}` yer tutucusu), `supabase_migrations` şeması, `public` varsayılan ayrıcalıkları |
| 3 | `02-pg_cron/` | elle | `pg_cron` TAKLİT uzantısı (control + sürüm betiği); `goc.mjs` bunları `.bin/postgresql/share/extension/` içine kopyalar, migration'daki `create extension if not exists pg_cron;` kurar |
| 4 | `03-auth-storage.sql` | döküm | dev yığınının `auth` + `storage` şemaları (`pg_dump`), ÜRETİLİR |
| 5 | `03b-realtime.sql` | döküm | dev yığınının `realtime` şeması, ÜRETİLİR |
| 6 | `04-sahiplik.sql` | elle | `auth` / `storage` / `realtime` şema ve nesne sahipliği, şema ACL'leri, `storage` varsayılan ayrıcalıkları |
| 7 | `05-acl.sql` | elle (dev ölçümü) | `auth` / `storage` / `realtime` NESNELERİNİN (tablo, dizi, işlev) ACL'leri; aclitem sırası dahil, idempotent |

Ek olarak `arac/pgtap-al.mjs` pgTAP 1.3.3 dosyalarını dev konteynerinden `.bin/` altına alır ve `goc.mjs taklit` en sonda `create extension if not exists pgtap with schema extensions` koşar.

Yer tutucular (`${AUTHENTICATOR_PAROLA}`, `${JWT_GIZLI}`) yalnız `goc.mjs` içinde BELLEKTE doldurulur; değerleri `veri/.parola-authenticator` ve `veri/.jwt-gizli` dosyalarındadır (izlenmez) ve hiçbir çıktıya yazılmaz.

`node arac/goc.mjs taklit` tekrar koşulabilir (`sifirla`, `taklit`, `taklit` hatasız geçer: roller `if not exists`, şemalar `if not exists`, hibe ve `alter default privileges` ifadeleri değişmez, 03 / 03b yalnız `auth` / `realtime` şeması yoksa uygulanır). Migration'lardan SONRA ise yalnız `05` koşar: `01` ve `04` içindeki `alter default privileges ... grant` ifadeleri G40 migration'ının daralttığı yetkileri yeniden açar. Bu yüzden araç, kümede kayıtlı migration varsa `00`–`04` dosyalarını ATLAR ve yalnız `05-acl.sql` dosyasını uygular (stdout tek satır; `olcum/d2-veritabani.json` içindeki `taklit` bölümüne yazılmaz). Taze kümede `05`, `04`ten hemen sonra ve pgTAP kurulumundan önce koşar.

## Elle yazılanlar ↔ dökümden üretilenler

`03` ve `03b` elle düzenlenmez. Yeniden üretim, Docker ve çalışan dev yığını (`supabase_db_anaokulu`) ister:

```
node arac/taklit-uret.mjs
```

Bu komut yalnız OKUR (`docker exec ... pg_dump --schema-only --no-owner --no-privileges --no-comments`). Üretilen dosyalar depoda izlenir; `goc.mjs taklit` dosyalar varsa onları kullanır, yoksa ya da `--yenile` ile üretir. Başlıktaki ilk satırlar kaynak komutu, üretim zamanını ve ifade sayılarını yazar.

### Neden `03b-realtime.sql` ayrı

`20260924100000_g86_platform_duyuru_realtime.sql` migration'ı `realtime.messages` üzerinde politika kurar (`realtime.topic()`) ve tetikleyici işlevi `realtime.send(...)` çağırır. Realtime şeması yoksa bu migration düşer. Realtime dökümü `03`'e katılmaz: ek tablo ve işlev getirir ve `03`'ün ölçütlerini (tablo / işlev sayımı, projeye ait ad geçmemesi) bozardı. Realtime dökümündeki günlük `messages` bölümleri üretim gününe aittir; tarih geçince yeni gün bölümü yoktur ve `realtime.send` hata yerine uyarı verir (dev'deki davranış).

### Atılan ifadeler

Döküm ifadelere bölünür (tek tırnak, çift tırnaklı tanımlayıcı, dolar tırnak ve satır yorumu durumları izlenir; `;` yalnız hepsinin dışındayken ifade sonudur). Şunlar ATILIR, çünkü projenin migration'larından gelir ve gömülüde migration'lar yeniden kurar:

- `CREATE POLICY` ifadelerinin tamamı: `auth` + `storage` dökümünde 19 (hepsi `storage.objects` üzerinde), `realtime` dökümünde 1 (`realtime.messages` üzerinde).
- `auth` kullanıcı tablosundaki profil tetikleyicisi (1): projenin ortak şemasındaki bir işlevi çağırır; o işlev migration'larla gelir.

Beklenen atılan sayısı tutmazsa (`03`: 20, `03b`: 1) araç açık hata verir. Ayrıca pg_dump 17.11'in yazdığı `restrict` / `unrestrict` psql meta komut satırları (başlık ve son) atılır; psql dışında bir istemci için anlamsızdır.

## Sahiplik ve ACL (`04-sahiplik.sql`)

Döküm `--no-owner --no-privileges` ile alındığından nesneler `postgres` sahipli doğar. `04` şu sırayla düzeltir: şema sahipleri `supabase_admin`; tablolar, görünümler, bağımsız diziler, işlevler ve türler `auth` için `supabase_auth_admin`, `storage` için `supabase_storage_admin`, `realtime` için `supabase_realtime_admin` (dev'de `realtime.schema_migrations` `supabase_admin` sahiplidir). Dizi sahipliği EN SON ve yalnız tabloya bağlı olmayanlar için değiştirilir. Şema ACL'leri dev'deki `aclitem` sırasıyla yazılır; sıra önemlidir çünkü parite metin karşılaştırır.

`04` yalnız ŞEMA ACL'lerini ve varsayılan ayrıcalıkları eşitler. `auth` / `storage` / `realtime` NESNELERİNİN (tablo, işlev, dizi) tek tek ACL'leri `05-acl.sql` ile karşılanır (aşağıda); `04` başlık yorumu da bunu `05-acl.sql` dosyasına atıfla söyler (D4b'de güncellendi).

## Nesne ACL'leri (`05-acl.sql`)

- Ne: dev'in `auth` / `storage` / `realtime` şemalarındaki 41 tablo, dizi ve bölümlü üst tablosunun `relacl` değerleri ile 21 işlevinin (22 aşırı yükleme) `proacl` değerleri, dev ölçümünden birebir kopyalanmış değişmezler olarak dosyada durur. Aynı değerler `goc.mjs parite` çıktısındaki `nesneAcl` kümesinin (`olcum/d2-veritabani.json`) `yalnizDev` satırlarıdır.
- Neden: pg_dump `--no-privileges` ile alındığı için döküm nesneleri boş ACL'li doğar. D3'te bu eksik 7 pgTAP dosyasını düşürdü (`permission denied for table objects`).
- Sıra neden önemli: `parite` ACL METNİNİ karşılaştırır ve aclitem sırası hakların verildiği sıradır; dev'de sıra nesneden nesneye değişir. Bu yüzden dosya her nesneyi önce boş ACL'e (`{}`) indirir, sonra öğeleri hedef sırasıyla verir.
- Nasıl: nesne başına (a) iptal kümesi = sahip + hedefteki roller + mevcut ACL'deki roller (NULL ise varsayılan ACL) + işlevse PUBLIC, hepsinden `revoke all ... cascade`; (b) hedef aclitem'ler sırayla: seçeneksiz haklar tek `grant`, `with grant option` olanlar ayrı `grant`; (c) sonda `relacl` / `proacl` metni hedefle karşılaştırılır, farkta nesne adıyla hata verilir. Tek işlemde koşar, hata her şeyi geri alır. Süper kullanıcının `GRANT` komutunda veren rol nesne sahibi olarak yazılır (dev'deki gibi).
- Bölümler: `realtime.messages` günlük bölümleri (`messages_YYYY_MM_DD`) adları tarihle değiştiği için listede yoktur; `pg_inherits` ile bulunur ve dev'de ölçülen kalıpla kurulur (sahip tam, `postgres` `a*r*wdDxtm`, `dashboard_user` tam).
- Dokunulmayanlar: 20 `storage` işlevi ve `storage.migrations`. Dev'de ACL'leri NULL'dır; `revoke` onları `{}` yapar ve pariteyi bozardı.
- Idempotent: her koşuda ACL'ler hedeften yeniden türetilir. Geri alma: yalnız deneme kümesi için `node arac/goc.mjs sifirla`.
- Güncelleme: dev'in ACL'leri değişirse değişmezler dev'den yeniden okunur (`pg_class.relacl`, `pg_proc.proacl`) ve dosya güncellenir; `goc.mjs parite` iki yönde de 0 göstermelidir.

## pg_cron taklidinin sınırları

- Zamanlayıcı YOKTUR: hiçbir iş koşmaz, `cron.job_run_details` kendiliğinden dolmaz. Yalnız tablolar ve işlevler vardır.
- Cron ifadesi DOĞRULANMAZ: gerçek `pg_cron` geçersiz ifadeyi reddeder, taklit metni olduğu gibi saklar.
- Yüzey: `cron.job`, `cron.job_run_details`, `cron.schedule(job_name, schedule, command)` (aynı ad varsa günceller, `jobid` korunur), `cron.schedule(schedule, command)`, `cron.unschedule(job_name | job_id)` (iş yoksa hata verir), `cron.alter_job(...)` (parametre adları gerçek 1.6 ile aynı). `cron.schedule_in_database` yoktur.
- Control dosyası `schema = pg_catalog` der (gerçeğiyle aynı); betik `cron` şemasını kendisi yaratır ve her nesneyi `cron.` ile niteler.

## Bilinen farklar (ayrıntı README ve `olcum/d2-veritabani.json` içinde)

- Gömülüde `postgres` initdb süper kullanıcısıdır; dev'de süper değildir (login + bypassrls). Dev'de yetki hatası veren bir ifade gömülüde geçebilir, tersi beklenmez.
- `supautils` ve `safeupdate` yoktur; `authenticator` için `session_preload_libraries` yazılmaz.
- Dev'de `shared_preload_libraries` içindeki eklentiler (`pg_stat_statements`, `pgaudit`, `pg_net`, `pgsodium`, `supabase_vault`, ...) gömülüde yüklenmez; `uuid-ossp` kurulmaz (migration'lar kullanmaz).
- `search_path` rol ayarı dev'deki ters bölülü kayıtla yazılır (`00-roller.sql` içindeki açıklamaya bak).
