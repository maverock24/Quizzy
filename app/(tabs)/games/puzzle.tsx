import React from 'react';
import { useTranslation } from 'react-i18next';

import { GamesScreenShell } from '@/components/games/GamesScreenShell';

/** Slice 1 shell: the title and the way back. The puzzle arrives later. */
export default function PuzzleScreen() {
  const { t } = useTranslation();

  return <GamesScreenShell title={t('kids_game_puzzle_title')} />;
}
