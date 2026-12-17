// Koiran tila: kylläisyys ja ilo (0–100), temppujen taidot ja tekemisten laskurit.
//
// Tila tallennetaan selaimen localStorageen, eli se säilyy tällä laitteella ja tässä
// selaimessa. Myöhemmin Supabase-vaiheessa vain loadState() ja saveState() vaihtuvat
// hakemaan ja tallentamaan tiedot palvelimelta; muu koodi pysyy samana.

const STORAGE_KEY = 'koirapiha.v1';
const HOUR = 60 * 60 * 1000;

// Kuinka nopeasti mittarit laskevat oikeassa ajassa.
// Kylläisyys 100 → 0 noin 8 tunnissa, ilo 100 → 0 noin 16 tunnissa.
// Nälkäinen koira (kylläisyys alle 25) muuttuu surulliseksi kaksi kertaa nopeammin.
export const RATES = {
  fullnessPerHour: 12.5,
  happinessPerHour: 6,
  hungryExtraPerHour: 6,
};

const clamp = (v) => Math.max(0, Math.min(100, v));

export function createState(dogId) {
  return {
    dogId,
    fullness: 70,
    happiness: 70,
    updatedAt: Date.now(),
    counts: { taps: 0, pets: 0, meals: 0 },
    tricks: {},                                       // tempun id → taito 0–100
    training: { streak: 0, lastAt: 0, restUntil: 0 }, // harjoitussarja ja lepoaika
  };
}

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    // Esim. yksityinen selaustila voi estää localStoragen; silloin aloitetaan alusta.
    return {};
  }
}

export function loadState(dogId) {
  const saved = readAll()[dogId];
  const state = createState(dogId);
  if (saved && typeof saved === 'object') {
    if (Number.isFinite(saved.fullness)) state.fullness = clamp(saved.fullness);
    if (Number.isFinite(saved.happiness)) state.happiness = clamp(saved.happiness);
    if (Number.isFinite(saved.updatedAt)) state.updatedAt = Math.min(saved.updatedAt, Date.now());
    Object.assign(state.counts, saved.counts);
    for (const [id, skill] of Object.entries(saved.tricks || {})) {
      if (Number.isFinite(skill)) state.tricks[id] = clamp(skill);
    }
    for (const key of Object.keys(state.training)) {
      if (Number.isFinite(saved.training?.[key])) state.training[key] = saved.training[key];
    }
  }
  // Lasketaan, paljonko mittarit ovat laskeneet sillä aikaa, kun sivu oli kiinni.
  decay(state);
  return state;
}

export function saveState(state) {
  try {
    const all = readAll();
    all[state.dogId] = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Tallennus ei onnistunut (esim. tila täynnä); peli toimii silti.
  }
}

// Päivittää mittarit kuluneen ajan mukaan. Kutsutaan säännöllisesti.
export function decay(state, now = Date.now()) {
  const hours = Math.max(0, (now - state.updatedAt) / HOUR);
  state.fullness = clamp(state.fullness - RATES.fullnessPerHour * hours);
  let sadness = RATES.happinessPerHour;
  if (state.fullness < 25) sadness += RATES.hungryExtraPerHour;
  state.happiness = clamp(state.happiness - sadness * hours);
  state.updatedAt = now;
}

export function add(state, key, amount) {
  state[key] = clamp(state[key] + amount);
}
