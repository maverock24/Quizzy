/**
 * Every module that resolves a bundled asset at import time, required here so a
 * missing or unreadable file fails a named test instead of a suite that reports
 * zero tests.
 *
 * The require sits inside the case rather than at the top of the file on
 * purpose: a top-level import that throws makes jest print `Test suite failed
 * to run` with `Tests: 0 total`, and the other modules are never reached. Inside
 * the case the failure carries the asset path (`EACCES: permission denied, open
 * '<path>'`) and the remaining cases still report.
 *
 * This suite answers one question: did each asset-bearing module load at all. It
 * does not check counts, contents or pixels; the per-module suites under
 * `services/__tests__/` already assert the counts.
 *
 * Two cases assert the loaded export rather than a collection, because
 * `essayImages` (`components/EssayReader.tsx:21`) and `SOUND_FILES`
 * (`hooks/useFeedback.ts:17`) are module-private and exporting them would add a
 * public symbol to a component. Loading the module is what proves the files are
 * readable.
 *
 * Not covered, on purpose: `constants/SoundAssets.ts`, which no module imports
 * (it is what keeps four mp3s referenced), and `public/sw.js`, which ships to
 * the browser and never loads under jest.
 *
 * `components/Music.tsx:14` resolves its track inside the effect that plays it,
 * so requiring that module never reads the file. Its case requires the mp3 as
 * well, which is what makes an unreadable track fail there.
 */

/**
 * `hooks/useFeedback` reaches `components/Quizprovider`, which imports
 * async-storage, whose native module is null under jest. Mocking it keeps the
 * case about the three sound files rather than about a storage backend.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('asset-bearing modules', () => {
  it('services/games/puzzleTiles loads its sixteen pictures', () => {
    const { PUZZLE_IMAGES } = require('../services/games/puzzleTiles');

    expect(Object.keys(PUZZLE_IMAGES).length).toBeGreaterThan(0);
  });

  it('services/games/englishWords loads its records and photographs', () => {
    const {
      ENGLISH_WORDS,
      PHOTO_WORDS,
    } = require('../services/games/englishWords');

    expect(ENGLISH_WORDS.length).toBeGreaterThan(0);
    expect(PHOTO_WORDS.length).toBeGreaterThan(0);
  });

  it('services/games/memoryDeck loads its eight photos and deals a board', () => {
    const {
      MEMORY_PHOTOS,
      buildDeck,
    } = require('../services/games/memoryDeck');

    expect(Object.keys(MEMORY_PHOTOS).length).toBeGreaterThan(0);
    expect(buildDeck().length).toBeGreaterThan(0);
  });

  it('components/EssayReader loads its eight essay images', () => {
    const { EssayReader } = require('../components/EssayReader');

    expect(typeof EssayReader).toBe('function');
  });

  it('hooks/useFeedback loads its three sound files', () => {
    const { useFeedback } = require('../hooks/useFeedback');

    expect(typeof useFeedback).toBe('function');
  });

  it('components/Music loads its loop track', () => {
    const { Music } = require('../components/Music');

    // `components/Music.tsx:14` resolves the mp3 inside the effect that plays
    // it, so requiring the module never reads the file and an unreadable track
    // would leave this case green. Requiring the asset here is what reads it.
    require('../assets/sounds/elevator_music.mp3');

    expect(typeof Music).toBe('function');
  });

  it('components/games/cards/cardArt loads all fifty-six cards', () => {
    const { CARD_ART } = require('../components/games/cards/cardArt');

    expect(Object.keys(CARD_ART).length).toBe(56);
  });
});
