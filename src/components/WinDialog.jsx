import { useEffect, useRef } from 'react';
import './WinDialog.scss';

const WinDialog = ({ moves, time, onNewGame }) => {
  const button = useRef(null);
  useEffect(() => {
    button.current?.focus();
  }, []);

  return (
    <div className="win-dialog">
      <div
        className="win-dialog__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="win-dialog-title"
        aria-describedby="win-dialog-text"
      >
        <h2 className="win-dialog__title" id="win-dialog-title">Congratulations!</h2>
        <p className="win-dialog__text" id="win-dialog-text">
          You won in {moves} moves and {time}.
        </p>
        <button ref={button} type="button" className="win-dialog__button" onClick={onNewGame}>
          New Game
        </button>
      </div>
    </div>
  );
};

export default WinDialog;
