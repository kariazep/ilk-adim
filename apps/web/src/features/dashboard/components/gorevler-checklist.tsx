import { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Checkbox } from '../../../components/ui/checkbox';
import { cn } from '../../../lib/cn';
import type { PendingCounts } from '../../notifications/api';
import { DASHBOARD_METIN } from '../messages';

// features/dashboard/components/gorevler-checklist.tsx — G30 Faz 3 (§2,
// Yönetici): "Bugünkü Görevler" — işaret durumu localStorage'da tutulur
// (anahtar org + YYYY-MM-DD), try/catch dayanıklı oku/yaz kalıbıyla
// (emsali giriş ekranının e-posta hatırlama modülüydü; Y7-7'de silindi). Madde KAYNAKLARI get_pending_counts
// (owner/admin dalı) + gosterilenStats.classesWithoutReportToday'dir —
// bu bileşen KENDİ SORGUSUNU AÇMAZ, veri prop'tan gelir (yoklama-eylem-
// karti.tsx İLE AYNI "hook/sorgu yok" ilkesi — yalnız localStorage bir
// SUNUCU sorgusu DEĞİL, YEREL UI durumu, sidebar.tsx'in kapaliIdler'ı
// İLE AYNI istisna).
//
// İşaretleme durumu SAYIYI SIFIRLAMAZ — madde, altındaki sayaç 0'a
// düşene kadar listede kalır (üstü çizili görünür); bu BİLİNÇLİ bir
// "bugün gözden geçirdim" günlüğüdür, verinin kendisini DEĞİŞTİRMEZ.
export interface GorevlerChecklistProps {
  orgId: string;
  veri: PendingCounts | undefined;
  raporsuzSinifSayisi: number;
  /** Test enjeksiyonu — varsayılan gerçek "bugün". */
  bugun?: Date;
}

interface GorevMaddesi {
  id: string;
  metin: string;
}

function bugununAnahtari(orgId: string, bugun: Date): string {
  // İstanbul yerel günü — gece yarısı UTC/yerel kaymasına karşı ihtiyat,
  // 'en-CA' locale'i doğrudan YYYY-MM-DD sırası verir.
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).formatToParts(bugun);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `anaokulu.gorevler.${orgId}.${get('year')}-${get('month')}-${get('day')}`;
}

// G30 Faz 3 inceleme KÜÇÜK-2 — dayanıklı oku, `anahtar`'ı ÇAĞIRANA bırakır
// (isaretle/useEffect İKİSİ de AYNI yardımcıyı çağırır, kopya YOK).
function oku(anahtar: string): string[] {
  try {
    const kayit = localStorage.getItem(anahtar);
    const cozulen: unknown = kayit ? JSON.parse(kayit) : [];
    return Array.isArray(cozulen) ? cozulen.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function GorevlerChecklist({ orgId, veri, raporsuzSinifSayisi, bugun = new Date() }: GorevlerChecklistProps) {
  const K = DASHBOARD_METIN.yonetici.gorevler;
  const anahtar = bugununAnahtari(orgId, bugun);

  const [tamamlanan, setTamamlanan] = useState<string[]>(() => oku(anahtar));

  // KÜÇÜK-2 düzeltmesi — `useState` initializer'ı yalnız İLK mount'ta
  // çalışır; `anahtar` İstanbul gece yarısını geçince (sekme kapanmadan,
  // sayfa yeniden yüklenmeden) değişir ama state ESKİ günün işaretlerini
  // taşımaya devam ederdi (id'ler tarih-bağımsız sabit string'ler —
  // 'mazeret' vb. — bu yüzden dünün işareti bugünün AYNI maddesini de
  // "tamamlanmış" gösterirdi). `anahtar` değişince state'i storage'dan
  // YENİDEN oku — yeni günde YAZILI bir kayıt yoksa (`oku` boş dizi döner)
  // işaretler doğal olarak sıfırlanır.
  useEffect(() => {
    setTamamlanan(oku(anahtar));
  }, [anahtar]);

  function isaretle(id: string) {
    setTamamlanan((onceki) => {
      const sonraki = onceki.includes(id) ? onceki.filter((x) => x !== id) : [...onceki, id];
      try {
        localStorage.setItem(anahtar, JSON.stringify(sonraki));
      } catch {
        // Yazılamazsa yalnız bu oturumda geçerli olur.
      }
      return sonraki;
    });
  }

  const maddeler: GorevMaddesi[] = [];
  if (veri) {
    if ((veri.mazeret ?? 0) > 0) maddeler.push({ id: 'mazeret', metin: K.madde.mazeret(veri.mazeret!) });
    if ((veri.izin ?? 0) > 0) maddeler.push({ id: 'izin', metin: K.madde.izin(veri.izin!) });
    if ((veri.uyari ?? 0) > 0) maddeler.push({ id: 'uyari', metin: K.madde.uyari(veri.uyari!) });
    if ((veri.geciken_fatura ?? 0) > 0) {
      maddeler.push({ id: 'geciken_fatura', metin: K.madde.gecikenFatura(veri.geciken_fatura!) });
    }
    if ((veri.bayat_riza ?? 0) > 0) maddeler.push({ id: 'bayat_riza', metin: K.madde.bayatRiza(veri.bayat_riza!) });
  }
  if (raporsuzSinifSayisi > 0) {
    maddeler.push({ id: 'raporsuz_sinif', metin: K.madde.raporsuzSinif(raporsuzSinifSayisi) });
  }

  // Kaynak yoksa (tüm sayaçlar 0) kart HİÇ render edilmez.
  if (maddeler.length === 0) return null;

  const hepsiTamam = maddeler.every((m) => tamamlanan.includes(m.id));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{K.baslik}</CardTitle>
      </CardHeader>
      <CardContent>
        {hepsiTamam ? <p className="mb-2 text-body text-natural-text-secondary">{K.hepsiTamam}</p> : null}
        <ul className="flex flex-col gap-2">
          {maddeler.map((madde) => {
            const isaretli = tamamlanan.includes(madde.id);
            return (
              <li key={madde.id}>
                <label className="flex min-h-touch cursor-pointer items-center gap-2 md:min-h-0">
                  <Checkbox checked={isaretli} onCheckedChange={() => isaretle(madde.id)} />
                  <span className={cn('text-body', isaretli ? 'text-natural-text-muted line-through' : 'text-natural-text')}>
                    {madde.metin}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
