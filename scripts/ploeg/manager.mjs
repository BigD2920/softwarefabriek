// Gereedschap voor wie manager is. Werkt lokaal en online: alles loopt via GitHub.
//   node scripts/ploeg/manager.mjs stand                        wat is klaar, bezig, vrij
//   node scripts/ploeg/manager.mjs opdracht <ai> "<tekst>"       die AI krijgt dit bij haar volgende "ga verder"
//   node scripts/ploeg/manager.mjs samenvoegen <taak>            alleen na GOED van een andere AI en groene tests
//   node scripts/ploeg/manager.mjs vrij <taak>                   geblokkeerd: geen geverifieerd stopbewijs
//   node scripts/ploeg/manager.mjs por                           stilliggende AI's op een pc aanspreken
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { NAAM, TAAK, refs, zetRef, leesRef, eigenaar, fase, samenvoegen } from './kringloop.mjs';
import { lolaStand } from './neem-taak.mjs';

async function stand() {
  const { klaar, bezig, open } = await lolaStand();
  const totaal = klaar.length + bezig.length + open.length;
  console.log(`HEY LOLA: ${klaar.length} van ${totaal} stappen klaar\n  klaar: ${klaar.join(', ') || '-'}\n  bezig: ${bezig.join(', ') || '-'}\n  nog te doen: ${open.join(', ') || '-'}`);
  console.log('  Hey Lola is af als alle stappen klaar zijn, 9-stresstest groen is, en BigD ze één keer zelf gebruikte.');
  const taken = [...refs('refs/claims/*').keys()].map(r => r.slice(12)).filter(t => /^\d+$/.test(t));
  console.log(`\nSOFTWAREFABRIEK: ${taken.length} geclaimd`);
  const zin = { samengevoegd: 'klaar, staat in de werkversie', bezig: 'wordt gebouwd', nakijken: 'WACHT OP NAKIJKEN door een andere AI', aanpassen: 'terug naar de bouwer', goed: 'goedgekeurd, MAG SAMENGEVOEGD WORDEN' };
  for (const t of taken) console.log(`  #${t} (${eigenaar(t)}): ${zin[fase(t).fase]}`);
  const blok = [...refs('refs/geblokkeerd/*').keys()].map(r => `  #${r.split('/')[2]} losgelaten door ${r.split('/')[3]}: ${leesRef(r).slice(0, 160)}`);
  if (blok.length) console.log(`\nLOSGELATEN (na twee AI's krijgt niemand ze nog, beheerder onderzoekt de blokkades; oude vrij-opdracht is uitgeschakeld)\n${blok.join('\n')}`);
  const wacht = [...refs('refs/opdrachten/*').keys()].map(r => `  ${r.split('/')[2]}: ${leesRef(r).split('\n')[0].slice(0, 100)}`);
  if (wacht.length) console.log(`\nOPDRACHTEN DIE NOG NIET OPGEPIKT ZIJN\n${wacht.join('\n')}`);
}
function por() {
  const lokaal = join(homedir(), 'ao', 'porren.js');
  if (process.platform === 'win32' && existsSync(lokaal)) return void spawnSync(process.execPath, ['--no-warnings', lokaal], { stdio: 'inherit' });
  zetRef('refs/por/vraag', new Date().toISOString());
  console.log("Gevraagd. De laptop ziet dit binnen vijf minuten en spreekt dan elke AI aan die stilligt, als hij aanstaat.");
}
const [actie, wie, ...rest] = process.argv.slice(2);
try {
  if (actie === 'stand') await stand();
  else if (actie === 'por') por();
  else if (actie === 'opdracht' && NAAM.test(wie || '') && rest.join(' ').trim()) {
    zetRef(`refs/opdrachten/${wie}/${Date.now().toString(36)}`, rest.join(' ').trim());
    console.log(`Klaargezet voor ${wie}. Die AI krijgt het bij haar volgende "ga verder". Haast? Draai daarna: por`);
  } else if (actie === 'samenvoegen' && TAAK.test(wie || '')) console.log(samenvoegen(wie));
  else if (actie === 'vrij' && TAAK.test(wie || '')) {
    // De legacy managerroute kent geen betrouwbaar sessiegebonden stopbewijs.
    // Een naam, leeftijd of losse bevestiging is geen bewijs; ook een SHA
    // alleen volstaat niet. Verander of verwijder geen claim-, klaar- of
    // blokkaderef totdat de huidige eigenaar veilig heeft afgesloten en een
    // geverifieerde reconciliatieroute beschikbaar is.
    throw new Error('Manager-vrij is uitgeschakeld: geen geverifieerd stopbewijs voor de actuele claim. Geen refs gewijzigd. Laat de huidige eigenaar na veilig stoppen zelf vrijgeven via neem-taak.mjs <eigen-naam> vrij <taak>, of draag de blokkade over voor gecontroleerde reconciliatie.');
  } else { console.error('Gebruik: stand | opdracht <ai> "<tekst>" | samenvoegen <taak> | vrij <taak> | por'); process.exitCode = 2; }
} catch (e) { console.error(e.message); process.exitCode = 1; }
