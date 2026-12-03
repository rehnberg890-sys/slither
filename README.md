# Slither

Lesson-path app for learning to identify snakes, one country per "course" (like language courses in gamified language apps).

- `app/` is the whole site (static, no build). Open with `Start Slither.bat` or `node serve.js` and go to http://localhost:5177.
- Courses: Costa Rica, USA, Mexico, Brazil, Australia, Japan, India, Thailand, South Africa, Spain, World.
- Species, names and photos load live from iNaturalist (`species_counts` per place) and are cached in localStorage for 7 days.
- `ids.js`, `world.js` and the Costa Rica / Japan / Australia settings in `quiz-countries.js` are copied from the Snake Quiz
  (rehnberg890-sys.github.io/costa-rica-life-list/quiz). Re-copy them from `ref/` if the quiz changes.
- Each unit = 5 species, most-observed first: 2 "meet" lessons, a chest, 2 practice lessons, a unit review.
- Exercise types: intro card, photo→name, name→photo, yes/no, dangerous-or-not, type the name (typo-tolerant), match pairs.
- Hearts (5, one back every 30 min), gems, streak, daily quests, practice hub (mistakes, 60 s speed round, venom check, type it), collection, achievements.

- Deploy: push to main publishes `app/` to https://rehnberg890-sys.github.io/slither/. Bump the `?v=` number on the CSS/JS links in `app/index.html` with each change, so phones don't keep the old files.
