// Arterial Ashes — brooding orchestral action music for McGuffins Quest
/* global setcps, stack, s, note, arrange */

setcps(80 / 60 / 4)

const drums = (kick, snare, hats) => stack(s(kick).gain(0.9), s(snare).gain(0.7), s(hats).gain(0.3))

const bass = (line) => note(line).s('gm_synth_bass_1').gain(0.7)

const harmony = (chords) => note(chords).s('gm_choir_aahs').gain(0.3)

const melody = (line) => note(line).s('gm_string_ensemble_2').gain(0.45)

const brass = (line) => note(line).s('gm_brass_section').gain(0.3)

const intro = stack(drums('bd ~ ~ ~', '~ ~ ~ ~', '~ ~ ~ hh'), bass('d1 ~ ~ ~'), harmony('[d3,f3,a3] ~ [c3,eb3,g3] ~'))

const verse = stack(
  drums('bd ~ ~ bd', '~ ~ sd ~', 'hh*8'),
  bass('d1 ~ d1 ~ c1 ~ c1 ~'),
  harmony('[d3,f3,a3] ~ ~ ~ [c3,eb3,g3] ~ ~ ~'),
  melody('d4 ~ f4 ~ a4 ~ f4 ~'),
)

const bridge = stack(
  drums('bd ~ ~ ~', '~ ~ sn ~', 'hh*4'),
  bass('bb0 ~ bb0 ~ c1 ~ c1 ~'),
  harmony('[bb2,d3,f3] ~ ~ ~ [c3,e3,g3] ~ ~ ~'),
  melody('f4 ~ a4 ~ g4 f4 eb4 d4'),
)

const chorus = stack(
  drums('bd*2', '~ sd ~ sd', 'hh*8'),
  bass('d1 d1 c1 c1 bb0 bb0 c1 c1'),
  harmony('[d3,f3,a3] ~ [c3,eb3,g3] ~ [bb2,d3,f3] ~ [c3,eb3,g3] ~'),
  melody('d5 f5 a5 f5 c5 eb5 g5 eb5'),
  brass('d4 ~ f4 ~ a4 ~ g4 f4'),
)

const breakdown = stack(
  drums('bd ~ ~ ~', '~ ~ ~ sn', '~ ~ hh*2 ~'),
  bass('d1 ~ ~ a1'),
  harmony('[d3,f3,a3] ~ ~ ~'),
  melody('~ a4 ~ d5 ~ f5 ~ a4'),
)

const ending = stack(
  drums('bd ~ ~ ~', '~ sn ~ ~', 'hh*4'),
  bass('d1 ~ ~ ~'),
  harmony('[d3,f3,a3] ~ ~ ~'),
  melody('d5 ~ f5 ~ d5 ~ ~ ~'),
  brass('d4 ~ ~ ~'),
)

arrange(
  [8, intro],
  [8, verse],
  [8, bridge],
  [8, chorus],
  [8, verse],
  [8, bridge],
  [16, chorus],
  [8, breakdown],
  [8, ending],
)
