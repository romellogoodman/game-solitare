import { useState } from 'react';
import { SUITS, SUIT_SYMBOLS, bestMoveFrom, isLegal } from '../engine/index.js';
import { FOUNDATION_REFS, TABLEAU_REFS, foundationRefFor, getPile } from '../piles.js';
import { usePrefs } from '../hooks/usePrefs.js';
import { suitGlyph } from '../prefs.js';
import Card from './Card';
import Pile, { PileItem, PilePlaceholder } from './Pile';
import Stock from './Stock';
import './GameBoard.scss';

const DROP_TARGETS = [...TABLEAU_REFS, ...FOUNDATION_REFS];
const SUIT_LABELS = ['Spades', 'Hearts', 'Diamonds', 'Clubs'];

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const GameBoard = ({ game }) => {
  const { state, legal, hint } = game;
  const { theme } = usePrefs();
  const [drag, setDrag] = useState(null); // { from, count, ids: Set, targets: Set }

  // Piles/runs that have at least one legal move: only these are tab stops.
  const movable = new Set(legal.filter((m) => m.type === 'move').map((m) => `${m.from}:${m.count}`));

  // What the current hint highlights.
  const hintIds = new Set();
  let hintTarget = null;
  let hintStock = false;
  if (hint?.type === 'draw') {
    hintStock = true;
  } else if (hint?.type === 'move') {
    const source = getPile(state, hint.from);
    const run = source.slice(source.length - hint.count);
    run.forEach((card) => hintIds.add(card.id));
    hintTarget = hint.to === 'f' ? foundationRefFor(run[0]) : hint.to;
  }

  const activate = (from, count) => {
    const command = bestMoveFrom(state, from, count);
    if (command) game.play(command);
    else game.announce('No move available for that card.');
  };

  const startDrag = (event, from, count) => {
    const pile = getPile(state, from);
    const ids = new Set(pile.slice(pile.length - count).map((card) => card.id));
    const targets = new Set(
      DROP_TARGETS.filter((to) => to !== from && isLegal(state, { type: 'move', from, to, count }))
    );
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', `${from} ${count}`);
    setDrag({ from, count, ids, targets });
  };

  const endDrag = () => setDrag(null);

  const dropOn = (to) => {
    if (!drag) return;
    const { from, count } = drag;
    setDrag(null);
    game.play({ type: 'move', from, to, count });
  };

  const droppable = (ref) => Boolean(drag?.targets.has(ref));
  const isDragging = (card) => Boolean(drag?.ids.has(card.id));

  const fanSize = state.drawCount === 3 ? 3 : 1;
  const wasteTop = state.waste.slice(-fanSize);

  return (
    <main className="game-board" aria-label="Solitaire board">
      <div className="game-board__row">
        <Pile pileRef="stock" kind="stock" label={`Stock, ${plural(state.stock.length, 'card')}`}>
          <Stock
            stockCount={state.stock.length}
            wasteCount={state.waste.length}
            hinted={hintStock}
            onDraw={() => game.play({ type: 'draw' })}
          />
        </Pile>

        <Pile pileRef="w" kind="waste" label={`Waste, ${plural(state.waste.length, 'card')}`}>
          <PilePlaceholder />
          {wasteTop.map((card, index) => {
            const isTop = index === wasteTop.length - 1;
            return (
              <PileItem key={card.id} style={{ '--i': index }}>
                <Card
                  card={card}
                  tabbable={isTop && movable.has('w:1')}
                  hinted={hintIds.has(card.id)}
                  dragging={isDragging(card)}
                  onActivate={isTop ? () => activate('w', 1) : undefined}
                  onDragStart={isTop ? (event) => startDrag(event, 'w', 1) : undefined}
                  onDragEnd={isTop ? endDrag : undefined}
                />
              </PileItem>
            );
          })}
        </Pile>

        <span className="game-board__spacer" aria-hidden="true" />

        {FOUNDATION_REFS.map((ref, index) => {
          const pile = state.foundations[index];
          const top = pile[pile.length - 1];
          return (
            <Pile
              key={ref}
              pileRef={ref}
              kind="foundation"
              label={`${SUIT_LABELS[index]} foundation, ${plural(pile.length, 'card')}`}
              droppable={droppable(ref)}
              hintTarget={hintTarget === ref}
              onDropHere={dropOn}
            >
              <PilePlaceholder>{suitGlyph(theme, SUITS[index], SUIT_SYMBOLS)}</PilePlaceholder>
              {top && (
                <PileItem>
                  <Card
                    card={top}
                    hinted={hintIds.has(top.id)}
                    dragging={isDragging(top)}
                    onDragStart={(event) => startDrag(event, ref, 1)}
                    onDragEnd={endDrag}
                  />
                </PileItem>
              )}
            </Pile>
          );
        })}
      </div>

      <div className="game-board__row game-board__row--tableau">
        {TABLEAU_REFS.map((ref, columnIndex) => {
          const column = state.tableau[columnIndex];
          let down = 0;
          let up = 0;
          const items = column.map((card, index) => {
            const style = { '--down': down, '--up': up };
            if (card.faceUp) up += 1;
            else down += 1;
            const count = column.length - index;
            const playable = card.faceUp;
            return (
              <PileItem key={card.id} style={style}>
                <Card
                  card={card}
                  tabbable={movable.has(`${ref}:${count}`)}
                  hinted={hintIds.has(card.id)}
                  dragging={isDragging(card)}
                  onActivate={playable ? () => activate(ref, count) : undefined}
                  onDragStart={playable ? (event) => startDrag(event, ref, count) : undefined}
                  onDragEnd={playable ? endDrag : undefined}
                />
              </PileItem>
            );
          });
          // Last card's preceding counts size the column.
          const lastOffsets = column.length
            ? { '--down': column[column.length - 1].faceUp ? down : down - 1, '--up': column[column.length - 1].faceUp ? up - 1 : up }
            : {};
          return (
            <Pile
              key={ref}
              pileRef={ref}
              kind="tableau"
              label={`Column ${columnIndex + 1}, ${plural(column.length, 'card')}`}
              droppable={droppable(ref)}
              hintTarget={hintTarget === ref}
              style={lastOffsets}
              onDropHere={dropOn}
            >
              <PilePlaceholder />
              {items}
            </Pile>
          );
        })}
      </div>
    </main>
  );
};

export default GameBoard;
