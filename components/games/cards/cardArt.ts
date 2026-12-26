/**
 * The 56 bundled RevK CC0 SVGs (52 faces, two jokers, two backs) behind one
 * record keyed by the deck ids `services/games/cardDeck.ts` deals.
 *
 * A plain map of imports, with no JSX at module scope: under jest `jest-expo`
 * replaces an `.svg` import with a stub rather than a component (research R6),
 * so a module a test imports may only read the keys. The components that turn
 * these imports into elements are `CardFace` and `CardBack`.
 */
import type { FC } from 'react';
import type { SvgProps } from 'react-native-svg';

import type { CardBackId, CardFace } from '@/services/games/cardDeck';

import AS from './art/as.svg';
import KS from './art/ks.svg';
import QS from './art/qs.svg';
import JS from './art/js.svg';
import TenS from './art/10s.svg';
import NineS from './art/9s.svg';
import EightS from './art/8s.svg';
import SevenS from './art/7s.svg';
import SixS from './art/6s.svg';
import FiveS from './art/5s.svg';
import FourS from './art/4s.svg';
import ThreeS from './art/3s.svg';
import TwoS from './art/2s.svg';
import AH from './art/ah.svg';
import KH from './art/kh.svg';
import QH from './art/qh.svg';
import JH from './art/jh.svg';
import TenH from './art/10h.svg';
import NineH from './art/9h.svg';
import EightH from './art/8h.svg';
import SevenH from './art/7h.svg';
import SixH from './art/6h.svg';
import FiveH from './art/5h.svg';
import FourH from './art/4h.svg';
import ThreeH from './art/3h.svg';
import TwoH from './art/2h.svg';
import AC from './art/ac.svg';
import KC from './art/kc.svg';
import QC from './art/qc.svg';
import JC from './art/jc.svg';
import TenC from './art/10c.svg';
import NineC from './art/9c.svg';
import EightC from './art/8c.svg';
import SevenC from './art/7c.svg';
import SixC from './art/6c.svg';
import FiveC from './art/5c.svg';
import FourC from './art/4c.svg';
import ThreeC from './art/3c.svg';
import TwoC from './art/2c.svg';
import AD from './art/ad.svg';
import KD from './art/kd.svg';
import QD from './art/qd.svg';
import JD from './art/jd.svg';
import TenD from './art/10d.svg';
import NineD from './art/9d.svg';
import EightD from './art/8d.svg';
import SevenD from './art/7d.svg';
import SixD from './art/6d.svg';
import FiveD from './art/5d.svg';
import FourD from './art/4d.svg';
import ThreeD from './art/3d.svg';
import TwoD from './art/2d.svg';
import OneJ from './art/1j.svg';
import TwoJ from './art/2j.svg';
import OneB from './art/1b.svg';
import TwoB from './art/2b.svg';

export const CARD_ART: Record<CardFace | CardBackId, FC<SvgProps>> = {
  AS: AS,
  KS: KS,
  QS: QS,
  JS: JS,
  '10S': TenS,
  '9S': NineS,
  '8S': EightS,
  '7S': SevenS,
  '6S': SixS,
  '5S': FiveS,
  '4S': FourS,
  '3S': ThreeS,
  '2S': TwoS,
  AH: AH,
  KH: KH,
  QH: QH,
  JH: JH,
  '10H': TenH,
  '9H': NineH,
  '8H': EightH,
  '7H': SevenH,
  '6H': SixH,
  '5H': FiveH,
  '4H': FourH,
  '3H': ThreeH,
  '2H': TwoH,
  AC: AC,
  KC: KC,
  QC: QC,
  JC: JC,
  '10C': TenC,
  '9C': NineC,
  '8C': EightC,
  '7C': SevenC,
  '6C': SixC,
  '5C': FiveC,
  '4C': FourC,
  '3C': ThreeC,
  '2C': TwoC,
  AD: AD,
  KD: KD,
  QD: QD,
  JD: JD,
  '10D': TenD,
  '9D': NineD,
  '8D': EightD,
  '7D': SevenD,
  '6D': SixD,
  '5D': FiveD,
  '4D': FourD,
  '3D': ThreeD,
  '2D': TwoD,
  '1J': OneJ,
  '2J': TwoJ,
  '1B': OneB,
  '2B': TwoB,
};
