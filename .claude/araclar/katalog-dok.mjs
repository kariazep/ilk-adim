// .claude/araclar/katalog-dok.mjs — lider aracı (Y0 Görev 4'te yazıldı; Y8-7'de gömülü kümeye çevrildi, 2026-12-21).
// Programın kendi PostgreSQL'inde tek kullanımlık bir küme kurar (migration'ların tamamı, tohumsuz), `public` şema
// kataloğunu döker, kümeyi durdurur ve kurduğu klasörleri siler. Docker ve Supabase komut satırı aracı İSTEMEZ.
// Veritabanına yalnız `select` gönderir. Çıktı: <dizin>/fonksiyonlar.sql (tüm işlev tanımları, ad ve imza sırasıyla)
// + <dizin>/sayim.md (nesne sayımları).
//
// Kullanım (depo kökünden):
//   ILKADIM_VERI=<boş, mutlak, yalnız ASCII klasör> node .claude/araclar/katalog-dok.mjs <çıktı dizini>
// Önkoşul: `apps/desktop` içinde `npm run indir` koşulmuş olmalı (`.bin/postgresql`).
// Son satır: `KATALOG_DOK_OK islev=<n> bayt=<n>` (çıkış 0) ya da `KATALOG_DOK_HATA <neden>` (çıkış 1).
//
// Y8-7 notu: Y2'de sökülen abonelik ölçümleri çıkarıldı (silinmiş `abonelik_yazma_bekci` işlevini sorguluyordu ve araç
// hata veriyordu). İşlev sırası `oid` yerine imzaya göredir: iki ayrı kümede aynı baytı üretir.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { veritabaniniHazirla } from '../../apps/desktop/src/cekirdek/goc.ts';
import { maskele } from '../../apps/desktop/src/cekirdek/vt-sirlari.ts';
import { yollariCoz } from '../../apps/desktop/src/cekirdek/yollar.ts';

const MASAUSTU = path.resolve(import.meta.dirname, '..', '..', 'apps', 'desktop');

const SAYIM_SQL = `
select 'tablo (public)', count(*)::text from pg_tables where schemaname = 'public'
union all select 'işlev (public, prokind f)', count(*)::text from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f'
union all select 'işlev dışı rutin (public)', count(*)::text from pg_proc where pronamespace = 'public'::regnamespace and prokind <> 'f'
union all select 'politika (public)', count(*)::text from pg_policies where schemaname = 'public'
union all select 'politika (storage)', count(*)::text from pg_policies where schemaname = 'storage'
union all select 'tetikleyici (public tablolar, dahili olmayan)', count(*)::text from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not t.tgisinternal
union all select 'view (public)', count(*)::text from pg_views where schemaname = 'public'
union all select 'sequence (public)', count(*)::text from pg_sequences where schemaname = 'public'
union all select 'uygulanan migration', count(*)::text from supabase_migrations.schema_migrations
union all select 'son migration damgası', max(version) from supabase_migrations.schema_migrations;
`;

const ISLEV_SQL = `
select '-- ==== ' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' || chr(10)
       || pg_get_functiondef(p.oid) || ';' || chr(10)
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
 order by p.proname, pg_get_function_identity_arguments(p.oid);
`;

function rastgeleSirlar() {
  const uret = (bayt) => crypto.randomBytes(bayt).toString('base64url');
  return { postgresParolasi: uret(24), authenticatorParolasi: uret(24), jwtGizlisi: uret(36) };
}

async function dok(cikti) {
  const yollar = yollariCoz({ paketli: false, kaynakKoku: MASAUSTU, ortam: process.env });
  if (fs.existsSync(yollar.pgKumesi)) throw new Error('veri kökünde pg klasörü var; boş bir kök ver');
  const sirlar = rastgeleSirlar();
  // Araç yalnız kendi yarattığı klasörleri siler.
  const oncedenVar = new Set([yollar.calismaDizini, yollar.gunlukDizini].filter((k) => fs.existsSync(k)));
  let postgres = null;
  try {
    try {
      postgres = (await veritabaniniHazirla({ yollar, sirlar })).postgres;
    } catch (hata) {
      throw new Error(maskele('küme kurulamadı: ' + (hata instanceof Error ? hata.message : String(hata)), sirlar));
    }
    const sor = async (sql) => {
      const sonuc = await postgres.psql(sql);
      if (sonuc.cikisKodu !== 0) throw new Error('sorgu başarısız: ' + sonuc.stderr.trim().slice(0, 500));
      return sonuc.stdout.replace(/\r\n/g, '\n');
    };
    const sayimSatirlari = (await sor(SAYIM_SQL)).trim().split('\n').map((s) => s.split('|'));
    const islevler = await sor(ISLEV_SQL);
    const sonDamga = (sayimSatirlari.find((s) => s[0] === 'son migration damgası') || [])[1] || '?';
    const islevSayisi = (islevler.match(/^-- ==== /gm) || []).length;
    const tarih = new Date().toISOString();

    fs.mkdirSync(cikti, { recursive: true });
    // Başlık tam DÖRT yorum satırı + bir boş satırdır (karşılaştırmada `tail -n +6` ile atılır).
    const baslik =
      '-- Katalog dökümü — `public` şemasındaki işlev tanımları (pg_get_functiondef), ad ve imza sırasıyla.\n' +
      '-- Üretildi: ' + tarih + ' · kaynak: gömülü PostgreSQL, tek kullanımlık küme (son migration ' + sonDamga + ').\n' +
      '-- Araç: .claude/araclar/katalog-dok.mjs (yalnız select). Yeniden yazılacak işlevin gövdesi buradan alınır,\n' +
      '-- migration metninden DEĞİL. Bu dosya migration değildir; koşulmaz.\n\n';
    const islevDosyasi = path.join(cikti, 'fonksiyonlar.sql');
    fs.writeFileSync(islevDosyasi, baslik + islevler, 'utf8');
    const boyut = fs.statSync(islevDosyasi).size;

    const sayim =
      '# Katalog dökümü — sayımlar\n\n' +
      '> Üretildi: ' + tarih + ' · Araç: `node .claude/araclar/katalog-dok.mjs` · Kaynak: gömülü PostgreSQL, tek kullanımlık küme\n' +
      '> (son migration damgası `' + sonDamga + '`). Gövde kaynağı: `fonksiyonlar.sql` (' + boyut + ' bayt, ' + islevSayisi +
      ' işlev başlığı).\n\n' +
      '## Nesne sayımları\n\n| Nesne | Sayı |\n|---|---|\n' +
      sayimSatirlari.map((s) => '| ' + s[0] + ' | ' + s[1] + ' |').join('\n') + '\n';
    fs.writeFileSync(path.join(cikti, 'sayim.md'), sayim, 'utf8');

    for (const s of sayimSatirlari) console.log('  ' + s[0] + ': ' + s[1]);
    return { islevSayisi, boyut };
  } finally {
    try {
      await postgres?.durdur();
    } finally {
      for (const klasor of [yollar.pgKumesi, yollar.calismaDizini, yollar.gunlukDizini]) {
        if (oncedenVar.has(klasor)) continue;
        fs.rmSync(klasor, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
      }
    }
  }
}

const cikti = process.argv[2];
try {
  if (!cikti || process.argv.length !== 3) throw new Error('kullanım: node .claude/araclar/katalog-dok.mjs <çıktı dizini>');
  const { islevSayisi, boyut } = await dok(cikti);
  console.log('KATALOG_DOK_OK islev=' + islevSayisi + ' bayt=' + boyut);
} catch (hata) {
  console.log('KATALOG_DOK_HATA ' + (hata instanceof Error ? hata.message : String(hata)).replace(/\s+/g, ' ').slice(0, 1000));
  process.exitCode = 1;
}
