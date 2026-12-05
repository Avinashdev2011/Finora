import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FiSearch, FiX, FiCheck, FiActivity, FiRotateCcw, FiTrash2, FiPlus,
  FiCheckSquare, FiSquare, FiSliders, FiCode
} from 'react-icons/fi';
import { TV_EXTRA_STUDIES } from '../lib/tvStudies.js';

export const CORE_INDICATOR_CATALOG = [
  // Moving Averages (Overlays)
  { id: 'ema9', name: 'EMA 9', full: 'Exponential Moving Average (9)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'ema', name: 'EMA 20', full: 'Exponential Moving Average (20)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'ema50', name: 'EMA 50', full: 'Exponential Moving Average (50)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'ema200', name: 'EMA 200', full: 'Exponential Moving Average (200)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'sma', name: 'SMA 50', full: 'Simple Moving Average (50)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'sma200', name: 'SMA 200', full: 'Simple Moving Average (200)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'wma20', name: 'WMA 20', full: 'Weighted Moving Average (20)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'hma', name: 'HMA 21', full: 'Hull Moving Average (21)', cat: 'Moving Averages', tag: 'Overlay' },
  { id: 'vwap', name: 'VWAP', full: 'Volume Weighted Average Price', cat: 'Moving Averages', tag: 'Overlay' },

  // Trend & Volatility (Overlays & Panes)
  { id: 'st', name: 'Supertrend', full: 'Supertrend (10, 3)', cat: 'Trend & Volatility', tag: 'Overlay' },
  { id: 'bb', name: 'BB (20,2)', full: 'Bollinger Bands (20, 2)', cat: 'Trend & Volatility', tag: 'Overlay' },
  { id: 'kc', name: 'KC (20,2)', full: 'Keltner Channels (20, 2)', cat: 'Trend & Volatility', tag: 'Overlay' },
  { id: 'dc', name: 'DC (20)', full: 'Donchian Channels (20)', cat: 'Trend & Volatility', tag: 'Overlay' },
  { id: 'psar', name: 'PSAR', full: 'Parabolic SAR (0.02, 0.2)', cat: 'Trend & Volatility', tag: 'Overlay' },
  { id: 'ichimoku', name: 'Ichimoku', full: 'Ichimoku Cloud (9, 26, 52)', cat: 'Trend & Volatility', tag: 'Overlay' },
  { id: 'pivots', name: 'Pivots', full: 'Pivot Points Standard (PP / R1 / S1)', cat: 'Trend & Volatility', tag: 'Overlay' },
  { id: 'long_short_tool', name: 'Long/Short Pos', full: 'FXSSI Long / Short Position Tool (R:R & Risk)', cat: 'Trend & Volatility', tag: 'Overlay' },
  { id: 'atr', name: 'ATR (14)', full: 'Average True Range (14)', cat: 'Trend & Volatility', tag: 'Pane' },
  { id: 'adx', name: 'ADX (14)', full: 'Average Directional Index / DMI (14)', cat: 'Trend & Volatility', tag: 'Pane' },

  // Oscillators & Momentum (Panes)
  { id: 'rsi', name: 'RSI (14)', full: 'Relative Strength Index (14)', cat: 'Oscillators', tag: 'Pane' },
  { id: 'macd', name: 'MACD (12,26,9)', full: 'Moving Average Convergence Divergence', cat: 'Oscillators', tag: 'Pane' },
  { id: 'stoch', name: 'Stoch (14,3)', full: 'Stochastic Oscillator (%K, %D)', cat: 'Oscillators', tag: 'Pane' },
  { id: 'cci', name: 'CCI (20)', full: 'Commodity Channel Index (20)', cat: 'Oscillators', tag: 'Pane' },
  { id: 'willr', name: 'Will %R (14)', full: 'Williams %R (14)', cat: 'Oscillators', tag: 'Pane' },
  { id: 'mfi', name: 'MFI (14)', full: 'Money Flow Index (14)', cat: 'Oscillators', tag: 'Pane' },
  { id: 'roc', name: 'ROC (12)', full: 'Rate of Change (12)', cat: 'Oscillators', tag: 'Pane' },
  { id: 'mom', name: 'MOM (10)', full: 'Momentum Indicator (10)', cat: 'Oscillators', tag: 'Pane' },

  // Volume
  { id: 'vol', name: 'Volume', full: 'Volume Histogram Overlay', cat: 'Volume', tag: 'Histogram' },
  { id: 'obv', name: 'OBV', full: 'On-Balance Volume (OBV)', cat: 'Volume', tag: 'Pane' },
];

export const INDICATOR_CATALOG = [
  ...CORE_INDICATOR_CATALOG,
  ...TV_EXTRA_STUDIES.map((s) => ({
    id: s.id,
    name: s.name,
    full: s.full,
    cat: s.cat,
    tag: s.tag,
  })),
];

export const PANE_INDICATOR_IDS = INDICATOR_CATALOG
  .filter((it) => it.tag === 'Pane')
  .map((it) => it.id);

const CATEGORIES = ['All', 'Active Only', 'My Custom', 'Moving Averages', 'Oscillators', 'Trend & Volatility', 'Volume'];

export default function IndicatorsModal({
  open,
  onClose,
  ind,
  onToggle,
  onBatchSet = null,
  onReset,
  customIndicators = [],
  onCreateCustom = null,
  onEditCustom = null,
  onDeleteCustom = null,
  onOpenSettings = null,
}) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
  const inputRef = useRef(null);

  const combinedCatalog = useMemo(() => {
    const mappedCustom = (customIndicators || []).map((ci) => ({
      id: ci.id,
      name: ci.name,
      full: ci.full || ci.name,
      cat: 'My Custom',
      tag: ci.placement || 'Pane',
      formula: ci.formula,
      isCustom: true,
      raw: ci,
    }));
    return [...mappedCustom, ...INDICATOR_CATALOG];
  }, [customIndicators]);

  useEffect(() => {
    if (!open) {
      setDragPos({ x: 0, y: 0 });
      setSelectedIds(new Set());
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
    if (e.button !== 0 || e.target.closest('button')) return;
    e.preventDefault();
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
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('mouseup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
      window.removeEventListener('blur', onUp);
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('mouseup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    window.addEventListener('blur', onUp);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return combinedCatalog.filter((item) => {
      if (cat === 'Active Only' && !ind[item.id]) return false;
      if (cat !== 'All' && cat !== 'Active Only' && item.cat !== cat) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q)
        || item.full.toLowerCase().includes(q)
        || item.cat.toLowerCase().includes(q)
        || (item.formula || '').toLowerCase().includes(q);
    });
  }, [query, cat, ind, combinedCatalog]);

  if (!open) return null;

  const activeCount = combinedCatalog.filter((it) => ind[it.id]).length;
  const customCount = (customIndicators || []).length;
  const selCount = selectedIds.size;

  const toggleCheck = (id, e) => {
    e.stopPropagation();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyBatch = (enable) => {
    if (!selCount) return;
    if (onBatchSet) {
      const patch = {};
      selectedIds.forEach((id) => { patch[id] = enable; });
      onBatchSet(patch);
    } else {
      selectedIds.forEach((id) => {
        if (Boolean(ind[id]) !== enable) onToggle(id);
      });
    }
    setSelectedIds(new Set());
  };

  const clearAllIndicators = () => {
    if (onBatchSet) {
      const empty = {};
      combinedCatalog.forEach((it) => { empty[it.id] = false; });
      onBatchSet(empty);
    } else {
      combinedCatalog.forEach((it) => {
        if (ind[it.id]) onToggle(it.id);
      });
    }
    setSelectedIds(new Set());
  };

  const toggleSelectVisible = () => {
    const allVisSelected = filtered.length > 0 && filtered.every((it) => selectedIds.has(it.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisSelected) filtered.forEach((it) => next.delete(it.id));
      else filtered.forEach((it) => next.add(it.id));
      return next;
    });
  };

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
            <span className="tv-ind-badge">{activeCount} / {INDICATOR_CATALOG.length} Active</span>
          </div>
          <button type="button" className="tv-ind-close" onClick={onClose} aria-label="Close Indicators">
            <FiX size={16} />
          </button>
        </div>

        {/* Search Input + Multi-Select Bulk Bar */}
        <div className="tv-ind-search-wrap">
          <FiSearch size={14} className="mut" />
          <input
            ref={inputRef}
            type="text"
            placeholder={`Search ${INDICATOR_CATALOG.length} indicators (RSI, MACD, Alligator, Squeeze, Ichimoku...)`}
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

        <div className="tv-ind-bulkbar">
          <button type="button" className="tv-ind-bulk-btn" onClick={toggleSelectVisible}>
            <FiCheckSquare size={12} />
            <span>{filtered.length && filtered.every((it) => selectedIds.has(it.id)) ? 'Unselect All' : 'Select All'}</span>
          </button>
          {onCreateCustom && (
            <button
              type="button"
              className="tv-ind-bulk-btn custom"
              onClick={onCreateCustom}
              aria-label="Create Custom Indicator"
            >
              <FiCode size={12} /> + Create Custom
            </button>
          )}
          {selCount > 0 && (
            <>
              <button type="button" className="tv-ind-bulk-btn add" onClick={() => applyBatch(true)}>
                <FiPlus size={12} /> Add Selected ({selCount})
              </button>
              <button type="button" className="tv-ind-bulk-btn del" onClick={() => applyBatch(false)}>
                <FiTrash2 size={12} /> Delete Selected ({selCount})
              </button>
            </>
          )}
          <span className="grow" />
          {activeCount > 0 && (
            <button type="button" className="tv-ind-bulk-btn del" onClick={clearAllIndicators}>
              <FiTrash2 size={12} /> Delete All ({activeCount})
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
                <span>{c}</span>
                {c === 'Active Only' && <b className="tv-ind-cat-cnt">{activeCount}</b>}
                {c === 'My Custom' && customCount > 0 && <b className="tv-ind-cat-cnt">{customCount}</b>}
              </button>
            ))}
          </nav>

          <div className="tv-ind-list">
            {filtered.map((item) => {
              const active = !!ind[item.id];
              const checked = selectedIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className={'tv-ind-row ' + (active ? 'active ' : '') + (checked ? 'checked' : '')}
                  role="button"
                  tabIndex={0}
                  onClick={() => onToggle(item.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(item.id); } }}
                >
                  <button
                    type="button"
                    className={'tv-ind-chk ' + (checked ? 'on' : '')}
                    onClick={(e) => toggleCheck(item.id, e)}
                    aria-label={`Select ${item.full}`}
                    title="Select for batch Add/Delete"
                  >
                    {checked ? <FiCheckSquare size={14} /> : <FiSquare size={14} />}
                  </button>
                  <div className="tv-ind-row-main">
                    <span className="tv-ind-row-name">{item.full}</span>
                    <span className="tv-ind-row-meta">
                      {item.name} &middot; {item.cat} &middot; {item.tag}
                      {item.formula ? ` · ${item.formula}` : ''}
                    </span>
                  </div>
                  <div className="tv-ind-row-acts">
                    <span className={'tv-ind-status ' + (active ? 'on' : '')}>
                      {active ? <><FiCheck size={12} /> Active</> : '+ Add'}
                    </span>
                    {(onOpenSettings || (item.isCustom && onEditCustom)) && (
                      <button
                        type="button"
                        className="tv-ind-row-set"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (item.isCustom) onEditCustom?.(item.raw);
                          else onOpenSettings?.(item);
                        }}
                        aria-label={`Settings ${item.name}`}
                        title={item.isCustom ? `Edit ${item.name} formula` : `Configure ${item.name} parameters`}
                      >
                        <FiSliders size={12} />
                      </button>
                    )}
                    {item.isCustom && onDeleteCustom ? (
                      <button
                        type="button"
                        className="tv-ind-row-del"
                        onClick={(e) => { e.stopPropagation(); onDeleteCustom(item.id); }}
                        aria-label={`Delete Custom ${item.name}`}
                        title={`Delete custom indicator ${item.full}`}
                      >
                        <FiTrash2 size={13} />
                      </button>
                    ) : active && (
                      <button
                        type="button"
                        className="tv-ind-row-del"
                        onClick={(e) => { e.stopPropagation(); onToggle(item.id); }}
                        aria-label={`Delete ${item.name}`}
                        title={`Delete ${item.full}`}
                      >
                        <FiTrash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {!filtered.length && (
              <div className="tv-ind-empty">
                {cat === 'My Custom'
                  ? 'No custom indicators yet. Click "+ Create Custom" above to write your own formula!'
                  : `No matching indicators found for "${query}".`}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="tv-ind-ft">
          <button type="button" className="to-btn-outline sm" onClick={onReset}>
            <FiRotateCcw size={12} /> Volume Only
          </button>
          <button type="button" className="to-btn-primary sm" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
