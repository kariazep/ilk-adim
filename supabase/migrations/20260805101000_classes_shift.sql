-- İlkadım üst-panel Sabah/Öğle sayaçlarının veri temeli (Dalga 0.5 Görev 4).
-- İlkadım öğrenciye grup atardı; normalize karşılığı ŞUBEYE vardiya atamak —
-- öğrenci sayacı = o vardiyadaki şubelerin aktif öğrenci toplamı (§9.7).
alter table classes add column shift text check (shift in ('sabah','ogle'));
comment on column classes.shift is
  'Sabah/Öğle grubu (İlkadım klonu, üst panel sayaçları). null = belirtilmemiş.';
