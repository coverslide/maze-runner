// Void Protocol — high-energy electronic orchestral action music for McGuffins Quest
/* global setcps, stack, s, note, arrange */

setcps(120 / 60 / 4)

const drums = (kick, snare, hats) => stack(s(kick).gain(1), s(snare).gain(0.8), s(hats).gain(0.4))

const bass = (line) => note(line).s('gm_synth_bass_2').gain(0.7)

const keys = (chords) => note(chords).s('gm_electric_piano_1').gain(0.35)

const leads = (line) => note(line).s('gm_string_ensemble_1').gain(0.5)

const hits = (line) => note(line).s('gm_orchestra_hit').gain(0.6)

const intro = stack(drums('~ ~ ~ ~', '~ ~ ~ ~', 'hh*16'), keys('[d3,f3,a3] ~ [bb2,d3,f3] ~'), bass('d1*4'))

const build = stack(
  drums('bd ~ bd ~', '~ ~ sn ~', 'hh*16'),
  bass('d1*8'),
  keys('[d3,f3,a3] ~ [bb2,d3,f3] ~'),
  leads('d4 ~ f4 ~ d4 ~ f4 ~'),
)

const main_drop = stack(
  drums('bd*4', 'sn ~ sn ~', 'hh*16'),
  bass('d1 d1 bb0 bb0 c1 c1 a0 a0'),
  keys('[d3,f3,a3] ~ [bb2,d3,f3] ~ [c3,eb3,g3] ~ [a2,c3,e3] ~'),
  leads('d5 ~ d5 ~ f5 ~ f5 ~ d5 ~ d5 ~ c5 ~ c5 ~ bb4 ~ bb4 ~ a4 ~ a4'),
  hits('d2 ~ ~ ~ d2 ~ ~ ~'),
)

const suspense = stack(
  drums('bd ~ ~ ~', '~ ~ ~ sn', 'hh*4'),
  bass('d1 ~ d1 ~'),
  keys('[d3,f3,a3] ~ ~ ~ [eb3,gb3,bb3] ~ ~ ~'),
  leads('~ d5 ~ eb5 ~ f5 ~ eb5'),
)

const climax = stack(
  drums('bd*8', 'sn*4', 'hh*16'),
  bass('d1 d1 d1 d1 bb0 bb0 bb0 bb0'),
  keys('[d3,f3,a3]*4 [bb2,d3,f3]*4'),
  leads('d5 f5 a5 d6 f5 a5 d6 f5'),
  hits('d2 ~ d2 ~ d2 ~ d2 ~'),
)

const fade = stack(drums('~ ~ ~ ~', '~ ~ ~ ~', 'hh*8'), bass('d1 ~ ~ ~'), keys('[d3,f3,a3] ~ ~ ~'), leads('d4 ~ ~ ~'))

arrange([4, intro], [8, build], [16, main_drop], [8, suspense], [16, climax], [8, fade])
