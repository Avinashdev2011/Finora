import { useEffect, useRef, useState } from 'react';
import {
  FiCrosshair, FiTrendingUp, FiGrid, FiEdit2, FiType, FiSmile,
  FiZoomIn, FiTrash2, FiLock, FiUnlock, FiEye, FiEyeOff,
  FiCompass, FiChevronRight, FiSliders, FiCornerUpLeft, FiCornerUpRight
} from 'react-icons/fi';
import {
  clearDrawings, undoDrawing, redoDrawing, canUndo, canRedo, zoomChart,
  getDrawPrefs, setDrawPrefs, subscribeDraw, deleteSelectedDrawings, getSelectedCount, hasDrawings
} from './Chart.jsx';
import { TV_TOOL_SVGS } from '../lib/tvToolIcons.js';

// Crisp monochrome TradingView-matched vector drafting icons (zero emojis)
export function ToolGlyph({ id }) {
  const tv = TV_TOOL_SVGS[id];
  if (tv) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={tv.vb || '0 0 28 28'}
        width="21"
        height="21"
        dangerouslySetInnerHTML={{ __html: tv.inner }}
      />
    );
  }
  const s = {
    width: 19,
    height: 19,
    viewBox: '0 0 22 22',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.35,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };
  const nd = 'var(--wd-rail-bg, #10141d)';
  switch (id) {
    case 'cursor':
      return (
        <svg {...s}>
          <path d="M11 3v5.2M11 13.8V19M3 11h5.2M13.8 11H19" />
          <circle cx="11" cy="11" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'cross_line':
      return (
        <svg {...s}>
          <path d="M11 3v16M3 11h16" />
          <circle cx="11" cy="11" r="2" fill={nd} />
        </svg>
      );
    case 'dot':
      return <svg {...s}><circle cx="11" cy="11" r="2.6" fill="currentColor" stroke="none" /></svg>;
    case 'arrow':
      return <svg {...s}><path d="M5 4l11.5 6.8-4.8 1.5-1.8 4.9z" /></svg>;
    case 'multi_select':
      return (
        <svg {...s}>
          <rect x="4" y="4" width="10" height="10" strokeDasharray="2.5 2" />
          <path d="M12.5 11.5L18.5 15l-2.6.9-.9 2.6z" />
        </svg>
      );
    case 'tl':
      return (
        <svg {...s}>
          <path d="M4.5 16.5L17.5 5.5" />
          <circle cx="5.2" cy="16" r="2" fill={nd} />
          <circle cx="16.8" cy="6" r="2" fill={nd} />
        </svg>
      );
    case 'ray':
      return (
        <svg {...s}>
          <path d="M4.5 16.5L18 4.5M13.5 4.5H18V9" />
          <circle cx="5.2" cy="16" r="2" fill={nd} />
        </svg>
      );
    case 'info_line':
      return (
        <svg {...s}>
          <path d="M4 14.5L16.5 5.5" />
          <circle cx="4.5" cy="14.2" r="1.7" fill={nd} />
          <rect x="8.5" y="11.5" width="9" height="5.5" rx="1.2" />
        </svg>
      );
    case 'ext_line':
      return (
        <svg {...s}>
          <path d="M3 17.5L19 4.5" />
          <circle cx="7.5" cy="13.8" r="1.8" fill={nd} />
          <circle cx="14.5" cy="8.2" r="1.8" fill={nd} />
        </svg>
      );
    case 'hl':
    case 'hray':
      return (
        <svg {...s}>
          <path d="M3 11h16" />
          <circle cx="6.5" cy="11" r="2" fill={nd} />
          <circle cx="15.5" cy="11" r="2" fill={nd} />
        </svg>
      );
    case 'vl':
      return (
        <svg {...s}>
          <path d="M11 3v16" />
          <circle cx="11" cy="7" r="2" fill={nd} />
          <circle cx="11" cy="15" r="2" fill={nd} />
        </svg>
      );
    case 'channel':
      return (
        <svg {...s}>
          <path d="M3.5 13.5L16.5 4.5M5.5 17.5L18.5 8.5" />
          <circle cx="8" cy="10.4" r="1.7" fill={nd} />
          <circle cx="14" cy="11.6" r="1.7" fill={nd} />
        </svg>
      );
    case 'fib':
      return (
        <svg {...s}>
          <path d="M3 5h16M3 9h16M3 13h16M3 17h16" />
          <circle cx="6.5" cy="5" r="1.8" fill={nd} />
          <circle cx="15.5" cy="13" r="1.8" fill={nd} />
        </svg>
      );
    case 'fib_ext':
      return (
        <svg {...s}>
          <path d="M4 16L8.5 7.5 13.5 12" />
          <path d="M4 16h14M8.5 7.5h9.5M7 12h11" />
          <circle cx="4.2" cy="16" r="1.7" fill={nd} />
          <circle cx="8.5" cy="7.5" r="1.7" fill={nd} />
        </svg>
      );
    case 'fib_chan':
      return (
        <svg {...s}>
          <path d="M3.5 17.5L18.5 8.5M3.5 13.5L18.5 4.5M3.5 10L15 3" />
          <circle cx="7" cy="15.4" r="1.6" fill={nd} />
        </svg>
      );
    case 'fib_tz':
    case 'fib_time':
      return (
        <svg {...s}>
          <path d="M5 4v14M8.5 4v14M13 4v14M17.5 4v14" />
          <circle cx="5" cy="8" r="1.6" fill={nd} />
          <circle cx="8.5" cy="14" r="1.6" fill={nd} />
        </svg>
      );
    case 'fib_fan':
    case 'pitchfan':
    case 'gann_fan':
      return (
        <svg {...s}>
          <path d="M4 18L18 4M4 18L18 10M4 18L18 15M4 18L10 4M4 18h14" />
          <circle cx="4.5" cy="17.5" r="1.8" fill={nd} />
        </svg>
      );
    case 'fib_circles':
      return (
        <svg {...s}>
          <circle cx="11" cy="11" r="7" />
          <circle cx="11" cy="11" r="4.2" />
          <circle cx="11" cy="11" r="1.6" fill={nd} />
        </svg>
      );
    case 'fib_spiral':
      return <svg {...s}><path d="M11 11a1.1 1.1 0 0 1 2.2 0 2.4 2.4 0 0 1-4.8 0 4 4 0 0 1 8 0 6 6 0 0 1-12 0" /></svg>;
    case 'fib_arcs':
      return <svg {...s}><path d="M3.5 16.5a7.5 7.5 0 0 1 15 0M6.5 16.5a4.5 4.5 0 0 1 9 0M9 16.5a2 2 0 0 1 4 0" /></svg>;
    case 'fib_wedge':
      return <svg {...s}><path d="M4 16.5L17 6.5M4 16.5h14M10.5 11.5a6.5 6.5 0 0 1 2.2 5" /></svg>;
    case 'gann_box':
    case 'gann_sq':
    case 'gann_sq_fixed':
      return (
        <svg {...s}>
          <rect x="4" y="4" width="14" height="14" />
          <path d="M4 11h14M11 4v14M4 4l14 14M18 4L4 18" />
        </svg>
      );
    case 'long_pos':
      return (
        <svg {...s}>
          <path d="M4 6.5h14M4 11h14M4 15.5h14" />
          <circle cx="6.5" cy="6.5" r="1.7" fill={nd} />
          <circle cx="15.5" cy="11" r="1.7" fill={nd} />
          <circle cx="8.5" cy="15.5" r="1.7" fill={nd} />
        </svg>
      );
    case 'short_pos':
      return (
        <svg {...s}>
          <rect x="4" y="4.5" width="14" height="6" fill="rgba(242,54,69,0.22)" />
          <rect x="4" y="10.5" width="14" height="6.5" fill="rgba(8,153,129,0.22)" />
          <path d="M4 10.5h14" />
        </svg>
      );
    case 'price_range':
      return <svg {...s}><path d="M4 5h14M4 17h14M11 5v12M8.5 7.5L11 5l2.5 2.5M8.5 14.5L11 17l2.5-2.5" /></svg>;
    case 'date_range':
      return <svg {...s}><path d="M4 5v12M18 5v12M4 11h14M15.5 8.5L18 11l-2.5 2.5M6.5 8.5L4 11l2.5 2.5" /></svg>;
    case 'measure':
      return (
        <svg {...s}>
          <path d="M3.8 15.2L15.2 3.8l3 3L6.8 18.2z" />
          <path d="M7.5 11.5l1.6 1.6M10 9l1.6 1.6M12.5 6.5l1.6 1.6" />
        </svg>
      );
    case 'zoom':
      return (
        <svg {...s}>
          <circle cx="10" cy="10" r="5.6" />
          <path d="M14.2 14.2L18.5 18.5M10 7.6v4.8M7.6 10h4.8" />
        </svg>
      );
    case 'zoom_out':
      return (
        <svg {...s}>
          <circle cx="10" cy="10" r="5.6" />
          <path d="M14.2 14.2L18.5 18.5M7.6 10h4.8" />
        </svg>
      );
    case 'magnet':
      return (
        <svg {...s}>
          <path d="M6.5 5v6.5a4.5 4.5 0 0 0 9 0V5" />
          <path d="M6.5 5h2.7v6.5a1.8 1.8 0 0 0 3.6 0V5h2.7" />
          <path d="M6.5 8h2.7M12.8 8h2.7" />
        </svg>
      );
    case 'stay':
      return (
        <svg {...s}>
          <path d="M12.8 4.2l2.5 2.5L7.5 14.5 4.5 15l.5-3z" />
          <rect x="13" y="13" width="5" height="4.2" rx="0.8" />
          <path d="M14.2 13v-1.2a1.3 1.3 0 0 1 2.6 0V13" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...s}>
          <rect x="5.5" y="10" width="11" height="7.5" rx="1.6" />
          <path d="M8 10V7.2a3 3 0 0 1 6 0V10" />
          <circle cx="11" cy="13.8" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'hide':
      return (
        <svg {...s}>
          <path d="M3 11s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z" />
          <circle cx="11" cy="11" r="2.2" />
        </svg>
      );
    case 'hide_off':
      return (
        <svg {...s}>
          <path d="M3.5 11s3-5 7.5-5 7.5 5 7.5 5-3 5-7.5 5-7.5-5-7.5-5z" />
          <path d="M4.5 17.5L17.5 4.5" />
        </svg>
      );
    case 'trash':
      return (
        <svg {...s}>
          <path d="M4.5 6.5h13M8.5 6.5V4.8h5v1.7M6.5 6.5l.8 11h7.4l.8-11M9.5 9.5v5M12.5 9.5v5" />
        </svg>
      );
    case 'undo':
      return <svg {...s}><path d="M8.5 6L4 10.5 8.5 15M4 10.5h9a4.5 4.5 0 0 1 0 9h-2" /></svg>;
    case 'redo':
      return <svg {...s}><path d="M13.5 6l4.5 4.5-4.5 4.5M18 10.5H9a4.5 4.5 0 0 0 0 9h2" /></svg>;
    case 'brush':
    case 'hl_brush':
      return (
        <svg {...s}>
          <path d="M15.8 3.8c.9.9.8 2.2-.2 3.2l-5.8 5.8-2.8-2.8 5.8-5.8c1-1 2.1-1.3 3-.4z" />
          <path d="M7 10c-1.8.4-2.8 1.6-2.8 3.2 0 .9-.6 1.7-1.4 2.3 2 .8 4.4.4 5.6-1.1.7-.9.9-2 .6-2.9" />
        </svg>
      );
    case 'rc':
    case 'rot_rc':
      return (
        <svg {...s}>
          <rect x="4.5" y="5.5" width="13" height="11" rx="1" />
          <circle cx="4.5" cy="5.5" r="1.7" fill={nd} />
          <circle cx="17.5" cy="16.5" r="1.7" fill={nd} />
        </svg>
      );
    case 'circle':
      return <svg {...s}><circle cx="11" cy="11" r="6.5" /></svg>;
    case 'triangle':
      return (
        <svg {...s}>
          <path d="M11 4.5L18 17H4z" />
          <circle cx="11" cy="4.8" r="1.6" fill={nd} />
        </svg>
      );
    case 'xabcd':
      return (
        <svg {...s}>
          <path d="M3.5 15L7.5 6.5 11.5 13.5 15 6 18.5 15.5" />
          <circle cx="3.8" cy="14.8" r="1.7" fill={nd} />
          <circle cx="7.5" cy="6.8" r="1.7" fill={nd} />
          <circle cx="11.5" cy="13.2" r="1.7" fill={nd} />
          <circle cx="15" cy="6.2" r="1.7" fill={nd} />
        </svg>
      );
    case 'elliott':
      return <svg {...s}><path d="M3 16l3.5-7 3 3.5 4-8 3 5L19 4" /></svg>;
    case 'note':
      return <svg {...s}><path d="M5.5 5.5h11M11 5.5v11.5M8.5 17h5M5.5 5.5v2M16.5 5.5v2" /></svg>;
    case 'callout':
    case 'price_note':
      return <svg {...s}><path d="M4.5 5.5h13v8.5H9.5l-3 3v-3h-2z" /></svg>;
    case 'arrow_mark':
    case 'mark_up':
      return <svg {...s}><path d="M11 17V5M6 9.5L11 4.5l5 5" /></svg>;
    case 'mark_dn':
      return <svg {...s}><path d="M11 5v12M6 12.5l5 5 5-5" /></svg>;
    case 'flag':
    case 'mark_flag':
      return <svg {...s}><path d="M5.5 18V4.5h10.5l-2.3 3.8 2.3 3.7H5.5" /></svg>;
    case 'mark_star':
      return <svg {...s}><path d="M11 3.8l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L3.8 9l5-.7z" /></svg>;
    case 'mark_target':
      return (
        <svg {...s}>
          <circle cx="11" cy="11" r="6.8" />
          <circle cx="11" cy="11" r="2.6" />
          <path d="M11 2.5v2.2M11 17.3v2.2M2.5 11h2.2M17.3 11h2.2" />
        </svg>
      );
    case 'smiley':
      return (
        <svg {...s}>
          <circle cx="11" cy="11" r="7" />
          <circle cx="8.6" cy="9.4" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="13.4" cy="9.4" r="0.9" fill="currentColor" stroke="none" />
          <path d="M8.2 13.2a3.5 3.5 0 0 0 5.6 0" />
        </svg>
      );
    default:
      return <svg {...s}><path d="M4.5 16.5L17.5 5.5" /></svg>;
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
          { id: 'multi_select', label: 'Multi-Select Box (Shift+Drag)' },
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
          { id: 'trend_angle', label: 'Trend Angle' },
          { id: 'hl', label: 'Horizontal Line', kbd: 'Alt + H' },
          { id: 'hray', label: 'Horizontal Ray', kbd: 'Alt + J' },
          { id: 'vl', label: 'Vertical Line', kbd: 'Alt + V' },
          { id: 'cross_line', label: 'Cross Line', kbd: 'Alt + C' },
        ],
      },
      {
        title: 'CHANNELS',
        items: [
          { id: 'channel', label: 'Parallel Channel' },
          { id: 'reg_trend', label: 'Regression Trend' },
          { id: 'flat_top', label: 'Flat Top/Bottom' },
          { id: 'disjoint_ch', label: 'Disjoint Channel' },
        ],
      },
      {
        title: 'PITCHFORKS',
        items: [
          { id: 'pitchfork', label: 'Pitchfork' },
          { id: 'schiff_pf', label: 'Schiff Pitchfork' },
          { id: 'mod_schiff_pf', label: 'Modified Schiff Pitchfork' },
          { id: 'inside_pf', label: 'Inside Pitchfork' },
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
        title: 'FIBONACCI',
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
    label: 'Patterns & Elliott Waves',
    defaultTool: 'xabcd',
    Icon: FiGrid,
    sections: [
      {
        title: 'PATTERNS',
        items: [
          { id: 'xabcd', label: 'XABCD Pattern' },
          { id: 'cypher', label: 'Cypher Pattern' },
          { id: 'head_shoulders', label: 'Head and Shoulders' },
          { id: 'abcd', label: 'ABCD Pattern' },
          { id: 'tri_pattern', label: 'Triangle Pattern' },
          { id: 'three_drives', label: 'Three Drives Pattern' },
        ],
      },
      {
        title: 'ELLIOTT WAVES',
        items: [
          { id: 'elliott', label: 'Elliott Impulse Wave (12345)' },
          { id: 'elliott_abc', label: 'Elliott Correction Wave (ABC)' },
          { id: 'elliott_abcde', label: 'Elliott Triangle Wave (ABCDE)' },
          { id: 'elliott_wxy', label: 'Elliott Double Combo Wave (WXY)' },
          { id: 'elliott_wxyxz', label: 'Elliott Triple Combo Wave (WXYXZ)' },
        ],
      },
      {
        title: 'CYCLES',
        items: [
          { id: 'cyclic_lines', label: 'Cyclic Lines' },
          { id: 'time_cycles', label: 'Time Cycles' },
          { id: 'sine_line', label: 'Sine Line' },
        ],
      },
    ],
  },
  {
    id: 'forecast',
    label: 'Forecasting & Measurement',
    defaultTool: 'long_pos',
    Icon: FiSliders,
    sections: [
      {
        title: 'PROJECTION',
        items: [
          { id: 'long_pos', label: 'Long Position' },
          { id: 'short_pos', label: 'Short Position' },
          { id: 'forecast', label: 'Forecast' },
          { id: 'bars_pattern', label: 'Bars Pattern' },
          { id: 'ghost_feed', label: 'Ghost Feed' },
          { id: 'projection', label: 'Projection' },
        ],
      },
      {
        title: 'VOLUME-BASED',
        items: [
          { id: 'anchored_vwap', label: 'Anchored VWAP' },
          { id: 'frvp', label: 'Fixed Range Volume Profile' },
        ],
      },
      {
        title: 'MEASURER',
        items: [
          { id: 'price_range', label: 'Price Range' },
          { id: 'date_range', label: 'Date Range' },
          { id: 'date_price_range', label: 'Date and Price Range' },
        ],
      },
    ],
  },
  {
    id: 'brush',
    label: 'Brushes & Geometric Shapes',
    defaultTool: 'brush',
    Icon: FiEdit2,
    sections: [
      {
        title: 'BRUSHES & SHAPES',
        items: [
          { id: 'brush', label: 'Brush', kbd: 'Alt + Shift + R' },
          { id: 'hl_brush', label: 'Highlighter' },
          { id: 'rc', label: 'Rectangle' },
          { id: 'rot_rc', label: 'Rotated Rectangle' },
          { id: 'path_tool', label: 'Path' },
          { id: 'circle', label: 'Circle' },
          { id: 'ellipse', label: 'Ellipse' },
          { id: 'polyline', label: 'Polyline' },
          { id: 'triangle', label: 'Triangle' },
          { id: 'arc_tool', label: 'Arc' },
          { id: 'curve', label: 'Curve' },
          { id: 'double_curve', label: 'Double Curve' },
          { id: 'arrow_mark', label: 'Arrow Marker' },
        ],
      },
    ],
  },
  {
    id: 'text',
    label: 'Text & Notes',
    defaultTool: 'note',
    Icon: FiType,
    sections: [
      {
        title: 'TEXT & NOTES',
        items: [
          { id: 'text_tool', label: 'Text' },
          { id: 'anchored_text', label: 'Anchored Text' },
          { id: 'note', label: 'Note', kbd: 'Alt + N' },
          { id: 'anchored_note', label: 'Anchored Note' },
          { id: 'callout', label: 'Callout' },
          { id: 'comment', label: 'Comment' },
          { id: 'price_label', label: 'Price Label' },
          { id: 'price_note', label: 'Price Note' },
          { id: 'signpost', label: 'Signpost' },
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
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setTool('brush');
        setOpenGroup(null);
        return;
      }
      if (e.altKey) {
        const k = e.key.toLowerCase();
        const map = { t: 'tl', h: 'hl', j: 'hray', v: 'vl', c: 'cross_line', f: 'fib', n: 'note', m: 'measure' };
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
  const selCount = getSelectedCount(sym);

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
          <div
            key={g.id}
            className="wd-draw-group-wrap"
            onMouseEnter={() => { if (openGroup && openGroup !== g.id) setOpenGroup(g.id); }}
          >
            <button
              type="button"
              className={'wd-draw-btn ' + (isActive ? 'active' : '')}
              onClick={() => {
                if (isActive) {
                  setOpenGroup(isOpen ? null : g.id);
                } else {
                  setTool(chosenId);
                  if (g.id !== 'cursors') setOpenGroup(g.id);
                  else setOpenGroup(null);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                setOpenGroup(isOpen ? null : g.id);
              }}
              title={`${g.label} (Click again or right-click for all tools)`}
              aria-label={g.label}
              aria-expanded={isOpen}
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
              <svg width="6" height="6" viewBox="0 0 6 6" fill="currentColor">
                <path d="M6 1v5H1z" />
              </svg>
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
        <ToolGlyph id="zoom" />
      </button>

      {/* Zoom Out */}
      <button
        type="button"
        className="wd-draw-btn"
        onClick={() => zoomChart(sym, 1.38)}
        title="Zoom Out Chart"
        aria-label="Zoom Out"
      >
        <ToolGlyph id="zoom_out" />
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
        <ToolGlyph id="magnet" />
      </button>

      {/* Stay in Drawing Mode */}
      <button
        type="button"
        className={'wd-draw-btn ' + (prefs.stayInMode ? 'active' : '')}
        onClick={() => setDrawPrefs({ stayInMode: !prefs.stayInMode })}
        title={prefs.stayInMode ? 'Stay in Drawing Mode: ON' : 'Stay in Drawing Mode'}
        aria-label="Stay in Drawing Mode"
      >
        <ToolGlyph id="stay" />
      </button>

      {/* Lock All Drawings */}
      <button
        type="button"
        className={'wd-draw-btn ' + (prefs.locked ? 'active' : '')}
        onClick={() => setDrawPrefs({ locked: !prefs.locked })}
        title={prefs.locked ? 'Drawings Locked' : 'Lock All Drawings'}
        aria-label="Lock All Drawings"
      >
        <ToolGlyph id="lock" />
      </button>

      {/* Hide All Drawings */}
      <button
        type="button"
        className={'wd-draw-btn ' + (prefs.hidden ? 'active' : '')}
        onClick={() => setDrawPrefs({ hidden: !prefs.hidden })}
        title={prefs.hidden ? 'Show All Drawings' : 'Hide All Drawings'}
        aria-label="Hide All Drawings"
      >
        <ToolGlyph id={prefs.hidden ? 'hide_off' : 'hide'} />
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
        <ToolGlyph id="undo" />
      </button>
      <button
        type="button"
        className="wd-draw-btn"
        disabled={prefs.locked || !canRedo(sym)}
        onClick={() => { if (!prefs.locked) redoDrawing(sym); }}
        title="Redo Drawing (Ctrl + Y)"
        aria-label="Redo Drawing"
      >
        <ToolGlyph id="redo" />
      </button>
      <button
        type="button"
        className={'wd-draw-btn ' + (selCount > 0 ? 'danger-ready' : '')}
        disabled={prefs.locked || !hasDrawings(sym)}
        onClick={() => {
          if (prefs.locked) return;
          if (selCount > 0) deleteSelectedDrawings(sym);
          else clearDrawings(sym);
        }}
        title={selCount > 0 ? `Delete ${selCount} Selected Drawing(s)` : 'Remove All Drawings'}
        aria-label={selCount > 0 ? 'Delete Selected Drawings' : 'Remove All Drawings'}
      >
        <ToolGlyph id="trash" />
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
