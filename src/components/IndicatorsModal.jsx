import { useEffect, useMemo, useRef, useState } from 'react';
import { FiSearch, FiX, FiCheck, FiActivity, FiRotateCcw } from 'react-icons/fi';

export const INDICATOR_CATALOG = [
  { id: 'ema9', name: 'EMA 9', full: 'Exponential Moving Average (9)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'ema', name: 'EMA 20', full: 'Exponential Moving Average (20)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'sma', name: 'SMA 50', full: 'Simple Moving Average (50)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'sma200', name: 'SMA 200', full: 'Simple Moving Average (200)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'vwap', name: 'VWAP', full: 'Volume Weighted Average Price', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'st', name: 'Supertrend', full: 'Supertrend (10, 3)', cat: 'Trend & Volatility', tag: 'Overlay' },
  { id: 'bb', name: 'BB (20,2)', full: 'Bollinger Bands (20, 2)', cat: 'Trend & Volatility', tag: 'Overlay' },
  { id: 'atr', name: 'ATR (14)', full: 'Average True Range (14)', cat: 'Trend & Volatility', tag: 'Pane' },
  { id: 'rsi', name: 'RSI (14)', full: 'Relative Strength Index (14)', cat: 'Oscillators', tag: 'Pane' },
  { id: 'macd', name: 'MACD (12,26,9)', full: 'Moving Average Convergence Divergence', cat: 'Oscillators', tag: 'Pane' },
  { id: 'stoch', name: 'Stoch (14,3)', full: 'Stochastic Oscillator (%K, %D)', cat: 'Oscillators', tag: 'Pane' },
  { id: 'vol', name: 'Volume', full: 'Volume Histogram Overlay', cat: 'Volume', tag: 'Histogram' },
];

const CATEGORIES = ['All', 'Moving Averages', 'Oscillators', 'Trend & Volatility', 'Volume'];

export default function IndicatorsModal({ open, onClose, ind, onToggle, onReset }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setDragPos({ x: 0, y: 0 });
      return;
    }
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const startHeaderDrag = (e) => {
    if (e.target.closest('button')) return;
    const startX = e.clientX - dragPos.x;
    const startY = e.clientY - dragPos.y;
    const onMove = (ev) => {
      const maxDx = Math.max(80, window.innerWidth * 0.42);
      const maxDy = Math.max(60, window.innerHeight * 0.36);
      setDragPos({
        x: Math.max(-maxDx, Math.min(maxDx, ev.clientX - startX)),
        y: Math.max(-maxDy, Math.min(maxDy, ev.clientY - startY)),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INDICATOR_CATALOG.filter((item) => {
      if (cat !== 'All' && item.cat !== cat) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q)
        || item.full.toLowerCase().includes(q)
        || item.cat.toLowerCase().includes(q);
    });
  }, [query, cat]);

  if (!open) return null;

  const activeCount = INDICATOR_CATALOG.filter((it) => ind[it.id]).length;

  return (
    <div className="tv-ind-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Indicators, Metrics & Strategies">
      <div
        className="tv-ind-modal"
        style={{ transform: `translate(${dragPos.x}px, ${dragPos.y}px)` }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Draggable Header */}
        <div className="tv-ind-hd" onPointerDown={startHeaderDrag} title="Drag to move Indicators window">
          <div className="tv-ind-title">
            <FiActivity size={16} />
            <span>Indicators, Metrics &amp; Strategies</span>
            <span className="tv-ind-badge">{activeCount} Active</span>
          </div>
          <button type="button" className="tv-ind-close" onClick={onClose} aria-label="Close Indicators">
            <FiX size={16} />
          </button>
        </div>

        {/* Search Input */}
        <div className="tv-ind-search-wrap">
          <FiSearch size={14} className="mut" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search indicators (e.g. RSI, MACD, Bollinger, ATR, Stochastic)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search Indicators"
          />
          {query && (
            <button type="button" className="wd-icon-xs" onClick={() => setQuery('')} aria-label="Clear filter">
              <FiX size={13} />
            </button>
          )}
        </div>

        {/* Split Body: Left Categories + Right Technicals List */}
        <div className="tv-ind-body">
          <nav className="tv-ind-cats" aria-label="Indicator Categories">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                className={'tv-ind-cat ' + (cat === c ? 'active' : '')}
                onClick={() => setCat(c)}
              >
                {c}
              </button>
            ))}
          </nav>

          <div className="tv-ind-list">
            {filtered.map((item) => {
              const active = !!ind[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  className={'tv-ind-row ' + (active ? 'active' : '')}
                  onClick={() => onToggle(item.id)}
                >
                  <div className="tv-ind-row-main">
                    <span className="tv-ind-row-name">{item.full}</span>
                    <span className="tv-ind-row-meta">{item.cat} &middot; {item.tag}</span>
                  </div>
                  <span className={'tv-ind-status ' + (active ? 'on' : '')}>
                    {active ? <><FiCheck size={12} /> Active</> : '+ Add'}
                  </span>
                </button>
              );
            })}
            {!filtered.length && (
              <div className="tv-ind-empty">No matching indicators found for &ldquo;{query}&rdquo;.</div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="tv-ind-ft">
          <button type="button" className="to-btn-outline sm" onClick={onReset}>
            <FiRotateCcw size={12} /> Clean Chart (Volume Only)
          </button>
          <button type="button" className="to-btn-primary sm" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
