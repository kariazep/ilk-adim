import { Logo } from '../brand/Logo';
import { cn } from '../../lib/cn';
import { UI_METIN } from './messages';

// components/ui/yazdirma-anteti.tsx — G93-E. Yedi yazdırma alanının (children
// acil listesi, sağlık envanteri/kartı, evrak raporu, tebligat yazısı,
// hatırlatma taslağı, aday kartı, duyuru önizlemesi) elle
// tekrarlanan antet bloğu (logo + okul adı + kampüs + belge adı + tarih +
// [filtre özeti]) TEK bileşende toplanır — her tüketicinin kendi kopyası
// SİLİNİR. Saf sunum bileşeni: veri çekmez, state taşımaz; `features/`
// İTHAL ETMEZ (§9.4 md.3 yön bekçisi — `Logo` `components/brand/`tan gelir).
//
// `belgeAdi` BÜYÜK HARF basmaz (§9.4 md.14 — alt etiket/antet metni cümle
// düzeninde; resmî yazı/kayıt formu başlıkları KENDİ `<h1>` uppercase'ini
// KORUR, bu bileşenin dışındadır: belge-govde.tsx/form-sayfasi.tsx yalnız
// `data-print-yazi="serif"` alır, antetlerine DOKUNULMAZ).
//
// `filtreOzeti`: `undefined` → satır YOK (filtre kavramı bu belgeye uygun
// değilse prop hiç verilmez) · `null` → `UI_METIN.yazdirma.filtreYok` ·
// `string` → etiket ve değer AYRI `<span>`lerde (görev kartı A2-1d — değerin
// KENDİ düğümünde tam eşleşmesi gerekir, çağıranın önceden ürettiği "Filtre
// yok" metni de bu yolla birebir bulunabilir kalır).
export interface YazdirmaAntetiProps {
  okulAdi: string;
  belgeAdi: string;
  logoUrl?: string | null;
  kampusEtiketi?: string;
  tarih?: string;
  filtreOzeti?: string | null;
  className?: string;
}

// G93-E DÜZELTME TURU 1 — `tarih` varsayılanı BİLEREK date-fns'siz üretilir.
// Bu bileşen o tarihte giriş kapısı zincirine (tembel yüklenen bir kurulum
// ekranı üzerinden) statik olarak giriyordu; o zincir daha önce date-fns hiç
// İÇERMİYORDU (grep kanıtı raporda). Zincir Y3-4b'de söküldü, kural korunur:
// date-fns'in `format` fonksiyonu tek
// başına bile çok sayıda alt modül çözer — tam koşuda (452 dosya, paralel
// worker) bu ilk-yükleme maliyeti guards.test.tsx'in `findByText` varsayılan
// 1000 ms sınırını aşıyordu (izole koşuda yeşil, tam koşuda flake). Çıktı
// biçimi ('gg.AA.yyyy', yerel saat) AYNI kalır — yalnız üretim yolu değişti.
function bugununTarihiGgAaYyyy(): string {
  const bugun = new Date();
  const gun = String(bugun.getDate()).padStart(2, '0');
  const ay = String(bugun.getMonth() + 1).padStart(2, '0');
  return `${gun}.${ay}.${bugun.getFullYear()}`;
}

export function YazdirmaAnteti({
  okulAdi,
  belgeAdi,
  logoUrl,
  kampusEtiketi,
  tarih,
  filtreOzeti,
  className,
}: YazdirmaAntetiProps) {
  return (
    <header
      className={cn(
        'mb-4 flex flex-col items-center gap-1 border-b-2 border-natural-border pb-3 text-center',
        className,
      )}
    >
      {logoUrl ? (
        <img src={logoUrl} alt="" className="mb-1 size-12 object-contain" />
      ) : (
        <Logo size={48} className="mb-1" />
      )}
      <p className="text-subtitle font-semibold">{okulAdi}</p>
      {/* G20 Faz 5C kalıbı — tek kampüslü okulda hiçbir şey EKLENMEZ. */}
      {kampusEtiketi ? <p className="text-caption text-natural-text-muted">{kampusEtiketi}</p> : null}
      <p className="text-body font-semibold">{belgeAdi}</p>
      <p className="text-caption text-natural-text-muted">
        {UI_METIN.yazdirma.tarih}: {tarih ?? bugununTarihiGgAaYyyy()}
      </p>
      {filtreOzeti === undefined ? null : (
        <p className="text-caption text-natural-text-muted">
          {filtreOzeti === null ? (
            UI_METIN.yazdirma.filtreYok
          ) : (
            <>
              <span>{UI_METIN.yazdirma.filtre}:</span> <span>{filtreOzeti}</span>
            </>
          )}
        </p>
      )}
    </header>
  );
}

export interface YazdirmaAltBilgiProps {
  tarih?: string;
  sayfaNotu?: string;
}

export function YazdirmaAltBilgi({ tarih, sayfaNotu }: YazdirmaAltBilgiProps) {
  return (
    <footer className="mt-6 border-t border-dashed border-natural-border-subtle pt-2 text-caption text-natural-text-muted">
      {tarih ? <p>{tarih}</p> : null}
      {sayfaNotu ? <p>{sayfaNotu}</p> : null}
    </footer>
  );
}
