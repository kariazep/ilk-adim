import { describe, it, expect, vi, afterEach } from 'vitest';

// supabase.ts istemciyi modül yüklenirken kurar — her senaryo taze import ister.
async function createClientCasusu() {
  const gercek = await vi.importActual<typeof import('@supabase/supabase-js')>('@supabase/supabase-js');
  const casus = vi.fn(gercek.createClient);
  vi.doMock('@supabase/supabase-js', () => ({ ...gercek, createClient: casus }));
  return casus;
}

// Y7-7 kartı G3, A2 — ürün yalnız köprüyle çalışır. Köprü yokken (tasarım sayfası, birim testleri) istemci hiçbir
// zaman bağlanamayan sabit adresle ve oturum saklamadan kurulur; ortam değişkeni okunmaz, modül fırlatmaz.
describe('lib/supabase — köprü yok', () => {
  afterEach(() => {
    vi.doUnmock('@supabase/supabase-js');
    vi.resetModules();
  });

  it('istemci kurulur (modül fırlatmaz)', async () => {
    const { supabase } = await import('../../src/lib/supabase');
    expect(supabase.auth).toBeDefined();
    expect(typeof supabase.from).toBe('function');
  });

  it('createClient A2 adresi, anahtarı ve oturum saklamayan seçeneklerle bir kez çağrılır', async () => {
    const casus = await createClientCasusu();
    await import('../../src/lib/supabase');
    expect(casus).toHaveBeenCalledTimes(1);
    expect(casus.mock.calls[0]).toEqual([
      'http://127.0.0.1:9',
      'kopru-yok',
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
    ]);
  });
});

// Y6-4 kartı A8: masaüstü köprüsü varken adres ve anon anahtar köprüden, oturum köprünün bellek deposundan gelir.
describe('lib/supabase — masaüstü köprüsü', () => {
  const BAGLANTI = { adres: 'http://127.0.0.1:54492', anonAnahtar: 'kopru-anon' };

  function kopruKur(baglanti: typeof BAGLANTI | null) {
    const oturumAl = vi.fn(async () => null);
    vi.stubGlobal('window', {
      ilkadim: { surum: '0.0.0', baglanti, oturumAl, pdfKaydet: async () => ({ durum: 'vazgecildi' }) },
    });
    return { oturumAl };
  }

  afterEach(() => {
    vi.doUnmock('@supabase/supabase-js');
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('köprü varken createClient köprünün adresi, anon anahtarı, ilkadim-oturum anahtarı ve özel depoyla çağrılır', async () => {
    const { oturumAl } = kopruKur(BAGLANTI);
    const casus = await createClientCasusu();
    const { supabase } = await import('../../src/lib/supabase');
    expect(supabase.auth).toBeDefined();
    expect(casus).toHaveBeenCalledTimes(1);
    const [adres, anahtar, secenek] = casus.mock.calls[0];
    expect(adres).toBe(BAGLANTI.adres);
    expect(anahtar).toBe(BAGLANTI.anonAnahtar);
    expect(secenek?.auth?.storageKey).toBe('ilkadim-oturum');
    expect(secenek?.auth?.detectSessionInUrl).toBe(false);
    const depo = secenek?.auth?.storage;
    expect(depo).toBeDefined();
    expect(await depo?.getItem('ilkadim-oturum')).toBeNull();
    expect(oturumAl).toHaveBeenCalled();
  });

  it('köprü var ama baglanti null ise fırlatır', async () => {
    kopruKur(null);
    await expect(import('../../src/lib/supabase')).rejects.toThrow(/baglanti/);
  });
});
