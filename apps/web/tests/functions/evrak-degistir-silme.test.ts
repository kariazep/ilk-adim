// apps/web/tests/functions/evrak-degistir-silme.test.ts
// Y8-1 P1 — "Değiştir" ile yenilenen dosyanın eskisi diskten silinir. Kusur: `manage-child-documents` (öğrenci
// evrakı) ve `manage-driver-documents` (sürücü belgesi, sürücü fotoğrafı) `finalize` eylemi kayda yalnız yeni yolu
// yazıyordu; her yükleme yeni kimlikli ayrı bir dosya olduğu için eski dosya `documents` kovasında kalıyordu.
//
// Beklenen sıra (kart G1): eski yol okunur → yeni kayıt yazılır → işlem kaydı yazılır → eski dosya silinir. Yazma
// adımlarından biri düşerse silme hiç çağrılmaz; silme düşerse işlem yine başarılıdır ve günlüğe yol yazılmaz.
// Güvenlik denetimi (kart G2): eski yol yalnız yeni dosyanın klasöründeyse ve yeni yoldan farklıysa silinir.
//
// Bu dosya iki programı GERÇEKTEN koşturur (`manage-child-foto-silme.test.ts` kalıbı): `Deno` küresel nesnesi,
// `fetch` (dosya imzası okuması) ve `npm:@supabase/supabase-js@…` ithali sahteyle değiştirilir, `Deno.serve`e
// verilen işleyiciler yakalanır. Yükleme imzası programın kendi `request-upload` yanıtından alınır.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const ORG = '11111111-1111-4111-8111-111111111111';
const COCUK = '22222222-2222-4222-8222-222222222222';
const SURUCU = '33333333-3333-4333-8333-333333333333';
const BASKA_KISI = '44444444-4444-4444-8444-444444444444';
const BASKA_OKUL = '55555555-5555-4555-8555-555555555555';
const ESKI_KIMLIK = '66666666-6666-4666-8666-666666666666';
const KULLANICI = '77777777-7777-4777-8777-777777777777';
const KOVA = 'documents';

const PDF_BASI = new TextEncoder().encode('%PDF-1.7\n%sahte-icerik-baytlari');
const PNG_BASI = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);

const ORTAM: Record<string, string> = {
  SUPABASE_URL: 'http://yerel.test',
  SUPABASE_ANON_KEY: 'anon-anahtari',
  SUPABASE_SERVICE_ROLE_KEY: 'servis-anahtari',
};

type Program = 'manage-child-documents' | 'manage-driver-documents';

/** Bir "Değiştir" dalı: hangi program, hangi yükleme isteği, eski yol hangi tabloda / kolonda durur. */
interface Dal {
  ad: string;
  program: Program;
  yukleme: Record<string, unknown>;
  baytlar: Uint8Array;
  tablo: string;
  sutun: string;
  /** Yeni yolu kayda yazan işlem. */
  yazma: 'upsert' | 'update';
  denetim: string;
  klasor: string;
  uzanti: string;
  /** Eski yolun okunduğu sorgunun süzgeçleri. */
  suzgecler: Array<[string, unknown]>;
  /** Başka bir kişinin ya da başka bir klasörün yolları: hiçbiri silinmez. */
  yabanciYollar: string[];
}

const COCUK_KLASORU = `${ORG}/children/${COCUK}/kimlik-fotokopisi`;
const SURUCU_BELGE_KLASORU = `${ORG}/drivers/${SURUCU}/ehliyet`;
const SURUCU_FOTO_KLASORU = `${ORG}/drivers/${SURUCU}/foto`;

const DALLAR: Dal[] = [
  {
    ad: 'öğrenci evrakı',
    program: 'manage-child-documents',
    yukleme: {
      action: 'request-upload',
      organization_id: ORG,
      child_id: COCUK,
      scope: 'child-document',
      doc_type: 'kimlik-fotokopisi',
      content_type: 'application/pdf',
      file_name: 'belge.pdf',
    },
    baytlar: PDF_BASI,
    tablo: 'child_documents',
    sutun: 'file_path',
    yazma: 'upsert',
    denetim: 'child_document.updated',
    klasor: COCUK_KLASORU,
    uzanti: 'pdf',
    suzgecler: [
      ['organization_id', ORG],
      ['child_id', COCUK],
      ['doc_type', 'kimlik-fotokopisi'],
    ],
    yabanciYollar: [
      `${ORG}/children/${BASKA_KISI}/kimlik-fotokopisi/${ESKI_KIMLIK}.pdf`,
      `${BASKA_OKUL}/children/${COCUK}/kimlik-fotokopisi/${ESKI_KIMLIK}.pdf`,
      `${ORG}/children/${COCUK}/saglik-raporu/${ESKI_KIMLIK}.pdf`,
      `${COCUK_KLASORU}/../../${BASKA_KISI}/kimlik-fotokopisi/${ESKI_KIMLIK}.pdf`,
      `${COCUK_KLASORU}/`,
      COCUK_KLASORU,
    ],
  },
  {
    ad: 'sürücü belgesi',
    program: 'manage-driver-documents',
    yukleme: {
      action: 'request-upload',
      organization_id: ORG,
      driver_id: SURUCU,
      scope: 'driver-document',
      doc_type: 'ehliyet',
      content_type: 'application/pdf',
      file_name: 'ehliyet.pdf',
    },
    baytlar: PDF_BASI,
    tablo: 'driver_documents',
    sutun: 'file_path',
    yazma: 'upsert',
    denetim: 'driver_document.updated',
    klasor: SURUCU_BELGE_KLASORU,
    uzanti: 'pdf',
    suzgecler: [
      ['organization_id', ORG],
      ['driver_id', SURUCU],
      ['doc_type', 'ehliyet'],
    ],
    yabanciYollar: [
      `${ORG}/drivers/${BASKA_KISI}/ehliyet/${ESKI_KIMLIK}.pdf`,
      `${BASKA_OKUL}/drivers/${SURUCU}/ehliyet/${ESKI_KIMLIK}.pdf`,
      `${ORG}/drivers/${SURUCU}/foto/${ESKI_KIMLIK}.png`,
      `${SURUCU_BELGE_KLASORU}/../../${BASKA_KISI}/ehliyet/${ESKI_KIMLIK}.pdf`,
      `${SURUCU_BELGE_KLASORU}/`,
    ],
  },
  {
    ad: 'sürücü fotoğrafı',
    program: 'manage-driver-documents',
    yukleme: {
      action: 'request-upload',
      organization_id: ORG,
      driver_id: SURUCU,
      scope: 'driver-photo',
      content_type: 'image/png',
      file_name: 'foto.png',
    },
    baytlar: PNG_BASI,
    tablo: 'drivers',
    sutun: 'photo_path',
    yazma: 'update',
    denetim: 'driver.photo_updated',
    klasor: SURUCU_FOTO_KLASORU,
    uzanti: 'png',
    suzgecler: [
      ['id', SURUCU],
      ['organization_id', ORG],
    ],
    yabanciYollar: [
      `${ORG}/drivers/${BASKA_KISI}/foto/${ESKI_KIMLIK}.png`,
      `${BASKA_OKUL}/drivers/${SURUCU}/foto/${ESKI_KIMLIK}.png`,
      `${ORG}/drivers/${SURUCU}/ehliyet/${ESKI_KIMLIK}.pdf`,
      `${SURUCU_FOTO_KLASORU}/../../${BASKA_KISI}/foto/${ESKI_KIMLIK}.png`,
      `${SURUCU_FOTO_KLASORU}/`,
    ],
  },
];

// ── Sahte arka uç ─────────────────────────────────────────────────────────────

interface Sorgu {
  tablo: string;
  anahtar: string;
  islem: 'okuma' | 'upsert' | 'update' | 'insert';
  secim: string;
  veri: unknown;
  suzgecler: Array<[string, unknown]>;
}

interface Durum {
  dal: Dal;
  /** Eski yolun okunduğu satır (`null` = satır yok). */
  eskiSatir: Record<string, unknown> | null;
  yazmaHatasi: { message: string } | null;
  denetimHatasi: { message: string } | null;
  silmeHatasi: { message: string } | null;
  /** Sıra kaydı: servis istemcisinin kayıt işlemleri ve kova silmeleri. */
  olaylar: string[];
  sorgular: Sorgu[];
  silmeler: Array<{ kova: string; yollar: string[]; anahtar: string }>;
}

const durum: Durum = {
  dal: DALLAR[0],
  eskiSatir: null,
  yazmaHatasi: null,
  denetimHatasi: null,
  silmeHatasi: null,
  olaylar: [],
  sorgular: [],
  silmeler: [],
};

function sonuc(sorgu: Sorgu, tek: boolean): { data: unknown; error: { message: string } | null } {
  const servis = sorgu.anahtar === ORTAM.SUPABASE_SERVICE_ROLE_KEY;
  if (sorgu.islem === 'okuma') {
    if (sorgu.tablo === 'document_catalog') return { data: { aktif: true, dosya_izinli: true }, error: null };
    if (!servis && (sorgu.tablo === 'children' || sorgu.tablo === 'drivers')) return { data: { id: COCUK }, error: null };
    if (servis && sorgu.tablo === durum.dal.tablo) return { data: durum.eskiSatir, error: null };
    return { data: tek ? null : [], error: null };
  }
  if (sorgu.islem === 'insert') return { data: null, error: sorgu.tablo === 'audit_log' ? durum.denetimHatasi : null };
  return { data: null, error: sorgu.tablo === durum.dal.tablo ? durum.yazmaHatasi : null };
}

function sorguKur(tablo: string, anahtar: string) {
  const sorgu: Sorgu = { tablo, anahtar, islem: 'okuma', secim: '', veri: null, suzgecler: [] };
  durum.sorgular.push(sorgu);
  const olayYaz = () => {
    if (anahtar === ORTAM.SUPABASE_SERVICE_ROLE_KEY && tablo !== 'document_catalog') {
      durum.olaylar.push(`${sorgu.islem}:${tablo}`);
    }
  };
  const kurucu = {
    select: (secim = '*') => {
      sorgu.secim = secim;
      return kurucu;
    },
    upsert: (veri: unknown) => {
      sorgu.islem = 'upsert';
      sorgu.veri = veri;
      return kurucu;
    },
    update: (veri: unknown) => {
      sorgu.islem = 'update';
      sorgu.veri = veri;
      return kurucu;
    },
    insert: (veri: unknown) => {
      sorgu.islem = 'insert';
      sorgu.veri = veri;
      return kurucu;
    },
    eq: (sutun: string, deger: unknown) => {
      sorgu.suzgecler.push([sutun, deger]);
      return kurucu;
    },
    is: () => kurucu,
    order: () => kurucu,
    limit: () => kurucu,
    maybeSingle: () => {
      olayYaz();
      return Promise.resolve(sonuc(sorgu, true));
    },
    then: (coz: (deger: unknown) => unknown, reddet?: (hata: unknown) => unknown) => {
      olayYaz();
      return Promise.resolve(sonuc(sorgu, false)).then(coz, reddet);
    },
  };
  return kurucu;
}

function sahteIstemci(anahtar: string) {
  return {
    auth: { getUser: () => Promise.resolve({ data: { user: { id: KULLANICI } }, error: null }) },
    rpc: (ad: string) =>
      Promise.resolve(
        ad === 'ef_rol_baglami'
          ? { data: { role: 'owner', kaynak: 'uyelik' }, error: null }
          : { data: null, error: { message: 'beklenmeyen rpc' } },
      ),
    from: (tablo: string) => sorguKur(tablo, anahtar),
    storage: {
      from(kova: string) {
        return {
          createSignedUploadUrl: (yol: string) => Promise.resolve({ data: { path: yol, token: 'yukleme-jetonu' }, error: null }),
          list: (_klasor: string, secenek: { search: string }) =>
            Promise.resolve({ data: [{ name: secenek.search, metadata: { size: 1024 } }], error: null }),
          createSignedUrl: () => Promise.resolve({ data: { signedUrl: 'http://yerel.test/imzali' }, error: null }),
          remove: (yollar: string[]) => {
            durum.silmeler.push({ kova, yollar, anahtar });
            durum.olaylar.push(`silme:${kova}`);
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

const isleyiciler = {} as Record<Program, (istek: Request) => Promise<Response>>;

beforeAll(async () => {
  const yakalananlar: Array<(istek: Request) => Promise<Response>> = [];
  vi.stubGlobal('Deno', {
    env: { get: (ad: string) => ORTAM[ad] },
    serve: (fn: (istek: Request) => Promise<Response>) => {
      yakalananlar.push(fn);
    },
  });
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(durum.dal.baytlar.slice(), { status: 206 })));
  for (const program of ['manage-child-documents', 'manage-driver-documents'] as const) {
    const oncekiSayi = yakalananlar.length;
    const programYolu = new URL(`../../../../supabase/functions/${program}/index.ts`, import.meta.url).href;
    await import(/* @vite-ignore */ programYolu);
    if (yakalananlar.length !== oncekiSayi + 1) throw new Error('Deno.serve işleyicisi yakalanamadı');
    isleyiciler[program] = yakalananlar[oncekiSayi];
  }
});

afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  durum.dal = DALLAR[0];
  durum.eskiSatir = null;
  durum.yazmaHatasi = null;
  durum.denetimHatasi = null;
  durum.silmeHatasi = null;
  durum.olaylar = [];
  durum.sorgular = [];
  durum.silmeler = [];
});

async function cagir(program: Program, govde: Record<string, unknown>): Promise<{ durum: number; json: Record<string, unknown> }> {
  const yanit = await isleyiciler[program](
    new Request(`http://yerel.test/functions/v1/${program}`, {
      method: 'POST',
      headers: { Authorization: 'Bearer kullanici-jetonu', 'Content-Type': 'application/json' },
      body: JSON.stringify(govde),
    }),
  );
  return { durum: yanit.status, json: (await yanit.json()) as Record<string, unknown> };
}

/** Programın kendi `request-upload` yanıtından yeni yolu ve imzayı alır; kayıtları sıfırlar. */
async function yuklemeIste(dal: Dal): Promise<{ yol: string; imza: string }> {
  durum.dal = dal;
  const yanit = await cagir(dal.program, dal.yukleme);
  if (yanit.durum !== 200) throw new Error(`request-upload ${yanit.durum}`);
  durum.olaylar = [];
  durum.sorgular = [];
  durum.silmeler = [];
  return { yol: yanit.json.path as string, imza: yanit.json.upload_sig as string };
}

async function tamamla(dal: Dal, yol: string, imza: string) {
  return cagir(dal.program, { action: 'finalize', path: yol, upload_sig: imza });
}

function eskiYol(dal: Dal): string {
  return `${dal.klasor}/${ESKI_KIMLIK}.${dal.uzanti}`;
}

describe.each(DALLAR)('Y8-1 "Değiştir" — $ad', (dal) => {
  it('ED-1: eski yol okunur → kayıt yazılır → işlem kaydı yazılır → eski yol TEK kez silinir; yanıt 200', async () => {
    const { yol, imza } = await yuklemeIste(dal);
    expect(yol.startsWith(`${dal.klasor}/`)).toBe(true);
    durum.eskiSatir = { [dal.sutun]: eskiYol(dal) };

    const sonucYaniti = await tamamla(dal, yol, imza);

    expect(sonucYaniti).toEqual({ durum: 200, json: { path: yol } });
    expect(durum.olaylar).toEqual([
      `okuma:${dal.tablo}`,
      `${dal.yazma}:${dal.tablo}`,
      'insert:audit_log',
      `silme:${KOVA}`,
    ]);
    expect(durum.silmeler).toEqual([{ kova: KOVA, yollar: [eskiYol(dal)], anahtar: ORTAM.SUPABASE_SERVICE_ROLE_KEY }]);
    // Eski yol istemciden alınmaz: servis istemcisiyle, yalnız bu kaydın satırından okunur.
    const okuma = durum.sorgular.find(
      (s) => s.islem === 'okuma' && s.tablo === dal.tablo && s.anahtar === ORTAM.SUPABASE_SERVICE_ROLE_KEY,
    );
    expect(okuma?.secim).toBe(dal.sutun);
    expect(okuma?.suzgecler).toEqual(dal.suzgecler);
    const denetim = durum.sorgular.find((s) => s.islem === 'insert' && s.tablo === 'audit_log');
    expect((denetim?.veri as { action: string }).action).toBe(dal.denetim);
  });

  it('ED-2: ilk yükleme (eski satır yok ya da eski yol boş) → silme çağrısı yok', async () => {
    for (const satir of [null, { [dal.sutun]: null }]) {
      const { yol, imza } = await yuklemeIste(dal);
      durum.eskiSatir = satir;
      const sonucYaniti = await tamamla(dal, yol, imza);
      expect(sonucYaniti).toEqual({ durum: 200, json: { path: yol } });
      expect(durum.silmeler).toEqual([]);
    }
  });

  it('ED-3: aynı yol ikinci kez gelirse yeni dosya silinmez', async () => {
    const { yol, imza } = await yuklemeIste(dal);
    durum.eskiSatir = { [dal.sutun]: yol };
    const sonucYaniti = await tamamla(dal, yol, imza);
    expect(sonucYaniti).toEqual({ durum: 200, json: { path: yol } });
    expect(durum.silmeler).toEqual([]);
  });

  it('ED-4: kayıt yazımı ya da işlem kaydı düşerse yanıt 500, eski dosya silinmez', async () => {
    const izci = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      for (const hata of ['yazma', 'denetim'] as const) {
        const { yol, imza } = await yuklemeIste(dal);
        durum.eskiSatir = { [dal.sutun]: eskiYol(dal) };
        durum.yazmaHatasi = hata === 'yazma' ? { message: 'yazilamadi' } : null;
        durum.denetimHatasi = hata === 'denetim' ? { message: 'yazilamadi' } : null;
        const sonucYaniti = await tamamla(dal, yol, imza);
        expect(sonucYaniti).toEqual({ durum: 500, json: { error: 'bilinmeyen' } });
        expect(durum.silmeler).toEqual([]);
      }
    } finally {
      izci.mockRestore();
    }
  });

  it('ED-5: silme düşerse yanıt yine 200; günlük satırında yol ve kimlik yok', async () => {
    const izci = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { yol, imza } = await yuklemeIste(dal);
      durum.eskiSatir = { [dal.sutun]: eskiYol(dal) };
      durum.silmeHatasi = { message: 'disk erisilemedi' };
      const sonucYaniti = await tamamla(dal, yol, imza);
      expect(sonucYaniti).toEqual({ durum: 200, json: { path: yol } });
      expect(durum.silmeler).toHaveLength(1);
      expect(izci).toHaveBeenCalledTimes(1);
      const yazilan = JSON.stringify(izci.mock.calls[0]);
      expect(yazilan).toContain(dal.program);
      expect(yazilan).toContain(KOVA);
      expect(yazilan).toContain('disk erisilemedi');
      for (const gizli of [eskiYol(dal), yol, ORG, COCUK, SURUCU, ESKI_KIMLIK, KULLANICI]) {
        expect(yazilan).not.toContain(gizli);
      }
    } finally {
      izci.mockRestore();
    }
  });

  it('ED-6: eski yol başka bir kişinin ya da başka bir klasörün yoluysa silinmez', async () => {
    for (const yabanci of dal.yabanciYollar) {
      const { yol, imza } = await yuklemeIste(dal);
      durum.eskiSatir = { [dal.sutun]: yabanci };
      const sonucYaniti = await tamamla(dal, yol, imza);
      expect(sonucYaniti).toEqual({ durum: 200, json: { path: yol } });
      expect(durum.silmeler).toEqual([]);
    }
  });
});
