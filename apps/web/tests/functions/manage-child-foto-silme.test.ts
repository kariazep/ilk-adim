// apps/web/tests/functions/manage-child-foto-silme.test.ts
// Y7-10 P5 — `manage-child` sunucu programının `set-photo` eylemi, fotoğraf kaldırılınca ya da başka türde bir
// dosyayla değiştirilince eski dosyayı `child-photos` kovasından siler. Kusur: eylem yalnız `children.photo_url`
// alanını değiştiriyordu, eski dosya diskte kalıyordu ve imha kuyruğu `photo_url` üzerinden dolduğu için hiç
// silinmiyordu.
//
// Bu dosya programı GERÇEKTEN koşturur (kaynak metin taraması değil): `Deno` küresel nesnesi ve
// `npm:@supabase/supabase-js@…` ithali sahteyle değiştirilir, `Deno.serve`e verilen işleyici yakalanır ve istekler
// doğrudan ona gönderilir. Program yolu bir değişkenden ithal edilir ki web paketinin `tsc` denetimi Deno koduna
// girmesin.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const ORG = '11111111-1111-4111-8111-111111111111';
const COCUK = '22222222-2222-4222-8222-222222222222';
const BASKA_COCUK = '33333333-3333-4333-8333-333333333333';
const ESKI_PNG = `${ORG}/${COCUK}/foto.png`;
const YENI_JPG = `${ORG}/${COCUK}/foto.jpg`;

// Sahte arka uç durumu: her testte `beforeEach` sıfırlar.
interface Durum {
  /** Kullanıcı istemcisiyle `children` okumasının döndüreceği satır (RLS gizlerse `null`). */
  satir: { organization_id: string; photo_url: string | null } | null;
  /** `set_child_photo` çağrısının hatası (`null` = başarılı). */
  rpcHatasi: { message: string } | null;
  /** Kova silmesinin hatası (`null` = başarılı). */
  silmeHatasi: { message: string } | null;
  rpcCagrilari: Array<{ ad: string; args: unknown; anahtar: string }>;
  silmeler: Array<{ kova: string; yollar: string[]; anahtar: string }>;
  okumalar: Array<{ tablo: string; anahtar: string; suzgecler: Array<[string, unknown]> }>;
}

const durum: Durum = {
  satir: null,
  rpcHatasi: null,
  silmeHatasi: null,
  rpcCagrilari: [],
  silmeler: [],
  okumalar: [],
};

const ORTAM: Record<string, string> = {
  SUPABASE_URL: 'http://yerel.test',
  SUPABASE_ANON_KEY: 'anon-anahtari',
  SUPABASE_SERVICE_ROLE_KEY: 'servis-anahtari',
};

function sahteIstemci(anahtar: string) {
  return {
    rpc(ad: string, args: unknown) {
      durum.rpcCagrilari.push({ ad, args, anahtar });
      return Promise.resolve({ data: null, error: durum.rpcHatasi });
    },
    from(tablo: string) {
      const okuma = { tablo, anahtar, suzgecler: [] as Array<[string, unknown]> };
      durum.okumalar.push(okuma);
      const sorgu = {
        select: () => sorgu,
        eq: (sutun: string, deger: unknown) => {
          okuma.suzgecler.push([sutun, deger]);
          return sorgu;
        },
        maybeSingle: () => Promise.resolve({ data: durum.satir, error: null }),
        single: () =>
          Promise.resolve(
            durum.satir === null
              ? { data: null, error: { message: 'satir yok' } }
              : { data: durum.satir, error: null },
          ),
      };
      return sorgu;
    },
    storage: {
      from(kova: string) {
        return {
          remove(yollar: string[]) {
            durum.silmeler.push({ kova, yollar, anahtar });
            return Promise.resolve({ data: null, error: durum.silmeHatasi });
          },
        };
      },
    },
  };
}

vi.mock('npm:@supabase/supabase-js@2.120.0', () => ({
  createClient: (_adres: string, anahtar: string) => sahteIstemci(anahtar),
}));

let isleyici: (istek: Request) => Promise<Response>;

beforeAll(async () => {
  vi.stubGlobal('Deno', {
    env: { get: (ad: string) => ORTAM[ad] },
    serve: (fn: (istek: Request) => Promise<Response>) => {
      isleyici = fn;
    },
  });
  const programYolu = new URL('../../../../supabase/functions/manage-child/index.ts', import.meta.url).href;
  await import(/* @vite-ignore */ programYolu);
  if (typeof isleyici !== 'function') throw new Error('Deno.serve işleyicisi yakalanamadı');
});

afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  durum.satir = { organization_id: ORG, photo_url: ESKI_PNG };
  durum.rpcHatasi = null;
  durum.silmeHatasi = null;
  durum.rpcCagrilari = [];
  durum.silmeler = [];
  durum.okumalar = [];
});

async function fotoAyarla(govde: Record<string, unknown>): Promise<{ durum: number; json: unknown }> {
  const yanit = await isleyici(
    new Request('http://yerel.test/functions/v1/manage-child', {
      method: 'POST',
      headers: { Authorization: 'Bearer kullanici-jetonu', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'set-photo', ...govde }),
    }),
  );
  return { durum: yanit.status, json: await yanit.json() };
}

describe('manage-child set-photo — eski fotoğraf dosyasının silinmesi', () => {
  it('kaldırma: eski yol servis istemcisiyle child-photos kovasından silinir, yanıt 200', async () => {
    const sonuc = await fotoAyarla({ childId: COCUK, photoUrl: null });
    expect(sonuc).toEqual({ durum: 200, json: { ok: true } });
    expect(durum.rpcCagrilari).toEqual([
      { ad: 'set_child_photo', args: { p_child_id: COCUK, p_photo_url: null }, anahtar: ORTAM.SUPABASE_ANON_KEY },
    ]);
    expect(durum.silmeler).toEqual([
      { kova: 'child-photos', yollar: [ESKI_PNG], anahtar: ORTAM.SUPABASE_SERVICE_ROLE_KEY },
    ]);
  });

  it('tür değişimi (foto.png → foto.jpg): yalnız eski yol silinir, yeni yol silinmez', async () => {
    const sonuc = await fotoAyarla({ childId: COCUK, photoUrl: YENI_JPG });
    expect(sonuc).toEqual({ durum: 200, json: { ok: true } });
    expect(durum.silmeler).toEqual([
      { kova: 'child-photos', yollar: [ESKI_PNG], anahtar: ORTAM.SUPABASE_SERVICE_ROLE_KEY },
    ]);
  });

  it('aynı yol (aynı türle yeniden yükleme): silme yok — upsert aynı ada yazdı, silmek yeni fotoğrafı yok ederdi', async () => {
    const sonuc = await fotoAyarla({ childId: COCUK, photoUrl: ESKI_PNG });
    expect(sonuc).toEqual({ durum: 200, json: { ok: true } });
    expect(durum.silmeler).toEqual([]);
  });

  it('önceden fotoğraf yoksa silme yok', async () => {
    durum.satir = { organization_id: ORG, photo_url: null };
    const sonuc = await fotoAyarla({ childId: COCUK, photoUrl: YENI_JPG });
    expect(sonuc).toEqual({ durum: 200, json: { ok: true } });
    expect(durum.silmeler).toEqual([]);
  });

  it('yetkisiz (satır RLS ile gizli, set_child_photo yetkisiz): bugünkü 401 yanıtı döner, silme yok', async () => {
    durum.satir = null;
    durum.rpcHatasi = { message: 'yetkisiz' };
    const sonuc = await fotoAyarla({ childId: COCUK, photoUrl: null });
    expect(sonuc).toEqual({ durum: 401, json: { error: 'yetkisiz' } });
    expect(durum.silmeler).toEqual([]);
  });

  it('yetkisiz (satır okunsa bile set_child_photo reddederse): silme yok', async () => {
    durum.rpcHatasi = { message: 'yetkisiz' };
    const sonuc = await fotoAyarla({ childId: COCUK, photoUrl: null });
    expect(sonuc).toEqual({ durum: 401, json: { error: 'yetkisiz' } });
    expect(durum.silmeler).toEqual([]);
  });

  it('rıza yok (kvkk_onayi_yok): bugünkü 409 yanıtı döner, silme yok', async () => {
    durum.rpcHatasi = { message: 'kvkk_onayi_yok' };
    const sonuc = await fotoAyarla({ childId: COCUK, photoUrl: YENI_JPG });
    expect(sonuc).toEqual({ durum: 409, json: { error: 'kvkk_onayi_yok' } });
    expect(durum.silmeler).toEqual([]);
  });

  it('eski yol istemciden alınmaz: gövdeye eklenen yol yok sayılır, silinen yol veritabanındaki yoldur', async () => {
    const baskaYol = `${ORG}/${BASKA_COCUK}/foto.png`;
    const sonuc = await fotoAyarla({ childId: COCUK, photoUrl: null, oldPhotoUrl: baskaYol, eskiYol: baskaYol });
    expect(sonuc).toEqual({ durum: 200, json: { ok: true } });
    expect(durum.silmeler.flatMap((s) => s.yollar)).toEqual([ESKI_PNG]);
    // Eski yol kullanıcı istemcisiyle (RLS altında) ve yalnız istekteki çocuk için okunur.
    expect(durum.okumalar).toEqual([
      { tablo: 'children', anahtar: ORTAM.SUPABASE_ANON_KEY, suzgecler: [['id', COCUK]] },
    ]);
  });

  it('eski yol çocuğun klasöründe değilse (başka çocuk ya da başka okul) silinmez', async () => {
    for (const yabanci of [
      `${ORG}/${BASKA_COCUK}/foto.png`,
      `99999999-9999-4999-8999-999999999999/${COCUK}/foto.png`,
      `${ORG}/${COCUK}`,
      `${ORG}/${COCUK}/../${BASKA_COCUK}/foto.png`,
    ]) {
      durum.satir = { organization_id: ORG, photo_url: yabanci };
      const sonuc = await fotoAyarla({ childId: COCUK, photoUrl: null });
      expect(sonuc).toEqual({ durum: 200, json: { ok: true } });
    }
    expect(durum.silmeler).toEqual([]);
  });

  it('silme düşerse işlem başarılı sayılır; günlük yalnız olay adı, kova ve hata iletisi taşır (yol ve kimlik yok)', async () => {
    durum.silmeHatasi = { message: 'disk erisilemedi' };
    const izci = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const sonuc = await fotoAyarla({ childId: COCUK, photoUrl: YENI_JPG });
      expect(sonuc).toEqual({ durum: 200, json: { ok: true } });
      expect(durum.silmeler).toHaveLength(1);
      expect(izci).toHaveBeenCalledTimes(1);
      const yazilan = JSON.stringify(izci.mock.calls[0]);
      expect(yazilan).toContain('child-photos');
      expect(yazilan).toContain('disk erisilemedi');
      for (const gizli of [ESKI_PNG, YENI_JPG, ORG, COCUK, 'foto.png', 'foto.jpg']) {
        expect(yazilan).not.toContain(gizli);
      }
    } finally {
      izci.mockRestore();
    }
  });
});
