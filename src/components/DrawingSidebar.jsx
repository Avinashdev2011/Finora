import { useEffect, useRef, useState } from 'react';
import {
  FiCrosshair, FiTrendingUp, FiGrid, FiEdit2, FiType, FiSmile,
  FiZoomIn, FiTrash2, FiLock, FiUnlock, FiEye, FiEyeOff,
  FiCompass, FiChevronRight, FiSliders, FiCornerUpLeft, FiCornerUpRight
} from 'react-icons/fi';
import {
  clearDrawings, undoDrawing, redoDrawing, canUndo, canRedo, zoomChart,
  getDrawPrefs, setDrawPrefs, subscribeDraw
} from './Chart.jsx';

// Crisp monochrome TradingView-style vector glyphs (zero emojis)
export function ToolGlyph({ id }) {
  const s = { width: 16, height: 16, viewBox: '0 0 18 18', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (id) {
    case 'cursor':
    case 'cross_line':
      return <svg {...s}><path d="M9 2v14M2 9h14" /><circle cx="9" cy="9" r="1.5" fill="currentColor" stroke="none" /></svg>;
    case 'dot':
      return <svg {...s}><circle cx="9" cy="9" r="3" fill="currentColor" stroke="none" /></svg>;
    case 'arrow':
      return <svg {...s}><path d="M4 3l10 6-4.5 1.5L8 15z" /></svg>;
    case 'tl':
      return <svg {...s}><path d="M3 14L15 4" /><circle cx="3" cy="14" r="1.5" /><circle cx="15" cy="4" r="1.5" /></svg>;
    case 'ray':
      return <svg {...s}><path d="M3 14L16 3M12 3h4v4" /><circle cx="3" cy="14" r="1.5" /></svg>;
    case 'info_line':
      return <svg {...s}><path d="M3 13L15 5" /><rect x="6" y="10" width="8" height="5" rx="1" /></svg>;
    case 'ext_line':
      return <svg {...s}><path d="M2 15L16 3" /><circle cx="6" cy="11.5" r="1.4" /><circle cx="12" cy="6.5" r="1.4" /></svg>;
    case 'hl':
    case 'hray':
      return <svg {...s}><path d="M2 9h14" /><circle cx="5" cy="9" r="1.5" /><circle cx="13" cy="9" r="1.5" /></svg>;
    case 'vl':
      return <svg {...s}><path d="M9 2v14" /><circle cx="9" cy="6" r="1.5" /><circle cx="9" cy="12" r="1.5" /></svg>;
    case 'channel':
      return <svg {...s}><path d="M3 12L14 4M4 15L15 7" /><circle cx="6" cy="9.8" r="1.3" /><circle cx="12" cy="9.2" r="1.3" /></svg>;
    case 'fib':
      return <svg {...s}><path d="M2 4h14M2 7.5h14M2 11h14M2 14.5h14" /><circle cx="4" cy="4" r="1.2" /><circle cx="13" cy="11" r="1.2" /></svg>;
    case 'fib_ext':
      return <svg {...s}><path d="M3 13L7 6l4 4M3 13h12M6 6h9M5 9.5h10" /></svg>;
    case 'fib_chan':
      return <svg {...s}><path d="M3 14L15 7M3 10L15 3M3 12L15 5" /></svg>;
    case 'fib_tz':
    case 'fib_time':
      return <svg {...s}><path d="M4 3v12M7 3v12M11 3v12M15 3v12" /><circle cx="4" cy="6" r="1.2" /><circle cx="7" cy="11" r="1.2" /></svg>;
    case 'fib_fan':
    case 'pitchfan':
    case 'gann_fan':
      return <svg {...s}><path d="M3 15L15 3M3 15L15 8M3 15L15 13M3 15L8 3M3 15h12" /><circle cx="3" cy="15" r="1.4" /></svg>;
    case 'fib_circles':
      return <svg {...s}><circle cx="9" cy="9" r="6" /><circle cx="9" cy="9" r="3.5" /><circle cx="9" cy="9" r="1.3" /></svg>;
    case 'fib_spiral':
      return <svg {...s}><path d="M9 9a1 1 0 0 1 2 0 2 2 0 0 1-4 0 3.5 3.5 0 0 1 7 0 5.2 5.2 0 0 1-10.4 0" /></svg>;
    case 'fib_arcs':
      return <svg {...s}><path d="M3 14a6 6 0 0 1 12 0M5.5 14a3.5 3.5 0 0 1 7 0" /></svg>;
    case 'fib_wedge':
      return <svg {...s}><path d="M3 14L15 6M3 14L15 14M9 10a5 5 0 0 1 2 4" /></svg>;
    case 'gann_box':
    case 'gann_sq':
    case 'gann_sq_fixed':
      return <svg {...s}><rect x="3" y="3" width="12" height="12" /><path d="M3 9h12M9 3v12M3 3l12 12M15 3L3 15" /></svg>;
    case 'long_pos':
      return <svg {...s}><rect x="3" y="4" width="12" height="5" fill="rgba(8,153,129,0.28)" /><rect x="3" y="9" width="12" height="5" fill="rgba(242,54,69,0.25)" /><path d="M3 9h12" /></svg>;
    case 'short_pos':
      return <svg {...s}><rect x="3" y="4" width="12" height="5" fill="rgba(242,54,69,0.25)" /><rect x="3" y="9" width="12" height="5" fill="rgba(8,153,129,0.28)" /><path d="M3 9h12" /></svg>;
    case 'price_range':
    case 'measure':
      return <svg {...s}><path d="M4 14L14 4M11 4h3v3M4 11v3h3" /><path d="M6 12l2-2M9 9l2-2" /></svg>;
    case 'date_range':
      return <svg {...s}><path d="M3 5v8M15 5v8M3 9h12M12 7l3 2-3 2" /></svg>;
    case 'brush':
    case 'hl_brush':
      return <svg {...s}><path d="M12.5 3.5l2 2L7 13H4v-3l8.5-6.5z" /></svg>;
    case 'rc':
    case 'rot_rc':
      return <svg {...s}><rect x="3" y="4" width="12" height="10" rx="1" /><circle cx="3" cy="4" r="1.2" /><circle cx="15" cy="14" r="1.2" /></svg>;
    case 'circle':
      return <svg {...s}><circle cx="9" cy="9" r="5.5" /></svg>;
    case 'triangle':
      return <svg {...s}><path d="M9 3L15.5 14H2.5z" /></svg>;
    case 'xabcd':
      return <svg {...s}><path d="M2 13L5.5 5l3.5 6 3-7 3.5 8" /></svg>;
    case 'elliott':
      return <svg {...s}><path d="M2 14l3-6 2.5 3L11 4l2.5 4L16 3" /></svg>;
    case 'note':
      return <svg {...s}><path d="M4 4h10M9 4v10M7 14h4" /></svg>;
    case 'callout':
    case 'price_note':
      return <svg {...s}><path d="M3 4h12v8H8l-3 3v-3H3z" /></svg>;
    case 'arrow_mark':
    case 'mark_up':
      return <svg {...s}><path d="M9 15V4M4.5 8.5L9 4l4.5 4.5" /></svg>;
    case 'mark_dn':
      return <svg {...s}><path d="M9 3v11M4.5 9.5L9 14l4.5-4.5" /></svg>;
    case 'flag':
    case 'mark_flag':
      return <svg {...s}><path d="M4 15V3h9l-2 3.5L13 10H4" /></svg>;
    case 'mark_star':
      return <svg {...s}><path d="M9 2.5l2 4.2 4.6.6-3.3 3.2.8 4.6L9 13l-4.1 2.1.8-4.6L2.4 7.3 7 6.7z" /></svg>;
    case 'mark_target':
      return <svg {...s}><circle cx="9" cy="9" r="6" /><circle cx="9" cy="9" r="2.2" /></svg>;
    default:
      return <svg {...s}><path d="M3 14L15 4" /></svg>;
  }
}

export const SIDEBAR_GROUPS = [
  {
    id: 'cursors',
    label: 'Cursors',
    defaultTool: 'cursor',
    Icon: FiCrosshair,
    sections: [
      {
        title: 'CURSORS',
        items: [
          { id: 'cursor', label: 'Crosshair', kbd: 'Esc' },
          { id: 'dot', label: 'Dot' },
          { id: 'arrow', label: 'Arrow' },
        ],
      },
    ],
  },
  {
    id: 'lines',
    label: 'Trend Line Tools',
    defaultTool: 'tl',
    Icon: FiTrendingUp,
    sections: [
      {
        title: 'LINES',
        items: [
          { id: 'tl', label: 'Trend Line', kbd: 'Alt + T' },
          { id: 'ray', label: 'Ray' },
          { id: 'info_line', label: 'Info Line' },
          { id: 'ext_line', label: 'Extended Line' },
          { id: 'hl', label: 'Horizontal Line', kbd: 'Alt + H' },
          { id: 'hray', label: 'Horizontal Ray', kbd: 'Alt + J' },
          { id: 'vl', label: 'Vertical Line', kbd: 'Alt + V' },
          { id: 'cross_line', label: 'Cross Line' },
        ],
      },
      {
        title: 'CHANNELS',
        items: [
          { id: 'channel', label: 'Parallel Channel' },
        ],
      },
    ],
  },
  {
    id: 'gann_fib',
    label: 'Gann and Fibonacci tools',
    defaultTool: 'fib',
    Icon: FiSliders,
    sections: [
      {
        title: 'Gann and Fibonacci tools',
        items: [
          { id: 'fib', label: 'Fib Retracement', kbd: 'Alt + F' },
          { id: 'fib_ext', label: 'Trend-Based Fib Extension' },
          { id: 'fib_chan', label: 'Fib Channel' },
          { id: 'fib_tz', label: 'Fib Time Zone' },
          { id: 'fib_fan', label: 'Fib Speed Resistance Fan' },
          { id: 'fib_time', label: 'Trend-Based Fib Time' },
          { id: 'fib_circles', label: 'Fib Circles' },
          { id: 'fib_spiral', label: 'Fib Spiral' },
          { id: 'fib_arcs', label: 'Fib Speed Resistance Arcs' },
          { id: 'fib_wedge', label: 'Fib Wedge' },
          { id: 'pitchfan', label: 'Pitchfan' },
        ],
      },
      {
        title: 'GANN',
        items: [
          { id: 'gann_box', label: 'Gann Box' },
          { id: 'gann_sq_fixed', label: 'Gann Square Fixed' },
          { id: 'gann_sq', label: 'Gann Square' },
          { id: 'gann_fan', label: 'Gann Fan' },
        ],
      },
    ],
  },
  {
    id: 'patterns',
    label: 'Forecasting, Shapes & Patterns',
    defaultTool: 'long_pos',
    Icon: FiGrid,
    sections: [
      {
        title: 'PROJECTION',
        items: [
          { id: 'long_pos', label: 'Long Position' },
          { id: 'short_pos', label: 'Short Position' },
          { id: 'price_range', label: 'Price Range' },
          { id: 'date_range', label: 'Date Range' },
        ],
      },
      {
        title: 'SHAPES & HARMONICS',
        items: [
          { id: 'rc', label: 'Rectangle' },
          { id: 'rot_rc', label: 'Highlight Zone' },
          { id: 'circle', label: 'Circle' },
          { id: 'triangle', label: 'Triangle' },
          { id: 'xabcd', label: 'XABCD Pattern (5-Click)' },
          { id: 'elliott', label: 'Elliott Impulse Wave (6-Click)' },
        ],
      },
    ],
  },
  {
    id: 'brush',
    label: 'Brush & Highlights',
    defaultTool: 'brush',
    Icon: FiEdit2,
    sections: [
      {
        title: 'BRUSHES & MARKERS',
        items: [
          { id: 'brush', label: 'Brush' },
          { id: 'hl_brush', label: 'Highlighter' },
          { id: 'arrow_mark', label: 'Arrow Marker' },
        ],
      },
    ],
  },
  {
    id: 'text',
    label: 'Annotation & Text Tools',
    defaultTool: 'note',
    Icon: FiType,
    sections: [
      {
        title: 'TEXT & CALLOUTS',
        items: [
          { id: 'note', label: 'Text Note', kbd: 'Alt + N' },
          { id: 'callout', label: 'Callout' },
          { id: 'price_note', label: 'Price Label' },
          { id: 'flag', label: 'Flag Mark' },
        ],
      },
    ],
  },
  {
    id: 'icons',
    label: 'Chart Signals & Markers',
    defaultTool: 'mark_up',
    Icon: FiSmile,
    sections: [
      {
        title: 'CHART SIGNALS',
        items: [
          { id: 'mark_up', label: 'Buy Arrow Marker' },
          { id: 'mark_dn', label: 'Sell Arrow Marker' },
          { id: 'mark_star', label: 'Key Level Star' },
          { id: 'mark_target', label: 'Target Zone' },
        ],
      },
    ],
  },
];

export default function DrawingSidebar({ sym, tool, setTool, compact = false }) {
  const [openGroup, setOpenGroup] = useState(null);
  const [groupChoice, setGroupChoice] = useState({});
  const [prefs, setPrefsState] = useState(() => getDrawPrefs());
  const [, setDrawVer] = useState(0);
  const railRef = useRef(null);

  useEffect(() => {
    return subscribeDraw(() => {
      setPrefsState(getDrawPrefs());
      setDrawVer((v) => v + 1);
    });
  }, []);

  // Dismiss flyout on outside click or Escape; map TradingView Alt & Ctrl+Z/Y shortcuts
  useEffect(() => {
    const onDown = (e) => {
      if (railRef.current && !railRef.current.contains(e.target)) {
        setOpenGroup(null);
      }
    };
    const onKey = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (!getDrawPrefs().locked) {
          e.shiftKey ? redoDrawing(sym) : undoDrawing(sym);
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        if (!getDrawPrefs().locked) redoDrawing(sym);
        return;
      }
      if (e.key === 'Escape') {
        setOpenGroup(null);
        setTool('cursor');
        return;
      }
      if (e.altKey) {
        const k = e.key.toLowerCase();
        const map = { t: 'tl', h: 'hl', j: 'hray', v: 'vl', f: 'fib', n: 'note', m: 'measure' };
        if (map[k]) {
          e.preventDefault();
          setTool(map[k]);
          setOpenGroup(null);
        }
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [setTool, sym]);

  const pickTool = (groupId, toolId) => {
    setGroupChoice((prev) => ({ ...prev, [groupId]: toolId }));
    setTool(toolId);
    setOpenGroup(null);
  };

  const activeGroupFor = (g) => {
    const allIds = g.sections.flatMap((sec) => sec.items.map((it) => it.id));
    return allIds.includes(tool);
  };

  const currentFlyout = SIDEBAR_GROUPS.find((g) => g.id === openGroup);

  return (
    <div
      ref={railRef}
      className={'wd-draw-rail' + (compact ? ' compact' : '')}
      aria-label="Chart Drawing Tools"
    >
      {/* Category Tool Groups with Expandable Flyout Menus */}
      {SIDEBAR_GROUPS.map((g) => {
        const chosenId = groupChoice[g.id] || g.defaultTool;
        const isActive = activeGroupFor(g);
        const isOpen = openGroup === g.id;
        return (
          <div key={g.id} className="wd-draw-group-wrap">
            <button
              type="button"
              className={'wd-draw-btn ' + (isActive ? 'active' : '')}
              onClick={() => setTool(chosenId)}
              title={g.label}
              aria-label={g.label}
            >
              <ToolGlyph id={chosenId} />
            </button>
            <button
              type="button"
              className={'wd-draw-caret ' + (isOpen ? 'open' : '')}
              onClick={(e) => {
                e.stopPropagation();
                setOpenGroup(isOpen ? null : g.id);
              }}
              title={`Open ${g.label}`}
              aria-label={`Open ${g.label}`}
            >
              <FiChevronRight size={9} />
            </button>
          </div>
        );
      })}

      <div className="wd-draw-sep" />

      {/* Measure (Ruler) */}
      <button
        type="button"
        className={'wd-draw-btn ' + (tool === 'measure' ? 'active' : '')}
        onClick={() => setTool(tool === 'measure' ? 'cursor' : 'measure')}
        title="Measure Price / Bars (Alt + M)"
        aria-label="Measure"
      >
        <ToolGlyph id="measure" />
      </button>

      {/* Zoom In */}
      <button
        type="button"
        className="wd-draw-btn"
        onClick={() => zoomChart(sym, 0.72)}
        title="Zoom In Chart"
        aria-label="Zoom In"
      >
        <FiZoomIn size={15} />
      </button>

      <div className="wd-draw-sep" />

      {/* Magnet Mode (Snap to Candle OHLC) */}
      <button
        type="button"
        className={'wd-draw-btn ' + (prefs.magnet ? 'active' : '')}
        onClick={() => setDrawPrefs({ magnet: !prefs.magnet })}
        title={prefs.magnet ? 'Weak Magnet: ON (Snap to OHLC)' : 'Magnet Mode (Snap to OHLC)'}
        aria-label="Magnet Mode"
      >
        <FiCompass size={15} />
      </button>

      {/* Stay in Drawing Mode */}
      <button
        type="button"
        className={'wd-draw-btn ' + (prefs.stayInMode ? 'active' : '')}
        onClick={() => setDrawPrefs({ stayInMode: !prefs.stayInMode })}
        title={prefs.stayInMode ? 'Stay in Drawing Mode: ON' : 'Stay in Drawing Mode'}
        aria-label="Stay in Drawing Mode"
      >
        <FiEdit2 size={14} />
      </button>

      {/* Lock All Drawings */}
      <button
        type="button"
        className={'wd-draw-btn ' + (prefs.locked ? 'active' : '')}
        onClick={() => setDrawPrefs({ locked: !prefs.locked })}
        title={prefs.locked ? 'Drawings Locked' : 'Lock All Drawings'}
        aria-label="Lock All Drawings"
      >
        {prefs.locked ? <FiLock size={14} /> : <FiUnlock size={14} />}
      </button>

      {/* Hide All Drawings */}
      <button
        type="button"
        className={'wd-draw-btn ' + (prefs.hidden ? 'active' : '')}
        onClick={() => setDrawPrefs({ hidden: !prefs.hidden })}
        title={prefs.hidden ? 'Show All Drawings' : 'Hide All Drawings'}
        aria-label="Hide All Drawings"
      >
        {prefs.hidden ? <FiEyeOff size={14} /> : <FiEye size={14} />}
      </button>

      <div className="wd-draw-sep" />

      {/* Undo, Redo & Clear */}
      <button
        type="button"
        className="wd-draw-btn"
        disabled={prefs.locked || !canUndo(sym)}
        onClick={() => { if (!prefs.locked) undoDrawing(sym); }}
        title="Undo Last Drawing (Ctrl + Z)"
        aria-label="Undo Last Drawing"
      >
        <FiCornerUpLeft size={14} />
      </button>
      <button
        type="button"
        className="wd-draw-btn"
        disabled={prefs.locked || !canRedo(sym)}
        onClick={() => { if (!prefs.locked) redoDrawing(sym); }}
        title="Redo Drawing (Ctrl + Y)"
        aria-label="Redo Drawing"
      >
        <FiCornerUpRight size={14} />
      </button>
      <button
        type="button"
        className="wd-draw-btn"
        disabled={prefs.locked || !canUndo(sym)}
        onClick={() => { if (!prefs.locked) clearDrawings(sym); }}
        title="Remove All Drawings"
        aria-label="Remove All Drawings"
      >
        <FiTrash2 size={15} />
      </button>

      {/* TradingView-style Flyout Category Sub-Menu */}
      {currentFlyout && (
        <div
          className="wd-draw-flyout"
          role="menu"
          aria-label={currentFlyout.label}
          onClick={(e) => e.stopPropagation()}
        >
          {currentFlyout.sections.map((sec, sIdx) => (
            <div key={sec.title} className="wd-flyout-sec">
              <div className={'wd-flyout-hd ' + (sIdx === 0 ? 'primary' : '')}>
                {sec.title}
              </div>
              {sec.items.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  role="menuitem"
                  className={'wd-flyout-item ' + (tool === it.id ? 'active' : '')}
                  onClick={() => pickTool(currentFlyout.id, it.id)}
                >
                  <span className="wd-flyout-ico"><ToolGlyph id={it.id} /></span>
                  <span className="wd-flyout-lbl">{it.label}</span>
                  {it.kbd && <kbd className="wd-flyout-kbd">{it.kbd}</kbd>}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
