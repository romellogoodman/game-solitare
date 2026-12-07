import GameBoard from './components/GameBoard';
import Toolbar from './components/Toolbar';
import WinDialog from './components/WinDialog';
import { useElapsed } from './hooks/useElapsed';
import { useGame } from './hooks/useGame';
import { useShortcuts } from './hooks/useShortcuts';
import { formatTime } from './formatTime';
import './App.scss';

function App() {
  const game = useGame();
  const elapsed = useElapsed(game.timer);
  const won = game.state.status === 'won';

  useShortcuts({
    won,
    draw: () => game.play({ type: 'draw' }),
    undo: game.undo,
    hint: game.showHint,
    newGame: () => game.newGame({}),
  });

  return (
    <div className="app">
      {/* Inert once won: only the dialog's New Game works. */}
      <div className="app__content" inert={won}>
        <Toolbar game={game} elapsed={elapsed} />
        <GameBoard game={game} />
      </div>
      <p className="visually-hidden" role="status" aria-live="polite">
        {game.announcement}
      </p>
      {won && (
        <WinDialog
          moves={game.state.moves}
          time={formatTime(elapsed)}
          onNewGame={() => game.newGame({})}
        />
      )}
    </div>
  );
}

export default App;
