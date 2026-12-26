/**
 * The in-app card guide: which card games have one, how the `?game=` route
 * parameter resolves, and the locale key table the guide screen renders.
 *
 * Pure data: no React, no components, no assets. Every locale key is held in
 * a `key`, `titleKey`, `bodyKey` or `exampleKey` property rather than built
 * from a prefix, so the locale parity scan sees every key and a typo fails the
 * gate. Rule claims in the copy follow the rules modules; where the docs
 * disagree with the code, the guide states what the app does.
 */

export const GUIDE_GAMES = ['skat', 'romme', 'doppelkopf', 'maumau'] as const;

export type GuideGame = (typeof GUIDE_GAMES)[number];

/** One numbered line of the "step by step" list. */
export type GuideStep = { key: string };

export type GuideSection = {
  titleKey: string;
  bodyKey: string;
  /** The worked example that lands in the tinted box under this section. */
  exampleKey?: string;
};

export type GuideContent = {
  /** The game's own name, from the existing `kids_game_<game>_title` keys. */
  titleKey: string;
  steps: readonly GuideStep[];
  sections: readonly GuideSection[];
};

/**
 * The guide's game from a route parameter: a string, or the first element of
 * an array. Nothing is trimmed or lowercased; everything else is null.
 */
export function guideGameFromParam(
  value: string | string[] | undefined,
): GuideGame | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string') {
    return null;
  }
  const match = GUIDE_GAMES.find((game) => game === raw);
  return match ?? null;
}

export const GUIDE_CONTENT: Record<GuideGame, GuideContent> = {
  skat: {
    titleKey: 'kids_game_skat_title',
    steps: [
      { key: 'kids_game_skat_guide_step_1' },
      { key: 'kids_game_skat_guide_step_2' },
      { key: 'kids_game_skat_guide_step_3' },
      { key: 'kids_game_skat_guide_step_4' },
      { key: 'kids_game_skat_guide_step_5' },
      { key: 'kids_game_skat_guide_step_6' },
    ],
    sections: [
      {
        titleKey: 'kids_game_skat_guide_objective_title',
        bodyKey: 'kids_game_skat_guide_objective',
      },
      {
        titleKey: 'kids_game_skat_guide_deal_title',
        bodyKey: 'kids_game_skat_guide_deal',
      },
      {
        titleKey: 'kids_game_skat_guide_bidding_title',
        bodyKey: 'kids_game_skat_guide_bidding',
      },
      {
        titleKey: 'kids_game_skat_guide_contract_title',
        bodyKey: 'kids_game_skat_guide_contract',
      },
      {
        titleKey: 'kids_game_skat_guide_trumps_title',
        bodyKey: 'kids_game_skat_guide_trumps',
      },
      {
        titleKey: 'kids_game_skat_guide_plays_title',
        bodyKey: 'kids_game_skat_guide_plays',
      },
      {
        titleKey: 'kids_game_skat_guide_phases_title',
        bodyKey: 'kids_game_skat_guide_phases',
      },
      {
        titleKey: 'kids_game_skat_guide_scoring_title',
        bodyKey: 'kids_game_skat_guide_scoring',
        exampleKey: 'kids_game_skat_guide_example',
      },
    ],
  },
  romme: {
    titleKey: 'kids_game_romme_title',
    steps: [
      { key: 'kids_game_romme_guide_step_1' },
      { key: 'kids_game_romme_guide_step_2' },
      { key: 'kids_game_romme_guide_step_3' },
      { key: 'kids_game_romme_guide_step_4' },
      { key: 'kids_game_romme_guide_step_5' },
    ],
    sections: [
      {
        titleKey: 'kids_game_romme_guide_objective_title',
        bodyKey: 'kids_game_romme_guide_objective',
      },
      {
        titleKey: 'kids_game_romme_guide_deal_title',
        bodyKey: 'kids_game_romme_guide_deal',
      },
      {
        titleKey: 'kids_game_romme_guide_turns_title',
        bodyKey: 'kids_game_romme_guide_turns',
      },
      {
        titleKey: 'kids_game_romme_guide_melds_title',
        bodyKey: 'kids_game_romme_guide_melds',
      },
      {
        titleKey: 'kids_game_romme_guide_values_title',
        bodyKey: 'kids_game_romme_guide_values',
      },
      {
        titleKey: 'kids_game_romme_guide_going_out_title',
        bodyKey: 'kids_game_romme_guide_going_out',
        exampleKey: 'kids_game_romme_guide_example',
      },
    ],
  },
  doppelkopf: {
    titleKey: 'kids_game_doppelkopf_title',
    steps: [
      { key: 'kids_game_doppelkopf_guide_step_1' },
      { key: 'kids_game_doppelkopf_guide_step_2' },
      { key: 'kids_game_doppelkopf_guide_step_3' },
      { key: 'kids_game_doppelkopf_guide_step_4' },
      { key: 'kids_game_doppelkopf_guide_step_5' },
      { key: 'kids_game_doppelkopf_guide_step_6' },
    ],
    sections: [
      {
        titleKey: 'kids_game_doppelkopf_guide_objective_title',
        bodyKey: 'kids_game_doppelkopf_guide_objective',
      },
      {
        titleKey: 'kids_game_doppelkopf_guide_deal_title',
        bodyKey: 'kids_game_doppelkopf_guide_deal',
      },
      {
        titleKey: 'kids_game_doppelkopf_guide_parties_title',
        bodyKey: 'kids_game_doppelkopf_guide_parties',
      },
      {
        titleKey: 'kids_game_doppelkopf_guide_trumps_title',
        bodyKey: 'kids_game_doppelkopf_guide_trumps',
      },
      {
        titleKey: 'kids_game_doppelkopf_guide_plays_title',
        bodyKey: 'kids_game_doppelkopf_guide_plays',
      },
      {
        titleKey: 'kids_game_doppelkopf_guide_phases_title',
        bodyKey: 'kids_game_doppelkopf_guide_phases',
      },
      {
        titleKey: 'kids_game_doppelkopf_guide_scoring_title',
        bodyKey: 'kids_game_doppelkopf_guide_scoring',
        exampleKey: 'kids_game_doppelkopf_guide_example',
      },
    ],
  },
  maumau: {
    titleKey: 'kids_game_maumau_title',
    steps: [
      { key: 'kids_game_maumau_guide_step_1' },
      { key: 'kids_game_maumau_guide_step_2' },
      { key: 'kids_game_maumau_guide_step_3' },
      { key: 'kids_game_maumau_guide_step_4' },
      { key: 'kids_game_maumau_guide_step_5' },
    ],
    sections: [
      {
        titleKey: 'kids_game_maumau_guide_objective_title',
        bodyKey: 'kids_game_maumau_guide_objective',
      },
      {
        titleKey: 'kids_game_maumau_guide_deal_title',
        bodyKey: 'kids_game_maumau_guide_deal',
      },
      {
        titleKey: 'kids_game_maumau_guide_values_title',
        bodyKey: 'kids_game_maumau_guide_values',
      },
      {
        titleKey: 'kids_game_maumau_guide_plays_title',
        bodyKey: 'kids_game_maumau_guide_plays',
      },
      {
        titleKey: 'kids_game_maumau_guide_phases_title',
        bodyKey: 'kids_game_maumau_guide_phases',
      },
      {
        titleKey: 'kids_game_maumau_guide_scoring_title',
        bodyKey: 'kids_game_maumau_guide_scoring',
        exampleKey: 'kids_game_maumau_guide_example',
      },
    ],
  },
};
