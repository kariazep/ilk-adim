import { forwardRef } from 'react';
import type * as React from 'react';
import { cn } from '../../lib/cn';
import { UI_METIN } from './messages';

// components/ui/adim-patikasi.tsx — G28 Adım 2 Cephe 2, Kompozisyon yönü B
// "Patika"nın imza öğesi (docs/audit/10-tasarim-denetimi.md §4 Yön 2 "İmza
// öğesi"). Dosya adı Türkçe olduğundan prop dili de Türkçe — sekme-cubugu.tsx
// emsali. Ekran bağlaması Adım 4'te; bu adımda yalnız showcase'te sergilenir.
//
// KONTRAST GEREKÇESİ (bağlayıcı — apps/web/tests/kontrast.test.ts'te ölçülü
// doğrulanır): açık temada path-done/süt = 2.01, path-next/süt = 2.03,
// path-idle/süt = 1.26 — üçü de WCAG 1.4.11'in 3:1 arayüz-bileşeni eşiğinin
// ALTINDA. Bu BİLİNÇLİ ve UYUMLU, çünkü (a) noktalar (ve aralarındaki çizgi)
// dekoratiftir — aşağıdaki satır aria-hidden, bilgi TAMAMEN metinle verilir
// (1.4.11 dekoratif-öğe muafiyeti), (b) durum renk-TEK-BAŞINA taşınmaz: şekil
// (dolu+kalın sınır / halkalı-vurgulu / boş-soluk) + metin (görünür etiket +
// sr-only durum sözcüğü) ikinci ve üçüncü kanaldır (1.4.1 "yalnız renk"
// yasağı), (c) tamam/sirada noktalarının SINIRI natural-text-strong çamdır:
// açık 7.61:1, koyu 16.08:1 — arayüz 3:1 eşiğini fazlasıyla karşılar.
// Tamamlanan↔bekleyen kesim (path-done/path-idle) ayrımı açık temada 1.60,
// koyu temada 5.65 — şekil+metin yedeklemesiyle kabul edilir.
//
// path-info BU BİLEŞENDE KULLANILMAZ — rolü "bilgi/veli iletişim yüzeyi"
// (app.css @theme yorumu), patika ADIM durumu değil; üç durumun (tamam/
// sirada/bekliyor) hiçbiri buna eşlenmez.
//
// Animasyon YOK — tamamen statik bileşen, `prefers-reduced-motion`'dan
// ETKİLENMEZ (etkilenecek bir geçiş/animasyon zaten yok).
export type AdimDurumu = 'tamam' | 'sirada' | 'bekliyor';

export interface AdimTanimi {
  id: string;
  etiket: string;
  durum: AdimDurumu;
}

export interface AdimPatikasiProps extends React.HTMLAttributes<HTMLDivElement> {
  adimlar: AdimTanimi[];
  ariaLabel: string;
}

// G113 T12 — sözcükler `UI_METIN.adimPatikasi`dan gelir (components/ui arayüz metni taşımaz).
const DURUM_SOZCUGU: Record<AdimDurumu, string> = {
  tamam: UI_METIN.adimPatikasi.tamam,
  sirada: UI_METIN.adimPatikasi.sirada,
  bekliyor: UI_METIN.adimPatikasi.bekliyor,
};

const NOKTA_SINIF: Record<AdimDurumu, string> = {
  tamam: 'bg-path-done border-2 border-natural-text-strong',
  sirada: 'bg-path-next border-2 border-natural-text-strong ring-2 ring-path-next/40',
  bekliyor: 'bg-natural-surface-raised border-2 border-natural-border',
};

const ETIKET_SINIF: Record<AdimDurumu, string> = {
  tamam: 'text-natural-text',
  sirada: 'text-natural-text',
  bekliyor: 'text-natural-text-muted',
};

export const AdimPatikasi = forwardRef<HTMLDivElement, AdimPatikasiProps>(
  ({ className, adimlar, ariaLabel, ...props }, ref) => {
    const tamamSayisi = adimlar.filter((adim) => adim.durum === 'tamam').length;
    return (
      <div ref={ref} className={cn('flex flex-col gap-2', className)} {...props}>
        {/* Nokta + bağlantı çizgisi şeridi — TAMAMEN dekoratif (aria-hidden):
            bilgi aşağıdaki role="list" satırında METİNLE verilir.
            Opus Ö1 DÜZELTMESİ — yön (a): her adım aşağıdaki etiket satırıyla
            AYNI geometride TEK flex-1 sütun; nokta bu sütunda İKİ eşit
            flex-1 yarı-şerit ARASINDA ortalanır (sütun genişliği etiket
            satırındaki text-center sütunla BİREBİR eşleşir, dolayısıyla
            nokta kendi etiketinin TAM altına düşer). Sol yarı-şerit segment
            (i-1)'i, sağ yarı-şerit segment i'yi temsil eder — komşu
            sütunların birleşen yarıları AYNI segmentin iki parçası olduğundan
            (i'nin sağı ile i+1'in solu ikisi de adimlar[i].durum'a bakar)
            renk sürekliliği garanti. İlk sütunun solu, son sütunun sağı
            segment YOK olduğundan şeffaf (bg-transparent) — görünmez ama
            genişlik simetrisini bozmaz. `[Npx]` YOK; JSDOM bunu ölçemez,
            görsel kanıt Playwright kapısında alınır. */}
        <div aria-hidden className="flex items-center">
          {adimlar.map((adim, index) => {
            const ilkMi = index === 0;
            const sonMu = index === adimlar.length - 1;
            const solDoluMu = !ilkMi && adimlar[index - 1].durum === 'tamam';
            const sagDoluMu = !sonMu && adim.durum === 'tamam';
            return (
              <div key={adim.id} className="flex flex-1 items-center">
                <span
                  className={cn('h-0.5 flex-1', ilkMi ? 'bg-transparent' : solDoluMu ? 'bg-path-done' : 'bg-path-idle')}
                />
                <span className={cn('size-4 shrink-0 rounded-full', NOKTA_SINIF[adim.durum])} />
                <span
                  className={cn('h-0.5 flex-1', sonMu ? 'bg-transparent' : sagDoluMu ? 'bg-path-done' : 'bg-path-idle')}
                />
              </div>
            );
          })}
        </div>
        <div role="list" aria-label={ariaLabel} className="flex items-start">
          {adimlar.map((adim) => (
            // `min-w-0` + `break-words`: flex öğesinin `min-width: auto` değeri sütunu en uzun sözcüğe göre
            // genişletir, dar ekranda son etiket kartın dışına çıkardı; `min-w-0` sütunları nokta şeridiyle aynı
            // eşit genişliğe indirir, uzun sözcük satır içinde kırılır (etiket kesilmez). Bu iki sınıf 640 px ve
            // üstü için korunur: yedi sütun, her etiket kendi noktasının altında.
            // K-G113-21 (kullanıcı kararı 2026-10-27): 640 px altında yedi eşit sütunda her etikete yaklaşık 32 px
            // metin alanı düşüyordu, 'Sağlık' bile sığmıyor ve `break-words` sözcüğü ortadan bölüyordu. Bu yüzden
            // orada yalnız sıradaki adımın (aria-current="step") etiketi görünür ve `flex-1` ile tam genişlikte tek
            // satırda yazılır. Öbür öğeler 640 px altında sr-only olur ama DOM'da ve ekran okuyucuda kalır; liste
            // adı ve durum sözcükleri aynen. Sıradaki adım yoksa (hepsi tamam ya da hepsi bekliyor) dar ekranda
            // görünür etiket kalmaz; bilgiyi nokta şeridi ve görünür özet taşır.
            <div
              key={adim.id}
              role="listitem"
              aria-current={adim.durum === 'sirada' ? 'step' : undefined}
              className={cn('min-w-0 flex-1 break-words px-1 text-center', adim.durum !== 'sirada' && 'max-sm:sr-only')}
            >
              <span className={cn('text-caption', ETIKET_SINIF[adim.durum])}>
                {adim.etiket}
                <span className="sr-only"> — {DURUM_SOZCUGU[adim.durum]}</span>
              </span>
            </div>
          ))}
        </div>
        {/* Görünür sayısal özet — sr-only DEĞİL, şeridin altında herkese görünür. */}
        <p className="text-caption text-natural-text-muted">
          {UI_METIN.adimPatikasi.ozet(tamamSayisi, adimlar.length)}
        </p>
      </div>
    );
  },
);
AdimPatikasi.displayName = 'AdimPatikasi';
