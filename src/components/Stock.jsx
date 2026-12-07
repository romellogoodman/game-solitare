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
        <span className="stock__recycle" aria-hidden="true">↻</span>
      ) : (
        <span className="stock__back" aria-hidden="true" />
      )}
    </button>
  );
};

export default Stock;
