import { formatTime } from '../formatTime.js';
import Options from './Options';
import './Toolbar.scss';

const Toolbar = ({ game, elapsed }) => {
  const { state, session, canAuto } = game;
  const playing = state.status !== 'won';
  const untouched = session.log.length === 0;

  return (
    <header className="toolbar">
      <h1 className="visually-hidden">Solitaire</h1>

      <div className="toolbar__group">
        <button type="button" className="toolbar__button" title="New game (N)" onClick={() => game.newGame({})}>
          New game
        </button>
        <button type="button" className="toolbar__button" title="Restart this deal" disabled={untouched} onClick={game.restart}>
          Restart
        </button>
        <button type="button" className="toolbar__button" title="Undo (U or Ctrl/Cmd+Z)" disabled={untouched} onClick={game.undo}>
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

      <div className="toolbar__group toolbar__group--stats">
        <span className="toolbar__stat">Moves <span className="toolbar__value">{state.moves}</span></span>
        <span className="toolbar__stat">Time <span className="toolbar__value">{formatTime(elapsed)}</span></span>
        <Options
          drawCount={state.drawCount}
          seed={state.seed}
          onDrawCount={(drawCount) => game.newGame({ drawCount })}
          onSeed={(seed) => game.newGame({ seed })}
        />
      </div>
    </header>
  );
};

export default Toolbar;
