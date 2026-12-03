import React from 'react';
import { useTranslation } from 'react-i18next';

import { GamesScreenShell } from '@/components/games/GamesScreenShell';

/** Slice 1 shell: the title and the way back. The board arrives with Memory. */
export default function MemoryScreen() {
  const { t } = useTranslation();

  return <GamesScreenShell title={t('kids_game_memory_title')} />;
}
