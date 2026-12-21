// Ağ geçidi HS256 belirteçleri (Y6-4 kartı A5, jwt.ts). Gizli değerler testte üretilir; hiçbir çıktıya yazılmaz.
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { anahtarlariUret, jwtDogrula, jwtImzala } from '../src/cekirdek/gecit/jwt.ts';

const GIZLI = crypto.randomBytes(36).toString('base64url');
const SIMDI_MS = 1_800_000_000_000;
const simdi = (): number => SIMDI_MS;
const SIMDI_SN = SIMDI_MS / 1000;

function parca(nesne: unknown): string {
  return Buffer.from(JSON.stringify(nesne), 'utf8').toString('base64url');
}

// Verilen başlıkla elle imzalanmış belirteç (imza HS256 ile, başlık ne derse desin).
function elleImzala(baslik: Record<string, unknown>, yuk: Record<string, unknown>, gizli = GIZLI): string {
  const govde = `${parca(baslik)}.${parca(yuk)}`;
  return `${govde}.${crypto.createHmac('sha256', gizli).update(govde).digest('base64url')}`;
}

describe('jwtImzala / jwtDogrula', () => {
  it('imzala → doğrula gidiş-dönüşü yükü aynen verir', () => {
    const yuk = { role: 'anon', iss: 'ilkadim', iat: SIMDI_SN, exp: SIMDI_SN + 60, ek: { a: [1, 'b'] } };
    const belirtec = jwtImzala(yuk, GIZLI);
    expect(belirtec.split('.')).toHaveLength(3);
    const baslik = JSON.parse(Buffer.from(belirtec.split('.')[0], 'base64url').toString('utf8')) as unknown;
    expect(baslik).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(jwtDogrula(belirtec, GIZLI, simdi)).toEqual({ gecerli: true, yuk });
  });

  it('başka gizliyle imzalanmış belirteç reddedilir', () => {
    const belirtec = jwtImzala({ role: 'anon', exp: SIMDI_SN + 60 }, crypto.randomBytes(36).toString('base64url'));
    expect(jwtDogrula(belirtec, GIZLI, simdi)).toEqual({ gecerli: false });
  });

  it('süresi geçmiş belirteç reddedilir; exp eksik ya da sayı değilse de reddedilir', () => {
    expect(jwtDogrula(jwtImzala({ exp: SIMDI_SN }, GIZLI), GIZLI, simdi)).toEqual({ gecerli: false });
    expect(jwtDogrula(jwtImzala({ exp: SIMDI_SN - 1 }, GIZLI), GIZLI, simdi)).toEqual({ gecerli: false });
    expect(jwtDogrula(jwtImzala({ role: 'anon' }, GIZLI), GIZLI, simdi)).toEqual({ gecerli: false });
    expect(jwtDogrula(jwtImzala({ exp: 'yarın' }, GIZLI), GIZLI, simdi)).toEqual({ gecerli: false });
    expect(jwtDogrula(jwtImzala({ exp: SIMDI_SN + 1 }, GIZLI), GIZLI, simdi).gecerli).toBe(true);
  });

  it('alg: none ve alg: HS512 başlıklı belirteç reddedilir (imzası HS256 ile doğru olsa da)', () => {
    const yuk = { role: 'service_role', exp: SIMDI_SN + 60 };
    expect(jwtDogrula(elleImzala({ alg: 'none', typ: 'JWT' }, yuk), GIZLI, simdi)).toEqual({ gecerli: false });
    expect(jwtDogrula(elleImzala({ alg: 'HS512', typ: 'JWT' }, yuk), GIZLI, simdi)).toEqual({ gecerli: false });
    const imzasiz = `${parca({ alg: 'none', typ: 'JWT' })}.${parca(yuk)}.`;
    expect(jwtDogrula(imzasiz, GIZLI, simdi)).toEqual({ gecerli: false });
    // Denetim: aynı yük HS256 başlıkla geçer.
    expect(jwtDogrula(elleImzala({ alg: 'HS256', typ: 'JWT' }, yuk), GIZLI, simdi).gecerli).toBe(true);
  });

  it('üç parçalı olmayan ve bozuk base64 / JSON girdi hata fırlatmadan reddedilir', () => {
    const gecerli = jwtImzala({ exp: SIMDI_SN + 60 }, GIZLI);
    const [b, g, i] = gecerli.split('.');
    const girdiler: unknown[] = [
      '',
      'a.b',
      `${b}.${g}`,
      `${gecerli}.ek`,
      `${b}.${g}.${i}x`,
      `***.${g}.${i}`,
      `${b}.%%%.${i}`,
      elleImzala({ alg: 'HS256' }, { exp: SIMDI_SN + 60 }).replace(/^[^.]+/, parca('baslik-dizi')),
      `${parca({ alg: 'HS256' })}.${Buffer.from('json değil').toString('base64url')}.x`,
      undefined,
      null,
      42,
    ];
    for (const girdi of girdiler) {
      expect(() => jwtDogrula(girdi as string, GIZLI, simdi)).not.toThrow();
      expect(jwtDogrula(girdi as string, GIZLI, simdi)).toEqual({ gecerli: false });
    }
    // Yük nesne değilse (dizi, sayı) reddedilir.
    expect(jwtDogrula(elleImzala({ alg: 'HS256' }, [1] as unknown as Record<string, unknown>), GIZLI, simdi)).toEqual({
      gecerli: false,
    });
  });
});

describe('anahtarlariUret', () => {
  it('iki farklı belirteç verir; rolleri anon ve service_role, iss ilkadim, ömür 10 yıl', () => {
    const { anon, servis } = anahtarlariUret({ jwtGizlisi: GIZLI, simdi });
    expect(anon).not.toBe(servis);
    const a = jwtDogrula(anon, GIZLI, simdi);
    const s = jwtDogrula(servis, GIZLI, simdi);
    if (!a.gecerli || !s.gecerli) throw new Error('anahtar doğrulanamadı');
    expect(a.yuk.role).toBe('anon');
    expect(s.yuk.role).toBe('service_role');
    for (const yuk of [a.yuk, s.yuk]) {
      expect(Object.keys(yuk).sort()).toEqual(['exp', 'iat', 'iss', 'role']);
      expect(yuk.iss).toBe('ilkadim');
      expect(yuk.iat).toBe(SIMDI_SN);
      expect((yuk.exp as number) - (yuk.iat as number)).toBe(10 * 365 * 24 * 3600);
    }
  });
});
