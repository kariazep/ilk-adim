// Kapanış kararı (Y8-3 kartı G4, G5). Saf işlevdir; electron'ı ithal etmez.
//
// Ana pencerenin çarpısına basılınca (`close` olayı) ne olacağını söyler:
//   - `olagan`: bugünkü kapanış (pencere kapanır, son pencereyse program kapanır);
//   - `yoksay`: hiçbir şey olmaz (kapanış ekranındayken, yedek gerekliliği sorulurken, geri yükleme ya da kopya kapatma
//     yedeği sürerken basılan çarpı);
//   - `denetle`: kapanış durdurulur, yedek yöneticisine yedek gerekip gerekmediği sorulur; yanıt `gerekli` alanıyla
//     kural yeniden çağrılır;
//   - `yedekle`: kapanış ekranı açılır ve kapanış yedeği alınır.
// Yedek alınmayan kapanışlar (G5): `--duman` koşusu, Windows oturum sonu, zaten süren çıkış (`app.quit()`, beklenmeyen
// hata, "Yedeklemeden kapat"); bunlar kapanış ekranında bile her şeyi ezer. Arka uç yokken, parola belirlenmemişken
// (anahtar yok) ve kilit dosyası bozukken yedek alınamaz: olağan kapanış. Kilitliyken yedek alınabilir (G3).
export type KapanisKarari = 'olagan' | 'yoksay' | 'denetle' | 'yedekle';

export interface KapanisGirdisi {
  duman: boolean;
  oturumBitiyor: boolean;
  /** Çıkış zaten sürüyor (`before-quit` geldi, beklenmeyen hata ya da "Yedeklemeden kapat"). */
  cikiliyor: boolean;
  /** Yedek gerekmediği anlaşıldı; pencere bu kez kapanabilir (tek seferlik). */
  izinli: boolean;
  kapanisEkraninda: boolean;
  /** Yedek gerekliliği şu anda soruluyor. */
  denetleniyor: boolean;
  /** Geri yükleme ya da kopya kapatma yedeği sürüyor (Y8-4 kartı G14). */
  mesgul: boolean;
  /** Arka uç hazır. */
  arkaUc: boolean;
  /** Uygulama kilidinin durumu; arka uç yokken `null`. */
  kilit: 'parola-yok' | 'kilitli' | 'acik' | 'bozuk' | null;
  /** Yedek yöneticisinin yanıtı; henüz sorulmadıysa `undefined`. */
  gerekli: boolean | undefined;
}

export function kapanisKarari(g: KapanisGirdisi): KapanisKarari {
  if (g.duman || g.oturumBitiyor || g.cikiliyor || g.izinli) return 'olagan';
  if (g.kapanisEkraninda || g.denetleniyor || g.mesgul) return 'yoksay';
  if (!g.arkaUc || (g.kilit !== 'acik' && g.kilit !== 'kilitli')) return 'olagan';
  if (g.gerekli === undefined) return 'denetle';
  return g.gerekli ? 'yedekle' : 'olagan';
}
