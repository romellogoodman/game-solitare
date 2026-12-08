import { SUIT_SYMBOLS, cardColor, cardName, rankLabel } from '../engine/index.js';
import { usePrefs } from '../hooks/usePrefs.js';
import { suitGlyph } from '../prefs.js';
import CardBack from './CardBack';
import './Card.scss';

const cx = (...names) => names.filter(Boolean).join(' ');

const Card = ({
  card,
  tabbable = false,
  dragging = false,
  hinted = false,
  onActivate,
  onDragStart,
  onDragEnd,
}) => {
  const { theme } = usePrefs();

  if (!card.faceUp) {
    return (
      <div className="card card--face-down" role="img" aria-label="face-down card">
        <CardBack />
      </div>
    );
  }

  const symbol = suitGlyph(theme, card.suit, SUIT_SYMBOLS);
  const rank = rankLabel(card.rank);
  const activatable = Boolean(onActivate);
  const draggable = Boolean(onDragStart);

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onActivate();
    }
  };

  return (
    <div
      className={cx(
        'card',
        `card--${cardColor(card)}`,
        (activatable || draggable) && 'card--interactive',
        dragging && 'card--dragging',
        hinted && 'card--hint'
      )}
      data-card={card.id}
      role={activatable ? 'button' : 'img'}
      aria-label={cardName(card)}
      tabIndex={activatable ? (tabbable ? 0 : -1) : undefined}
      draggable={draggable}
      onClick={activatable ? onActivate : undefined}
      onKeyDown={activatable ? handleKeyDown : undefined}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <span className="card__corner" aria-hidden="true">
        <span className="card__rank">{rank}</span>
        <span className="card__suit">{symbol}</span>
      </span>
      <span className="card__suit card__suit--center" aria-hidden="true">{symbol}</span>
      <span className="card__corner card__corner--bottom" aria-hidden="true">
        <span className="card__rank">{rank}</span>
        <span className="card__suit">{symbol}</span>
      </span>
    </div>
  );
};

export default Card;
