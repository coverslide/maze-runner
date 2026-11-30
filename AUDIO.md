# Audio Sources

## Arterial Ashes

| Field          | Value                                                              |
| -------------- | ------------------------------------------------------------------ |
| Runtime path   | `./audio/arterial-ashes.ogg`                                       |
| Source pattern | [`src/audio/arterial-ashes.js`](src/audio/arterial-ashes.js)       |
| Source WAV     | `audio-source/arterial-ashes.wav` (local, ignored)                 |
| Format         | OGG Vorbis, 48 kHz stereo                                          |
| Duration       | 245.1 s                                                            |
| Bitrate        | ~94 kbps                                                           |
| Size           | 2,884,458 bytes                                                    |
| SHA-256        | `a42329c18aa36a43fc74d2d4b3d4cec02001cf4458259a6875b18007a2fea5fb` |
| Status         | Added to the looping run music rotation                            |

Regenerate the WAV master and OGG runtime asset with `npm run music:render`.
The conversion uses Vorbis quality 5 and loudness normalization to -18 LUFS;
the renderer normalizes its WAV output to -1 dBFS peak.

## Void Protocol

| Field          | Value                                                              |
| -------------- | ------------------------------------------------------------------ |
| Runtime path   | `./audio/void-protocol.ogg`                                        |
| Source pattern | [`src/audio/void-protocol.js`](src/audio/void-protocol.js)         |
| Source WAV     | `audio-source/void-protocol.wav` (local, ignored)                  |
| Format         | OGG Vorbis, 48 kHz stereo                                          |
| Duration       | 125.0 s                                                            |
| Bitrate        | ~119 kbps                                                          |
| Size           | 1,858,194 bytes                                                    |
| SHA-256        | `b91339905adb3ce3e04a322cc880f3101e851e326ef81398af881b84b1aa9496` |
| Status         | Added to the looping run music rotation                            |

Regenerate the WAV master and OGG runtime asset with `npm run music:render`.

## Background Music 1

| Field        | Value                                                                 |
| ------------ | --------------------------------------------------------------------- |
| Runtime path | `./audio/background-music.ogg`                                        |
| Source asset | `public/audio/background-music.ogg`                                   |
| Format       | OGG Vorbis, 48 kHz stereo                                             |
| Duration     | 24.0 s                                                                |
| Bitrate      | ~140 kbps                                                             |
| Size         | 421,259 bytes                                                         |
| SHA-256      | `f490e84d7452d063a709b12a5f5e6d7e55ead0604509d9c9baae25ccb867a0f0`    |
| Derived from | The original `music.wav` (48 kHz, 16-bit stereo PCM, 4,608,044 bytes) |
| Status       | Played on loop as run background music; track A of the rotation       |

The WAV source was converted to OGG Vorbis at quality 5, which reduced it from
4.4 MB to ~421 KB (about 91% smaller). The build copies the OGG into
`audio/background-music.ogg` unchanged.

The original Strudel pattern is saved in [`STRUDEL.md`](STRUDEL.md).

## Background Music 2

| Field        | Value                                                                              |
| ------------ | ---------------------------------------------------------------------------------- |
| Runtime path | `./audio/background-music-2.ogg`                                                   |
| Source asset | `public/audio/background-music-2.ogg`                                              |
| Source WAV   | `audio-source/background-music-2.wav` (48 kHz, 16-bit stereo PCM, 4,608,044 bytes) |
| Format       | OGG Vorbis, 48 kHz stereo                                                          |
| Duration     | 24.0 s                                                                             |
| Bitrate      | ~140 kbps                                                                          |
| Size         | 421,618 bytes                                                                      |
| SHA-256      | `adfb40f07b31780c018350726a87cd643f10ed08fa4678a820ad4d3df6aef0f2`                 |
| Status       | Played on loop as run background music; track B of the rotation                    |

Converted with `ffmpeg -i background-music-2.wav -c:a libvorbis -q:a 5
background-music-2.ogg`, matching the first track's quality.

## Music rotation

All four tracks loop while a level is being played. The first level starts with
Arterial Ashes, followed by Void Protocol, then the two background music tracks.
`AudioManager` advances through the tracks each time the player leaves a
merchant arena, so a long run is split into chapters instead of repeating one
loop. Music is requested asynchronously while a loading screen is up and stays
paused until `ArenaScene` finishes loading and calls `playMusic()`.
The browser streams the OGG track and can begin playback from its buffer without
waiting for the full file to download. A second streamed element overlaps the
last second with the start of the same track to smooth the loop boundary. Short
sound effects remain in Phaser's scene preload. Loading the next arena pauses
the current track, then resumes or switches it once the new stage is visible.
Returning to the main menu stops the music; starting a run (or retrying) resets
to track 1.

## Compression notes

- Short sound effects are already small (the remaining WAV/OGG effects total
  under 200 KB), so re-encoding them would save little and add decode overhead.
- Music is the one place where compression matters: use OGG Vorbis (quality 5–6)
  or Opus and keep the source only outside the shipped build if lossless editing
  is needed.
- Brotli sidecars help plain WAV a little, but OGG/Opus are already compressed;
  the build skips a `.br` sidecar when it would not be smaller.
