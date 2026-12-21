// Ağ geçidinin CORS başlıkları (Y6-4 kartı A5 "CORS").
import { describe, expect, it } from 'vitest';
import { corsBasliklari } from '../src/cekirdek/gecit/cors.ts';

describe('corsBasliklari', () => {
  it('yedi başlık birebir; istenen başlık yoksa varsayılan liste', () => {
    expect(corsBasliklari({ izinliKoken: 'app://ilkadim', istenenBasliklar: undefined })).toEqual({
      'Access-Control-Allow-Origin': 'app://ilkadim',
      Vary: 'Origin',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, HEAD, OPTIONS',
      'Access-Control-Allow-Headers':
        'authorization, apikey, content-type, x-client-info, prefer, range, accept-profile, content-profile',
      'Access-Control-Expose-Headers': 'content-range, preference-applied, content-profile, location',
      'Access-Control-Max-Age': '600',
      'Access-Control-Allow-Private-Network': 'true',
    });
  });

  it('istenen başlık listesi verilince aynen yansır; boş dize varsayılana düşer', () => {
    const istenen = 'authorization, x-supabase-api-version, X-Ozel';
    expect(corsBasliklari({ izinliKoken: 'app://ilkadim', istenenBasliklar: istenen })['Access-Control-Allow-Headers']).toBe(
      istenen,
    );
    expect(corsBasliklari({ izinliKoken: 'app://ilkadim', istenenBasliklar: '  ' })['Access-Control-Allow-Headers']).toBe(
      'authorization, apikey, content-type, x-client-info, prefer, range, accept-profile, content-profile',
    );
  });

  it('köken girdiden gelir', () => {
    expect(corsBasliklari({ izinliKoken: 'app://baska', istenenBasliklar: undefined })['Access-Control-Allow-Origin']).toBe(
      'app://baska',
    );
  });
});
