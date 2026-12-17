// Käyttöliittymä 3D-näkymän päällä: mittarit, Ruoki-nappi, ilmoitukset, nimilappu ja sydämet.
// Nämä ovat tavallisia HTML-elementtejä, koska teksti ja napit on helpompi tehdä HTML:llä
// kuin 3D-grafiikalla, ja ne näyttävät tarkoilta kaikilla näytöillä.

const $ = (id) => document.getElementById(id);

export function createUI() {
  const heartLayer = $('hearts');
  const fullnessBar = $('fullness');
  const happinessBar = $('happiness');
  const feedButton = $('feed');
  const toastEl = $('toast');
  const nameTag = $('nametag');
  const hint = $('hint');
  const loading = $('loading');
  let toastTimer = 0;

  return {
    // Sydän nousee annetusta ruudun kohdasta (CSS-pikseleinä).
    spawnHeart(x, y) {
      const heart = document.createElement('div');
      heart.className = 'heart';
      heart.style.left = `${x + (Math.random() - 0.5) * 24}px`;
      heart.style.top = `${y}px`;
      heart.style.setProperty('--drift', `${(Math.random() - 0.5) * 60}px`);
      heartLayer.appendChild(heart);
      heart.addEventListener('animationend', () => heart.remove());
    },

    setMeters(state) {
      fullnessBar.style.width = `${state.fullness}%`;
      happinessBar.style.width = `${state.happiness}%`;
      fullnessBar.classList.toggle('low', state.fullness < 30);
      happinessBar.classList.toggle('low', state.happiness < 30);
      // Nälkäisen koiran Ruoki-nappi sykkii, jotta sen huomaa.
      feedButton.classList.toggle('attention', state.fullness < 30);
    },

    onFeed(callback) {
      feedButton.addEventListener('click', callback);
    },

    setFeedEnabled(enabled) {
      feedButton.disabled = !enabled;
    },

    toast(message, ms = 2600) {
      toastEl.textContent = message;
      toastEl.classList.add('visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove('visible'), ms);
    },

    setName(name) {
      nameTag.textContent = name;
      loading.textContent = `${name} on tulossa pihalle…`;
    },

    placeNameTag(x, y) {
      nameTag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      nameTag.classList.add('visible');
    },

    hideHint() {
      hint.style.opacity = 0;
    },

    loaded() {
      loading.classList.add('hidden');
    },

    loadFailed(message) {
      loading.textContent = message;
    },
  };
}
