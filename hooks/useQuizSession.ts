import { useCallback, useRef, useState } from 'react';

import { reduce } from '@/services/quizSession';
import type {
  QuizSession,
  SessionEvent,
  SessionTransition,
} from '@/services/quizSession';

export type QuizSessionControls = {
  session: QuizSession | null;
  dispatch: (event: SessionEvent) => SessionTransition;
  reset: () => void;
};

/**
 * Binds the session reducer to a screen. The only React in the path, and it
 * holds no rule of its own: what happens to a round is decided in
 * `services/quizSession.ts`.
 */
export function useQuizSession(): QuizSessionControls {
  const [session, setSession] = useState<QuizSession | null>(null);
  const current = useRef<QuizSession | null>(null);
  current.current = session;

  // The ref is written on dispatch, not only on render, because the answer
  // handler dispatches `answer` and then `advance` in one go and the second
  // event has to see the first. It is also what an old render's caller reaches:
  // `components/Question.tsx:694-714` calls back 1400 ms later, and the reducer
  // must see the session as it is now, not the one that closure captured.
  //
  // Stable on purpose: the timed round's one-second interval is built with this
  // as a dependency, and a fresh identity per render would tear the interval
  // down and rebuild it, which can postpone its tick indefinitely.
  const dispatch = useCallback((event: SessionEvent): SessionTransition => {
    const transition = reduce(current.current, event);
    current.current = transition.session;
    setSession(transition.session);
    return transition;
  }, []);

  const reset = useCallback(() => {
    current.current = null;
    setSession(null);
  }, []);

  return { session, dispatch, reset };
}
