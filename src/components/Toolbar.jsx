import { useEffect, useRef, useState } from 'react';
import { formatTime } from '../formatTime.js';
import './Toolbar.scss';

const cx = (...names) => names.filter(Boolean).join(' ');

const SeedField = ({ seed, onSubmit }) => {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const input = useRef(null);

  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  const parsed = /^\d+$/.test(value.trim()) ? Number(value.trim()) : null;
  const valid = parsed !== null && parsed <= 4294967295;

  const submit = (event) => {
    event.preventDefault();
    if (!valid) return;
    setEditing(false);
    onSubmit(parsed);
  };

  if (!editing) {
    return (
      <button
        type="button"
        className="toolbar__seed"
        title="Click to copy or enter a seed and play that exact deal"
        onClick={() => {
          setValue(String(seed));
          setEditing(true);
        }}
      >
        Seed <span className="toolbar__value">{seed}</span>
      </button>
    );
  }

  return (
    <form className="toolbar__seed-form" onSubmit={submit}>
      <label className="toolbar__label" htmlFor="seed-input">Seed</label>
      <input
        ref={input}
        id="seed-input"
        className="toolbar__input"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        aria-invalid={!valid}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => setEditing(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setEditing(false);
        }}
      />
      <button type="submit" className="toolbar__button toolbar__button--small" disabled={!valid} onMouseDown={(e) => e.preventDefault()}>
        Play
      </button>
    </form>
  );
};

const Toolbar = ({ game, elapsed }) => {
  const { state, session, canAuto } = game;
  const won = state.status === 'won';
  const playing = !won;

  return (
    <div className="toolbar">
      <h1 className="toolbar__title">Solitaire</h1>

      <div className="toolbar__group">
        <button type="button" className="toolbar__button toolbar__button--primary" title="New game (N)" onClick={() => game.newGame({})}>
          New Game
        </button>
        <button type="button" className="toolbar__button" title="Restart this deal" disabled={session.log.length === 0} onClick={game.restart}>
          Restart
        </button>
        <button type="button" className="toolbar__button" title="Undo (U or Ctrl/Cmd+Z)" disabled={session.log.length === 0} onClick={game.undo}>
          Undo
        </button>
        <button type="button" className="toolbar__button" title="Hint (H)" disabled={!playing} onClick={game.showHint}>
          Hint
        </button>
        {canAuto && playing && (
          <button type="button" className="toolbar__button toolbar__button--accent" title="Send every card to the foundations" onClick={game.autoFinish}>
            Auto-finish
          </button>
        )}
      </div>

      <div className="toolbar__group" role="group" aria-label="Cards drawn per turn">
        {[1, 3].map((n) => (
          <button
            key={n}
            type="button"
            className={cx('toolbar__button', state.drawCount === n && 'toolbar__button--active')}
            aria-pressed={state.drawCount === n}
            title={`Start a new game drawing ${n}`}
            onClick={() => state.drawCount !== n && game.newGame({ drawCount: n })}
          >
            Draw {n}
          </button>
        ))}
      </div>

      <div className="toolbar__group toolbar__group--stats">
        <span className="toolbar__stat">Moves <span className="toolbar__value">{state.moves}</span></span>
        <span className="toolbar__stat">Time <span className="toolbar__value">{formatTime(elapsed)}</span></span>
        <SeedField seed={state.seed} onSubmit={(seed) => game.newGame({ seed })} />
      </div>
    </div>
  );
};

export default Toolbar;
