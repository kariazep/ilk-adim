// apps/web/tests/shared/lottery-beacon.test.ts — G41 Kura v2 Görev 15
// düzeltme turu 1 (B1, kontrolör kararı — YÜKSEK). `@shared/lottery-beacon`
// (kanonik drand quicknet chain hash + URL üretici) İLE İKİ EF kopyasının
// (`_shared/beacon.ts:beaconRelayUrls`, `lottery-report/sozlesme.ts:
// drandRoundUrl`) ÜÇÜ DE AYNI URL'i üretmeli — sürüklenme koruması (dosya
// başı yorumlarındaki "EF bu dosyayı İTHAL EDEMEZ, yerel kopya taşır"
// açıklamasının TEK doğrulayıcısı burasıdır). Üçü de Deno'suz saf TS/zod'suz
// sabit olduğundan vitest'e DOĞRUDAN, sorunsuz ithal edilebilir.
import { describe, it, expect } from 'vitest';
import { DRAND_CHAIN_HASH, drandRoundUrl } from '@shared/lottery-beacon';
import { beaconRelayUrls } from '../../../../supabase/functions/_shared/beacon';
import { drandRoundUrl as drandRoundUrlEfKopyasi } from '../../../../supabase/functions/lottery-report/sozlesme';

describe('@shared/lottery-beacon — drandRoundUrl', () => {
  it('https://api.drand.sh/v2/chains/{hash}/rounds/{round} biçimini üretir', () => {
    expect(drandRoundUrl(42)).toBe(
      `https://api.drand.sh/v2/chains/${DRAND_CHAIN_HASH}/rounds/42`,
    );
  });

  it('round yok/boşsa null döner', () => {
    expect(drandRoundUrl(null)).toBeNull();
    expect(drandRoundUrl(undefined)).toBeNull();
    expect(drandRoundUrl('')).toBeNull();
  });

  it('string round da kabul eder', () => {
    expect(drandRoundUrl('555')).toBe(`https://api.drand.sh/v2/chains/${DRAND_CHAIN_HASH}/rounds/555`);
  });
});

describe('drandRoundUrl — ÜÇ-YÖNLÜ PARİTE (@shared + _shared/beacon.ts + lottery-report/sozlesme.ts)', () => {
  it('@shared:drandRoundUrl, _shared/beacon.ts:beaconRelayUrls([0]) İLE BİREBİR aynı URL üretir', () => {
    for (const round of [1, 42, 123456, 999999999]) {
      const [ilkRelay] = beaconRelayUrls(round);
      expect(drandRoundUrl(round)).toBe(ilkRelay);
    }
  });

  it('@shared:drandRoundUrl, lottery-report/sozlesme.ts:drandRoundUrl İLE BİREBİR aynı URL üretir', () => {
    for (const round of [1, 42, 123456, 999999999]) {
      expect(drandRoundUrl(round)).toBe(drandRoundUrlEfKopyasi(round));
    }
  });

  it('üç kaynak da null/undefined/boş girdi için AYNI şekilde null döner', () => {
    expect(drandRoundUrl(null)).toBe(drandRoundUrlEfKopyasi(null));
    expect(drandRoundUrl(undefined)).toBe(drandRoundUrlEfKopyasi(undefined));
    expect(drandRoundUrl('')).toBe(drandRoundUrlEfKopyasi(''));
  });
});
