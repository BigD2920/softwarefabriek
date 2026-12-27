// Wekwoorddetectie voor de spraakassistent: puur en zonder AI.
// "Hey Nova, wat is ...?" -> wakker met rest "wat is ...?". Alleen aan het begin van de zin.

const GROET = /^(?:hey|hei|heu|hee|hé|hi|he)(?=$|[\s,.;:!?\-–—])/i;
const WOORD = /^[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/u;

/** Twee namen wijken hooguit één letter af (verwisselen, toevoegen of weglaten). */
function wijktHooguitEenAf(a, b) {
  const x = [...a];
  const y = [...b];
  if (Math.abs(x.length - y.length) > 1) return false;
  if (x.length === y.length) {
    let verschil = 0;
    for (let i = 0; i < x.length; i++) {
      if (x[i] !== y[i] && ++verschil > 1) return false;
    }
    return true;
  }
  const kort = x.length < y.length ? x : y;
  const lang = x.length < y.length ? y : x;
  let i = 0;
  let j = 0;
  let overgeslagen = false;
  while (i < kort.length && j < lang.length) {
    if (kort[i] === lang[j]) {
      i++;
      j++;
    } else {
      if (overgeslagen) return false;
      overgeslagen = true;
      j++;
    }
  }
  return true;
}

/**
 * Kijkt of een zin met het wekwoord begint.
 * Geeft { wakker: false, rest: "" } of { wakker: true, rest } waarbij rest de tekst na de naam is.
 */
export function matchWake(tekst, naam) {
  const zin = String(tekst ?? "").trim();
  const naamSchoon = String(naam ?? "").trim();
  if (!zin || !naamSchoon) return { wakker: false, rest: "" };
  const groet = zin.match(GROET);
  if (!groet) return { wakker: false, rest: "" };
  const naGroet = zin.slice(groet[0].length).replace(/^[\s,.;:!?\-–—]+/, "");
  const woord = naGroet.match(WOORD);
  if (!woord) return { wakker: false, rest: "" };
  const naamKandidaat = woord[0];
  const gelijk = naamKandidaat.toLowerCase() === naamSchoon.toLowerCase();
  if (!gelijk && !wijktHooguitEenAf(naamKandidaat.toLowerCase(), naamSchoon.toLowerCase())) {
    return { wakker: false, rest: "" };
  }
  const rest = naGroet.slice(naamKandidaat.length).replace(/^[\s,.;:!?\-–—]+/, "").trim();
  return { wakker: true, rest };
}

/** Minimalistische stemactiviteitsdetector met adaptieve ruisvloer en 300 ms voorloop. */
export function createVad({ sampleRate = 16000, stilteMs = 800, minMs = 300, maxMs = 20000 } = {}) {
  const rate = Math.max(1, Number(sampleRate) || 16000);
  const blockGrootte = Math.max(1, Math.round(rate * 0.01));
  const stilteSamples = Math.max(0, Math.round((rate * Math.max(0, Number(stilteMs) || 0)) / 1000));
  const minSamples = Math.max(0, Math.round((rate * Math.max(0, Number(minMs) || 0)) / 1000));
  const maxSamples = Math.max(1, Math.round((rate * Math.max(1, Number(maxMs) || 20000)) / 1000));
  const voorloopSamples = Math.round(rate * 0.3);

  let ruisvloer = 0.01;
  let voorloop = new Float32Array(0);
  let actief = false;
  let blokken = [];
  let actiefLengte = 0;
  let stemLengte = 0;
  let stilteLengte = 0;
  const klaar = [];

  const drempel = () => Math.max(0.012, ruisvloer * 3);

  function beginOpnieuw() {
    actief = false;
    blokken = [];
    actiefLengte = 0;
    stemLengte = 0;
    stilteLengte = 0;
  }

  function rondAf() {
    if (stemLengte >= minSamples && actiefLengte > 0) {
      const segment = new Float32Array(actiefLengte);
      let offset = 0;
      for (const b of blokken) {
        segment.set(b, offset);
        offset += b.length;
      }
      klaar.push(segment);
    }
    beginOpnieuw();
  }

  function bewaarVoorloop(block) {
    if (voorloopSamples <= 0) return;
    if (block.length >= voorloopSamples) {
      voorloop = block.slice(block.length - voorloopSamples);
      return;
    }
    const bewaar = Math.min(voorloop.length, voorloopSamples - block.length);
    const next = new Float32Array(bewaar + block.length);
    if (bewaar > 0) next.set(voorloop.subarray(voorloop.length - bewaar), 0);
    next.set(block, bewaar);
    voorloop = next;
  }

  function verwerkBlok(block, rms) {
    const grens = drempel();
    if (!actief) {
      if (rms > grens) {
        actief = true;
        blokken = voorloop.length ? [voorloop, block] : [block];
        actiefLengte = voorloop.length + block.length;
        stemLengte = block.length;
        stilteLengte = 0;
        voorloop = new Float32Array(0);
      } else {
        ruisvloer = rms < ruisvloer
          ? ruisvloer * 0.8 + rms * 0.2
          : ruisvloer * 0.98 + rms * 0.02;
        ruisvloer = Math.max(0.0005, Math.min(0.5, ruisvloer));
        bewaarVoorloop(block);
      }
      return;
    }
    blokken.push(block);
    actiefLengte += block.length;
    if (rms > grens) {
      stemLengte += block.length;
      stilteLengte = 0;
    } else {
      stilteLengte += block.length;
      if (rms < ruisvloer) ruisvloer = Math.max(0.0005, ruisvloer * 0.95 + rms * 0.05);
    }
    if (actiefLengte >= maxSamples) {
      rondAf();
      return;
    }
    if (stilteLengte >= stilteSamples) rondAf();
  }

  return {
    push(samples) {
      const bron = samples instanceof Float32Array ? samples : Float32Array.from(samples || []);
      for (let start = 0; start < bron.length; start += blockGrootte) {
        const einde = Math.min(bron.length, start + blockGrootte);
        const block = bron.slice(start, einde);
        let som = 0;
        for (let i = 0; i < block.length; i++) som += block[i] * block[i];
        const rms = Math.sqrt(som / block.length);
        verwerkBlok(block, rms);
      }
      return klaar.length ? klaar.shift() : null;
    },
    reset() {
      beginOpnieuw();
      voorloop = new Float32Array(0);
      klaar.length = 0;
    },
  };
}
