// API dumanı — gerçek şema + tohum + PostgREST (Y6-2 kartı P4, G12).
//
// Tek kullanımlık kök (geciciKok), gerçek migration klasörü, supabase/seed.sql tohumu ve gerçek PostgREST ikilisi.
// JWT test içinde node:crypto ile üretilir (HS256; role ve exp alanları). Belirteçler ve sırlar hiçbir çıktıya,
// test adına ya da iddia mesajına yazılmaz. Sonunda (hata yolunda da) PostgREST → PostgreSQL sırasıyla durdurulur
// ve kök silinir.
import crypto from 'node:crypto';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import type { PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { postgrestDenetcisi, type PostgrestDenetcisi } from '../src/cekirdek/surec/postgrest.ts';
import { geciciKok, MASAUSTU_KOKU } from './yardimci/gecici-kok.ts';

const UZUN = 600_000;
const TOHUM = path.join(MASAUSTU_KOKU, '..', '..', 'supabase', 'seed.sql');

type Kok = Awaited<ReturnType<typeof geciciKok>>;

function base64url(veri: string | Buffer): string {
  return Buffer.from(veri).toString('base64url');
}

function belirtecUret(gizli: string, rol: string): string {
  const baslik = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const govde = base64url(JSON.stringify({ role: rol, exp: Math.floor(Date.now() / 1000) + 600 }));
  const imza = crypto.createHmac('sha256', gizli).update(`${baslik}.${govde}`).digest('base64url');
  return `${baslik}.${govde}.${imza}`;
}

describe('API dumanı: gerçek şema PostgREST üzerinden', () => {
  let kok: Kok | null = null;
  let postgres: PostgresDenetcisi | null = null;
  let rest: PostgrestDenetcisi | null = null;
  let adres = '';

  beforeAll(async () => {
    kok = await geciciKok();
    const hazir = await veritabaniniHazirla({ yollar: kok.yollar, sirlar: kok.sirlar, tohumDosyasi: TOHUM });
    postgres = hazir.postgres;
    rest = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    const port = await rest.baslat(hazir.sonuc.port);
    adres = `http://127.0.0.1:${port}`;
  }, UZUN);

  afterAll(async () => {
    try {
      await rest?.durdur();
    } finally {
      try {
        await postgres?.durdur();
      } finally {
        await kok?.temizle();
      }
    }
  }, UZUN);

  const servisBasligi = (): Record<string, string> => ({
    Authorization: `Bearer ${belirtecUret(kok?.sirlar.jwtGizlisi ?? '', 'service_role')}`,
  });

  it('service_role belirteciyle GET /organizations?select=id → 200, JSON dizi, tohumdaki tek okul', async () => {
    const yanit = await fetch(`${adres}/organizations?select=id`, { headers: servisBasligi() });
    expect(yanit.status).toBe(200);
    const govde: unknown = await yanit.json();
    expect(Array.isArray(govde)).toBe(true);
    expect(govde).toHaveLength(1);
  });

  it('service_role ile POST /rpc/current_org_ids → 200, JSON dizi', async () => {
    const yanit = await fetch(`${adres}/rpc/current_org_ids`, {
      method: 'POST',
      headers: { ...servisBasligi(), 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(yanit.status).toBe(200);
    expect(Array.isArray(await yanit.json())).toBe(true);
  });

  it('belirteçsiz GET /organizations → 401 ve 42501 (hak modeli gömülüde de kapalı)', async () => {
    const yanit = await fetch(`${adres}/organizations?select=id`);
    expect(yanit.status).toBe(401);
    expect(await yanit.text()).toContain('42501');
  });

  it('geçersiz imzalı belirteç → 401', async () => {
    const baska = crypto.randomBytes(36).toString('base64url');
    const yanit = await fetch(`${adres}/organizations?select=id`, {
      headers: { Authorization: `Bearer ${belirtecUret(baska, 'service_role')}` },
    });
    expect(yanit.status).toBe(401);
  });
});
