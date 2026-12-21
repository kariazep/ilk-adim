// İlk kurulum (Y6-5 kartı A4, G3, G4, G16): sihirbazın girdisiyle tek okulu ve tek `owner` üyeliğini yaratır.
//
// Sihirbaz çalışırken oturum yoktur (oturum yalnız `owner` üyeliği varken verilir), bu yüzden kurulum ana süreçte
// yürür: girdi burada yeniden doğrulanır (arayüze güvenilmez; bilinen alanlardan yeni nesne kurulur) → sahip varsa
// dur → tek kullanıcı satırı (yoksa yaratılır, biri varsa o kullanılır) → o kullanıcı adına kısa ömürlü erişim
// belirteci → PostgREST üzerinden var olan `create_organization_with_setup` SQL işlevi. İş kuralı SQL işlevindedir.
// Kullanıcı girdisi hiçbir SQL metnine yazılmaz: okul bilgileri PostgREST'e JSON gövdeyle gider; yönetici adı SQL'e
// base64 olarak gömülür (komut satırı ve kod sayfası Türkçe harfi bozamaz). `admin` üyeliği ya da ikinci kullanıcı
// yaratan yol yoktur.
//
// Günlük olayları: ilk-kurulum-basladi, ilk-kurulum-tamam (sureMs), ilk-kurulum-hatasi (tur). Okul adı, şehir,
// telefon, adres, sınıf adı, yönetici adı ve belirteç günlüğe yazılmaz. Electron'ı ithal etmez; içe aktarmak yan
// etki üretmez.
import { oturumYoneticisi, sahibiOku, type OturumKullanicisi } from './gecit/oturum.ts';
import type { Gunluk } from './gunluk.ts';
import { HOST } from './surec/ortak.ts';
import type { PostgresDenetcisi } from './surec/postgres.ts';

export interface IlkKurulumGirdisi {
  organization: { name: string; city: string; phone?: string; address?: string };
  academicYear: string;
  classes: Array<{ name: string; ageGroup?: string; capacity?: number }>;
}

export type IlkKurulumSonucu =
  | { tamam: true }
  | { tamam: false; hata: 'gecersiz-girdi' | 'zaten-kurulu' | 'bilinmeyen' };

type HataTuru = Extract<IlkKurulumSonucu, { tamam: false }>['hata'];

const ISTEK_SURESI_MS = 30_000;
const EGITIM_YILI = /^\d{4}-\d{4}$/;
const SINIF_SINIRI = 50;

function nesneMi(deger: unknown): deger is Record<string, unknown> {
  return typeof deger === 'object' && deger !== null && !Array.isArray(deger);
}

// Kırpılmış dize; tür ya da uzunluk sınırı tutmazsa null.
function metin(deger: unknown, en_az: number, en_cok: number): string | null {
  if (typeof deger !== 'string') return null;
  const kirpik = deger.trim();
  return kirpik.length >= en_az && kirpik.length <= en_cok ? kirpik : null;
}

// İsteğe bağlı alan: yoksa undefined (anahtar yazılmaz), varsa sınırlı dize; uymazsa null.
function istegeBagli(deger: unknown, en_cok: number): string | undefined | null {
  return deger === undefined ? undefined : metin(deger, 0, en_cok);
}

export function girdiyiDogrula(ham: unknown): IlkKurulumGirdisi | null {
  if (!nesneMi(ham) || !nesneMi(ham.organization) || !Array.isArray(ham.classes)) return null;
  const okul = ham.organization;
  const name = metin(okul.name, 3, 200);
  const city = metin(okul.city, 2, 100);
  const phone = istegeBagli(okul.phone, 50);
  const address = istegeBagli(okul.address, 500);
  if (name === null || city === null || phone === null || address === null) return null;

  if (ham.classes.length > SINIF_SINIRI) return null;
  const classes: IlkKurulumGirdisi['classes'] = [];
  for (const hamSinif of ham.classes) {
    if (!nesneMi(hamSinif)) return null;
    const sinifAdi = metin(hamSinif.name, 1, 100);
    const ageGroup = istegeBagli(hamSinif.ageGroup, 50);
    const { capacity } = hamSinif;
    if (sinifAdi === null || ageGroup === null) return null;
    if (capacity !== undefined && !(Number.isInteger(capacity) && (capacity as number) >= 1 && (capacity as number) <= 1000)) {
      return null;
    }
    const sinif: IlkKurulumGirdisi['classes'][number] = { name: sinifAdi };
    if (ageGroup !== undefined) sinif.ageGroup = ageGroup;
    if (capacity !== undefined) sinif.capacity = capacity as number;
    classes.push(sinif);
  }

  if (typeof ham.academicYear !== 'string') return null;
  const academicYear = ham.academicYear.trim();
  if (!(EGITIM_YILI.test(academicYear) || (academicYear === '' && classes.length === 0))) return null;

  const organization: IlkKurulumGirdisi['organization'] = { name, city };
  if (phone !== undefined) organization.phone = phone;
  if (address !== undefined) organization.address = address;
  return { organization, academicYear, classes };
}

// SQL işlevinin `p` parametresi; web dönemindeki kurulum isteğinin (Y7-7'de silindi) gövdesiyle AYNI nesne.
export function kurulumYuku(girdi: IlkKurulumGirdisi): Record<string, unknown> {
  const { organization, academicYear, classes } = girdi;
  return {
    name: organization.name,
    city: organization.city,
    ...(organization.phone ? { phone: organization.phone } : {}),
    ...(organization.address ? { address: organization.address } : {}),
    academic_year: academicYear,
    classes: classes.map((c) => ({
      name: c.name,
      age_group: c.ageGroup,
      capacity: c.capacity,
    })),
  };
}

// Tek kullanıcı satırı (G4): auth.users boşsa e-postasız bir satır eklenir; sonra bütün satırlar okunur. Kilit,
// aynı anda koşan iki kurulumun iki satır yaratmasını önler. Çıktının son satırı JSON dizisidir.
function kullaniciSqli(yoneticiAdi: string): string {
  const ad64 = Buffer.from(yoneticiAdi, 'utf8').toString('base64');
  return `lock table auth.users in share row exclusive mode;
with yeni as (
  insert into auth.users (id, aud, role, raw_user_meta_data, created_at, updated_at)
  select gen_random_uuid(), 'authenticated', 'authenticated',
         jsonb_build_object('full_name', convert_from(decode('${ad64}', 'base64'), 'UTF8')), now(), now()
  where not exists (select 1 from auth.users)
  returning id, created_at
)
select coalesce(json_agg(json_build_object('id', s.id, 'olusturulma', s.created_at)), '[]'::json)
from (select id, created_at from auth.users union all select id, created_at from yeni) s;`;
}

// Tek kullanıcı; yoksa ya da birden çoksa hata (mesaj kişisel değer taşımaz).
async function tekKullanici(psql: PostgresDenetcisi['psql'], yoneticiAdi: string): Promise<OturumKullanicisi> {
  const sonuc = await psql(kullaniciSqli(yoneticiAdi), { tekIslem: true });
  if (sonuc.cikisKodu !== 0) throw new Error(`kullanıcı satırı yazılamadı (psql çıkış kodu ${sonuc.cikisKodu})`);
  const satirlar = JSON.parse(sonuc.stdout.trim().split(/\r?\n/).at(-1) ?? '') as unknown;
  if (!Array.isArray(satirlar) || satirlar.length !== 1) {
    throw new Error(`kullanıcı satırı sayısı beklenmedik (${Array.isArray(satirlar) ? satirlar.length : 'dizi değil'})`);
  }
  const { id, olusturulma } = (satirlar[0] ?? {}) as Record<string, unknown>;
  if (typeof id !== 'string' || typeof olusturulma !== 'string') throw new Error('kullanıcı satırı okunamadı');
  return { id, eposta: '', olusturulma };
}

// PostgREST hata yanıtının iletisi SQL işlevinin `raise exception` metnidir.
async function hataEslemesi(yanit: Response): Promise<HataTuru> {
  let ileti: unknown;
  try {
    ileti = ((await yanit.json()) as { message?: unknown } | null)?.message;
  } catch {
    return 'bilinmeyen';
  }
  if (ileti === 'gecersiz_girdi') return 'gecersiz-girdi';
  if (ileti === 'zaten_uye') return 'zaten-kurulu';
  return 'bilinmeyen';
}

export async function ilkKurulumuYap(girdi: {
  ham: unknown;
  psql: PostgresDenetcisi['psql'];
  postgrestPortu: number;
  jwtGizlisi: string;
  yoneticiAdi: string;
  gunluk: Gunluk;
  istek?: typeof fetch;
}): Promise<IlkKurulumSonucu> {
  const { ham, psql, postgrestPortu, jwtGizlisi, yoneticiAdi, gunluk } = girdi;
  const istek = girdi.istek ?? fetch;
  const baslangic = performance.now();
  gunluk.bilgi('ilk-kurulum-basladi');

  const hata = (tur: HataTuru): IlkKurulumSonucu => {
    gunluk.hata('ilk-kurulum-hatasi', undefined, { tur });
    return { tamam: false, hata: tur };
  };

  const dogru = girdiyiDogrula(ham);
  if (dogru === null) return hata('gecersiz-girdi');

  try {
    if ((await sahibiOku(psql)) !== null) return hata('zaten-kurulu');

    const kullanici = await tekKullanici(psql, yoneticiAdi);
    const belirtec = oturumYoneticisi({ kullanici, jwtGizlisi }).oturumAl()?.access_token;
    if (belirtec === undefined) return hata('bilinmeyen');

    const yanit = await istek(`http://${HOST}:${postgrestPortu}/rpc/create_organization_with_setup`, {
      method: 'POST',
      headers: { authorization: `Bearer ${belirtec}`, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ p: kurulumYuku(dogru) }),
      signal: AbortSignal.timeout(ISTEK_SURESI_MS),
      redirect: 'manual',
    });
    if (!yanit.ok) return hata(await hataEslemesi(yanit));
    await yanit.body?.cancel();
  } catch {
    return hata('bilinmeyen');
  }

  gunluk.bilgi('ilk-kurulum-tamam', { sureMs: Math.round(performance.now() - baslangic) });
  return { tamam: true };
}
