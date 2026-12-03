import React from 'react';
import { useTranslation } from 'react-i18next';

import { GamesScreenShell } from '@/components/games/GamesScreenShell';

/** Slice 1 shell: the title and the way back. The board arrives later. */
export default function BoardScreen() {
  const { t } = useTranslation();

  return <GamesScreenShell title={t('kids_game_board_title')} />;
}
