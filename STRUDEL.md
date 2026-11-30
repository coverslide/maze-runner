# Strudel Sources

## Arterial Ashes

The new four-minute run track is stored as an executable Strudel source at
[`src/audio/arterial-ashes.js`](src/audio/arterial-ashes.js). Render it with
`npm run music:render`; the command keeps the lossless master in the ignored
`audio-source/` directory and converts the runtime copy to OGG Vorbis.
It is in D minor at 80 BPM, with an intro, verse, bridge, chorus, second verse
and bridge, extended chorus, breakdown and ending.

## Void Protocol

The two-minute Strudel arrangement at
[`src/audio/void-protocol.js`](src/audio/void-protocol.js) is in D minor at
120 BPM. It builds through an intro, build, main drop, suspense section, climax
and fade. Run `npm run music:render` to render both Strudel tracks.

## Background Music 1

Source pattern for the first looping run track. The runtime asset is
`audio/background-music.ogg`.

```text
setcps(60 / 120)

// Chords with built-in spacing so they strike and then fade
let chordA = "[d4 f4 a4] ~ [g3 bf3 d4] ~"
let chordB = "[bf3 d4 f4] ~ [eb4 g4 bf4] ~"
let chordC = "[d4 f4 a4] ~ [c4 e4 g4] ~"

// Melodies with natural pauses and rests woven into the phrasing
let melodyA = "d4 ~ f4 a4 ~ ~ g4 ~"
let melodyB = "f4 ~ c5 ~ bf4 ~ ~ a4"
let melodyC = "a4 ~ g4 ~ ~ f4 ~ e4"

stack(
  // 1. Harp arpeggios with natural space between chords
  arrange(
    [4, note(chordA)],
    [4, note(chordB)],
    [4, note(chordC)],
    [4, note(chordA)]
  )
    .sound("gm_orchestral_harp")
    .room(0.7)
    .gain(0.7),

  // 2. Brooding Cello with expressive internal pauses
  arrange(
    [4, note(melodyA)],
    [4, note(melodyB)],
    [4, note(melodyC)],
    [4, note(melodyA)]
  )
    .sound("gm_cello")
    .room(0.6)
    .delay(0.4)
    .gain(0.75),

  // 3. Steady, atmospheric bass rumble to keep the foundation grounded
  note("d2 ~ d2 ~ a1 ~ a1 ~")
    .sound("sawtooth")
    .lpf(180)
    .gain(0.7),

  // 4. Subtle, sparse percussion
  sound("bd ~ ~ [~ cp] ~ ~ bd ~")
    .lpf(350)
    .room(0.6)
    .gain(0.5)
)
```
