# Koirapiha (dogs-life)

Virtuaalinen koirapiha suvun koirille. Tehdään vaiheittain.

- **Vaihe 1:** yksi koira pihalla. Napautus saa koiran hyppäämään, ja ilmaan nousee sydän.
- **Vaihe 2 (nyt):** rapsutus ja ruokinta.
  - *Rapsutus:* vedä sormella koiran päällä. Koira laskee päänsä, häntä heiluu ja sydämiä nousee.
  - *Ruokinta:* Ruoki-napista kuppi täyttyy, ja koira kävelee syömään.
  - *Mittarit:* kylläisyys ja ilo laskevat hitaasti oikean ajan mukaan, myös silloin kun sivu on kiinni.
    Ne tallentuvat selaimeen (localStorage), eli jokaisella laitteella on toistaiseksi oma Luna.
    Yhteiset tiedot tulevat Supabase-vaiheessa.

Koira on **Luna** (westie). Malli on Shiba Inu, jonka turkki on värjätty valkoiseksi koodissa
(`main.js`, kohta `colors`).

## Tiedostot

| Tiedosto | Mitä se tekee |
| --- | --- |
| `index.html` | Sivun runko: 3D-kangas, mittarit ja napit. Import map kertoo, mistä Three.js ladataan. |
| `style.css` | Ulkoasu, puhelinasetukset ja animaatiot (sydämet, napin sykkiminen). |
| `main.js` | Kokoaa osat yhteen: kamera, sormen eleet (napautus vai rapsutus), ruokinta, animaatiosilmukka. |
| `js/dog.js` | Koira: mallin lataus, värit, animaatiot, kävely, syöminen ja hännän heilutus. |
| `js/yard.js` | Piha ja ruokakuppi. |
| `js/state.js` | Kylläisyys- ja ilomittarit, niiden laskeminen ajan myötä ja tallennus. |
| `js/ui.js` | Mittarit, Ruoki-nappi, ilmoitukset, nimilappu ja sydämet. |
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
