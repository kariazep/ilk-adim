// Windows'un koruma deposu (DPAPI) üstünde ince sarmalayıcı (Y6-3 kartı A5). Saf modüldür: altyapı (Electron'un
// safeStorage async API'si) dışarıdan verilir; electron'ı ithal etmez. Tüketicisi Y6-5 (`cekirdek/sirlar`).
//
// Hata mesajına açık metin ya da şifreli veri YAZILMAZ: altyapının hatası sarılırken yalnız hata TÜRÜNÜN adı alınır,
// özgün hata `cause` olarak da taşınmaz (günlüğe ya da iletişim kutusuna sızmasın).

export interface GuvenliDepoAltyapisi {
  isAsyncEncryptionAvailable(): Promise<boolean>;
  encryptStringAsync(metin: string): Promise<Buffer>;
  decryptStringAsync(veri: Buffer): Promise<{ result: string; shouldReEncrypt: boolean }>;
}

export class GuvenliDepoHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj);
    this.name = 'GuvenliDepoHatasi';
  }
}

export interface GuvenliDepo {
  kullanilabilirMi(): Promise<boolean>;
  sifrele(metin: string): Promise<Buffer>; // kullanılamıyorsa GuvenliDepoHatasi
  coz(veri: Buffer): Promise<{ metin: string; yenidenSifrele: boolean }>;
}

function sar(islem: string, hata: unknown): GuvenliDepoHatasi {
  const tur = hata instanceof Error ? hata.name : typeof hata;
  return new GuvenliDepoHatasi(`Güvenli depo: ${islem} başarısız (${tur})`);
}

export function guvenliDepoOlustur(altyapi: GuvenliDepoAltyapisi): GuvenliDepo {
  async function kullanilabilirMi(): Promise<boolean> {
    try {
      return (await altyapi.isAsyncEncryptionAvailable()) === true;
    } catch {
      return false;
    }
  }

  async function hazirla(): Promise<void> {
    if (!(await kullanilabilirMi())) throw new GuvenliDepoHatasi('Güvenli depo kullanılamıyor');
  }

  return {
    kullanilabilirMi,
    async sifrele(metin) {
      await hazirla();
      try {
        return await altyapi.encryptStringAsync(metin);
      } catch (hata) {
        throw sar('şifreleme', hata);
      }
    },
    async coz(veri) {
      await hazirla();
      try {
        const { result, shouldReEncrypt } = await altyapi.decryptStringAsync(veri);
        return { metin: result, yenidenSifrele: shouldReEncrypt };
      } catch (hata) {
        throw sar('şifre çözme', hata);
      }
    },
  };
}
