import { useSyncExternalStore } from 'react';
import { usePrefs } from '../hooks/usePrefs.js';
import { generatedBackImage, isGeneratedBack } from '../generatedBacks.js';
import { seedBackMask } from '../seedBack.js';
import { getSnapshot, subscribe } from '../store.js';
import './CardBack.scss';

const getSeed = () => getSnapshot().session.state.seed;

// The face-down side of a card, in the deck the player chose. Fills its parent.
const CardBack = () => {
  const { back } = usePrefs();
  const seed = useSyncExternalStore(subscribe, getSeed);
  let style;
  if (back === 'seed') style = { '--seed-mask': seedBackMask(seed) };
  else if (isGeneratedBack(back)) style = { '--back-image': generatedBackImage(back, seed) };

  return (
    <span className={`card-back card-back--${back}`} data-back={back} style={style} aria-hidden="true">
      <span className="card-back__pattern" />
    </span>
  );
};

export default CardBack;
