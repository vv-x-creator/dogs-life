// Temput ja niiden oppiminen. Tässä tiedostossa on vain säännöt (ei 3D-grafiikkaa),
// joten niitä on helppo lukea ja säätää.
//
// Näin oppiminen toimii:
//   - Jokaisella tempulla on taito 0–100. Kun taito on 100, temppu on opittu.
//   - Temput opitaan järjestyksessä: seuraavaa voi harjoitella, kun edellinen on opittu.
//   - Harjoitus onnistuu sitä todennäköisemmin, mitä paremmin koira jo osaa tempun.
//   - Onnistunut harjoitus nostaa taitoa enemmän kuin epäonnistunut.
//   - Viiden harjoituksen jälkeen koira väsyy ja lepää hetken: oppiminen vie aikaa.
//   - Nälkäinen tai surullinen koira ei jaksa harjoitella.

export const TRICKS = [
  // ease: kuinka helppo temppu on oppia (1 = helpoin). Vaikeampi vaatii enemmän harjoitusta.
  { id: 'spin', name: 'Pyörähdys', ease: 1.0 },
  { id: 'speak', name: 'Hau!', ease: 0.8 },
  { id: 'lap', name: 'Juoksukierros', ease: 0.6 },
  { id: 'playDead', name: 'Pum!', ease: 0.45 },
];

export const TRAINING = {
  successGain: 25,       // taitopisteitä onnistuneesta harjoituksesta (kerrotaan ease:llä)
  failGain: 8,           // ...ja epäonnistuneesta
  practicesBeforeRest: 5,
  restMinutes: 10,
  minFullness: 20,       // tätä nälkäisempi koira ei harjoittele
  minHappiness: 20,      // tätä surullisempi koira ei harjoittele
};

const MINUTE = 60 * 1000;

export function skillOf(state, trickId) {
  return state.tricks[trickId] || 0;
}

export function isLearned(state, trickId) {
  return skillOf(state, trickId) >= 100;
}

export function learnedTricks(state) {
  return TRICKS.filter((t) => isLearned(state, t.id));
}

// Seuraava harjoiteltava temppu, tai null, jos kaikki on opittu.
export function nextTrick(state) {
  return TRICKS.find((t) => !isLearned(state, t.id)) || null;
}

// Kuinka monta millisekuntia lepoa on vielä jäljellä (0 = saa harjoitella).
export function restRemaining(state, now = Date.now()) {
  return Math.max(0, state.training.restUntil - now);
}

// Syy, miksi koira ei nyt harjoittele, tai null, jos harjoittelu onnistuu.
export function cannotPracticeReason(state, dogName, now = Date.now()) {
  const rest = restRemaining(state, now);
  if (rest > 0) {
    const min = Math.ceil(rest / MINUTE);
    return `${dogName} lepää. Harjoitellaan taas ${min} min päästä.`;
  }
  if (state.fullness < TRAINING.minFullness) return `${dogName} on liian nälkäinen harjoittelemaan. Ruoki ensin!`;
  if (state.happiness < TRAINING.minHappiness) return `${dogName} ei jaksa nyt. Rapsuta vähän ensin!`;
  return null;
}

// Arvotaan, onnistuuko harjoitus. Taito ja hyvä mieli parantavat mahdollisuuksia.
export function rollPractice(state, trick) {
  const skill = skillOf(state, trick.id);
  let chance = 0.3 + 0.55 * (skill / 100);
  if (state.happiness > 70) chance += 0.1;
  return Math.random() < chance;
}

// Kirjataan harjoitus tilaan. Palauttaa { learnedNow, tired }.
export function recordPractice(state, trick, success, now = Date.now()) {
  const before = skillOf(state, trick.id);
  const gain = (success ? TRAINING.successGain : TRAINING.failGain) * trick.ease;
  state.tricks[trick.id] = Math.min(100, before + gain);

  // Harjoitussarja nollautuu, jos edellisestä harjoituksesta on kulunut lepoajan verran.
  const training = state.training;
  if (now - training.lastAt > TRAINING.restMinutes * MINUTE) training.streak = 0;
  training.streak++;
  training.lastAt = now;

  let tired = false;
  if (training.streak >= TRAINING.practicesBeforeRest) {
    training.streak = 0;
    training.restUntil = now + TRAINING.restMinutes * MINUTE;
    tired = true;
  }
  return { learnedNow: before < 100 && state.tricks[trick.id] >= 100, tired };
}
