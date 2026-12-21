// Veri kökü, ikili ve kaynak yolları, tercih edilen portlar (Y6-2 kartı A1, G4). Dosya saklamanın iki klasörü
// (dosyalarDizini, goruntuleDizini) Y7-1 kartı A1'den gelir.
//
// yollariCoz diske DOKUNMAZ: klasör yaratmaz, dosya okumaz; yalnız girdiden yol hesaplar. İki kip vardır:
//   paketsiz  geliştirme ve testler: kaynakKoku apps/desktop klasörüdür, veri kökü ILKADIM_VERI'den gelir
//             (zorunlu, mutlak, yalnız ASCII; varsayılana düşülmez ki ana makinede C:\ProgramData\IlkAdim
//             kendiliğinden oluşmasın).
//   paketli   kurulu uygulama: kaynakKoku process.resourcesPath'tir, veri kökü <ProgramData>\IlkAdim;
//             ILKADIM_VERI yok sayılır. Bu yerleşim Y6-8'in paketlemede uyacağı sözleşmedir.
// Veri kökü ASCII olmalıdır: initdb paylaşılan dizin yolunu SQL metnine gömer ve ANSI kod sayfasında ASCII dışı
// harf UTF8 veritabanını düşürür (hafıza windows-acp-turkce-yol-tuzaklari).
import path from 'node:path';

export interface Yollar {
  veriKoku: string;
  pgKumesi: string; // <veriKoku>\pg
  kurulumIsareti: string; // <veriKoku>\pg\ilkadim-kurulum.json
  calismaDizini: string; // <veriKoku>\calisma
  paylasilanKopya: string; // <veriKoku>\calisma\pgshare  (initdb -L için ASCII share kopyası)
  gunlukDizini: string; // <veriKoku>\gunluk
  pgKoku: string; // PostgreSQL ikili kökü (bin\, share\, lib\)
  postgrestExe: string;
  taklitDizini: string;
  gocDizini: string; // migration .sql dosyalarının klasörü
  webDizini: string; // arayüzün derlenmiş hâli (app:// şemasının kökü; Y6-3 kartı A1)
  portlar: { pg: number; postgrest: number }; // TERCİH; 0 = işletim sistemi seçsin
  sirDosyasi: string; // <veriKoku>\sirlar.bin (Y6-4 kartı A1, G4)
  gecitPortu: number; // ağ geçidinin TERCİH ettiği port (Y6-4 kartı A1)
  kilitDosyasi: string; // <veriKoku>\kilit.json (Y6-6 kartı A1)
  dosyalarDizini: string; // <veriKoku>\dosyalar (Y7-1 kartı A1, G4)
  goruntuleDizini: string; // <veriKoku>\calisma\goruntule (Y7-1 kartı A1, G15)
  nobetciExe: string; // <ikili kökü>\nobetci\ilkadim-nobetci.exe — oturum sonu yardımcısı (Y7-6 kartı A6)
  yedeklerDizini: string; // <veriKoku>\yedekler — bu bilgisayardaki yedekler (Y8-3 kartı A2, G11)
  yedekAyari: string; // <veriKoku>\yedek.json — yedeğin ayarı ve son durumu (Y8-3 kartı A2, G11)
  kenaraAlinanDizini: string; // <veriKoku>\kenara-alinan — açılmayan verinin 30 günlük yeri (Y8-4 kartı A2, G9)
  kopyaKapaliIsareti: string; // <veriKoku>\kopya-kapali.json — kapatılmış kopya işareti (Y8-4 kartı A2, G13)
}

export class VeriKokuHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj);
    this.name = 'VeriKokuHatasi';
  }
}

const PAKETSIZ_PORTLAR = { pg: 54490, postgrest: 54491 };
const PAKETLI_PORTLAR = { pg: 54480, postgrest: 54481 };
const PAKETSIZ_GECIT_PORTU = 54492;
const PAKETLI_GECIT_PORTU = 54482;

function asciiMi(metin: string): boolean {
  return /^[\x20-\x7e]*$/.test(metin);
}

function paketsizVeriKoku(ortam: NodeJS.ProcessEnv): string {
  const verilen = (ortam.ILKADIM_VERI ?? '').trim();
  if (verilen === '') {
    throw new VeriKokuHatasi('Paketlenmemiş çalıştırmada ILKADIM_VERI gerekli (varsayılan veri kökü kullanılmaz)');
  }
  if (!path.isAbsolute(verilen)) throw new VeriKokuHatasi('ILKADIM_VERI mutlak bir yol olmalı');
  if (!asciiMi(verilen)) throw new VeriKokuHatasi('ILKADIM_VERI yalnız ASCII karakterlerden oluşmalı');
  return path.resolve(verilen);
}

function paketliVeriKoku(ortam: NodeJS.ProcessEnv): string {
  const ortakVeri = (ortam.ProgramData ?? '').trim();
  if (ortakVeri === '') throw new VeriKokuHatasi('ProgramData klasörü bulunamadı');
  return path.join(ortakVeri, 'IlkAdim');
}

export function yollariCoz(girdi: { paketli: boolean; kaynakKoku: string; ortam: NodeJS.ProcessEnv }): Yollar {
  const { paketli, kaynakKoku, ortam } = girdi;
  const veriKoku = paketli ? paketliVeriKoku(ortam) : paketsizVeriKoku(ortam);
  const pgKumesi = path.join(veriKoku, 'pg');
  const calismaDizini = path.join(veriKoku, 'calisma');
  const ikiliKoku = paketli ? kaynakKoku : path.join(kaynakKoku, '.bin');
  return {
    veriKoku,
    pgKumesi,
    kurulumIsareti: path.join(pgKumesi, 'ilkadim-kurulum.json'),
    calismaDizini,
    paylasilanKopya: path.join(calismaDizini, 'pgshare'),
    gunlukDizini: path.join(veriKoku, 'gunluk'),
    pgKoku: path.join(ikiliKoku, 'postgresql'),
    postgrestExe: path.join(ikiliKoku, 'postgrest', 'postgrest.exe'),
    taklitDizini: path.join(kaynakKoku, 'taklit'),
    gocDizini: paketli ? path.join(kaynakKoku, 'goc') : path.join(kaynakKoku, '..', '..', 'supabase', 'migrations'),
    webDizini: paketli ? path.join(kaynakKoku, 'web') : path.join(kaynakKoku, '..', 'web', 'dist'),
    portlar: { ...(paketli ? PAKETLI_PORTLAR : PAKETSIZ_PORTLAR) },
    sirDosyasi: path.join(veriKoku, 'sirlar.bin'),
    gecitPortu: paketli ? PAKETLI_GECIT_PORTU : PAKETSIZ_GECIT_PORTU,
    kilitDosyasi: path.join(veriKoku, 'kilit.json'),
    dosyalarDizini: path.join(veriKoku, 'dosyalar'),
    goruntuleDizini: path.join(calismaDizini, 'goruntule'),
    nobetciExe: path.join(ikiliKoku, 'nobetci', 'ilkadim-nobetci.exe'),
    yedeklerDizini: path.join(veriKoku, 'yedekler'),
    yedekAyari: path.join(veriKoku, 'yedek.json'),
    kenaraAlinanDizini: path.join(veriKoku, 'kenara-alinan'),
    kopyaKapaliIsareti: path.join(veriKoku, 'kopya-kapali.json'),
  };
}
