# Y6-2 — Veritabanı çekirdeği (paket kartı)

> **DURUM: ONAYLI 2026-12-08 — kullanıcı "Onay, başlat":** kart geneli · dört paket ve üç evre (G1 — aşama planı
> taslağından sapma) · lider kararları G1 … G15 itirazsız. Bu kararlar bağlayıcıdır.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md` (Y6-2 satırı, Global Constraints,
> "Modül yerleşimi", Review Focus 1, 4 ve 5). Bağımlılık koşusu DEĞİLDİR: yeni npm paketi ve ağdan indirme YOK.

**Hedef:** Uygulamanın veritabanı tarafı Electron'dan bağımsız, düz Node modülleri olarak yazılır: veri kökü ve yollar,
PostgreSQL ile PostgREST'i ("PostgREST": veritabanını HTTP üzerinden sunan küçük sunucu) başlatıp durduran süreç
denetçisi, boş bir klasörden 291 migration'lı tam şemayı kuran ve yarıda kesilmiş kurulumdan toparlanan göç koşucusu.
Yanında üç doğrulama aracı: Supabase taklit SQL'inin üreticisi, gömülü veritabanını Docker'daki geliştirme
veritabanıyla karşılaştıran parite aracı ve 116 pgTAP dosyasını gömülü veritabanında koşan koşucu. Bu koşunun sonunda
pencere, ağ geçidi ya da ekran YOKTUR; Y6-4 ve Y6-5 bu modülleri çağırır.

**Yaklaşım:** Denemedeki (`spike/yerel-windows`) ölçülmüş kod ürün kalitesine TAŞINIR (tasarım K-YW-44): TypeScript,
test, hata yolu ve sır disiplini eklenir; ölçülmüş davranış değiştirilmez. Üç evre: **Evre A** P1 (taklit) ile P2
(yollar + süreç denetçisi) paralel → **Evre B** P3 (göç koşucusu) → **Evre C** P4 (parite + gömülü pgTAP + API
dumanı). Her evreden sonra lider denetler; sonraki evre ancak önceki kabul edilince açılır.

**Taban:** HEAD `ffa99b1f` (`dev`, origin'in 3 commit önünde), çalışma ağacı temiz. `apps/desktop` vitest 3 dosya / 31
test · `apps/web` vitest 398 dosya / 7 205 test · pgTAP (Docker) 116 dosya / 4 952 iddia · e2e 30 spec (bu koşuda e2e
KOŞULMAZ: `apps/web/src`, `supabase/` ve `packages/` değişmez). Migration YOK. Node 24.18.0.

## Kanıt (lider ölçtü, 2026-12-08)

| Olgu | Ölçüm |
|---|---|
| Migration | `supabase/migrations` 291 dosya; son `20261212100000_y5_hazirlayan_alani.sql`. Docker veritabanında kayıtlı 291, en büyük sürüm aynı |
| Docker yığını | ayakta; `supabase_db_anaokulu` sağlıklı; PostgreSQL 17.11 |
| Ürün ikilileri (`apps/desktop/.bin`) | `postgres --version` → 17.12 (`.surum` 17.12.0); `bin` altında `initdb`, `pg_ctl`, `psql`, `postgres`, `pg_dump`, `pg_amcheck`, `pg_isready`; `share/extension` 48 `.control`, aralarında `pgcrypto` ve `amcheck` VAR, `pg_cron` ve `pgtap` YOK; ICU DLL sürümü 79. `postgrest` klasörü: `postgrest.exe` + 23 DLL |
| Deneme ikilisi | `spike/yerel-windows/.bin/postgresql` → 17.11. Aşağıdaki deneme ölçümleri 17.11 ile yapıldı; **291 migration 17.12 ikilisiyle ilk kez bu koşuda uygulanır (ölçülmedi)** |
| Deneme araçlarıyla bugünkü göç | `node arac/goc.mjs hepsi` → `GOC_OK migration=291/291 tohum=true parite=4`; migration 42,5 sn, uçtan uca 54,5 sn, küme 76 MB. En yavaş dosya 387 ms |
| Parite kümeleri (Docker / gömülü) | tablolar 72 / 72 · işlevler 178 / 178 · politikalar 116 / 116 (public 103 + storage 13) · tetikleyiciler 81 / 81 · zamanlanmış işler 6 / 6 · varsayılan haklar 6 / 6 · şema hakları 4 / 4 · RLS 3 / 3 · nesne hakları 84 / 84; hepsinde "yalnız birinde olan" 0. İşlev gövdesi farklı 0. 30 adlık Türkçe sıralama (varsayılan ve `tr-x-icu`) eşit |
| Bilinen farklar | Uzantı — yalnız Docker'da: `pg_stat_statements`, `supabase_vault`, `uuid-ossp`; yalnız gömülüde: `pgtap` (deneme kalıcı kuruyor; ürün kümesine kurulmaz — G10). Ayar — 22 ayarın 8'i farklı: `lc_time`, `lc_numeric`, `lc_messages`, `lc_monetary` (Docker `en_US.UTF-8`, gömülü `en-US`), `wal_level` (`logical` / `replica`), `cron.database_name` (`postgres` / tanımsız), `extra_float_digits` (0 / 1), `shared_preload_libraries` (on bir kitaplık / boş). Yerel ayar: sağlayıcı ICU, `en-US`, UTF8 eşit; ICU sürüm alanı farklı |
| Gömülü pgTAP (deneme koşucusu) | 115 dosya / 4 944 iddia, hepsi geçti, kırılan dosya 0, 17,5 sn. Koşucu yalnız `supabase/tests/database` klasörünü tarıyor; `supabase/tests/veli_portali.sql` (`plan(8)`) dışarıda kalıyor: 115 + 1 = 116, 4 944 + 8 = 4 952 |
| Docker pgTAP tabanı | `node .claude/araclar/pgtap-dosya-kos.js --hepsi` → "Dosya 116, geçen iddia 4952, kalan dosya 0" |
| Deneme taklit dosyaları | `00-roller.sql` 117 satır (15 rol; yer tutucu `${AUTHENTICATOR_PAROLA}` 1 kez) · `01-semalar.sql` 61 (`${JWT_GIZLI}` 1 kez, `pgcrypto`, `supabase_migrations.schema_migrations`) · `02-pg_cron/` iki dosya (7 + 126) · `03-auth-storage.sql` 2 902 ve `03b-realtime.sql` 1 364 (2026-11-09'da üretildi) · `04-sahiplik.sql` 146 · `05-acl.sql` 233. Bugünkü `parite` ölçümü bu dosyalarla alındı |
| Üreticinin atacağı ifadeler | Docker kataloğunda politika: `storage` 13, `auth` 0, `realtime` 0; `auth` şemasında kullanıcı tetikleyicisi 1 (`on_auth_user_created`). Bugün atılacak ifade: `03` için 14, `03b` için 0. Deneme üreticisi 20 ve 1'i SABİT yazıyordu (Y5 politikaları düşürdü) |
| pgTAP kaynağı | kapsayıcıda `/nix/store/` altında adı `-pgtap-1.3.3` ile biten TEK dizin; `share/postgresql/extension` altında 20 dosya. Ağdan indirme değil |
| Satır sonu | `core.autocrlf=true`, `.gitattributes` yok. `git ls-files --eol supabase/migrations`: dizinde 291'i LF, çalışma ağacında 99'u CRLF. Migration'larda 35 273 CR, LF'siz tek CR 0, BOM 0; tohum + testlerde 23 508 CR. Docker'da 178 `public` işlevinin 44'ünün gövdesinde CR var (Supabase CLI satır sonunu düzeltmiyor) |
| API dumanı adayları | `public.current_org_ids()` argümansız; `service_role` ve `authenticated` çalıştırabilir, `anon` çalıştıramaz; `service_role` ile hatasız, 0 satır. `public.organizations`: `service_role` okur, `anon` okuyamaz; `supabase/seed.sql` bir okul satırı ekler |
| Portlar | 544xx ve 545xx aralığında dinleyen yok; deneme 54401 … 54423 kullanır |
| `apps/desktop` düzeni | `tsconfig.json` `src`, `arac`, `tests` klasörlerini denetler; vitest `tests/**/*.test.ts`; `npm run derle` `src` → `dist`; `eslint .`. `src/ana/giris.ts` geçici (Y6-3 yeniden yazar) |
| Depo yolu | `e:\Proje\Kayıt` — `ı` içerir: ikili (program) yolu her geliştirme koşusunda ASCII dışıdır |
| Lider araçları | `.claude/araclar/pgtap-dosya-kos.js`, `satir-atif-tara.js`, `tablo-tara.js` yerinde |

Ölçüm sırasında denemenin izlenen iki ölçüm dosyası (`spike/yerel-windows/olcum/d2-veritabani.json`, `d3-pgtap.json`)
yeniden yazıldı ve `git checkout` ile geri alındı; çalışma ağacı temiz. Denemenin git dışı kümesi (`veri/pg`) bugünkü
291 migration'la yeniden kuruldu.

## Karar noktası (kullanıcı)

Yeni ürün kararı yok. Onay verirken özellikle iki lider kararına bakılması istenir:

- **G1 — paketlerin dizilişi plandaki taslaktan farklı** (üç evre; parite aracı P1'den P4'e geçti).
- **G7 — yarım kalmış kurulum klasörü silinir.** Kurulum hiç tamamlanmamışsa (bitiş işareti yoksa) veritabanı
  klasörü silinip baştan kurulur; kurulumu tamamlanmış bir veritabanı hiçbir koşulda silinmez.

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **G1 — Dört paket, üç evre (aşama planı taslağından sapma).** Plan "P1, P2, P3 paralel → P4" diyordu. Göç koşucusu
  (P3) çalışan bir kümeye (P2) ve taklit dosyalarına (P1) muhtaç: paralel yazılırsa işçi kendi kabul döngüsünü
  kapatamaz. Parite aracı da kurulmuş bir küme ister; bu yüzden P1'den P4'e alındı. Diziliş: Evre A **P1** taklit +
  üretici (`medium`) ∥ **P2** yollar + süreç denetçisi (`high`) → Evre B **P3** göç koşucusu (`high`) → Evre C **P4**
  parite + gömülü pgTAP + API dumanı (`high`; sahte yeşil riski bu pakettedir). Evre A'da P1 ile P2 birbirinden hiçbir
  şey ithal etmez.
- **G2 — Taklit katmanı:** elle yazılmış altı dosya (`00`, `01`, `02-pg_cron/` iki dosya, `04`, `05`) denemeden
  TAŞINIR — yorum satırları dışında birebir (bugünkü parite ölçümü bu dosyalarla 0 fark verdi). `03` ve `03b` Docker
  kataloğundan yeniden ÜRETİLİR. Üretici atılacak ifade sayısını sabit yazmaz, katalogdan sayar.
- **G3 — Sırlar girdi olarak gelir, bu koşuda saklanmaz.** Çekirdek `VeritabaniSirlari` nesnesi alır (A2); saklama ve
  üretim Y6-5'in işidir (`cekirdek/sirlar`). Değerler yalnız `[A-Za-z0-9_-]` karakterlerinden oluşur (SQL metnine ve
  bağlantı adresine kaçışsız, hatasız girsin diye); parolalar en az 24, JWT gizlisi en az 32 karakter. Araçlar ve
  testler her koşuda tek kullanımlık rastgele değer üretir ve hiçbir yere yazmaz. Tek istisna `initdb`in parola
  dosyasıdır: veri kökünün `calisma` klasöründe yaratılır, `initdb` biter bitmez (hata olsa da) silinir.
- **G4 — Veri kökü ve portlar:** A1 tablosu. Paketsiz çalıştırmada `ILKADIM_VERI` zorunlu, mutlak ve yalnız ASCII;
  paketli sürümde veri kökü `%ProgramData%\IlkAdim`, `ILKADIM_VERI` yok sayılır. Tercih edilen portlar: ürün
  54480 / 54481, paketsiz 54490 / 54491; port doluysa işletim sisteminden boş port alınır. Testler tercih olarak 0
  verir (doğrudan işletim sistemi seçer): test dosyaları yan yana koşarken çakışmaz.
- **G5 — Örnek kilidi adlandırılmış kanaldır** ("named pipe": Windows'ta süreçler arası ad verilen bağlantı noktası):
  `\\.\pipe\ilkadim-<küçük harfe çevrilmiş mutlak veri kökü yolunun SHA-256 özetinin ilk 16 hanesi>`. Kilit dosyası DEĞİL: süreç ölünce işletim sistemi
  kanalı kendisi bırakır, bayat kilit kalmaz. Aynı veri kökünü ikinci kez başlatmak `VeriKokuKullanimdaHatasi` verir.
- **G6 — Yetim sunucu:** kilit alındıktan sonra küme hâlâ çalışıyorsa (önceki süreç ölmüş, PostgreSQL açık kalmış)
  önce `pg_ctl stop -m fast` ile durdurulur, sonra seçilen portla yeniden başlatılır. Sahipsiz sunucuya bağlanılmaz.
- **G7 — Kurulum işareti ve yarım kurulum:** `veritabaniniHazirla` ilk kurulumun EN SON adımında
  `<veriKoku>\pg\ilkadim-kurulum.json` dosyasını yazar. İşaret küme klasörünün içindedir: kümeyle birlikte taşınır,
  ondan ayrı düşemez. `pg` klasörü var ama işaret yoksa kurulum hiç tamamlanmamıştır (işaret yazılmadan panel
  açılmaz, kullanıcı verisi olamaz): klasör silinir, baştan kurulur. İşaretli küme HİÇBİR koşulda silinmez; bekleyen
  migration varsa sırayla uygulanır. Silmeyi yalnız süreç denetçisinin `kumeyiSil` işlevi yapar (A4): işaret dosyası
  VARSA reddeder; yol `veriKoku`nun doğrudan altında ve adı `pg` değilse reddeder.
- **G8 — Her migration tek işlemdir:** dosyanın gövdesi ile `supabase_migrations.schema_migrations` kayıt satırı AYNI
  `--single-transaction` çağrısında gönderilir. Denemede kayıt ayrı çağrıydı: arada kesilirse migration uygulanmış ama
  kayıtsız kalır, sürdürme "zaten var" hatasıyla düşerdi. Kayıt sütunları denemedeki gibidir (`version`, `name`).
- **G9 — Satır sonu:** migration, taklit, tohum ve test metinleri psql'e gönderilmeden bellekte `\r\n` → `\n` çevrilir
  ve baştaki BOM atılır (A8 `metniHazirla`). Dosyalara dokunulmaz. Böylece işlev gövdeleri derleme makinesinin satır
  sonu ayarına bağlı kalmaz (bugün çalışma ağacında 99 migration CRLF).
- **G10 — Uzantı dosyaları:** PostgreSQL 17 uzantı dosyasını yalnız kendi `share\extension` klasöründe arar. Göç
  koşucusu `taklit\02-pg_cron` altındaki iki dosyayı `<pgKoku>\share\extension` altına kopyalar (içerik aynıysa
  dokunmaz). pgTAP dosyaları yalnız `arac/pgtap-al.ts` ile, yalnız geliştirme makinesinde aynı klasöre konur; ürün
  kümesine pgTAP KURULMAZ, koşucu onu kendi tek kullanımlık kümesine kurar. (Y6-8 notu: `pgtap*` dosyaları pakete
  girmez.)
- **G11 — Araçlar ölçüm dosyası yazmaz.** Her araç tek satırlık son satır sözleşmesi ve çıkış koduyla konuşur; sayılar
  bu kartın "Koşu kaydı"na lider tarafından yazılır. `package.json` değişmez (komutlar `node arac/<ad>.ts`).
- **G12 — Bütünleşik testler gerçek ikililerle koşar.** `.bin` yoksa test ATLANMAZ, "önce `npm run indir`" mesajıyla
  DÜŞER. Her test kendi tek kullanımlık veri kökünü `os.tmpdir()` altında kurar (A9), sonunda sunucuları durdurur ve
  klasörü siler. `vitest.config.ts` değişmez; uzun testler süre sınırını test içinde verir.
- **G13 — Dokunulmayanlar:** `src/ana/giris.ts` (Y6-3 yeniden yazar ve `yollar`ı o bağlar), `apps/web`, `supabase/`,
  `packages/`, `spike/` (salt okunur taşıma kaynağı), belgeler ve CLAUDE.md (Y6-1 G11: kural ve belge değişikliği
  aşama kapanışında).
- **G14 — Gömülü pgTAP koşucusu beklenen sayıları ZORUNLU argüman alır** (`--beklenen-dosya`, `--beklenen-iddia`).
  Argümansız tam koşu reddedilir (çıkış 2); sayılar tutmazsa çıkış 1. Beklenen değerleri lider Docker koşusundan verir.
- **G15 — Parite "bilinen farklar" listesi iki yönlü denetlenir:** Kanıt tablosundaki uzantı (yalnız Docker'da 3 ad)
  ve ayar (8 ad) farkları araçta adıyla yazılıdır. Listede olmayan bir fark da, listede olup artık görülmeyen bir
  fark da hatadır. Dokuz çekirdek kümeden biri iki yanda da boşsa bu "eşit" sayılmaz, hatadır.

## Arayüzler (paketler arası; bağlayıcı)

Göreli ithaller `.ts` uzantısıyla yazılır; `enum`, `namespace` ve kurucu parametre özelliği yoktur (Y6-1 G1).

**A1 — `src/cekirdek/yollar.ts` (P2 üretir → P3, P4, sonraki koşular)**

```ts
export interface Yollar {
  veriKoku: string;
  pgKumesi: string;        // <veriKoku>\pg
  kurulumIsareti: string;  // <veriKoku>\pg\ilkadim-kurulum.json
  calismaDizini: string;   // <veriKoku>\calisma
  paylasilanKopya: string; // <veriKoku>\calisma\pgshare  (initdb -L için ASCII share kopyası)
  gunlukDizini: string;    // <veriKoku>\gunluk
  pgKoku: string;          // PostgreSQL ikili kökü (bin\, share\, lib\)
  postgrestExe: string;
  taklitDizini: string;
  gocDizini: string;       // migration .sql dosyalarının klasörü
  portlar: { pg: number; postgrest: number };  // TERCİH; 0 = işletim sistemi seçsin
}
export class VeriKokuHatasi extends Error {}
export function yollariCoz(girdi: { paketli: boolean; kaynakKoku: string; ortam: NodeJS.ProcessEnv }): Yollar;
```

| Alan | Paketsiz (`kaynakKoku` = `apps/desktop` klasörü) | Paketli (`kaynakKoku` = `process.resourcesPath`) |
|---|---|---|
| `veriKoku` | `ortam.ILKADIM_VERI`: yoksa, göreliyse ya da ASCII dışı karakter içeriyorsa `VeriKokuHatasi` | `<ortam.ProgramData>\IlkAdim`; `ILKADIM_VERI` yok sayılır; `ProgramData` yoksa `VeriKokuHatasi` |
| `pgKoku` | `<kaynakKoku>\.bin\postgresql` | `<kaynakKoku>\postgresql` |
| `postgrestExe` | `<kaynakKoku>\.bin\postgrest\postgrest.exe` | `<kaynakKoku>\postgrest\postgrest.exe` |
| `taklitDizini` | `<kaynakKoku>\taklit` | `<kaynakKoku>\taklit` |
| `gocDizini` | `<kaynakKoku>\..\..\supabase\migrations` | `<kaynakKoku>\goc` |
| `portlar` | 54490 / 54491 | 54480 / 54481 |

`yollariCoz` diske dokunmaz, klasör yaratmaz. Paketli yerleşim Y6-8'in uyacağı sözleşmedir.

**A2 — `src/cekirdek/vt-sirlari.ts` (P2 → P3, P4, Y6-5)**

```ts
export interface VeritabaniSirlari { postgresParolasi: string; authenticatorParolasi: string; jwtGizlisi: string }
export function sirlariDogrula(sirlar: VeritabaniSirlari): void; // G3 kuralı; hata mesajında DEĞER yok, alan adı var
export function maskele(metin: string, sirlar: VeritabaniSirlari): string; // üç değerin her geçişi "***" olur
```

**A3 — `src/cekirdek/surec/ortak.ts` (P2 → P3, P4)**

```ts
export class VeriKokuKullanimdaHatasi extends Error {}
export class SurecHatasi extends Error { adim: string; cikisKodu: number | null; ayrinti: string }
export function bosPortSec(tercih: number): Promise<number>;       // tercih boşsa onu; doluysa ya da 0 ise işletim sisteminin verdiğini
export function ornekKilidiAl(veriKoku: string): Promise<() => Promise<void>>; // G5; dönen işlev kilidi bırakır
```

`SurecHatasi.ayrinti` maskelenmiş ve en çok 2 000 karakterdir.

**A4 — `src/cekirdek/surec/postgres.ts` (P2 → P3, P4, Y6-4)**

```ts
export type KumeDurumu = 'yok' | 'durmus' | 'calisiyor';   // pg_ctl status 4 / 3 / 0
export interface PsqlSonucu { cikisKodu: number; stdout: string; stderr: string }
export interface PostgresDenetcisi {
  durum(): Promise<KumeDurumu>;
  kumeKur(): Promise<void>;     // initdb; pgKumesi yok ya da boş olmalı, doluysa SurecHatasi ve klasöre dokunmaz
  kumeyiSil(): Promise<void>;   // G7: işaret VARSA SurecHatasi; çalışıyorsa stop -m fast, sonra pgKumesi silinir
  baslat(): Promise<number>;    // yetimi durdurur (G6), port seçer, başlatır; dinlenen portu döner
  durdur(): Promise<void>;      // pg_ctl stop -m fast; kilidi bırakır; çalışmıyorsa yalnız kilidi bırakır
  psql(sql: string, secenek?: { tekIslem?: boolean; zamanAsimiMs?: number }): Promise<PsqlSonucu>;
}
export function postgresDenetcisi(girdi: { yollar: Yollar; sirlar: VeritabaniSirlari }): PostgresDenetcisi;
```

- Örnek kilidi (G5): `kumeKur`, `kumeyiSil` ve `baslat`tan hangisi önce çağrılırsa kilidi o alır (aynı denetçide
  yinelenen alma hata değildir); kilit `durdur` ile bırakılır. `kumeyiSil` silerken dosya kilitlerine karşı yeniden
  dener (yetim süreçler kapanırken dosyalar kısa süre meşgul kalır).
- `psql`: `postgres` rolüyle, `postgres` veritabanına. SQL hatasında FIRLATMAZ (`cikisKodu` 3 döner); zaman aşımında ya
  da süreç başlatılamazsa `SurecHatasi` fırlatır. Varsayılan `zamanAsimiMs` 120 000. `stdout` ve `stderr`
  döndürülmeden `maskele`den geçer. Sunucu çalışmıyorsa `SurecHatasi`.
- `kumeKur` bayrakları denemedeki gibidir: UTF8, ICU sağlayıcı, `en-US`, kullanıcı `postgres`, yerel ve ağ kimlik
  doğrulaması `scram-sha-256`, `-L <paylasilanKopya>`; `postgresql.conf` sonuna `listen_addresses='127.0.0.1'`,
  `timezone='UTC'`, `log_timezone='UTC'`. Port başlatırken verilir.

**A5 — `src/cekirdek/surec/postgrest.ts` (P2 → P4, Y6-4)**

```ts
export interface PostgrestDenetcisi {
  baslat(pgPort: number): Promise<number>;  // dinlenen portu döner; GET / 20 sn içinde 200 vermezse durdurur ve SurecHatasi
  durdur(): Promise<void>;
  calisiyorMu(): Promise<boolean>;          // GET / 200
}
export function postgrestDenetcisi(girdi: { yollar: Yollar; sirlar: VeritabaniSirlari }): PostgrestDenetcisi;
```

**A6 — `src/cekirdek/taklit.ts` (P1 → P3)**

```ts
export const TAKLIT_DOSYALARI: readonly string[];   // uygulama sırası: 00-roller.sql, 01-semalar.sql, 03-auth-storage.sql,
                                                    // 03b-realtime.sql, 04-sahiplik.sql, 05-acl.sql (taklitDizini'ne göreli)
export const UZANTI_DOSYALARI: readonly string[];   // 02-pg_cron/pg_cron.control, 02-pg_cron/pg_cron--1.6.4.sql
export function yerTutuculariDoldur(metin: string, degerler: { AUTHENTICATOR_PAROLA: string; JWT_GIZLI: string }): string;
```

`yerTutuculariDoldur` doldurduktan sonra metinde `${BUYUK_HARF}` biçiminde bir yer tutucu kalmışsa hata fırlatır.

**A7 — `arac/docker.ts` (P1 → P4)**

```ts
export const DOCKER_KAP = 'supabase_db_anaokulu';
export function dockerCalistir(argumanlar: string[], girdi?: string): { cikisKodu: number; stdout: Buffer; stderr: string };
export function dockerPsql(sql: string): string;   // kapsayıcıda psql -U postgres -d postgres -X -At -v ON_ERROR_STOP=1 -f -; SQL stdin; çıkış ≠ 0 ise Error
```

`docker` süreç ortamıyla çağrılır (kısıtlı PATH `docker.exe`yi bulamaz). Docker'a YAZILMAZ: yalnız `select` sorguları,
`pg_dump` ve kapsayıcıdan dışarı `docker cp`.

**A8 — `src/cekirdek/goc.ts` (P3 → P4, Y6-4, Y6-5)**

```ts
export type GocAdimi = 'kume' | 'sunucu' | 'taklit' | 'goc' | 'tohum' | 'bitti';
export interface GocOlayi { adim: GocAdimi; tamamlanan: number; toplam: number; ad?: string }
export interface GocSonucu {
  kurulum: 'yeni' | 'yarimdan' | 'mevcut';
  uygulanan: number; atlanan: number; toplam: number; port: number; sureMs: number;
}
export class GocHatasi extends Error { dosya: string; ayrinti: string }
export function metniHazirla(metin: string): string;   // G9
export function veritabaniniHazirla(girdi: {
  yollar: Yollar;
  sirlar: VeritabaniSirlari;
  ilerleme?: (olay: GocOlayi) => void;
  tohumDosyasi?: string;        // yalnız geliştirme ve test; ürün vermez
}): Promise<{ sonuc: GocSonucu; postgres: PostgresDenetcisi }>;
```

| Başlangıç durumu | Davranış | `kurulum` |
|---|---|---|
| `pg` yok ya da boş | `initdb` → başlat → uzantı dosyaları (G10) → taklit (A6 sırası, yer tutucular bellekte) → bütün migration'lar → tohum (verildiyse) → işaret | `yeni` |
| `pg` var (boş değil), işaret YOK | `postgres.kumeyiSil()` (G7) → yukarıdaki kurulum | `yarimdan` |
| `pg` var, işaret VAR | başlat → kayıtlı sürümleri oku → kayıtsız dosyaları damga sırasıyla uygula; taklit ve tohum YENİDEN koşmaz | `mevcut` |

- Başarıda sunucu ÇALIŞIR durumda döner; durdurmak çağıranın işidir (`postgres.durdur()`).
- Her hatada (migration, taklit, `ilerleme` geri çağrısının fırlattığı hata dahil) sunucu durdurulur, kilit
  bırakılır, işaret yazılmaz ve hata yeniden fırlatılır. Migration hatası `GocHatasi`dır: `dosya` düşen dosyanın adı,
  `ayrinti` maskelenmiş psql çıktısının ilk 2 000 karakteri.
- Dosya adı kalıbı `^\d{14}_.+\.sql$`. Klasörde kalıba uymayan `.sql` dosyası varsa `GocHatasi` (sessiz atlama = yarım
  şema). Veritabanında kayıtlı olup klasörde dosyası olmayan sürüm varsa `GocHatasi` (veritabanı bu sürümden yeni);
  hiçbir şey uygulanmaz.
- Olaylar: her adım başında `tamamlanan: 0`, her taklit ve migration dosyası BİTİNCE bir olay (`ad` = dosya adı),
  en sonda `{ adim: 'bitti', tamamlanan: 1, toplam: 1 }`.

**A9 — `tests/yardimci/gecici-kok.ts` (P2 → P3, P4 testleri)**

```ts
export function geciciKok(): Promise<{ yollar: Yollar; sirlar: VeritabaniSirlari; temizle(): Promise<void> }>;
```

`os.tmpdir()` altında `ilkadim-test-` önekli boş klasör açar (ASCII değilse açık mesajla düşer), `yollariCoz`u paketsiz
kipte çağırır, `portlar`ı `{ pg: 0, postgrest: 0 }` yapar, G3'e uyan rastgele sırlar üretir. `temizle` klasörü siler
(çalışan sunucuyu durdurmak testin işidir).

## Ortak kurallar (dört paket için; her brief'e girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme, dur ve lidere sor. Var olan depo dosyası yalnız Edit
  aracıyla (önce Read), yeni dosya Write aracıyla yazılır; kabuk yönlendirmesiyle dosya yazılmaz. Commit, dal değişikliği, push YOK. Alt ajan, iş akışı, yeni oturum YOK.
- Koşma: `npm install`, `npm run derle`, `npm run duman`, `npm run indir`, `apps/web` içinde herhangi bir komut,
  `supabase` komutları, `graphify update`. Kod sorusunda ilk grep'ten önce `graphify query "<soru>"` koş.
- Yeni npm paketi yok; yalnız Node yerleşik modülleri. `any` yok. Yorumlar Türkçe; yoruma satır numarası yazılmaz,
  atıf simge adıyladır (G107).
- **Sır disiplini:** parola ve JWT gizlisi hiçbir çıktıya, günlüğe, hata mesajına, test adına ya da rapora yazılmaz;
  gerektiğinde yalnız alanın ADI yazılır. Sır yalnız çocuk sürecin ortam değişkeninde (`PGPASSWORD`, `PGRST_*`) ve
  bellekte yaşar; `process.env`e yazılmaz, diske yazılmaz (G3 istisnası dışında).
- **Süreç kuralları (denemede ölçüldü, hafıza `windows-acp-turkce-yol-tuzaklari`):** psql'e SQL yalnız standart
  girdiden (`-f -`, `PGCLIENTENCODING=UTF8`); `pg_ctl`in çıktısı BORUYA değil DOSYAYA; çocuk sürecin `PATH`i yalnız
  `%SystemRoot%\System32` ve `%SystemRoot%` (makinede sistem PostgreSQL 18'i PATH'tedir); `initdb` / `pg_ctl` çıktısı
  `windows-1254` olarak çözülür; her süreç çağrısı süre sınırlıdır (eksik DLL iletişim kutusu açıp asılı kalır);
  PostgreSQL yalnız `pg_ctl stop -m fast` ile durur, `taskkill` yok; dinleme yalnız `127.0.0.1`.
- Taşıma kaynağı salt okunur: `spike/yerel-windows/arac/{pg-ortak,goc,taklit-uret,pgtap-al,pgtap-kos}.mjs`,
  `spike/yerel-windows/uygulama/{yollar,surec,veritabani,postgrest}.mjs`, `spike/yerel-windows/taklit/`. Deneme
  araçlarını ÇALIŞTIRMA (izlenen ölçüm dosyalarını yeniden yazar).
- Bitince `apps/desktop` içinde `npx tsc --noEmit` ve paketinin vitest dosyalarını koş. `tsc` başka paketin yarım
  işinden hata verirse o dosyaya dokunma, raporla.
- Kabul tablolarındaki komutlarda `\|` Markdown kaçışıdır; komut satırında `|` yazılır.
- **Rapor biçimi:** (1) değişen dosyaların tam listesi; (2) her kabul ölçütü için komut + çıktı özeti; (3) kartla
  çelişen ya da kartın söylemediği her karar; (4) "Kapsam dışı bulgular".

## P1 — Taklit katmanı ve üretici (Evre A · Opus 5.5, efor `medium`)

| Dosya | İş |
|---|---|
| `apps/desktop/taklit/00-roller.sql` · `01-semalar.sql` · `04-sahiplik.sql` · `05-acl.sql` | denemeden taşınır (G2); baş yorumları ürüne göre yeniden yazılır |
| `apps/desktop/taklit/02-pg_cron/pg_cron.control` · `pg_cron--1.6.4.sql` | denemeden taşınır |
| `apps/desktop/taklit/03-auth-storage.sql` · `03b-realtime.sql` | üretici YAZAR (elle düzenlenmez; dosya yazma kuralının tek istisnası) |
| `apps/desktop/src/cekirdek/taklit.ts` | A6 |
| `apps/desktop/arac/docker.ts` | A7 |
| `apps/desktop/arac/taklit-uret.ts` | üretici |
| `apps/desktop/tests/taklit.test.ts` · `tests/taklit-uret.test.ts` | testler |

**Üretici (`node arac/taklit-uret.ts`, `apps/desktop` içinde):** kapsayıcıda `pg_dump` koşar (denemedeki bayraklar:
yalnız şema, sahipsiz, haksız, yorumsuz; `03` için `auth` + `storage`, `03b` için `realtime`), çıktıyı ifadelere böler
(`ifadelereBol`, dışa aktarılır), psql meta satırlarını, `CREATE POLICY` ifadelerini ve `on_auth_user_created`
tetikleyicisini atar. Atılan ifade sayısı katalogdaki sayıya eşit olmalıdır (`03`: `auth` + `storage` politika sayısı
+ tetikleyici varsa 1; `03b`: `realtime` politika sayısı); tutmazsa ya da `03` metninde `public.` geçerse dosya
YAZILMAZ, çıkış 1. Çıktı LF, UTF-8, BOM'suz; baş yorumunda tarih ve saat YOKTUR (iki koşu aynı baytı üretir).
`--denetle`: bellekte üretir, diskteki dosyayla karşılaştırır, yazmaz. Son satır `TAKLIT_URET_OK auth_storage=<kalan
ifade>/<atılan> realtime=<kalan ifade>/<atılan>` (çıkış 0) ya da `TAKLIT_URET_HATA <neden>` (çıkış 1).

**Testler (ad → iddia):** `ifadelereBol` — tek tırnak, `E'…'`, çift tırnaklı tanımlayıcı, dolar tırnağı (`$$` ve
`$ad$`), satır ve blok yorumu içindeki `;` bölmez · psql meta satırı atılır · `BEGIN ATOMIC` gövdesi hata fırlatır ·
süzgeç `CREATE POLICY` ve `on_auth_user_created` ifadelerini atar, başka `CREATE TRIGGER`ı atmaz · sayı tutmazsa hata.
`taklit.test.ts` — `TAKLIT_DOSYALARI` tam olarak A6'daki altı ad ve sıra; listedeki her dosya ve `UZANTI_DOSYALARI`
diskte var · `yerTutuculariDoldur` iki değeri doldurur, bilinmeyen yer tutucu kalırsa fırlatır · taklit klasöründe
`${…}` yalnız iki bilinen adla ve birer kez geçer (yer tutucu adı yorumda `${…}` biçiminde yazılmaz) · `03` ve
`03b`de `CREATE POLICY` ile başlayan satır yok, `03`te `public.` yok.

| # | Kabul ölçütü (komutlar `apps/desktop` içinde; 4 depo kökünde, Git Bash) | Beklenen |
|---|---|---|
| 1 | `npx tsc --noEmit` | çıkış 0 (P2'nin yarım işinden gelen hata raporlanır, sayılmaz) |
| 2 | `npx vitest run tests/taklit.test.ts tests/taklit-uret.test.ts` | 2 dosya geçti, başarısız 0 |
| 3 | `npx eslint src/cekirdek/taklit.ts arac/docker.ts arac/taklit-uret.ts tests/taklit.test.ts tests/taklit-uret.test.ts` | çıkış 0 |
| 4 | `for f in 00-roller.sql 01-semalar.sql 04-sahiplik.sql 05-acl.sql 02-pg_cron/pg_cron.control 02-pg_cron/pg_cron--1.6.4.sql; do diff --strip-trailing-cr <(grep -v '^[[:space:]]*--' spike/yerel-windows/taklit/$f \| grep -v '^[[:space:]]*$') <(grep -v '^[[:space:]]*--' apps/desktop/taklit/$f \| grep -v '^[[:space:]]*$') >/dev/null && echo "AYNI $f" \|\| echo "FARKLI $f"; done` | altı satır, hepsi `AYNI` |
| 5 | `node arac/taklit-uret.ts --denetle` (iki kez) | iki koşuda da son satır `TAKLIT_URET_OK auth_storage=<n>/14 realtime=<m>/0`, çıkış 0 |
| 6 | `grep -rho '\${[A-Z_]*}' taklit \| sort \| uniq -c` | iki satır: `1 ${AUTHENTICATOR_PAROLA}` ve `1 ${JWT_GIZLI}` |
| 7 | `grep -c '^CREATE POLICY' taklit/03-auth-storage.sql taklit/03b-realtime.sql; grep -c 'public\.' taklit/03-auth-storage.sql` | üç sayı da 0 |
| 8 | Rapor: üretilen `03` / `03b` ile denemedeki sürümler arasındaki fark, nesne adıyla | fark yok ya da her fark Y2 … Y5'in bir katalog değişikliğine bağlanmış |

P1 taklitin kümeye uygulanmasını kendisi ölçemez (küme P2'nin işi); uygulama P3'ün `goc-tam` testinde, parite P4'te
ölçülür. Orada taklit kaynaklı bir kusur çıkarsa lider işi P1 oturumuna geri gönderir.

## P2 — Yollar ve süreç denetçisi (Evre A · Opus 5.5, efor `high`)

| Dosya | İş |
|---|---|
| `apps/desktop/src/cekirdek/yollar.ts` | A1 |
| `apps/desktop/src/cekirdek/vt-sirlari.ts` | A2 |
| `apps/desktop/src/cekirdek/surec/ortak.ts` | A3 + paket içi yardımcılar (süreç çağırma, kısıtlı ortam, çıktı çözme) |
| `apps/desktop/src/cekirdek/surec/postgres.ts` | A4 |
| `apps/desktop/src/cekirdek/surec/postgrest.ts` | A5 |
| `apps/desktop/tests/yardimci/gecici-kok.ts` | A9 |
| `apps/desktop/tests/fikstur/yetim-baslat.ts` | çocuk süreç betiği: denetçiyi başlatır, DURDURMADAN çıkar (yetim sunucu üretir) |
| `apps/desktop/tests/yollar.test.ts` · `vt-sirlari.test.ts` · `surec-ortak.test.ts` · `surec-postgres.test.ts` · `surec-postgrest.test.ts` | testler |

**PostgREST (A5) ayrıntısı:** bütün ayarlar çocuk sürecin `PGRST_*` ortam değişkenleriyle verilir, diske yapılandırma
dosyası YAZILMAZ: bağlantı adresi `authenticator` rolüyle `127.0.0.1:<pgPort>` (parola `encodeURIComponent` ile),
şema `public`, ek arama yolu `public, extensions`, anonim rol `anon`, havuz 10, en çok satır 1 000, sunucu adresi
`127.0.0.1`, günlük düzeyi `warn`. Çıktı `<gunlukDizini>\postgrest.log` dosyasına. Önceki koşudan kalan süreç
(`<calismaDizini>\postgrest.pid` içindeki PID canlı VE süreç adı `postgrest.exe`) başlatmadan önce sonlandırılır.
PostgREST durumsuzdur: `durdur` çocuk süreci sonlandırır ve çıkışını bekler.

**Testler (ad → iddia):**

- `yollar.test.ts`: paketsiz `ILKADIM_VERI` yok → `VeriKokuHatasi` · göreli yol → hata · `C:\veri\Öğrenci` → hata ·
  paketsiz geçerli girdi → A1 tablosundaki on yol ve 54490 / 54491 · paketli → `<ProgramData>\IlkAdim`,
  `ILKADIM_VERI` verilse de yok sayılır, 54480 / 54481, paketli kaynak yolları · paketli `ProgramData` yok → hata ·
  gerçek `apps/desktop` köküyle paketsiz `gocDizini` diskte var ve en az bir `^\d{14}_.+\.sql$` dosyası içerir.
- `vt-sirlari.test.ts`: geçerli sırlar geçer · kısa parola, kısa JWT gizlisi, alfabe dışı karakter → hata ve mesajda
  değer YOK · `maskele` üç değerin her geçişini `***` yapar.
- `surec-ortak.test.ts`: `bosPortSec(0)` 1 024 … 65 535 · dinlenen bir port tercih edilince başka port döner · boş
  tercih aynen döner · `ornekKilidiAl` aynı kökte ikinci kez `VeriKokuKullanimdaHatasi`, bırakınca yeniden alınır,
  farklı kökler bağımsızdır.
- `surec-postgres.test.ts` (gerçek ikili): durum geçişi `yok` → (`kumeKur`) `durmus` → (`baslat`) `calisiyor` →
  (`durdur`) `durmus`, `select 1` döner · `show listen_addresses` = `127.0.0.1`, `show server_encoding` = `UTF8`,
  `show timezone` = `UTC`; `netstat -ano` çıktısında port yalnız `127.0.0.1:<port>` olarak görünür · yanlış parolalı
  ikinci denetçinin `psql`i 0'dan farklı çıkış verir (parolasız giriş yok) · `select 'ğüşiöçİı'` aynı metni döner ·
  SQL hatasında `cikisKodu` 3, fırlatmaz; içinde parola geçen bozuk ifadenin `stderr`inde parola GEÇMEZ ·
  `select pg_sleep(5)` + `zamanAsimiMs` 500 → `SurecHatasi` · tercih edilen port doluyken `baslat` başka portla başarır
  · aynı kökte ikinci denetçinin `baslat`ı `VeriKokuKullanimdaHatasi`, ilk sunucu sorguya yanıt vermeyi sürdürür ·
  bayat `postmaster.pid` (ölü PID ile ve test sürecinin kendi PID'siyle, iki alt durum) → `baslat` başarır · yetim
  sunucu (`yetim-baslat.ts` çocuk süreçte başlatıp çıkar) → yeni denetçinin `baslat`ı başarır, eski postmaster PID'si
  artık canlı değil · `kumeKur` sonrası `calisma` altında parola dosyası yok; küme, `calisma` ve `gunluk` altındaki
  hiçbir dosyada parola metni geçmez · dolu klasöre `kumeKur` → `SurecHatasi`, klasördeki dosya yerinde · `kumeyiSil`: işaret dosyası olan kümede
  `SurecHatasi` ve klasör yerinde; işaretsiz ÇALIŞAN kümeyi durdurur ve siler (`durum()` `yok`, port kapalı) · Türkçe
  program yolu: `pgKoku` adı `Öğrenci Şube İı` olan bir bağlantı klasörü ("junction": başka klasöre işaret eden
  klasör; `fs.symlinkSync(hedef, yol, 'junction')`) üzerinden verilir → `kumeKur`, `baslat`, `select 1`, `durdur`
  başarır (bağlantı kurulamazsa test DÜŞER, atlanmaz) · `durdur` sonrası port kapalı ve `postmaster.pid` yok.
- `surec-postgrest.test.ts` (gerçek ikili; test kendi fikstürünü kurar: `authenticator` ve `anon` rolleri, `anon`a
  okuma hakkı verilmiş `public.duman` tablosu, `public.topla(a int, b int)` işlevi): `GET /duman` 200 ve JSON dizi ·
  `POST /rpc/topla` gövde `{"a":2,"b":3}` → 5 · `netstat`ta yalnız `127.0.0.1:<port>` · tercih edilen port doluyken
  başka portla başlar · `gunluk\postgrest.log` içinde parola ve JWT gizlisi geçmez; `calisma` altında yapılandırma
  dosyası yok · `durdur` sonrası port kapalı, `calisiyorMu()` false · önceki koşudan kalan `postgrest.exe` yeni
  `baslat`ta sonlandırılır · kapanış sırası PostgREST → PostgreSQL sonunda iki port da kapalı.

| # | Kabul ölçütü (`apps/desktop` içinde) | Beklenen |
|---|---|---|
| 1 | `npx tsc --noEmit` | çıkış 0 (P1'in yarım işinden gelen hata raporlanır, sayılmaz) |
| 2 | `npx vitest run tests/yollar.test.ts tests/vt-sirlari.test.ts tests/surec-ortak.test.ts tests/surec-postgres.test.ts tests/surec-postgrest.test.ts` | 5 dosya geçti, başarısız 0, atlanan 0 |
| 3 | `npx eslint src/cekirdek/yollar.ts src/cekirdek/vt-sirlari.ts src/cekirdek/surec tests/yardimci tests/fikstur/yetim-baslat.ts tests/yollar.test.ts tests/vt-sirlari.test.ts tests/surec-ortak.test.ts tests/surec-postgres.test.ts tests/surec-postgrest.test.ts` | çıkış 0 |
| 4 | Testlerden önce ve sonra `tasklist //FI "IMAGENAME eq postgres.exe" \| grep -c postgres.exe` ve aynısı `postgrest.exe` için | önce = sonra (test süreç bırakmaz) |
| 5 | `ls "$TEMP" \| grep -c '^ilkadim-test-'` (testlerden sonra) | 0 |
| 6 | `grep -rn "process\.env\.[A-Z_]* *=[^=]" src/cekirdek` | eşleşme yok (sır `process.env`e yazılmaz) |

## P3 — Göç koşucusu (Evre B · Opus 5.5, efor `high`)

Ön koşul: P1 ve P2 lider tarafından kabul edilmiş. Tüketir: A1 … A6, A9.

| Dosya | İş |
|---|---|
| `apps/desktop/src/cekirdek/goc.ts` | A8 |
| `apps/desktop/tests/goc.test.ts` | birim |
| `apps/desktop/tests/goc-kurtarma.test.ts` | bütünleşik, fikstür migration'larıyla |
| `apps/desktop/tests/goc-tam.test.ts` | bütünleşik, gerçek 291 migration |
| `apps/desktop/tests/fikstur/goc/` (klasör P3'ündür) | fikstür migration setleri `hizli/` (üç küçük dosya: her biri bir tablo yaratır), `yavas/` (ortadaki dosya `select pg_sleep(8);` ile başlar, sonra tablo yaratır), `bozuk/` (ikinci dosya bir tablo yaratır, sonra hata verir) ve çocuk süreç betiği `kesilen-goc.ts` (verilen kök ve fikstür klasörüyle `veritabaniniHazirla` çağırır, her olayı standart çıktıya bir satır yazar) |

Testler `yollar.gocDizini`ni fikstür klasörüyle değiştirerek çağırır; taklit ve küme gerçektir.

**Testler (ad → iddia):**

- `goc.test.ts`: `metniHazirla` CRLF'i LF yapar, BOM'u atar, tek `\r`ye dokunmaz · dosya listesi damga sırasıyla
  döner · kalıba uymayan `.sql` → `GocHatasi` · kayıtlı sürümün dosyası yoksa `GocHatasi` · bekleyen hesabı (kayıtlı
  olanlar atlanır).
- `goc-kurtarma.test.ts`:
  1. boş kök + `hizli` → `kurulum` `yeni`, `uygulanan` 3; işaret dosyası var; `schema_migrations`ta 3 satır; olay
     adımlarının sırası `kume`, `sunucu`, `taklit` (6 dosya), `goc` (3 dosya), `bitti`.
  2. aynı kökte ikinci çağrı → `mevcut`, `uygulanan` 0, `atlanan` 3; olaylarda `taklit` ve `kume` yok.
  3. klasöre dördüncü dosya eklenince → `mevcut`, `uygulanan` 1.
  4. kesilmiş `initdb`: (a) `pg` içinde birkaç dosya var, `PG_VERSION` yok → `yarimdan`, kurulum tamamlanır;
     (b) tam kurulmuş ama işareti silinmiş, içinde elle yaratılmış `public.artik` tablosu olan küme → `yarimdan`,
     `public.artik` YOK.
  5. kesilmiş ilk kurulum (gerçek öldürme): `kesilen-goc.ts` `yavas` setiyle çocuk süreçte koşar; `goc 1/3` olayı
     görüldükten 1 sn sonra çocuk süreç öldürülür (PostgreSQL ve psql yetim kalır) → aynı kökte
     `veritabaniniHazirla` `yarimdan` döner, 3 / 3 uygulanır, işaret var, `yavas` dosyasının tablosu tam bir kez var.
  6. kesilmiş güncelleme, onaylı veri: `hizli` ile kur, bir tabloya satır yaz, durdur; klasöre `yavas` dosyasını
     ekle, çocuk süreçte hazırla ve uyku sırasında öldür → yeniden `veritabaniniHazirla` `mevcut` döner, bekleyen
     dosya uygulanır, önceki tablolar ve yazılan satır DURUR.
  7. `bozuk`, yeni kurulum → `GocHatasi`, `dosya` düşen dosyanın adı; işaret YOK; `durum()` `durmus`; aynı kökte
     yeniden çağrı kilit hatası vermez.
  8. `bozuk` dosya işaretli kümeye eklenince → `GocHatasi`; önceki tablolar ve veri yerinde; düşen dosyanın yarattığı
     tablo YOK (işlem geri alındı); `schema_migrations`ta düşen sürüm yok; işaret duruyor.
  9. kayıtlı sürümün dosyası silinmiş klasörle çağrı → `GocHatasi`, hiçbir dosya uygulanmaz.
  10. `ilerleme` geri çağrısı `goc` adımında hata fırlatır → hata yayılır, `durum()` `durmus`, işaret YOK.
  11. `tohumDosyasi` yeni kurulumda uygulanır (tohumun eklediği satır var), `mevcut` çağrıda yeniden uygulanmaz.
  12. `GocHatasi.ayrinti` ve test çıktısı içinde üç sır değeri GEÇMEZ.
- `goc-tam.test.ts`: gerçek `gocDizini` ile boş kökten kurulum → `uygulanan` = klasördeki dosya sayısı ve en az 291 ·
  `schema_migrations` satır sayısı aynı · `authenticator`, `anon`, `authenticated`, `service_role` rolleri var ·
  `pg_extension`da `pg_cron` ve `pgcrypto` var, `pgtap` YOK · test `console.log` ile tek satır yazar:
  `GOC_TAM migration=<uygulanan>/<dosya sayısı> sureMs=<süre>`.

| # | Kabul ölçütü (`apps/desktop` içinde) | Beklenen |
|---|---|---|
| 1 | `npx tsc --noEmit` | çıkış 0 |
| 2 | `npx vitest run tests/goc.test.ts tests/goc-kurtarma.test.ts tests/goc-tam.test.ts` | 3 dosya geçti, başarısız 0, atlanan 0; çıktıda `GOC_TAM migration=291/291` |
| 3 | `npx eslint src/cekirdek/goc.ts tests/goc.test.ts tests/goc-kurtarma.test.ts tests/goc-tam.test.ts tests/fikstur/goc` | çıkış 0 |
| 4 | P2 ölçütü 4 ve 5 (süreç ve geçici klasör sayımı) bu testler için | önce = sonra; 0 |
| 5 | `git status --short supabase spike apps/web packages` | boş |

Bir migration 17.12 ikilisinde düşerse (ölçülmedi — Kanıt): işçi migration'a ve taklite DOKUNMAZ, dosya adı ve hata
metniyle durur; lider durumu kullanıcıya taşır.

## P4 — Parite, gömülü pgTAP ve API dumanı (Evre C · Opus 5.5, efor `high`)

Ön koşul: P3 lider tarafından kabul edilmiş; Docker yığını ayakta. Tüketir: A1 … A9.

| Dosya | İş |
|---|---|
| `apps/desktop/arac/pgtap-al.ts` | pgTAP 1.3.3'ün 20 dosyasını kapsayıcıdan `.bin/pgtap/` altına, oradan `.bin/postgresql/share/extension/` altına kopyalar |
| `apps/desktop/arac/pgtap-kos.ts` | gömülü pgTAP koşucusu |
| `apps/desktop/arac/parite.ts` | gömülü ↔ Docker katalog karşılaştırması |
| `apps/desktop/tests/pgtap-kos.test.ts` · `tests/parite.test.ts` | birim (saf işlevler dışa aktarılır) |
| `apps/desktop/tests/api-duman.test.ts` | bütünleşik: gerçek şema + tohum + PostgREST |

**Araçların ortak akışı (`pgtap-kos.ts`, `parite.ts`):** `ILKADIM_VERI` zorunlu (`yollariCoz` paketsiz kip); kökte
`pg` klasörü VARSA araç hiçbir şeye dokunmadan çıkış 2 verir ("boş kök ver"). Rastgele sırlarla
`veritabaniniHazirla` → iş → `finally` içinde sunucuyu durdurur ve kendi kurduğu `pg`, `calisma`, `gunluk`
klasörlerini siler.

- **`pgtap-al.ts`:** kapsayıcıda adı `-pgtap-1.3.3` ile biten dizini bulur (tam bir eşleşme; değilse çıkış 1),
  `docker cp` ile alır. Yinelenen koşu aynı sonucu verir. Son satır `PGTAP_AL_OK dosya=20 surum=1.3.3`.
- **`pgtap-kos.ts`:** kurulum `tohumDosyasi` = `supabase/seed.sql` ile; ardından
  `create extension if not exists pgtap with schema extensions`. Dosyalar `supabase/tests` altındaki BÜTÜN `.sql`ler
  (alt klasörler dahil; bugün 116), ada göre sayısal sırayla; her dosya `metniHazirla`dan geçip `postgres.psql` ile
  koşar (`tekIslem` yok: dosyalar kendi `begin` / `rollback` bloğunu taşır). Bir dosya şu durumlarda KIRIKTIR: psql
  çıkışı 0 değil, plan satırı (`1..N`) yok, koşan iddia sayısı plana eşit değil, ya da en az bir `not ok` var. Koşu
  öncesi ve sonrası tablo satır sayımları karşılaştırılır (testler veri bırakmamalı; denemedeki `veriDegisti`).
  Argümanlar: tam koşuda `--beklenen-dosya N --beklenen-iddia M` ZORUNLU (yoksa küme kurmadan çıkış 2);
  `--dosya <ad>` tek dosya koşar, başarısız iddiaların ayrıntısını basar, beklenen istemez. Son satır
  `PGTAP dosya=<n> kirilan=<n> toplam=<n> gecen=<n> basarisiz=<n> veriDegisti=<0\|1>`; çıkış 0 ancak `kirilan` 0,
  `basarisiz` 0, `veriDegisti` 0, `dosya` = beklenen dosya ve `toplam` = beklenen iddia ise.
- **`parite.ts`:** kurulum tohumsuz. Denemedeki katalog sorguları taşınır (`goc.mjs` içindeki `KUME_SORGULARI`, işlev
  gövdesi özeti — `\r` atılarak —, 22 ayar, yerel ayar, 30 adlık sıralama). Dokuz çekirdek küme: tablolar, işlevler,
  politikalar, tetikleyiciler, zamanlanmış işler, varsayılan haklar, şema hakları, RLS, nesne hakları. Her küme için
  bir satır basılır (`<ad> docker <n> gomulu <n> yalnizDocker <n> yalnizGomulu <n>`); fark varsa adlar listelenir.
  `kume` = dokuz kümedeki "yalnız birinde olan" toplamı (iki yanda da boş küme hata sayılır, G15); `govde` = gövdesi
  farklı işlev sayısı; `bilinenDisi` = G15 listesiyle uyuşmayan uzantı ve ayar farkı + sıralama eşit değilse 1 +
  yerel ayarın sağlayıcı / ad / kodlama alanı eşit değilse 1. Son satır `PARITE_OK kume=0 govde=0 bilinenDisi=0`
  (çıkış 0) ya da `PARITE_HATA kume=<n> govde=<n> bilinenDisi=<n>` (çıkış 1).
- **`api-duman.test.ts`:** `geciciKok` + gerçek `gocDizini` + `tohumDosyasi` `supabase/seed.sql` + PostgREST. JWT test
  içinde `node:crypto` ile üretilir (HS256, `role` ve `exp` alanları). İddialar: `service_role` belirteciyle
  `GET /organizations?select=id` → 200, JSON dizi, uzunluk 1 · `service_role` ile `POST /rpc/current_org_ids` → 200,
  JSON dizi · belirteçsiz `GET /organizations?select=id` → 401 ve gövdede `42501` (hak modeli gömülüde de kapalı) ·
  geçersiz imzalı belirteç → 401.

**Birim testler:** `pgtap-kos.test.ts` — TAP ayrıştırma (plan + `ok` sayımı; `not ok`; plansız çıktı; plan ≠ sayı;
psql çıkışı ≠ 0) · karar işlevi: sayılar beklenenle tutmazsa 1, tam tutarsa 0 · argüman çözümü: beklenen yoksa 2.
`parite.test.ts` — küme farkı iki yönlü · iki yanda boş küme hata · bilinen fark listesi: tam eşleşme 0, fazladan
fark sayılır, kaybolan bilinen fark sayılır.

| # | Kabul ölçütü (`apps/desktop` içinde; `KOK` her komutta yeni, boş, ASCII bir klasördür: `KOK="$(cygpath -w "$(mktemp -d)")"`) | Beklenen |
|---|---|---|
| 1 | `npx tsc --noEmit` | çıkış 0 |
| 2 | `npx vitest run tests/pgtap-kos.test.ts tests/parite.test.ts tests/api-duman.test.ts` | 3 dosya geçti, başarısız 0, atlanan 0 |
| 3 | `npx eslint arac/pgtap-al.ts arac/pgtap-kos.ts arac/parite.ts tests/pgtap-kos.test.ts tests/parite.test.ts tests/api-duman.test.ts` | çıkış 0 |
| 4 | `node arac/pgtap-al.ts` (iki kez) | iki koşuda da son satır `PGTAP_AL_OK dosya=20 surum=1.3.3`, çıkış 0 |
| 5 | `ILKADIM_VERI="$KOK" node arac/parite.ts` | küme satırları: tablolar 72 / 72, işlevler 178 / 178, politikalar 116 / 116, tetikleyiciler 81 / 81, zamanlanmış işler 6 / 6, varsayılan haklar 6 / 6, şema hakları 4 / 4, RLS 3 / 3, nesne hakları 84 / 84; son satır `PARITE_OK kume=0 govde=0 bilinenDisi=0`; çıkış 0 |
| 6 | `ILKADIM_VERI="$KOK" node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4952` | son satır `PGTAP dosya=116 kirilan=0 toplam=4952 gecen=4952 basarisiz=0 veriDegisti=0`; çıkış 0 |
| 7 | `ILKADIM_VERI="$KOK" node arac/pgtap-kos.ts; echo $?` | 2; `$KOK` içinde `pg` klasörü oluşmamış |
| 8 | 5 ve 6'dan sonra `ls "$KOK"` | `pg`, `calisma`, `gunluk` yok |
| 9 | Koşudan önce ve sonra `docker exec supabase_db_anaokulu psql -U postgres -d postgres -At -c "select (select count(*) from supabase_migrations.schema_migrations), (select count(*) from pg_extension where extname='pgtap'), (select count(*) from public.organizations)"` | önce = sonra (Docker'a yazılmadı) |
| 10 | P2 ölçütü 4 (süreç sayımı) | önce = sonra |

Parite 0 çıkmazsa ya da pgTAP'te kırık / başarısız varsa işçi teste, migration'a, taklite ve göç koşucusuna DOKUNMAZ:
farkı adıyla (nesne adı; dosya adı + iddia numarası + pgTAP mesajı) raporlar. Lider kusuru sahibine (P1 ya da P3
oturumu) geri gönderir; pgTAP oranı %100'ün altında kalırsa sınıflandırıp kullanıcıya taşır (plan eşiği ≥ %95).

## Review Focus'tan bu koşuya düşenler

| Plan maddesi | Bu kartta nerede |
|---|---|
| 1 — kesilmiş `initdb`, kesilmiş göç; yarım şemayla açılmaz | G7, G8 · P3 `goc-kurtarma` 4, 5, 6, 7, 8, 10 |
| 4 — port dolu | P2 `surec-ortak`, `surec-postgres`, `surec-postgrest` |
| 4 — ikinci örnek | G5 · P2 `surec-ortak`, `surec-postgres` |
| 4 — bayat `postmaster.pid`, yetim sunucu | G6 · P2 `surec-postgres` · P3 `goc-kurtarma` 5 |
| 4 — Docker yığını açıkken çalışma | bütün kabul koşuları Docker ayaktayken (P4 ölçüt 9; lider adım 1) |
| 4 — `ILKADIM_VERI` verilmeden çalıştırma reddedilir | G4 · P2 `yollar.test.ts` · P4 araçları |
| 4 — Türkçe karakterli program yolu | P2 `surec-postgres` bağlantı klasörü testi (+ depo yolunun kendisi) |
| 4 — Türkçe karakterli kullanıcı adı | bu koşuda YOK: sanal makine, Y6-8 |
| 5 — sahte yeşil | G12 (atlama yok), G14 (beklenen sayılar zorunlu), G15 (boş küme ve bilinen fark iki yönlü), P4 ölçüt 6 ve 7 |
| Kabul özeti — dinleme yalnız `127.0.0.1` | P2 `netstat` ve `show listen_addresses` iddiaları |
| Kabul özeti — PostgREST üzerinden bir okuma ve bir RPC | P2 fikstür şemasında · P4 `api-duman` gerçek şemada |

## Lider adımları

1. Onayı kartın başına işle. `get_session` ile model `claude-fable-5-2`, efor `high` doğrula. Ön koşullar: `docker ps`
   (`supabase_db_anaokulu` ayakta), `apps/desktop` içinde `npm run indir` → `INDIR_OK`, `git status` temiz. Taban
   sayımları: `postgres.exe` / `postgrest.exe` süreç sayısı, `$TEMP` altında `ilkadim-test-` klasörü 0.
2. **Evre A:** P1 ve P2 için iki alt oturum (aynı mesajda; P1 `medium`, P2 `high`); `get_session` ile model ve efor
   doğrulanır. Brief: "Ortak kurallar" + paket bölümü + ilgili arayüzler + bu kartın yolu.
3. Her evre sonunda denetim: `git diff --name-only` ve `git status --short` paket dosya listelerine karşı; kod
   okunur (sır disiplini, süreç kuralları, G kararları); paketin kabul ölçütleri lider tarafından yeniden koşulur.
   Karşılanmayan ölçüt AYNI oturuma geri gider; iki geri gönderimde çözülmezse kullanıcıya taşınır. Sonra **Evre B**
   (P3), sonra **Evre C** (P4). Uygulama evre geçişinde yeni oturum açmayı reddederse (kullanıcı mesajıyla başlamayan
   tur) lider kullanıcıdan tek satırlık "sürdür" ister.
4. Koşu kapıları (hepsi lider): `apps/desktop` — `npx tsc --noEmit`, tam `npx vitest run`, `npm run lint`,
   `npm run derle`, `npm run duman` (`DUMAN_OK`); P4 ölçütleri 4 … 9 baştan; `apps/web` — `npx tsc --noEmit`, tam
   vitest (398 dosya / 7 205 test), `npm run lint`, `npm run build` + `check:bundle` + `check:headers`;
   `node .claude/araclar/satir-atif-tara.js` üç kipte 0; `git status --short spike supabase packages apps/web` boş;
   süreç ve geçici klasör sayımları tabana eşit; `graphify update .`.
5. Aşama planında Y6-2 satırı ✅ + ölçülen sayılar; bu kartın "Koşu kaydı"; `tablo-tara.js`; hafıza. Kullanıcıya 5
   satırlık özet ve commit onayı sorusu (onaysız commit yok; push Y6 kapanışında).

## Bu koşuda YAPILMAYANLAR

- Electron, pencere, köprü, ağ geçidi (`/rest/v1`, `/auth/v1`, apikey, CORS), sunucu programları: Y6-3, Y6-4.
- Sırların üretimi ve saklanması, veri kökü izinleri (`icacls`), ilk açılış sihirbazı, ilerleme ekranı: Y6-5.
- `src/ana/giris.ts` değişikliği ve `yollar`ın Electron'a bağlanması: Y6-3.
- Paketleme, Visual C++ çalışma zamanı DLL'leri, `.bin` kırpma, paketli kaynak klasörlerinin üretimi: Y6-8.
- Taklit sürümleme (kurulu bir kümede taklitin yeniden uygulanması): taklit değişikliği gerektiren ilk güncellemede
  tasarlanır.
- Çökme sonrası `amcheck` ve kapanış sırası ölçümü: Y6-4 (denemede D4b ölçtü).
- CI: masaüstü testleri Y8'e kadar CI'da koşmaz. Belge ve CLAUDE.md değişikliği: aşama kapanışı.
- Migration, tohum ve pgTAP dosyalarında değişiklik: YOK (uyumsuzluk taklit katmanında çözülür; çözülemiyorsa
  kullanıcıya taşınır).

**Sonraki koşulara devreden gözlem:** `extra_float_digits` Docker'da 0, gömülüde 1 (PostgreSQL varsayılanı). Kayan
noktalı sütunların API çıktısını etkileyebilir; Y6-4'te PostgREST üzerinden ölçülür.

## Koşu kaydı

- **Oturumlar (hepsi Opus 5.5; model ve efor `get_session` ile doğrulandı):** `y6-2-p1-taklit` (`medium`) ve
  `y6-2-p2-surec` (`high`) Evre A'da aynı anda · `y6-2-p3-goc` (`high`) Evre B · `y6-2-p4-parite` (`high`) Evre C.
  Hiçbir işçi commit atmadı, dal değiştirmedi, `graphify update` koşmadı. Koşu boyunca izlenen hiçbir dosya değişmedi:
  46 yeni dosya (45'i `apps/desktop` altında — P1 13, P2 12, P3 14, P4 6 — ve bu kart).
- **Evre A (P1 ∥ P2) — birer geri gönderim:** lider denetiminde iki kusur bulundu, ikisi de sahibine döndü ve ilk geri
  gönderimde kapandı. P2: hata veren ifadenin metni sunucu günlüğüne yazılırdı (G16; önce KIRMIZI görülen test
  eklendi). P1: `03b-realtime.sql` gün bağımlıydı ve iki düzenli ifadede yazdırılamayan bir karakter doğrudan
  yazılmıştı (G17; kaçış gerektirmeyen `[^\x00-\x7f]` biçimine çevrildi). Geri gönderim sonrası lider ölçümü: P1
  ölçütleri (2 dosya / 26 test, `TAKLIT_URET_OK auth_storage=287/14 realtime=50/0`, `--denetle` aynı satır), P2
  ölçütleri (5 dosya / 58 test); Evre A toplamı 7 dosya / 84 test. Lider yeni `03b`yi deneme `03b`siyle ayrıca
  karşılaştırdı: 50 ifade, aynı sıra.
- **Evre B (P3) — geri gönderim yok:** 3 dosya / 27 test; `GOC_TAM migration=291/291` (tek başına 30,6 sn). **291
  migration 17.12 ikilisiyle ilk kez bu koşuda uygulandı**; hata ve atlanan dosya yok. Kesilmiş kurulum senaryoları
  (on iki; aralarında gerçek çocuk süreç öldürme) yeşil.
- **Evre C (P4) — geri gönderim yok:** 3 dosya / 44 test; on ölçütün hepsi lider tarafından yeniden koşuldu.
  İşçinin iki yanlış-yeşil sınaması lider tarafından yinelendi: beklenen iddia 4 951 verilince çıkış 1; parite
  bilinen fark listesinden bir ayar çıkarılınca `PARITE_HATA` (işçi sınadı, geri aldı; lider son hâli ölçtü).
- **Ölçümler (lider, 2026-12-08; kapı turunda ikinci kez):**
  - Parite: tablolar 72 / 72 · işlevler 178 / 178 · politikalar 116 / 116 · tetikleyiciler 81 / 81 · zamanlanmış
    işler 6 / 6 · varsayılan haklar 6 / 6 · şema hakları 4 / 4 · RLS 3 / 3 · nesne hakları 84 / 84 · işlev gövdesi
    178 / 178, farklı 0 · son satır `PARITE_OK kume=0 govde=0 bilinenDisi=0`. Bilinen farklar değişmedi: uzantı —
    yalnız Docker'da `pg_stat_statements`, `supabase_vault`, `uuid-ossp`; yalnız gömülüde yok (pgTAP ürün kümesine
    kurulmuyor) · ayar — 22'nin 8'i (`cron.database_name`, `extra_float_digits`, dört `lc_*`,
    `shared_preload_libraries`, `wal_level`) · yerel ayar eşit (ICU sürümü 153.121 / 153.144), `default` ve
    `tr-x-icu` sıralamaları eşit.
  - Gömülü pgTAP: `PGTAP dosya=116 kirilan=0 toplam=4952 gecen=4952 basarisiz=0 veriDegisti=0`, 45 – 46 sn (%100;
    plan eşiği ≥ %95). Argümansız koşu çıkış 2, veri kökünde `pg` klasörü oluşmadı. `PGTAP_AL_OK dosya=20
    surum=1.3.3` iki kez.
  - Docker'a yazılmadı: `291|0|1` önce = sonra (migration kaydı, pgTAP uzantısı, okul satırı).
  - API dumanı: `service_role` ile okuma 200 ve tek okul · RPC 200 · belirteçsiz 401 + `42501` · geçersiz imza 401.
  - Süreç ve geçici klasör: `postgres` / `postgrest` / `psql` / `electron` 0, `ilkadim-test-` klasörü 0 (taban 0);
    araçların veri kökleri koşu sonunda boş.
- **Koşu kapıları (lider):** `apps/desktop` — `tsc --noEmit` 0 · tam vitest **16 dosya / 186 test** (önceki 3 / 31)
  · lint 0 · `derle` 0 · `DUMAN_OK electron=45.6.1 chrome=156.0.8078.129 node=24.23.0`. `apps/web` — `tsc` 0 · tam
  vitest 398 dosya / 7 205 test · lint 0 · `build` 0 · `check:bundle` 249,41 KB ≤ 296 KB · `check:headers` BAŞARILI.
  Satır atıf aracı üç kipte ihlal 0 (toplamlar 218 / 5 / 8 905). `git status --short spike supabase packages
  apps/web` boş. `graphify update .` koşuldu. `supabase test db` ve e2e koşulmadı (şema, tohum ve `apps/web/src`
  değişmedi; Docker pgTAP tabanı kartın kanıtında 116 / 4 952).
- **İşçilerin bildirdiği, liderin kabul ettiği sapmalar (arayüz sözleşmesi bozulmadı):** P1 — `yerTutuculariDoldur`
  değerin alfabesini de denetler; üretici saf işlevlerini test için dışa açar. P2 — `initdb -L` kopyası yalnız
  program yolu ASCII dışıysa alınır; `psql` kilit almaz ve portu `postmaster.pid`den okur; PostgREST ayarının
  tamamı `PGRST_*` ortam değişkenleriyle verilir (ayar dosyası yok). P3 — `GOC_TAM` satırı `process.stdout.write`
  ile yazılır (vitest geçen testin `console.log` çıktısını gizliyor); uzantı dosyaları yalnız yeni ve yarım
  kurulumda kopyalanır. P4 — koşulamayan durumlar için ayrı çıkış 2 satırları (`PARITE_KOSULAMADI`, `PGTAP_HATA`);
  araçlar yalnız kendi yarattıkları klasörleri siler.
- **Kapsam dışı bulgular (düzeltilmedi; sahibi olan koşuya girdi):**
  1. **Y6-8:** göç koşucusu `pg_cron` dosyalarını `<pgKoku>\share\extension` altına kopyalar. Kurulu üründe bu
     klasör yönetici hakkı ister; dosyalar pakete ÖNCEDEN konmalıdır ("içerik aynıysa dokunmaz" dalı kopyayı o
     zaman boş işleme çevirir). pgTAP dosyaları pakete girmez.
  2. **Y6-5:** JWT gizlisi tasarım gereği kümenin içinde veritabanı ayarı olarak durur (`alter database … set`);
     küme klasörünün izinleri bu yüzden sırrın izinleridir. `initdb` parola dosyası kısıtlı izinle yaratılmıyor
     (kısa ömürlü, koşu sonunda silinir).
  3. **Y6-4:** `extra_float_digits` Docker'da 0, gömülüde 1 (kartta da yazılı).
  4. `realtime.messages` gömülüde bölümsüzdür (G17): tabloya yazan bir yol bugün yok (291 migration ve 4 952 iddia
     geçti); ileride `realtime.send` kullanan bir migration gelirse taklit katmanı yeniden ele alınır.
  5. Küçük: `artikTemizle` süreç kimliğini hâlâ yokluyor (bugün etkisiz) · PostgREST hazır olmazsa ayrıntı son
     1 500 karakterle sınırlı · bir test sunucu ayaktayken düşerse temizlik yavaşlar.
- **Aşama planı güncellendi:** Y6-2 satırı ✅ + "Ölçülen olgular"a Y6-2 satırı.

### Koşu içi lider kararları (Evre A denetimi, 2026-12-08)

Dosya listesi, kabul ölçütü ve paket sayısı değişmedi; iki karar da kartın kendi kurallarını ("Sır disiplini" ve
üreticinin "iki koşu aynı baytı üretir" sözü) karşılamak içindir. Kullanıcıya adım özetinde bildirilir.

- **G16 — Sunucu günlüğü ifade metni ve bağlam satırı yazmaz (P2'ye geri gönderim 1).** PostgreSQL'in varsayılanı
  hata veren ifadenin metnini sunucu günlüğüne yazar (`log_min_error_statement = error`); PL/pgSQL bloğu içindeki
  hatada ayrıca `CONTEXT: SQL statement "…"` satırı düşer. Taklit dosyalarında parola bir `do $$ … $$` bloğunun,
  JWT gizlisi bir `alter database … set` ifadesinin içindedir: bu ifadelerden biri düşerse sır
  `<gunlukDizini>\pg.log` dosyasına yazılırdı. `kumeKur` `postgresql.conf` sonuna iki satır daha ekler:
  `log_min_error_statement = panic` ve `log_error_verbosity = terse`. A4'teki üç ayar beşe çıkar. Parite ölçümünü
  etkilemez (ikisi de karşılaştırılan 22 ayarın dışında). Hata ayrıntısı istemciye (psql çıktısı, maskelenmiş)
  gelmeyi sürdürür.
- **G17 — Üretici `realtime.messages`in günlük bölümlerini yazmaz (P1'e geri gönderim 1).** Docker'daki Realtime
  servisi `realtime.messages_YYYY_MM_DD` bölümlerini her gün kaydırır (2026-11-09'da 7, bugün 5 bölüm): `03b` her gün
  başka bayt üretir, `--denetle` ertesi gün düşerdi. Bölümleri adlandıran ifadeler (bugün 30) üretimde atılır; bölüm
  adları katalogdan okunur. Davranışı değiştirmez: ürün kümesinde bölümleri kaydıran servis yoktur, üretim gününün
  bölümleri ertesi gün zaten bayattır (bugünkü parite ve pgTAP ölçümü 2026-11-09 tarihli bayat bölümlerle 0 fark /
  4 944 geçen verdi). Son satır sözleşmesi aynıdır; `realtime=<kalan>/<atılan>` içinde `atılan` yine politika
  sayısıdır.
