# Qattan seed demo

Home-page concept in Arabic (`index.html`) and English (`en.html`, mirrored left to right): one camera travels along a table with four seeds, each holding a world.
Needs a web server (WebGL cannot read local files): `python -m http.server 8772 --directory qattan-seed`,
then open http://127.0.0.1:8772. Opened as a file, or with reduced motion on, it shows the same story as still pictures.

- `js/journey.js`: camera shots per chapter, the table shader, the 3,026 seeds
- `js/site.js`: header, programme filter, calendar files, grants, seed strips, clock
- `js/open-by-hand.js`: the last almond, opened by the pointer or the scroll
- `source/pack.py`: rebuilds `assets/seeds` and `assets/film` from the approved `stills` and `video/01-open.mp4` (needs ffmpeg). Put the frame count it prints in `FILM_FRAMES` in `js/journey.js`
- `source/cut.py`: lifts the seeds off their background into `assets/cuts`, from the same stills
- `source/check.cjs`, `source/shots.cjs`, `source/film-speed.cjs`, `source/language.cjs`: checks and review shots (`PAGE=…/en.html` for English)

The two pages share all code; `source/language.cjs` fails loudly if their structure drifts apart.

Events, grants and exercises are illustrative. The 3,026 count comes from `Qattan-Design-Concept.pdf`.

The original stills, the film and the planning notes are kept out of this repository.
