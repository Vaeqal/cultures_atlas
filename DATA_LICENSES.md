# Data & Third-Party Licences

The code in this repository is licensed under the **Apache License 2.0** (see [`LICENSE`](LICENSE)).

The built atlas page (`index.html`) and the embedded data snapshots under `src/data/` include third-party ethnographic, linguistic, and religious-history datasets under their own upstream licences. Those upstream terms apply whenever you redistribute or host `index.html` or `src/data/`.

## Non-commercial licence boundary (important)

- **Ethnographic Atlas v3.2.1** (`CC BY-NC 4.0`, via D-PLACE) and **Standard Cross-Cultural Sample (SCCS) v3.3** (`CC BY-NC 4.0`, via D-PLACE) permit sharing and adaptation for **non-commercial purposes only**, with attribution to the original authors and dataset DOIs.
- **Database of Religious History (DRH) SCCSR Zenodo dump v3.0.0** is published under `CC BY 4.0` alongside DRH site terms prohibiting **commercial use without permission** and prohibiting scraping.
- Because `index.html` and `src/data/culture.json` embed these datasets, **any public hosting, mirror, or redistribution of the atlas must remain non-commercial** and preserve the attribution and licence notices below.
- **Excluded restricted sources:** Zero restricted or subscription-only ethnographic text bodies are shipped in this release.

## Core shipped datasets

| Dataset | Version | DOI / Upstream URL | Licence | Terms & attribution |
|---|---|---|---|---|
| Ethnographic Atlas (via D-PLACE) | v3.2.1 | [10.5281/zenodo.17602181](https://doi.org/10.5281/zenodo.17602181) (D-PLACE aggregate: [10.5281/zenodo.3935419](https://doi.org/10.5281/zenodo.3935419)) | CC BY-NC 4.0 | Non-commercial use only; attribute original authors (Murdock et al. 1962-1971, revised by Gray 1999; Kirby et al. 2016) and dataset DOI, and keep this notice. |
| Standard Cross-Cultural Sample (via D-PLACE) | v3.3 | [10.5281/zenodo.18223072](https://doi.org/10.5281/zenodo.18223072) (D-PLACE aggregate: [10.5281/zenodo.3935419](https://doi.org/10.5281/zenodo.3935419)) | CC BY-NC 4.0 | Non-commercial use only; attribute Murdock & White (1969), Kirby et al. (2016), and dataset DOI, and keep this notice. |
| Pulotu: Database of Austronesian Religions | v1.3.1 | [10.5281/zenodo.19127704](https://doi.org/10.5281/zenodo.19127704) | CC BY 4.0 | Attribute Watts et al. (2015), PLoS ONE 10(9): e0136783, and dataset DOI. |
| Glottolog 5.2 (CLDF) | v5.2 | [10.5281/zenodo.15525250](https://doi.org/10.5281/zenodo.15525250) · [glottolog.org](https://glottolog.org) | CC BY 4.0 | Attribute Hammarstrom, Forkel, Haspelmath & Bank (2025) and dataset DOI. |
| Database of Religious History: Standard Cross-Cultural Sample of Religion (SCCSR) | v3.0.0 | [10.5281/zenodo.18394095](https://doi.org/10.5281/zenodo.18394095) | CC BY 4.0 (plus DRH site terms: no scraping, no commercial use without permission) | Non-commercial use only without permission (DRH site terms); attribute Poulsen, Spicer, Slingerland, Muthukrishna & Monroe (2026) and Zenodo DOI. |
| Natural Earth 1:50m Admin-0 Map Units | v5.1.2 | [source](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_map_units.geojson) · [www.naturalearthdata.com](https://www.naturalearthdata.com/) | Public domain | Public domain; pinned GeoJSON SHA-256 b8d421aca6e9e08e8cdf09cc26af111cc3e0deba4fe915611d58ade71e8a4db0. |

## Dated language phylogenies (Phlorest)

Eleven dated language phylogenies from [Phlorest](https://github.com/phlorest) (used offline alongside Glottolog 5.2 to produce the speculative tree-inferred guesses and cross-validation statistics):

| Phylogeny | Language family | Version | Zenodo DOI | Licence |
|---|---|---|---|---|
| `phlorest/gray_et_al2009` | Austronesian | v1.2 | [10.5281/zenodo.17583742](https://doi.org/10.5281/zenodo.17583742) | CC BY 4.0 |
| `phlorest/grollemund_et_al2015` | Atlantic-Congo | v1.2 | [10.5281/zenodo.17583936](https://doi.org/10.5281/zenodo.17583936) | CC BY 4.0 |
| `phlorest/bouckaert_et_al2012` | Indo-European | v1.2 | [10.5281/zenodo.17581594](https://doi.org/10.5281/zenodo.17581594) | CC BY 4.0 |
| `phlorest/sicoli_and_holton2014` | Athabaskan-Eyak-Tlingit | v1.2 | [10.5281/zenodo.17591308](https://doi.org/10.5281/zenodo.17591308) | CC BY 4.0 |
| `phlorest/greenhill_et_al2023` | Uto-Aztecan | v1.0 | [10.5281/zenodo.17572679](https://doi.org/10.5281/zenodo.17572679) | CC0 1.0 on the Zenodo record; the CLDF metadata names CC BY 2.0 (attribution kept either way) |
| `phlorest/zhang_et_al2019` | Sino-Tibetan | v1.2 | [10.5281/zenodo.17591786](https://doi.org/10.5281/zenodo.17591786) | CC BY 4.0 |
| `phlorest/honkola_et_al2013` | Uralic | v1.2 | [10.5281/zenodo.17587191](https://doi.org/10.5281/zenodo.17587191) | CC BY 4.0 |
| `phlorest/hruschka_et_al2015` | Turkic | v1.2 | [10.5281/zenodo.17587592](https://doi.org/10.5281/zenodo.17587592) | CC BY 4.0 |
| `phlorest/kitchen_et_al2009` | Afro-Asiatic | v1.2 | [10.5281/zenodo.17588546](https://doi.org/10.5281/zenodo.17588546) | CC BY 4.0 |
| `phlorest/walker_and_ribeiro2011` | Arawakan | v1.2 | [10.5281/zenodo.17591444](https://doi.org/10.5281/zenodo.17591444) | CC BY 4.0 |
| `phlorest/michael_et_al2015` | Tupian | v1.1 | [10.5281/zenodo.17578947](https://doi.org/10.5281/zenodo.17578947) | CC BY 4.0 |

## Offline analysis tools credited (not imported at runtime)

- **PastML 1.9.51** (Ishikawa et al. 2019, *Molecular Biology and Evolution*; GPL-3.0) — used offline as a separate tool to reconstruct ancestral states and speculative guesses; nothing in this repository imports PastML.
- **TreeTime 0.12.1** (Sagulenko, Puller & Neher 2018, *Virus Evolution*; MIT) — used offline as a separate tool to cross-check gain counts; nothing in this repository imports TreeTime.
