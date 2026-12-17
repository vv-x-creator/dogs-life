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
  const tricksSheet = $('tricks');
  const tricksList = $('tricks-list');
  const tricksStatus = $('tricks-status');
  const tricksTitle = $('tricks-title');
  const tricksCount = $('tricks-count');
  let toastTimer = 0;

  // Temppulista suljetaan ruksista. Lista ei peitä koiraa, joten harjoittelua voi seurata.
  $('tricks-close').addEventListener('click', () => { tricksSheet.hidden = true; });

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

    // Puhekupla (esim. "Hau!") annetussa ruudun kohdassa.
    say(text, x, y) {
      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      bubble.textContent = text;
      bubble.style.left = `${x}px`;
      bubble.style.top = `${y}px`;
      heartLayer.appendChild(bubble);
      bubble.addEventListener('animationend', () => bubble.remove());
    },

    onTricksOpen(callback) {
      $('tricks-open').addEventListener('click', () => {
        tricksSheet.hidden = false;
        callback();
      });
    },

    closeTricks() {
      tricksSheet.hidden = true;
    },

    get tricksOpen() {
      return !tricksSheet.hidden;
    },

    // Piirtää temppulistan. rows: [{ id, name, skill, learned, locked }]
    // onAction(action, id) kutsutaan, kun painetaan "Harjoittele" tai "Näytä".
    renderTricks({ dogName, rows, status, canAct }, onAction) {
      // Genetiivi: Luna → Lunan, Väinö → Väinön (toimii vokaaliin päättyville nimille).
      tricksTitle.textContent = `${dogName}n temput`;
      tricksStatus.textContent = status || '';
      tricksStatus.hidden = !status;
      const learned = rows.filter((r) => r.learned).length;
      tricksCount.textContent = `${learned}/${rows.length}`;

      tricksList.replaceChildren(...rows.map((row) => {
        const li = document.createElement('li');
        li.className = `trick${row.learned ? ' learned' : ''}${row.locked ? ' locked' : ''}`;

        const info = document.createElement('div');
        info.className = 'trick-info';
        const name = document.createElement('div');
        name.className = 'trick-name';
        name.textContent = row.locked ? '???' : row.name;
        const detail = document.createElement('div');
        detail.className = 'trick-detail';
        if (row.learned) {
          detail.textContent = 'Osaa! ✓';
        } else if (row.locked) {
          detail.textContent = 'Opitaan myöhemmin';
        } else {
          const bar = document.createElement('div');
          bar.className = 'bar small';
          const fill = document.createElement('div');
          fill.className = 'fill skill';
          fill.style.width = `${Math.round(row.skill)}%`;
          bar.appendChild(fill);
          detail.append(bar, ` ${Math.round(row.skill)} %`);
        }
        info.append(name, detail);
        li.appendChild(info);

        if (!row.locked) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = row.learned ? 'show' : 'practice';
          button.textContent = row.learned ? 'Näytä' : 'Harjoittele';
          button.disabled = !canAct || row.disabled;
          button.addEventListener('click', () => onAction(row.learned ? 'show' : 'practice', row.id));
          li.appendChild(button);
        }
        return li;
      }));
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
