import { describe, expect, it } from 'vitest';
import { YAS_GRUBU_DESENI, yasGrubuAyristir } from '@shared/yas-grubu';

// G66 Dalga A — `packages/shared/src/yas-grubu.ts` saf modülünün birim
// testi. 6 örnek spec §5 (shared testleri) ile AYNI; SQL aynası
// (`apps/web/tests/yas-grubu-sql-paritesi.test.ts`) bu dosyadaki DEĞİL,
// migration'daki deseni ölçer — ikisi ayrı test dosyasıdır.
describe('yas-grubu (G66 Dalga A)', () => {
  it.each<[string | null | undefined, [number, number] | null]>([
    ['3-4 yaş', [3, 4]],
    ['3 - 4 YAŞ', [3, 4]],
    [' 4-5 yas ', [4, 5]],
    ['karışık', null],
    ['3+', null],
    ['', null],
    [null, null],
    [undefined, null],
  ])('yasGrubuAyristir(%j) === %j', (girdi, beklenen) => {
    expect(yasGrubuAyristir(girdi)).toEqual(beklenen);
  });

  it('min > max ise (kapalı aralık ters) null döner', () => {
    expect(yasGrubuAyristir('5-3 yaş')).toBeNull();
  });

  it('YAS_GRUBU_DESENI.source spec §1 F2 literaliyle BİREBİR aynı', () => {
    expect(YAS_GRUBU_DESENI.source).toBe('^\\s*(\\d{1,2})\\s*-\\s*(\\d{1,2})\\s*ya[sş]\\s*$');
  });
});
