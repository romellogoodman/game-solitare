import CardBack from './CardBack';
import './Stock.scss';

const cx = (...names) => names.filter(Boolean).join(' ');

const Stock = ({ stockCount, wasteCount, hinted, onDraw }) => {
  const empty = stockCount === 0;
  const disabled = empty && wasteCount === 0;
  const label = disabled
    ? 'Stock, empty'
    : empty
      ? `Recycle waste back into the stock, ${wasteCount} cards`
      : `Draw from the stock, ${stockCount} cards`;

  return (
    <button
      type="button"
      className={cx(
        'stock',
        empty && 'stock--empty',
        disabled && 'stock--disabled',
        hinted && 'stock--hint'
      )}
      aria-label={label}
      title="Draw (D or Space)"
      disabled={disabled}
      onClick={onDraw}
    >
      {empty ? (
        <svg className="stock__recycle" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      ) : (
        <CardBack />
      )}
    </button>
  );
};

export default Stock;
