import { CARD_ART } from '../cardArt';
import { fullDeck, rommeDeck } from '../../../../services/games/cardDeck';

const JOKERS = ['1J', '2J'];
const BACKS = ['1B', '2B'];

describe('cardArt', () => {
  it('maps one art component for each of the 56 cards', () => {
    const keys = Object.keys(CARD_ART);

    expect(keys).toHaveLength(56);
    expect(new Set(keys).size).toBe(56);
  });

  it('keys the map by every face fullDeck produces and by both jokers and both backs', () => {
    for (const card of fullDeck()) {
      expect(CARD_ART).toHaveProperty(card.face);
    }
    for (const id of [...JOKERS, ...BACKS]) {
      expect(CARD_ART).toHaveProperty(id);
    }
  });

  it('leaves no art key outside the deck the modules can deal', () => {
    const dealable = new Set([
      ...fullDeck().map((card) => card.face),
      ...rommeDeck().map((card) => card.face),
      ...JOKERS,
      ...BACKS,
    ]);

    for (const key of Object.keys(CARD_ART)) {
      expect(dealable.has(key)).toBe(true);
    }
    expect(dealable.size).toBe(56);
  });
});
