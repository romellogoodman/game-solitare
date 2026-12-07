import './Pile.scss';

const cx = (...names) => names.filter(Boolean).join(' ');

// A pile is a labelled drop zone. Items are absolutely placed by CSS custom
// properties (--down, --up, --i) supplied by the caller through <Pile.Item>.
const Pile = ({
  pileRef,
  kind,
  label,
  droppable = false,
  hintTarget = false,
  style,
  onDropHere,
  children,
}) => {
  const handleDragOver = (event) => {
    if (!droppable) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (event) => {
    if (!droppable) return;
    event.preventDefault();
    onDropHere(pileRef);
  };

  return (
    <div
      className={cx(
        'pile',
        `pile--${kind}`,
        droppable && 'pile--droppable',
        hintTarget && 'pile--hint'
      )}
      data-pile={pileRef}
      role="group"
      aria-label={label}
      style={style}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {children}
    </div>
  );
};

export const PileItem = ({ style, children }) => (
  <div className="pile__item" style={style}>
    {children}
  </div>
);

export const PilePlaceholder = ({ children }) => (
  <div className="pile__placeholder" aria-hidden="true">
    {children}
  </div>
);

export default Pile;
