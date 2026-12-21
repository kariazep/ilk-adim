// Bekleyen imha yöneticisi (Y7-3 kartı A2; G1, G2, G4, G8 – G11, G14). Kalıcı silme yapan üç gece işinin TEK çağrı
// yeri burasıdır; bu işler zamanlayıcıdan koşmaz, yalnız yöneticinin onayıyla koşar.
//   - Hangi kaydın silineceği kuralı veritabanı işlevlerindedir; burada yeniden yazılmaz. Sayı "kuru koşu" ile bulunur:
//     işlevler bir işlemde çağrılır, dönüşleri okunur, işlem geri alınır.
//   - Onay ekranda görülen üç sayıyı taşır ve TEK işlemdir: üç silme, üç koşu kaydı ve işlem kaydı satırı birlikte
//     yazılır ya da hiçbiri yazılmaz. Öğrenci ya da kura sayısı görülenden farklıysa, işlem kaydı sayısı görülenden
//     azsa her şey geri alınır (`degisti`); işlem kaydının artışı olağandır, satırlar sürekli dolar.
//   - Erteleme hiçbir silme işlevini kalıcı işlemde çağırmaz: sayılar kuru koşudan alınır, sonra yalnız karar yazılır.
//   - Karar `cron.job_run_details` satırlarıdır (onay `succeeded`, erteleme `ertelendi`); zamanı veritabanının `now()`u
//     değil `simdi()` değeridir. Gelecek tarihli karar (saat geri alınmış) yok sayılır.
//   - Üç çağrı birbirini bekler (aynı anda tek `psql`) ve hiçbiri hata fırlatmaz. SQL metnine yalnız doğrulanmış tam
//     sayı, doğrulanmış uuid ve bu dosyadaki sabitler girer. Günlüğe yalnız üç sayı ya da adım adı yazılır.
// İçe aktarmak yan etki üretmez.
import type {
  ImhaDurumu,
  ImhaOnaySonucu,
  ImhaSayilari,
} from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../gunluk.ts';
import type { PostgresDenetcisi } from '../surec/postgres.ts';

// Sıra bağlayıcıdır: kuru koşu ve onay işlevleri bu sırayla çağırır.
export const IMHA_ISLERI = [
  { ad: 'purge-departed-children', islev: 'purge_departed_children', alan: 'ayrilanCocuk' },
  { ad: 'purge-audit-log', islev: 'purge_audit_log', alan: 'islemKaydi' },
  { ad: 'anonimize-lottery-applications', islev: 'anonimize_lottery_applications', alan: 'kuraBasvurusu' },
] as const;

export const HATIRLATMA_GUN = 30; // K-Y7-19 (a)

export interface ImhaYoneticisi {
  durum(): Promise<ImhaDurumu>; // kuru koşu + son karar; hata fırlatmaz
  onayla(beklenen: unknown): Promise<ImhaOnaySonucu>; // G9, G10; hata fırlatmaz
  ertele(): Promise<boolean>; // üç 'ertelendi' kaydı + işlem kaydı, tek işlem
  bekle(): Promise<void>; // süren çağrı varsa bitmesini bekler (arka uç durdururken)
}

const GUN_MS = 86_400_000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const SAYI_DEGISTI = 'sayi_degisti';

// Üç iş adının SQL listesi ve plpgsql değişkenleri (`v_<alan>`): yalnız bu dosyadaki sabitlerden kurulur.
const IS_ADLARI = IMHA_ISLERI.map((is) => `'${is.ad}'`).join(', ');
const SAYI_SATIRLARI = IMHA_ISLERI.map((is) => `'${is.alan}=' || v_${is.alan}`).join(', ');
const DIFF = `jsonb_build_object(${IMHA_ISLERI.map((is) => `'${is.alan}', v_${is.alan}`).join(', ')})`;

function tamSayiMi(deger: unknown): deger is number {
  return typeof deger === 'number' && Number.isSafeInteger(deger) && deger >= 0;
}

function beklenenOku(ham: unknown): ImhaSayilari {
  if (ham === null || typeof ham !== 'object') throw new Error('beklenen nesne değil');
  const { ayrilanCocuk, islemKaydi, kuraBasvurusu } = ham as Record<string, unknown>;
  if (!tamSayiMi(ayrilanCocuk) || !tamSayiMi(islemKaydi) || !tamSayiMi(kuraBasvurusu)) {
    throw new Error('beklenen sayı geçersiz');
  }
  return { ayrilanCocuk, islemKaydi, kuraBasvurusu };
}

// `<ad>=<tam sayı>` biçimindeki çıktı satırı; değer boşsa null.
function satirOku(stdout: string, ad: string): number | null {
  const es = new RegExp(`^${ad}=(\\d*)$`, 'm').exec(stdout);
  if (es === null) throw new Error('çıktı okunamadı');
  return es[1] === '' ? null : Number(es[1]);
}

function sayilariOku(stdout: string): ImhaSayilari {
  return beklenenOku(Object.fromEntries(IMHA_ISLERI.map((is) => [is.alan, satirOku(stdout, is.alan)])));
}

// Karar kaydı: üç koşu satırı ve işlem kaydı satırı. Sayılar `v_<alan>` değişkenlerinden gelir; satırlardan biri
// yazılamazsa (iş ya da okul satırı yok) işlem düşer.
function kararSqli(girdi: { durum: string; eylem: string; an: number; aktor: string }): string {
  const zaman = `to_timestamp(${girdi.an} / 1000.0)`;
  const isler = IMHA_ISLERI.map((is, sira) => `(${sira}, '${is.ad}', v_${is.alan})`).join(', ');
  return `
  insert into cron.job_run_details (jobid, database, username, command, status, return_message, start_time, end_time)
  select j.jobid, j.database, j.username, j.command, '${girdi.durum}', k.sayi::text, ${zaman}, ${zaman}
  from (values ${isler}) as k(sira, ad, sayi)
  join cron.job j on j.jobname = k.ad
  order by k.sira;
  get diagnostics v_satir = row_count;
  if v_satir <> ${IMHA_ISLERI.length} then raise exception 'kosu_kaydi_eksik'; end if;
  insert into public.audit_log (organization_id, actor_id, action, entity_type, diff)
  select id, '${girdi.aktor}'::uuid, '${girdi.eylem}', 'retention_policy', ${DIFF} from public.organizations;
  get diagnostics v_satir = row_count;
  if v_satir <> 1 then raise exception 'islem_kaydi_eksik'; end if;`;
}

export function imhaYoneticisi(girdi: {
  psql: PostgresDenetcisi['psql'];
  aktor: () => string | null; // sahibin kimliği; null ya da uuid değilse onayla / ertele başarısız
  gunluk: Gunluk;
  simdi?: () => number;
}): ImhaYoneticisi {
  const { psql, aktor, gunluk } = girdi;
  const simdi = girdi.simdi ?? (() => Date.now());
  let kuyruk: Promise<void> = Promise.resolve();

  // Çağrılar geliş sırasıyla, teker teker koşar. `is` hata fırlatırsa günlüğe yalnız adım yazılır ve `yedek` döner.
  function sirayla<T>(adim: string, yedek: T, is: () => Promise<T>): Promise<T> {
    const sonuc = kuyruk.then(is).catch(() => {
      gunluk.hata('imha-hata', undefined, { adim });
      return yedek;
    });
    kuyruk = sonuc.then(() => undefined);
    return sonuc;
  }

  function anOku(): number {
    const an = simdi();
    if (!tamSayiMi(an)) throw new Error('saat okunamadı');
    return an;
  }

  function aktorOku(): string {
    const kimlik = aktor();
    if (kimlik === null || !UUID.test(kimlik)) throw new Error('aktör yok');
    return kimlik;
  }

  // Kuru koşu: işlem her durumda geri alınır; betik yarıda düşerse bağlantı kapanır ve sunucu da geri alır.
  async function kuruKosu(an: number): Promise<{ sayilar: ImhaSayilari; sonKarar: number | null }> {
    const { cikisKodu, stdout } = await psql(`
select 'sonKarar=' || coalesce(floor(extract(epoch from max(d.start_time)) * 1000)::bigint::text, '')
from cron.job_run_details d join cron.job j on j.jobid = d.jobid
where j.jobname in (${IS_ADLARI}) and d.status in ('succeeded', 'ertelendi') and d.start_time <= to_timestamp(${an} / 1000.0);
begin;
${IMHA_ISLERI.map((is) => `select '${is.alan}=' || public.${is.islev}();`).join('\n')}
rollback;`);
    if (cikisKodu !== 0) throw new Error('kuru koşu başarısız');
    return { sayilar: sayilariOku(stdout), sonKarar: satirOku(stdout, 'sonKarar') };
  }

  return {
    durum: () =>
      sirayla<ImhaDurumu>('durum', { tamam: false }, async () => {
        const an = anOku();
        const { sayilar, sonKarar } = await kuruKosu(an);
        return { tamam: true, sayilar, hatirlat: sonKarar === null || an - sonKarar >= HATIRLATMA_GUN * GUN_MS };
      }),

    onayla: (ham) =>
      sirayla<ImhaOnaySonucu>('onay', { tamam: false, hata: 'bilinmeyen' }, async () => {
        const beklenen = beklenenOku(ham);
        if (IMHA_ISLERI.every((is) => beklenen[is.alan] === 0)) return { tamam: false, hata: 'degisti' };
        const karar = kararSqli({
          durum: 'succeeded',
          eylem: 'retention.purge_approved',
          an: anOku(),
          aktor: aktorOku(),
        });
        // Koşul olumlu yazılır ve `is not true` ile sorulur: okunamayan (null) bir sayı da onayı düşürür.
        const { cikisKodu, stdout, stderr } = await psql(
          `do $imha$
declare
  v_satir integer;
${IMHA_ISLERI.map((is) => `  v_${is.alan} integer;`).join('\n')}
begin
${IMHA_ISLERI.map((is) => `  v_${is.alan} := public.${is.islev}();`).join('\n')}
  if (v_ayrilanCocuk = ${beklenen.ayrilanCocuk} and v_kuraBasvurusu = ${beklenen.kuraBasvurusu}
      and v_islemKaydi >= ${beklenen.islemKaydi}) is not true then
    raise exception '${SAYI_DEGISTI}';
  end if;${karar}
  perform set_config('ilkadim.imha', concat_ws(E'\\n', ${SAYI_SATIRLARI}), true);
end
$imha$;
select current_setting('ilkadim.imha');`,
          { tekIslem: true },
        );
        if (cikisKodu !== 0) {
          if (stderr.includes(SAYI_DEGISTI)) return { tamam: false, hata: 'degisti' };
          throw new Error('onay yazılamadı');
        }
        const silinen = sayilariOku(stdout);
        gunluk.bilgi('imha-onay', { ...silinen });
        return { tamam: true, silinen };
      }),

    ertele: () =>
      sirayla('erteleme', false, async () => {
        const an = anOku();
        const karar = kararSqli({ durum: 'ertelendi', eylem: 'retention.purge_postponed', an, aktor: aktorOku() });
        const { sayilar } = await kuruKosu(an);
        const { cikisKodu } = await psql(
          `do $imha$
declare
  v_satir integer;
${IMHA_ISLERI.map((is) => `  v_${is.alan} integer := ${sayilar[is.alan]};`).join('\n')}
begin${karar}
end
$imha$;`,
          { tekIslem: true },
        );
        if (cikisKodu !== 0) throw new Error('erteleme yazılamadı');
        gunluk.bilgi('imha-erteleme', { ...sayilar });
        return true;
      }),

    bekle: () => kuyruk,
  };
}
