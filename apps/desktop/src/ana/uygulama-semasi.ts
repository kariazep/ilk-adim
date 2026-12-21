// app:// şeması (Y6-3 kartı P3, A4, G8): arayüzün derlenmiş hâli `app://ilkadim/` adresinden sunulur.
// Hangi dosyanın sunulacağına `semaYolunuCoz` karar verir (yol kaçışı orada kapanır); bu dosya yalnız kararı Electron
// isteğine bağlar. HTML yanıtları içerik güvenlik başlığını taşır. Yalnız GET ve HEAD yanıtlanır.
// Y6-5 kartı A8, G6: API kökenleri okuyucu işlevle alınır ve başlık her HTML yanıtında yeniden kurulur: kapı sayfası
// (`acilis.html`) arka uç hazır olmadan yüklenir, o an köken listesi boştur.
import { protocol } from 'electron';
import fs from 'node:fs';
import { icerikGuvenligiBasligi } from './kurallar/icerik-guvenligi.ts';
import { semaYolunuCoz } from './kurallar/sema.ts';

const SEMA = 'app';

// `ready` olayından ÖNCE çağrılmalıdır.
export function semayiKaydet(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: SEMA,
      privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
    },
  ]);
}

// Yalnız düzenli dosya için true (klasör false); `semaYolunuCoz` ve `baslangicDenetimi` bu sözleşmeyi ister.
export function dosyaVarMi(yol: string): boolean {
  return fs.statSync(yol, { throwIfNoEntry: false })?.isFile() === true;
}

export function semaIsleyicisiniKur(girdi: { webDizini: string; apiKokenleri: () => readonly string[] }): void {
  protocol.handle(SEMA, async (istek) => {
    if (istek.method !== 'GET' && istek.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    const yanit = semaYolunuCoz({ webDizini: girdi.webDizini, url: istek.url, dosyaVarMi });
    if (yanit.tur === 'yok') return new Response(null, { status: 404 });
    const basliklar: Record<string, string> = { 'content-type': yanit.icerikTuru };
    if (yanit.html) basliklar['content-security-policy'] = icerikGuvenligiBasligi({ apiKokenleri: girdi.apiKokenleri() });
    const govde = istek.method === 'HEAD' ? null : await fs.promises.readFile(yanit.yol);
    return new Response(govde, { status: 200, headers: basliklar });
  });
}
