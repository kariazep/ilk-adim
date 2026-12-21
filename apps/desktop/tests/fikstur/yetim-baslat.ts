// Çocuk süreç betiği (Y6-2 kartı P2): denetçiyi başlatır ve DURDURMADAN çıkar; geride yetim bir PostgreSQL sunucusu
// kalır. Girdi standart girdiden JSON gelir ({ yollar, sirlar }): sırlar komut satırına ve ortama yazılmaz.
// Çıktı tek satır JSON: { "port": <dinlenen port>, "pid": <postmaster süreç numarası> }.
import fs from 'node:fs';
import path from 'node:path';
import { postgresDenetcisi } from '../../src/cekirdek/surec/postgres.ts';
import type { Yollar } from '../../src/cekirdek/yollar.ts';
import type { VeritabaniSirlari } from '../../src/cekirdek/vt-sirlari.ts';

const girdi = JSON.parse(fs.readFileSync(0, 'utf8')) as { yollar: Yollar; sirlar: VeritabaniSirlari };
const denetci = postgresDenetcisi(girdi);
const port = await denetci.baslat();
const pid = Number(fs.readFileSync(path.join(girdi.yollar.pgKumesi, 'postmaster.pid'), 'utf8').split(/\r?\n/)[0]);
process.stdout.write(`${JSON.stringify({ port, pid })}\n`, () => process.exit(0));
