# Culture Atlas (v1.0.1)

A self-contained interactive globe of documented supernatural-belief codings across human societies: 1,291 societies from the **Ethnographic Atlas** and 137 Austronesian cultures from **Pulotu**, drawn across seven layers with recorded sources, coding eras, language families, and clearly separated speculative tree-inferred guesses.

The atlas describes coded data, its sources, and its gaps; it does not rank religions or judge any belief.

> **Non-commercial data licence notice:** The code in this repository is licensed under the **Apache License 2.0** ([`LICENSE`](LICENSE)), **but the embedded datasets carry non-commercial restrictions**. In particular, the **Ethnographic Atlas v3.2.1** and **SCCS v3.3** (via D-PLACE) are licensed **CC BY-NC 4.0**, and the **Database of Religious History (DRH) SCCSR v3.0.0** dump prohibits commercial use without permission. Any redistribution or hosting of `index.html` or `src/data/culture.json` must remain **non-commercial** and keep full attribution and dataset DOIs (see [`DATA_LICENSES.md`](DATA_LICENSES.md)).

## Open locally

1. **Directly from disk (`file://`):** open `index.html` in any modern browser (WebGL 2 recommended; Canvas 2D fallback included).
2. **With a local static server:**

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/`.

## Host it

The repository root is a plain static site — upload `index.html` and `DATA_LICENSES.md` to any static host (subject to the non-commercial data terms above).

To host on **GitHub Pages**:

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, choose **Deploy from a branch**, select **`main`** and **`/ (root)`**, and click **Save**.

## Adjust, rebuild, and test

Editable sources live under `src/` (`src/core/` for the orthographic globe, point layer, and state helpers; `src/app/` for the page skeleton, CSS, and application logic; `src/theme.json` for theme tokens; `src/data/` for the embedded data snapshots). Rebuild and verify `index.html` with Python 3 (standard library only, zero external packages required):

```bash
python src/build.py          # rebuilds index.html from src/
python src/build.py --check  # verifies index.html matches src/ (CRLF-safe)
python src/test_atlas.py     # runs the self-contained verification suite
```

## Offline & network behaviour

Opening `index.html` makes **zero external network requests**. All society data, layer metadata, and the Natural Earth land raster are embedded in `index.html`. External links to D-PLACE, Pulotu, Glottolog, and dataset DOIs open only when you click them.

## Licences

- **Code:** Apache License 2.0 ([`LICENSE`](LICENSE)).
- **Data (non-commercial restriction applies):** see [`DATA_LICENSES.md`](DATA_LICENSES.md) for every shipped dataset, version, DOI/URL, citation, and licence:
  - **Ethnographic Atlas v3.2.1** & **SCCS v3.3** (via D-PLACE): **CC BY-NC 4.0** (non-commercial)
  - **Database of Religious History (DRH) SCCSR v3.0.0**: **CC BY 4.0** + DRH site terms (**non-commercial without permission**; no scraping)
  - **Pulotu v1.3.1** & **Glottolog 5.2**: **CC BY 4.0**
  - **Phlorest dated phylogenies (11 trees)**: **CC BY 4.0** (`greenhill_et_al2023`: CC0 1.0 Zenodo / CC BY 2.0 CLDF)
  - **Natural Earth 1:50m Admin-0 Map Units v5.1.2**: **Public domain**
