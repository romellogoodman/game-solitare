import { useEffect, useRef, useState } from 'react';
import { usePrefs } from '../hooks/usePrefs.js';
import { BACKS, THEMES, setBack, setTheme } from '../prefs.js';
import './Options.scss';

const cx = (...names) => names.filter(Boolean).join(' ');
const PANEL_ID = 'options-panel';

// Settings that are not part of playing a deal: draw count, theme, deck and seed.
// A native popover, so Escape and a click outside close it.
const MAX_SEED = 4294967295;

// The deal's number: shown so it can be copied, editable to replay a deal.
const SeedRow = ({ seed, onSeed, onDone }) => {
  const [value, setValue] = useState(String(seed));
  useEffect(() => setValue(String(seed)), [seed]);

  const text = value.trim();
  const valid = /^\d+$/.test(text) && Number(text) <= MAX_SEED;

  const submit = (event) => {
    event.preventDefault();
    if (!valid) return;
    onSeed(Number(text));
    onDone();
  };

  return (
    <form className="options__row" onSubmit={submit}>
      <label className="options__label" htmlFor="seed-input">Seed</label>
      <span className="options__choices">
        <input
          id="seed-input"
          className="options__input"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          aria-invalid={!valid}
          onChange={(event) => setValue(event.target.value)}
        />
        <button type="submit" className="options__choice" disabled={!valid || Number(text) === seed}>
          Play
        </button>
      </span>
    </form>
  );
};

const Options = ({ drawCount, seed, onDrawCount, onSeed }) => {
  const { theme, back } = usePrefs();
  const panel = useRef(null);

  return (
    <>
      <button type="button" className="toolbar__button" popoverTarget={PANEL_ID}>
        Options
      </button>
      <div ref={panel} id={PANEL_ID} className="options" popover="auto">
        <div className="options__row" role="group" aria-label="Cards drawn per turn">
          <span className="options__label">Draw</span>
          <span className="options__choices">
            {[1, 3].map((n) => (
              <button
                key={n}
                type="button"
                className={cx('options__choice', drawCount === n && 'options__choice--active')}
                aria-pressed={drawCount === n}
                onClick={() => drawCount !== n && onDrawCount(n)}
              >
                {n} {n === 1 ? 'card' : 'cards'}
              </button>
            ))}
          </span>
        </div>
        <p className="options__note">Changing the draw starts a new game.</p>
        <label className="options__row">
          <span className="options__label">Theme</span>
          <select className="options__select" value={theme} onChange={(event) => setTheme(event.target.value)}>
            {THEMES.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </label>
        <label className="options__row">
          <span className="options__label">Deck</span>
          <select className="options__select" value={back} onChange={(event) => setBack(event.target.value)}>
            <optgroup label="Always the same">
              {BACKS.filter((item) => !item.seeded).map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </optgroup>
            <optgroup label="New with every deal">
              {BACKS.filter((item) => item.seeded).map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </optgroup>
          </select>
        </label>
        <SeedRow seed={seed} onSeed={onSeed} onDone={() => panel.current?.hidePopover()} />
        <p className="options__note">The same seed always deals the same game.</p>
      </div>
    </>
  );
};

export default Options;
