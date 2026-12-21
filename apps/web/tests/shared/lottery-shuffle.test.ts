import { describe, it, expect } from 'vitest';
import { lotteryShuffle, hexToBytes, bytesToUint32BE } from '@shared/lottery-shuffle';

// Aşama 12 Görev 5 — §7.2b "Çekiliş algoritması" TS ikizi. 3 sabit vektör
// supabase/tests/database/16_kura_shuffle.sql'deki AYNI literal dizilerle
// assert edilir — SQL (plpgsql) ve TS (WebCrypto) implementasyonları
// BAĞIMSIZ üretilip psql'den/vitest'ten alınan gerçek çıktılarla çapraz
// doğrulandı (task-5-report.md).

const V1_IDS = [
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000003',
  '00000000-0000-4000-8000-000000000004',
  '00000000-0000-4000-8000-000000000005',
];
// 32 bayt: 0x00, 0x01, ..., 0x1f (baytlar 0..31) — hex metin.
const V1_SEED_HEX = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
const V1_EXPECTED = [
  '00000000-0000-4000-8000-000000000005',
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000004',
  '00000000-0000-4000-8000-000000000003',
];

const V2_IDS = Array.from(
  { length: 12 },
  (_, i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
);
// 32 bayt, tümü 0xab.
const V2_SEED_HEX = 'ab'.repeat(32);
const V2_EXPECTED = [
  '00000000-0000-4000-8000-000000000006',
  '00000000-0000-4000-8000-000000000007',
  '00000000-0000-4000-8000-000000000008',
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000003',
  '00000000-0000-4000-8000-000000000009',
  '00000000-0000-4000-8000-000000000004',
  '00000000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000012',
  '00000000-0000-4000-8000-000000000011',
  '00000000-0000-4000-8000-000000000005',
];

const V3_IDS = ['00000000-0000-4000-8000-000000000001'];
const V3_SEED_HEX = 'ff'.repeat(32); // herhangi bir seed — tek elemanlı dizi kimlik döner.
const V3_EXPECTED = ['00000000-0000-4000-8000-000000000001'];

describe('@shared/lottery-shuffle (§7.2b deterministik kura karıştırma)', () => {
  it('V1: 5 eleman + seed=0x00..1f → sabit vektör sırası (public.lottery_shuffle ile AYNI)', async () => {
    const result = await lotteryShuffle(V1_IDS, V1_SEED_HEX);
    expect(result).toEqual(V1_EXPECTED);
  });

  it('V2: 12 eleman + seed=0xab×32 → sabit vektör sırası (public.lottery_shuffle ile AYNI)', async () => {
    const result = await lotteryShuffle(V2_IDS, V2_SEED_HEX);
    expect(result).toEqual(V2_EXPECTED);
  });

  it('V3: tek eleman → kimlik dönüşü (seed önemsiz, n<2 erken çıkış)', async () => {
    const result = await lotteryShuffle(V3_IDS, V3_SEED_HEX);
    expect(result).toEqual(V3_EXPECTED);
  });

  it('boş dizi girdisi olduğu gibi (boş) döner', async () => {
    const result = await lotteryShuffle([], 'aa'.repeat(32));
    expect(result).toEqual([]);
  });

  it('aynı girdi + aynı seed → iki ayrı çağrı bit-bit aynı sonucu verir (determinizm)', async () => {
    const first = await lotteryShuffle(V1_IDS, V1_SEED_HEX);
    const second = await lotteryShuffle(V1_IDS, V1_SEED_HEX);
    expect(first).toEqual(second);
  });

  it('girdi dizisi (ids) MUTATE EDİLMEZ — saf fonksiyon vaadi', async () => {
    const original = [...V1_IDS];
    await lotteryShuffle(V1_IDS, V1_SEED_HEX);
    expect(V1_IDS).toEqual(original);
  });

  it('döndürülen dizi girdiden AYRI bir referanstır (kopya, alias değil)', async () => {
    const result = await lotteryShuffle(V3_IDS, V3_SEED_HEX);
    expect(result).not.toBe(V3_IDS);
  });

  describe('yardımcılar (hexToBytes / bytesToUint32BE)', () => {
    it('hexToBytes bilinen bir hex dizisini doğru baytlara çevirir', () => {
      expect(hexToBytes('00ff10')).toEqual(new Uint8Array([0x00, 0xff, 0x10]));
    });

    it('hexToBytes tek sayıda karakterde hata fırlatır', () => {
      expect(() => hexToBytes('abc')).toThrow();
    });

    it('hexToBytes hex-dışı karakterde hata fırlatır', () => {
      expect(() => hexToBytes('zz')).toThrow();
    });

    it('bytesToUint32BE 4 baytı big-endian uint32 olarak birleştirir', () => {
      expect(bytesToUint32BE(new Uint8Array([0x00, 0x00, 0x00, 0x01]), 0)).toBe(1);
      expect(bytesToUint32BE(new Uint8Array([0xff, 0xff, 0xff, 0xff]), 0)).toBe(0xffffffff);
      expect(bytesToUint32BE(new Uint8Array([0x01, 0x00, 0x00, 0x00]), 0)).toBe(0x01000000);
    });
  });
});
