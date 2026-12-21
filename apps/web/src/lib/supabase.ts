import { createClient } from '@supabase/supabase-js';
import type { IlkadimKoprusu } from '@shared/masaustu-kopru';
import { masaustuKoprusu, masaustuOturumDeposu, OTURUM_ANAHTARI } from './masaustu';

// teknik-mimari.md §3 — tek supabase client. Yalnız anon anahtar; service_role ASLA arayüze girmez.
// Y6-4 kartı A8: masaüstünde adres ve anon anahtar köprüden, oturum köprünün bellek deposundan gelir.
// Y7-7 kartı G3, A2: ürün yalnız köprüyle çalışır. Köprü yokken (tasarım sayfası, birim testleri) istemci hiçbir
// zaman bağlanamayan sabit adresle ve oturum saklamadan kurulur — fırlatmaz (zorunlu tasarım sayfası ve birim
// testleri modülü köprüsüz yükler), veriye ulaşamaz; kapı "Oturum açılamadı" ekranını çizer.
const KOPRUSUZ_ADRES = 'http://127.0.0.1:9';
const KOPRUSUZ_ANAHTAR = 'kopru-yok';

function koprusuzIstemci() {
  return createClient(KOPRUSUZ_ADRES, KOPRUSUZ_ANAHTAR, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function masaustuIstemcisi(kopru: IlkadimKoprusu) {
  const baglanti = kopru.baglanti;
  if (baglanti === null) {
    throw new Error('Masaüstü köprüsü baglanti vermedi — yerel ağ geçidi adresi alınamadı.');
  }
  return createClient(baglanti.adres, baglanti.anonAnahtar, {
    auth: { storage: masaustuOturumDeposu(kopru), storageKey: OTURUM_ANAHTARI, detectSessionInUrl: false },
  });
}

const kopru = masaustuKoprusu();

export const supabase = kopru === null ? koprusuzIstemci() : masaustuIstemcisi(kopru);
