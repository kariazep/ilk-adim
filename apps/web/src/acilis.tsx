import '@fontsource-variable/inter';
import '@fontsource-variable/nunito';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { z } from 'zod';
import { tr } from 'zod/locales';
import { AcilisKapisi } from './features/masaustu/acilis-kapisi';
import './styles/app.css';

// acilis.tsx — Y6-5 kartı A7, G1: masaüstü kapı sayfasının (`acilis.html`) girişi. Ana giriş (`main.tsx`) bağlantı
// bilgisi olmadan yüklenemez (veritabanı istemcisi modül yüklenirken kurulur); bu giriş o yüzden veritabanı
// istemcisini, yönlendiriciyi, sorgu önbelleğini, sağlayıcıları ve oturum / okul kancalarını İTHAL ETMEZ — ana
// süreçle yalnız `window.ilkadim` köprüsü üzerinden konuşur. Y7-7 (G9) — köprü zorunludur; yoksa sayfa fırlatır
// (tarayıcı kipi kalktı).

// zod varsayılan mesajları Türkçe (sihirbaz formları; main.tsx ile aynı ayar).
z.config(tr());

const kopru = window.ilkadim;
if (kopru === undefined) throw new Error('acilis.html yalnız masaüstü uygulamasında açılır (köprü yok).');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AcilisKapisi kopru={kopru} />
  </StrictMode>,
);
