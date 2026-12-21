// G64 Dalga D (görev kartı D2-c) — apps/web/src/features/children/import/
// ayristir.ts testleri. D2-b düzeltmesinden ÖNCE `workbookOlusturucuYukle()`
// (dinamik `import('exceljs')`) çağrısı try/catch'in DIŞINDAydı — chunk
// yükleme reddedilen bir promise ile başarısız olursa (ör. ağ/derleme hatası)
// bu hata yakalanmadan `dosyayiAyristir`in çağıranına kaçıyordu. Bu test
// `exceljs` modülünü SENTETİK olarak yükleme anında reddeder (gerçek
// exceljs'i kullanan `ayristir.test.ts`'ten AYRI — mock yalnız BU dosyada
// yaşar, vitest her test dosyası için ayrı bir modül kaydı tutar).
import { describe, expect, it, vi } from 'vitest';

// D1-7: mock'un GERÇEKTEN ateşlendiğini (ve yalnız BİR kez) ölçen sayaç —
// hatanın `xlsx.load`'dan değil dinamik `import('exceljs')` YÜKLEMESİNDEN
// geldiğini kanıtlar (bu yardımcı, aşağıdaki `vi.mock` fabrikasından ÖNCE hoist edilir).
const sayac = vi.hoisted(() => ({ n: 0 }));

vi.mock('exceljs', () => {
  sayac.n += 1;
  throw new Error('chunk yüklenemedi');
});

describe('dosyayiAyristir — chunk yükleme hatası', () => {
  it("exceljs chunk'ı yüklenemezse hata/okunamadi döner (dosya boyutu tavanı ALTINDA — o kapıya takılmaz)", async () => {
    const { dosyayiAyristir } = await import('../../../../src/features/children/import/ayristir');
    const dosya = new File([new Uint8Array(10)], 'x.xlsx');
    const sonuc = await dosyayiAyristir(dosya);
    expect(sonuc).toEqual({ tur: 'hata', kod: 'okunamadi' });
    expect(sayac.n).toBe(1);
  });
});
