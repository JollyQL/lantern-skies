# lantern-skies

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/JollyQL/lantern-skies/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/JollyQL/lantern-skies/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Lantern Skies — Mail Run** is an original dawn sky-mail flight game. Pilot a
lantern-lit mail plane in chase view over a sunrise sea, threading the glowing
delivery ring above each of five floating-island post offices — Emberwick,
Gullspire, Mistral Cay, Hallowmere and Dawnpost — before fuel and daylight
run out.

- **Full instrument HUD:** airspeed and altitude gauges, heading compass strip
  with a next-stop bearing diamond, fuel and hull bars, wind readout, daylight
  timer, score, mail count, and a route strip showing every stop
- **Real flight feel:** banking roll, pitch, boost and slow flight, wind gusts
  that shove the plane sideways, storm cells with rain and lightning that
  batter the hull, cloud wisps worth bonus points
- **Accuracy pays:** ring-centre deliveries score more, each delivery refuels
  a little, and leftover daylight, hull and fuel convert to bonus points
- **Three routes:** Calm, Breezy and Storm change wind, daylight, fuel and
  storm density; best score is kept between runs
- **Complete arc:** title screen with difficulty cards, delivery and storm
  callouts, victory and defeat screens with a full run summary
- Keyboard (arrows/WASD, Shift boost, Ctrl slow), mouse or touch steering;
  synthesized WebAudio engine hum and chimes, no audio files
- Static files only: no build step, no network requests, canvas-drawn art

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in the entry (copies `game/` and `screenshots/` to `/output`, writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=9yq1s8k2&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
