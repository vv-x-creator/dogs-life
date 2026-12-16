# Koirapiha (dogs-life)

Virtuaalinen koirapiha suvun koirille. Tehdään vaiheittain.

**Vaihe 1 (nyt):** yksi koira seisoo pihalla ja tekee idle-animaatiota. Kun koiraa napauttaa,
se vuorotellen hyppää tai heiluttaa häntää, ja ilmaan nousee sydän.

## Tiedostot

| Tiedosto | Mitä se tekee |
| --- | --- |
| `index.html` | Sivun runko. Import map kertoo, mistä Three.js ladataan. |
| `style.css` | Ulkoasu, puhelinasetukset ja sydänanimaatio. |
| `main.js` | 3D-näkymä: piha, koiran lataus, animaatiot ja napautukset. |
| `assets/dog.glb` | Koiran 3D-malli animaatioineen. |
| `vendor/three/` | Three.js-kirjasto (vain tarvittavat tiedostot). |
| `.nojekyll` | Kertoo GitHub Pagesille, että tiedostot julkaistaan sellaisenaan. |

## Testaaminen omalla koneella

Sivua ei voi avata tuplaklikkaamalla `index.html`-tiedostoa, koska selain ei lataa
3D-mallia `file://`-osoitteesta. Käynnistä pieni paikallinen palvelin projektikansiossa:

```bash
python3 -m http.server 8000
```

ja avaa selaimessa <http://localhost:8000>.

## Tekijät ja lisenssit

- **Koiramalli:** *Shiba Inu* Quaterniuksen paketista
  [Ultimate Animated Animal Pack](https://quaternius.com/packs/ultimateanimatedanimals.html),
  lisenssi [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (public domain).
  Alkuperäinen `ShibaInu.gltf` on muunnettu GLB-muotoon (sisältö on muuttamaton).
- **Three.js** r187, MIT-lisenssi, ks. `vendor/three/LICENSE`.
- Piha (nurmikko, aita, puut, koppi, pilvet) on tehty koodilla `main.js`:ssä.
