#!/usr/bin/env node
// Bouwt StudyBuddy: bron/index.html (code) + een inhoudsmap (lessen, oefeningen, namen) = één index.html.
// Gebruik: node bouw.mjs [--inhoud <map>] [--uit <bestand>]
//   standaard: --inhoud voorbeeld --uit dist/index.html
// In de bron staat /*INHOUD:NAAM*/ voor <map>/NAAM.js en %%SLEUTEL%% voor een waarde uit <map>/tekst.json.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = dirname(fileURLToPath(import.meta.url));

export function bouw(inhoud) {
  const bron = readFileSync(join(HIER, 'bron/index.html'), 'utf8');
  const tekst = JSON.parse(readFileSync(join(inhoud, 'tekst.json'), 'utf8'));
  // Eén keer vervangen over de bron zelf: wat er als inhoud in komt, wordt niet nog eens doorzocht.
  return bron.replace(/\/\*INHOUD:([A-Z_]+)\*\/|%%([A-Z_]+)%%/g, (m, blok, sleutel) => {
    if (blok) {
      const f = join(inhoud, blok + '.js');
      if (!existsSync(f)) throw new Error('Inhoud ontbreekt: ' + f);
      // Een letterlijke </script> in een les zou het scriptblok van de pagina afsluiten.
      return readFileSync(f, 'utf8').replace(/<\/script/gi, '<\\/script');
    }
    if (typeof tekst[sleutel] !== 'string') throw new Error('Tekst ontbreekt in tekst.json: ' + sleutel);
    return tekst[sleutel];
  });
}

function optie(naam, standaard) {
  const i = process.argv.indexOf('--' + naam);
  if (i < 0) return join(HIER, standaard);
  if (!process.argv[i + 1]) throw new Error('--' + naam + ' heeft een waarde nodig');
  return resolve(process.argv[i + 1]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const inhoud = optie('inhoud', 'voorbeeld');
  const uit = optie('uit', 'dist/index.html');
  mkdirSync(dirname(uit), { recursive: true });
  writeFileSync(uit, bouw(inhoud));
  // Afbeeldingen en geluid van de inhoudsmap gaan mee naast de pagina.
  const bestanden = join(inhoud, 'bestanden');
  if (existsSync(bestanden)) cpSync(bestanden, dirname(uit), { recursive: true });
  console.log('Gebouwd: ' + uit);
}
