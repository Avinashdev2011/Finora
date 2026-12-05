// Modular Canvas Geometry Renderer for TradingView-style Chart Drawing Tools

export const POINTER_TOOLS = new Set(['cursor', 'dot', 'arrow', 'multi_select']);
export const ONE_CLICK_TOOLS = new Set([
  'hl', 'hray', 'vl', 'cross_line',
  'anchored_vwap',
  'text_tool', 'anchored_text', 'note', 'anchored_note', 'callout', 'comment',
  'price_label', 'price_note', 'signpost', 'flag',
  'mark_up', 'mark_dn', 'mark_star', 'mark_target',
]);
export const TEXT_PROMPT_TOOLS = {
  text_tool: 'Chart Text',
  anchored_text: 'Anchored Note',
  note: 'Key Level',
  anchored_note: 'Pivot Note',
  callout: 'Breakout',
  comment: 'Setup Comment',
  signpost: 'Market Event',
};
export const FREEHAND_TOOLS = new Set(['brush', 'hl_brush']);
export const MULTI_POINT_COUNTS = {
  // 3-point tools
  flat_top: 3,
  disjoint_ch: 3,
  pitchfork: 3,
  schiff_pf: 3,
  mod_schiff_pf: 3,
  inside_pf: 3,
  projection: 3,
  elliott_abc: 3,
  arc_tool: 3,
  curve: 3,
  // 4-point tools
  abcd: 4,
  tri_pattern: 4,
  elliott_wxy: 4,
  double_curve: 4,
  path_tool: 4,
  polyline: 4,
  // 5-point harmonic & drive patterns
  xabcd: 5,
  cypher: 5,
  three_drives: 5,
  // 6-point wave & structure patterns
  elliott: 6,
  elliott_abcde: 6,
  elliott_wxyxz: 6,
  head_shoulders: 6,
};

function drawTag(g, x, y, text, bg, fg = '#FFFFFF', maxRight = null) {
  g.save();
  g.font = '600 10.5px "JetBrains Mono", Inter, monospace';
  const w = g.measureText(text).width + 10;
  const boundR = maxRight || (g.canvas.width / (window.devicePixelRatio || 1)) - 66;
  const rx = Math.max(4, Math.min(x, boundR - w));
  const ry = Math.max(4, y - 18);
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect ? g.roundRect(rx, ry, w, 17, 4) : g.rect(rx, ry, w, 17);
  g.fill();
  g.fillStyle = fg;
  g.fillText(text, rx + 5, ry + 12);
  g.restore();
}

function countBarsBetween(bars, t1, t2) {
  if (!bars || !bars.length) return 0;
  const lo = Math.min(t1, t2), hi = Math.max(t1, t2);
  let c = 0;
  for (let i = 0; i < bars.length; i++) {
    if (bars[i].time >= lo && bars[i].time <= hi) c++;
  }
  return Math.max(1, c - 1);
}

function renderLineAndChannel(g, d, { toX, toY, W, H, bars, fmtFn }) {
  const x1 = toX(d.a.t), y1 = toY(d.a.p);
  if (x1 == null || y1 == null) return;

  if (d.k === 'hl' || d.k === 'hray') {
    const startX = d.k === 'hl' ? 0 : x1;
    g.strokeStyle = '#3B82F6';
    g.beginPath(); g.moveTo(startX, y1); g.lineTo(W - 64, y1); g.stroke();
    drawTag(g, d.k === 'hl' ? 8 : x1 + 6, y1 + 8, fmtFn(d.a.p), '#2962FF');
    return;
  }
  if (d.k === 'vl') {
    g.strokeStyle = '#3B82F6';
    g.beginPath(); g.moveTo(x1, 0); g.lineTo(x1, H - 26); g.stroke();
    return;
  }
  if (d.k === 'cross_line') {
    g.strokeStyle = '#3B82F6';
    g.beginPath(); g.moveTo(0, y1); g.lineTo(W - 64, y1); g.moveTo(x1, 0); g.lineTo(x1, H - 26); g.stroke();
    return;
  }

  if (!d.b) return;
  const x2 = toX(d.b.t), y2 = toY(d.b.p);
  if (x2 == null || y2 == null) return;
  const dx = x2 - x1, dy = y2 - y1;

  g.strokeStyle = d.k === 'arrow_mark' ? '#F59E0B' : '#60A5FA';
  g.fillStyle = g.strokeStyle;

  if (d.k === 'ray' || d.k === 'ext_line') {
    const len = Math.hypot(dx, dy) || 1;
    const scale = 3000 / len;
    const sx = d.k === 'ext_line' ? x1 - dx * scale : x1;
    const sy = d.k === 'ext_line' ? y1 - dy * scale : y1;
    const ex = x1 + dx * scale;
    const ey = y1 + dy * scale;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
  } else if (d.k === 'channel') {
    const offY = Math.max(26, Math.abs(dy) * 0.45);
    g.fillStyle = 'rgba(59, 130, 246, 0.12)';
    g.beginPath();
    g.moveTo(x1, y1 - offY); g.lineTo(x2, y2 - offY);
    g.lineTo(x2, y2 + offY); g.lineTo(x1, y1 + offY);
    g.closePath();
    g.fill();
    g.strokeStyle = '#60A5FA';
    g.beginPath();
    g.moveTo(x1, y1 - offY); g.lineTo(x2, y2 - offY);
    g.moveTo(x1, y1 + offY); g.lineTo(x2, y2 + offY);
    g.stroke();
    g.setLineDash([4, 4]);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.setLineDash([]);
  } else if (d.k === 'reg_trend') {
    // True linear regression channel across bars within [t1..t2]
    const lo = Math.min(d.a.t, d.b.t), hi = Math.max(d.a.t, d.b.t);
    const sub = (bars || []).filter((b) => b.time >= lo && b.time <= hi);
    const leftX = Math.min(x1, x2), rightX = Math.max(x1, x2);
    if (sub.length >= 2) {
      const n = sub.length;
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      sub.forEach((b, i) => {
        sx += i; sy += b.close; sxx += i * i; sxy += i * b.close;
      });
      const denom = n * sxx - sx * sx || 1;
      const slope = (n * sxy - sx * sy) / denom;
      const intercept = (sy - slope * sx) / n;
      let varSum = 0;
      sub.forEach((b, i) => {
        const diff = b.close - (intercept + slope * i);
        varSum += diff * diff;
      });
      const std = Math.sqrt(varSum / n) || Math.abs(d.b.p - d.a.p) * 0.25 || 1;
      const pStart = intercept;
      const pEnd = intercept + slope * (n - 1);
      const yS = toY(pStart), yE = toY(pEnd);
      const ySUp = toY(pStart + std * 2), yEUp = toY(pEnd + std * 2);
      const ySDn = toY(pStart - std * 2), yEDn = toY(pEnd - std * 2);
      if (yS != null && yE != null && ySUp != null && yEUp != null && ySDn != null && yEDn != null) {
        g.fillStyle = 'rgba(239, 68, 68, 0.10)';
        g.beginPath(); g.moveTo(leftX, ySUp); g.lineTo(rightX, yEUp); g.lineTo(rightX, yE); g.lineTo(leftX, yS); g.closePath(); g.fill();
        g.fillStyle = 'rgba(59, 130, 246, 0.12)';
        g.beginPath(); g.moveTo(leftX, yS); g.lineTo(rightX, yE); g.lineTo(rightX, yEDn); g.lineTo(leftX, ySDn); g.closePath(); g.fill();
        g.strokeStyle = '#EF4444';
        g.beginPath(); g.moveTo(leftX, ySUp); g.lineTo(rightX, yEUp); g.stroke();
        g.strokeStyle = '#3B82F6';
        g.beginPath(); g.moveTo(leftX, ySDn); g.lineTo(rightX, yEDn); g.stroke();
        g.setLineDash([4, 4]);
        g.strokeStyle = '#F59E0B';
        g.beginPath(); g.moveTo(leftX, yS); g.lineTo(rightX, yE); g.stroke();
        g.setLineDash([]);
      }
    } else {
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
  } else {
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    if (d.k === 'arrow_mark') {
      const ang = Math.atan2(dy, dx);
      g.beginPath();
      g.moveTo(x2, y2);
      g.lineTo(x2 - 11 * Math.cos(ang - 0.45), y2 - 11 * Math.sin(ang - 0.45));
      g.lineTo(x2 - 11 * Math.cos(ang + 0.45), y2 - 11 * Math.sin(ang + 0.45));
      g.closePath();
      g.fill();
    }
    if (d.k === 'trend_angle') {
      const angRad = Math.atan2(-dy, dx);
      const deg = ((angRad * 180) / Math.PI);
      const rArc = Math.min(34, Math.max(18, Math.hypot(dx, dy) * 0.4));
      g.save();
      g.strokeStyle = 'rgba(96, 165, 250, 0.55)';
      g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 + rArc + 12, y1); g.stroke();
      g.setLineDash([]);
      g.beginPath();
      g.arc(x1, y1, rArc, dy <= 0 ? Math.atan2(dy, dx) : 0, dy <= 0 ? 0 : Math.atan2(dy, dx));
      g.stroke();
      drawTag(g, x1 + rArc + 14, y1 + 4, `${deg >= 0 ? '+' : ''}${deg.toFixed(1)}deg`, '#1E293B', '#60A5FA');
      g.restore();
    }
    if (d.k === 'info_line') {
      const diff = d.b.p - d.a.p;
      const pct = d.a.p ? (diff / d.a.p) * 100 : 0;
      const nb = countBarsBetween(bars, d.a.t, d.b.t);
      const txt = `${diff >= 0 ? '+' : ''}${fmtFn(diff)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) · ${nb}b`;
      drawTag(g, (x1 + x2) / 2, (y1 + y2) / 2, txt, '#1E293B', '#E2E8F0');
    }
  }
  g.beginPath(); g.arc(x1, y1, 3.2, 0, Math.PI * 2); g.arc(x2, y2, 3.2, 0, Math.PI * 2); g.fill();
}

function renderFibAndGann(g, d, { toX, toY, H, fmtFn }) {
  if (!d.b) return;
  const x1 = toX(d.a.t), y1 = toY(d.a.p);
  const x2 = toX(d.b.t), y2 = toY(d.b.p);
  if (x1 == null || y1 == null || x2 == null || y2 == null) return;

  const left = Math.min(x1, x2), right = Math.max(x1, x2);
  const span = Math.max(70, right - left);
  const top = Math.min(y1, y2), hBox = Math.max(20, Math.abs(y2 - y1));

  if (d.k === 'fib' || d.k === 'fib_ext') {
    const yMid = y1 + (y2 - y1) * 0.5;
    g.fillStyle = 'rgba(8, 153, 129, 0.12)';
    g.fillRect(left, Math.min(y1, yMid), span, Math.abs(yMid - y1));
    g.fillStyle = 'rgba(148, 163, 184, 0.09)';
    g.fillRect(left, Math.min(yMid, y2), span, Math.abs(y2 - yMid));

    g.setLineDash([4, 4]);
    g.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.setLineDash([]);

    const levels = d.k === 'fib'
      ? [[0, '#94A3B8'], [0.236, '#8B5CF6'], [0.382, '#60A5FA'], [0.5, '#089981'], [0.618, '#F59E0B'], [0.786, '#EC4899'], [1, '#94A3B8']]
      : [[0, '#94A3B8'], [0.618, '#60A5FA'], [1, '#089981'], [1.272, '#F59E0B'], [1.618, '#EF4444'], [2.618, '#A855F7']];

    g.font = '500 10.5px "JetBrains Mono", monospace';
    levels.forEach(([lvl, col]) => {
      const y = y1 + (y2 - y1) * lvl;
      const p = d.a.p + (d.b.p - d.a.p) * lvl;
      g.strokeStyle = col;
      g.beginPath(); g.moveTo(left, y); g.lineTo(left + span, y); g.stroke();
      g.fillStyle = col;
      g.textAlign = 'right';
      g.fillText(`${lvl} (${fmtFn(p)})`, left - 6, y + 3);
    });
    return;
  }

  if (d.k === 'fib_chan') {
    const slopeY = y2 - y1, dx = x2 - x1 || 100;
    const baseOff = Math.max(30, Math.abs(slopeY) * 0.4 + 30);
    [0, 0.382, 0.5, 0.618, 1].forEach((lvl, idx) => {
      g.strokeStyle = idx % 2 === 0 ? '#60A5FA' : '#089981';
      const dy = (lvl - 0.5) * baseOff * 2;
      g.beginPath(); g.moveTo(x1, y1 + dy); g.lineTo(x1 + dx, y2 + dy); g.stroke();
    });
    return;
  }

  if (d.k === 'fib_tz' || d.k === 'fib_time') {
    const unit = Math.max(12, Math.abs(x2 - x1) * 0.25);
    const fibNums = [0, 1, 2, 3, 5, 8, 13, 21];
    g.font = '600 10px "JetBrains Mono", monospace';
    fibNums.forEach((f, idx) => {
      const x = x1 + f * unit * (x2 >= x1 ? 1 : -1);
      g.strokeStyle = idx % 2 === 0 ? 'rgba(96, 165, 250, 0.65)' : 'rgba(245, 158, 11, 0.65)';
      g.beginPath(); g.moveTo(x, 12); g.lineTo(x, H - 26); g.stroke();
      g.fillStyle = '#94A3B8';
      g.fillText(String(f), x + 3, 24);
    });
    return;
  }

  if (d.k === 'fib_fan' || d.k === 'pitchfan' || d.k === 'gann_fan') {
    const ratios = d.k === 'gann_fan'
      ? [0.125, 0.25, 0.333, 0.5, 1, 2, 4, 8]
      : [0.236, 0.382, 0.5, 0.618, 0.786, 1];
    const palette = ['#94A3B8', '#60A5FA', '#089981', '#F59E0B', '#EC4899', '#A855F7'];
    ratios.forEach((r, idx) => {
      g.strokeStyle = palette[idx % palette.length];
      g.beginPath();
      g.moveTo(x1, y1);
      if (d.k === 'gann_fan') {
        const ex = x1 + (x2 - x1) * 1.8;
        const ey = y1 + (y2 - y1) * r * 1.8;
        g.lineTo(ex, ey);
      } else {
        g.lineTo(x2, y1 + (y2 - y1) * r);
      }
      g.stroke();
    });
    if (d.k === 'fib_fan') {
      g.setLineDash([3, 3]); g.strokeStyle = 'rgba(148,163,184,0.45)';
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.setLineDash([]);
    }
    return;
  }

  if (d.k === 'fib_circles' || d.k === 'fib_arcs' || d.k === 'fib_wedge') {
    const rad = Math.max(18, Math.hypot(x2 - x1, y2 - y1));
    [0.236, 0.382, 0.5, 0.618, 0.786, 1].forEach((r, idx) => {
      g.strokeStyle = idx % 2 === 0 ? '#60A5FA' : '#089981';
      g.beginPath();
      if (d.k === 'fib_arcs') {
        const start = y2 >= y1 ? 0 : Math.PI;
        g.arc(x1, y1, rad * r, start, start + Math.PI);
      } else if (d.k === 'fib_wedge') {
        const baseAng = Math.atan2(y2 - y1, x2 - x1);
        g.arc(x1, y1, rad * r, baseAng - 0.55, baseAng + 0.55);
      } else {
        g.arc(x1, y1, rad * r, 0, Math.PI * 2);
      }
      g.stroke();
    });
    if (d.k === 'fib_wedge') {
      const baseAng = Math.atan2(y2 - y1, x2 - x1);
      g.strokeStyle = '#94A3B8';
      g.beginPath();
      g.moveTo(x1, y1); g.lineTo(x1 + rad * Math.cos(baseAng - 0.55), y1 + rad * Math.sin(baseAng - 0.55));
      g.moveTo(x1, y1); g.lineTo(x1 + rad * Math.cos(baseAng + 0.55), y1 + rad * Math.sin(baseAng + 0.55));
      g.stroke();
    }
    return;
  }

  if (d.k === 'fib_spiral') {
    const maxR = Math.max(30, Math.hypot(x2 - x1, y2 - y1));
    g.strokeStyle = '#60A5FA';
    g.beginPath();
    for (let a = 0; a <= Math.PI * 6; a += 0.1) {
      const r = (a / (Math.PI * 6)) * maxR;
      const sx = x1 + r * Math.cos(a), sy = y1 + r * Math.sin(a);
      a === 0 ? g.moveTo(sx, sy) : g.lineTo(sx, sy);
    }
    g.stroke();
    return;
  }

  // Gann Box / Gann Square / Gann Square Fixed
  g.fillStyle = 'rgba(59, 130, 246, 0.06)';
  g.fillRect(left, top, span, hBox);
  g.strokeStyle = '#60A5FA';
  g.strokeRect(left, top, span, hBox);
  [0.25, 0.5, 0.75].forEach((lvl) => {
    g.strokeStyle = lvl === 0.5 ? '#F59E0B' : 'rgba(96, 165, 250, 0.45)';
    g.beginPath();
    g.moveTo(left, top + hBox * lvl); g.lineTo(left + span, top + hBox * lvl);
    g.moveTo(left + span * lvl, top); g.lineTo(left + span * lvl, top + hBox);
    g.stroke();
  });
  g.strokeStyle = 'rgba(8, 153, 129, 0.6)';
  g.beginPath();
  g.moveTo(left, top); g.lineTo(left + span, top + hBox);
  g.moveTo(left + span, top); g.lineTo(left, top + hBox);
  g.stroke();
}

export function resolvePosPrices(d) {
  const isLong = d.k === 'long_pos';
  const entryP = Number(d.a?.p) || 0;
  const rawB = Number(d.b?.p);
  const tpP = Number.isFinite(rawB) ? rawB : (isLong ? entryP * 1.01 : entryP * 0.99);
  const dist = Math.max(0.05, Math.abs(tpP - entryP));
  const slP = d.slP != null && Number.isFinite(Number(d.slP))
    ? Number(d.slP)
    : (isLong ? entryP - dist * 0.55 : entryP + dist * 0.55);
  const qty = Math.max(1, Number(d.qty) || 1);
  return { isLong, entryP, tpP, slP, qty };
}

function getProjectionBounds(d, x1, y1, x2, y2, toY = null) {
  const rawLeft = Math.min(x1, x2);
  const rw = Math.max(4, Math.abs(x2 - x1));
  const rh = Math.max(4, Math.abs(y2 - y1));
  if (d.k === 'long_pos' || d.k === 'short_pos') {
    const { isLong, tpP, slP } = resolvePosPrices(d);
    const wBox = Math.max(118, rw);
    const yTp = toY ? (toY(tpP) ?? y2) : y2;
    const ySl = toY ? toY(slP) : null;
    const tpEdge = Math.abs(yTp - y1) >= 16 ? yTp : (isLong ? y1 - 24 : y1 + 24);
    const fallbackSlH = Math.max(16, Math.round(Math.abs(tpEdge - y1) * 0.55));
    const slEdge = ySl != null && Math.abs(ySl - y1) >= 12 ? ySl : (isLong ? y1 + fallbackSlH : y1 - fallbackSlH);
    const top = Math.min(y1, tpEdge, slEdge);
    const bot = Math.max(y1, tpEdge, slEdge);
    return { left: rawLeft, right: rawLeft + wBox, top, bot, wBox, yTp: tpEdge, ySl: slEdge, isLong };
  }
  const top = Math.min(y1, y2);
  return { left: rawLeft, right: rawLeft + rw, top, bot: top + rh, rw, rh };
}

const MULTI_LABELS = {
  xabcd: ['X', 'A', 'B', 'C', 'D'],
  cypher: ['X', 'A', 'B', 'C', 'D'],
  three_drives: ['1', 'A', '2', 'B', '3'],
  abcd: ['A', 'B', 'C', 'D'],
  tri_pattern: ['A', 'B', 'C', 'D'],
  head_shoulders: ['LS', 'NL1', 'Head', 'NL2', 'RS', 'End'],
  elliott: ['0', '1', '2', '3', '4', '5'],
  elliott_abc: ['A', 'B', 'C'],
  elliott_abcde: ['0', 'A', 'B', 'C', 'D', 'E'],
  elliott_wxy: ['0', 'W', 'X', 'Y'],
  elliott_wxyxz: ['0', 'W', 'X', 'Y', 'X', 'Z'],
};

function renderMultiPointTools(g, d, { toX, toY }) {
  const pts = (d.pts || []).map((pt) => ({ x: toX(pt.t), y: toY(pt.p), p: pt.p })).filter((z) => z.x != null && z.y != null);
  if (!pts.length) return;

  // 3-point Pitchforks (Standard, Schiff, Modified Schiff, Inside)
  if (['pitchfork', 'schiff_pf', 'mod_schiff_pf', 'inside_pf'].includes(d.k)) {
    g.strokeStyle = '#60A5FA';
    g.beginPath();
    pts.forEach((pt, idx) => (idx === 0 ? g.moveTo(pt.x, pt.y) : g.lineTo(pt.x, pt.y)));
    g.stroke();
    if (pts.length >= 3) {
      const [p0, p1, p2] = pts;
      const mid12 = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      let origin = p0;
      if (d.k === 'schiff_pf') origin = { x: p0.x, y: (p0.y + p1.y) / 2 };
      else if (d.k === 'mod_schiff_pf') origin = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
      else if (d.k === 'inside_pf') origin = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
      const target = d.k === 'inside_pf' ? { x: (mid12.x + p2.x) / 2, y: (mid12.y + p2.y) / 2 } : mid12;
      const vx = target.x - origin.x, vy = target.y - origin.y;
      const scale = 3000 / Math.max(20, Math.hypot(vx, vy));
      g.strokeStyle = '#F59E0B';
      g.beginPath(); g.moveTo(origin.x, origin.y); g.lineTo(origin.x + vx * scale, origin.y + vy * scale); g.stroke();
      g.strokeStyle = '#60A5FA';
      [p1, p2].forEach((pr) => {
        g.beginPath(); g.moveTo(pr.x, pr.y); g.lineTo(pr.x + vx * scale, pr.y + vy * scale); g.stroke();
      });
      // Shaded channel band between prongs
      g.fillStyle = 'rgba(59, 130, 246, 0.08)';
      g.beginPath();
      g.moveTo(p1.x, p1.y); g.lineTo(p1.x + vx * scale, p1.y + vy * scale);
      g.lineTo(p2.x + vx * scale, p2.y + vy * scale); g.lineTo(p2.x, p2.y);
      g.closePath(); g.fill();
    }
    pts.forEach((pt) => {
      g.fillStyle = '#60A5FA';
      g.beginPath(); g.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2); g.fill();
    });
    return;
  }

  // 3-point Channels (Flat Top/Bottom & Disjoint Channel)
  if (d.k === 'flat_top' || d.k === 'disjoint_ch') {
    g.strokeStyle = '#60A5FA';
    if (pts.length >= 2) {
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[1].x, pts[1].y); g.stroke();
    }
    if (pts.length >= 3) {
      const y3b = d.k === 'flat_top' ? pts[2].y : pts[2].y + (pts[1].y - pts[0].y) * 0.5;
      g.fillStyle = 'rgba(59, 130, 246, 0.12)';
      g.beginPath();
      g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[1].x, pts[1].y);
      g.lineTo(pts[1].x, y3b); g.lineTo(pts[0].x, pts[2].y);
      g.closePath(); g.fill();
      g.beginPath(); g.moveTo(pts[0].x, pts[2].y); g.lineTo(pts[1].x, y3b); g.stroke();
    }
    pts.forEach((pt) => { g.fillStyle = '#60A5FA'; g.beginPath(); g.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2); g.fill(); });
    return;
  }

  // 3-point Projection wedge
  if (d.k === 'projection') {
    g.strokeStyle = '#60A5FA';
    g.beginPath();
    pts.forEach((pt, idx) => (idx === 0 ? g.moveTo(pt.x, pt.y) : g.lineTo(pt.x, pt.y)));
    g.stroke();
    if (pts.length >= 3) {
      g.fillStyle = 'rgba(8, 153, 129, 0.14)';
      g.beginPath();
      g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[1].x, pts[1].y); g.lineTo(pts[2].x, pts[2].y);
      g.closePath(); g.fill();
      const rad = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const a1 = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      const a2 = Math.atan2(pts[2].y - pts[0].y, pts[2].x - pts[0].x);
      g.beginPath(); g.arc(pts[0].x, pts[0].y, rad, Math.min(a1, a2), Math.max(a1, a2)); g.stroke();
    }
    return;
  }

  // Arc & Bezier Curve / Double Curve
  if (d.k === 'arc_tool' || d.k === 'curve' || d.k === 'double_curve') {
    g.strokeStyle = '#60A5FA';
    if (pts.length === 2) {
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[1].x, pts[1].y); g.stroke();
    } else if (pts.length >= 3 && (d.k === 'curve' || d.k === 'arc_tool')) {
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
      g.quadraticCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y);
      g.stroke();
      g.setLineDash([3, 3]); g.strokeStyle = 'rgba(148,163,184,0.45)';
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[1].x, pts[1].y); g.lineTo(pts[2].x, pts[2].y); g.stroke();
      g.setLineDash([]);
    } else if (pts.length >= 4 && d.k === 'double_curve') {
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
      g.bezierCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y, pts[3].x, pts[3].y);
      g.stroke();
    }
    pts.forEach((pt) => { g.fillStyle = '#60A5FA'; g.beginPath(); g.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2); g.fill(); });
    return;
  }

  // Path (with arrowhead) & Polyline
  if (d.k === 'path_tool' || d.k === 'polyline') {
    g.strokeStyle = d.k === 'path_tool' ? '#F59E0B' : '#60A5FA';
    g.beginPath();
    pts.forEach((pt, idx) => (idx === 0 ? g.moveTo(pt.x, pt.y) : g.lineTo(pt.x, pt.y)));
    g.stroke();
    if (d.k === 'path_tool' && pts.length >= 2) {
      const a = pts[pts.length - 2], b = pts[pts.length - 1];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      g.fillStyle = '#F59E0B';
      g.beginPath(); g.moveTo(b.x, b.y);
      g.lineTo(b.x - 10 * Math.cos(ang - 0.42), b.y - 10 * Math.sin(ang - 0.42));
      g.lineTo(b.x - 10 * Math.cos(ang + 0.42), b.y - 10 * Math.sin(ang + 0.42));
      g.closePath(); g.fill();
    }
    pts.forEach((pt) => { g.fillStyle = '#60A5FA'; g.beginPath(); g.arc(pt.x, pt.y, 3, 0, Math.PI * 2); g.fill(); });
    return;
  }

  // Harmonics, Chart Patterns & Elliott Waves
  const isWave = d.k.startsWith('elliott');
  g.strokeStyle = isWave ? '#3B82F6' : '#A855F7';
  g.beginPath();
  pts.forEach((pt, idx) => (idx === 0 ? g.moveTo(pt.x, pt.y) : g.lineTo(pt.x, pt.y)));
  g.stroke();
  if (!isWave && pts.length >= 3) {
    g.fillStyle = d.k === 'head_shoulders' ? 'rgba(245, 158, 11, 0.14)' : 'rgba(168, 85, 247, 0.14)';
    g.beginPath(); g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[1].x, pts[1].y); g.lineTo(pts[2].x, pts[2].y); g.closePath(); g.fill();
    if (pts.length >= 5) {
      g.beginPath(); g.moveTo(pts[2].x, pts[2].y); g.lineTo(pts[3].x, pts[3].y); g.lineTo(pts[4].x, pts[4].y); g.closePath(); g.fill();
    }
  }
  const labels = MULTI_LABELS[d.k] || [];
  g.font = '700 11px "JetBrains Mono", monospace';
  pts.forEach((pt, idx) => {
    g.fillStyle = '#F59E0B';
    g.beginPath(); g.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2); g.fill();
    g.fillText(labels[idx] || String(idx + 1), pt.x + 5, pt.y - 6);
  });
}

function renderProjectionAndShapes(g, d, env) {
  if (Array.isArray(d.pts)) {
    renderMultiPointTools(g, d, env);
    return;
  }
  const { toX, toY, W, H, bars, fmtFn, ltp } = env;

  if (!d.b) return;
  const x1 = toX(d.a.t), y1 = toY(d.a.p);
  const x2 = toX(d.b.t), y2 = toY(d.b.p);
  if (x1 == null || y1 == null || x2 == null || y2 == null) return;

  const left = Math.min(x1, x2), top = Math.min(y1, y2);
  const rw = Math.max(4, Math.abs(x2 - x1)), rh = Math.max(4, Math.abs(y2 - y1));

  if (d.k === 'long_pos' || d.k === 'short_pos') {
    if (d.hiddenZones) return;
    const b = getProjectionBounds(d, x1, y1, x2, y2, toY);
    const { isLong, entryP, tpP, slP, qty } = resolvePosPrices(d);
    const rewardPts = isLong ? tpP - entryP : entryP - tpP;
    const riskPts = isLong ? entryP - slP : slP - entryP;
    const rr = riskPts > 0 && rewardPts > 0 ? (rewardPts / riskPts).toFixed(2) : '0.00';
    const rewPct = entryP > 0 ? (rewardPts / entryP) * 100 : 0;
    const riskPct = entryP > 0 ? (riskPts / entryP) * 100 : 0;
    const rewInr = Math.round(rewardPts * qty);
    const riskInr = Math.round(riskPts * qty);

    const tpTop = Math.min(y1, b.yTp), tpH = Math.max(14, Math.abs(b.yTp - y1));
    const slTop = Math.min(y1, b.ySl), slH = Math.max(14, Math.abs(b.ySl - y1));

    // Target zone (green) & Stop-Loss zone (red)
    g.fillStyle = 'rgba(8, 153, 129, 0.20)';
    g.fillRect(b.left, tpTop, b.wBox, tpH);
    g.fillStyle = 'rgba(242, 54, 69, 0.20)';
    g.fillRect(b.left, slTop, b.wBox, slH);

    // Borders for Target, Entry & Stop
    g.strokeStyle = 'rgba(8, 153, 129, 0.78)';
    g.beginPath(); g.moveTo(b.left, b.yTp); g.lineTo(b.right, b.yTp); g.stroke();
    g.strokeStyle = 'rgba(242, 54, 69, 0.78)';
    g.beginPath(); g.moveTo(b.left, b.ySl); g.lineTo(b.right, b.ySl); g.stroke();
    g.strokeStyle = d.locked ? '#F59E0B' : '#CBD5E1';
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(b.left, y1); g.lineTo(b.right, y1); g.stroke();

    // Live P&L pill calculation vs active market LTP
    let liveTxt = '';
    let entryBg = isLong ? '#089981' : '#F23645';
    if (Number.isFinite(ltp) && ltp > 0) {
      const pnlPts = isLong ? ltp - entryP : entryP - ltp;
      const pnlInr = Math.round(pnlPts * qty);
      liveTxt = ` | Live ${pnlInr >= 0 ? '+' : ''}Rs${Math.abs(pnlInr)}`;
      if (pnlInr < 0) entryBg = '#F23645';
    }

    drawTag(
      g,
      b.left + 6,
      isLong ? b.yTp - 3 : b.yTp + 19,
      `Target ${fmtFn(tpP)} (+${rewPct.toFixed(2)}% | +Rs${rewInr})`,
      '#089981',
      '#FFFFFF',
      W - 68
    );
    drawTag(
      g,
      b.left + 6,
      y1 - 3,
      `${isLong ? 'LONG' : 'SHORT'} @ ${fmtFn(entryP)} · Q:${qty} · R:R 1:${rr}${liveTxt}`,
      entryBg,
      '#FFFFFF',
      W - 68
    );
    drawTag(
      g,
      b.left + 6,
      isLong ? b.ySl + 21 : b.ySl - 3,
      `Stop ${fmtFn(slP)} (-${riskPct.toFixed(2)}% | -Rs${riskInr})`,
      '#F23645',
      '#FFFFFF',
      W - 68
    );
    return;
  }

  if (d.k === 'measure' || d.k === 'price_range' || d.k === 'date_range' || d.k === 'date_price_range') {
    const up = d.b.p >= d.a.p;
    g.fillStyle = up ? 'rgba(8, 153, 129, 0.16)' : 'rgba(242, 54, 69, 0.16)';
    g.fillRect(left, top, rw, rh);
    g.strokeStyle = up ? '#089981' : '#F23645';
    g.strokeRect(left, top, rw, rh);
    const diff = d.b.p - d.a.p;
    const pct = d.a.p ? (diff / d.a.p) * 100 : 0;
    const nb = countBarsBetween(bars, d.a.t, d.b.t);
    const lbl = d.k === 'date_range'
      ? `${nb} bars`
      : `${diff >= 0 ? '+' : ''}${fmtFn(diff)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) · ${nb} bars`;
    drawTag(g, left + rw / 2 - 48, top + rh + 22, lbl, up ? '#089981' : '#F23645');
    return;
  }

  if (d.k === 'forecast' || d.k === 'bars_pattern' || d.k === 'ghost_feed') {
    const up = d.b.p >= d.a.p;
    if (d.k === 'forecast') {
      g.fillStyle = up ? 'rgba(8, 153, 129, 0.14)' : 'rgba(242, 54, 69, 0.14)';
      g.fillRect(left, top, rw, rh);
      g.strokeStyle = up ? '#089981' : '#F23645';
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      const diff = d.b.p - d.a.p;
      const pct = d.a.p ? (diff / d.a.p) * 100 : 0;
      const nb = countBarsBetween(bars, d.a.t, d.b.t);
      drawTag(g, x2, y2 - 4, `${diff >= 0 ? '+' : ''}${fmtFn(diff)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) · ${nb}b`, up ? '#089981' : '#F23645');
    } else {
      // Bars Pattern / Ghost Feed candle projection silhouettes
      const lo = Math.min(d.a.t, d.b.t), hi = Math.max(d.a.t, d.b.t);
      const sample = (bars || []).filter((b) => b.time >= lo && b.time <= hi);
      g.fillStyle = 'rgba(59, 130, 246, 0.08)';
      g.fillRect(left, top, rw, rh);
      g.strokeStyle = 'rgba(59, 130, 246, 0.55)';
      g.strokeRect(left, top, rw, rh);
      const count = Math.max(8, Math.min(30, sample.length || 14));
      const bw = Math.max(3, rw / count);
      for (let i = 0; i < count; i++) {
        const refB = sample[i % Math.max(1, sample.length)];
        const ratio = refB ? (refB.close - refB.open) / Math.max(0.01, refB.high - refB.low) : (i % 2 ? 0.5 : -0.4);
        const cx = left + i * bw + bw * 0.5;
        const cy = y1 + (y2 - y1) * (i / count);
        const ch = Math.max(6, Math.abs(ratio) * 18);
        g.fillStyle = ratio >= 0 ? 'rgba(8, 153, 129, 0.42)' : 'rgba(242, 54, 69, 0.42)';
        g.fillRect(cx - bw * 0.3, cy - ch * 0.5, Math.max(2, bw * 0.6), ch);
      }
    }
    return;
  }

  if (d.k === 'frvp') {
    // Fixed Range Volume Profile computed from real candles inside [t1..t2]
    const lo = Math.min(d.a.t, d.b.t), hi = Math.max(d.a.t, d.b.t);
    const sub = (bars || []).filter((b) => b.time >= lo && b.time <= hi);
    g.fillStyle = 'rgba(41, 98, 255, 0.06)';
    g.fillRect(left, top, rw, rh);
    g.strokeStyle = 'rgba(96, 165, 250, 0.5)';
    g.strokeRect(left, top, rw, rh);
    if (sub.length) {
      let minP = Infinity, maxP = -Infinity;
      sub.forEach((b) => { if (b.low < minP) minP = b.low; if (b.high > maxP) maxP = b.high; });
      const rangeP = Math.max(0.05, maxP - minP);
      const nBins = 22;
      const bins = Array.from({ length: nBins }, () => ({ up: 0, dn: 0 }));
      sub.forEach((b) => {
        const mid = (b.high + b.low + b.close) / 3;
        const bi = Math.max(0, Math.min(nBins - 1, Math.floor(((mid - minP) / rangeP) * nBins)));
        const vol = Math.max(1, b.volume || 100);
        if (b.close >= b.open) bins[bi].up += vol; else bins[bi].dn += vol;
      });
      let maxV = 1, pocIdx = 0;
      bins.forEach((bn, idx) => { const tot = bn.up + bn.dn; if (tot > maxV) { maxV = tot; pocIdx = idx; } });
      const maxBarW = Math.max(24, rw * 0.62);
      bins.forEach((bn, idx) => {
        const binLow = minP + (idx / nBins) * rangeP;
        const binHigh = minP + ((idx + 1) / nBins) * rangeP;
        const yB1 = toY(binHigh), yB2 = toY(binLow);
        if (yB1 == null || yB2 == null) return;
        const bh = Math.max(2, Math.abs(yB2 - yB1) - 1);
        const tot = bn.up + bn.dn;
        const wUp = (bn.up / maxV) * maxBarW;
        const wDn = (bn.dn / maxV) * maxBarW;
        g.fillStyle = 'rgba(8, 153, 129, 0.45)';
        g.fillRect(left, Math.min(yB1, yB2), wUp, bh);
        g.fillStyle = 'rgba(242, 54, 69, 0.42)';
        g.fillRect(left + wUp, Math.min(yB1, yB2), wDn, bh);
        if (idx === pocIdx && tot > 0) {
          const yPoc = (yB1 + yB2) / 2;
          g.strokeStyle = '#F59E0B';
          g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(left, yPoc); g.lineTo(left + rw, yPoc); g.stroke();
          drawTag(g, left + rw + 4, yPoc + 6, `POC ${fmtFn((binLow + binHigh) / 2)}`, '#F59E0B', '#0B0E14');
        }
      });
    }
    return;
  }

  if (d.k === 'cyclic_lines' || d.k === 'time_cycles') {
    const stepX = Math.max(18, Math.abs(x2 - x1));
    const dir = x2 >= x1 ? 1 : -1;
    g.strokeStyle = '#60A5FA';
    for (let i = 0; i < 10; i++) {
      const cx = x1 + i * stepX * dir;
      if (cx < 0 || cx > W - 64) break;
      if (d.k === 'cyclic_lines') {
        g.beginPath(); g.moveTo(cx, 8); g.lineTo(cx, H - 26); g.stroke();
      } else {
        const nextCx = x1 + (i + 1) * stepX * dir;
        g.beginPath();
        g.arc((cx + nextCx) / 2, H - 28, stepX / 2, Math.PI, Math.PI * 2);
        g.stroke();
      }
    }
    return;
  }

  if (d.k === 'sine_line') {
    const period = Math.max(24, Math.abs(x2 - x1) * 2);
    const amp = Math.max(12, Math.abs(y2 - y1));
    const yMid = (y1 + y2) / 2;
    g.strokeStyle = '#26C2A8';
    g.beginPath();
    for (let px = Math.max(0, left - period); px <= Math.min(W - 64, left + period * 3); px += 3) {
      const sy = yMid - amp * Math.sin(((px - x1) / period) * Math.PI * 2);
      px === Math.max(0, left - period) ? g.moveTo(px, sy) : g.lineTo(px, sy);
    }
    g.stroke();
    return;
  }

  if (d.k === 'rc' || d.k === 'rot_rc') {
    g.fillStyle = d.k === 'rot_rc' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(59, 130, 246, 0.14)';
    g.fillRect(left, top, rw, rh);
    g.strokeStyle = d.k === 'rot_rc' ? '#F59E0B' : '#60A5FA';
    g.strokeRect(left, top, rw, rh);
    return;
  }

  if (d.k === 'circle') {
    const rad = Math.max(8, Math.hypot(x2 - x1, y2 - y1));
    g.fillStyle = 'rgba(59, 130, 246, 0.12)';
    g.strokeStyle = '#60A5FA';
    g.beginPath(); g.arc(x1, y1, rad, 0, Math.PI * 2); g.fill(); g.stroke();
    return;
  }

  if (d.k === 'ellipse') {
    g.fillStyle = 'rgba(59, 130, 246, 0.12)';
    g.strokeStyle = '#60A5FA';
    g.beginPath(); g.ellipse(left + rw / 2, top + rh / 2, Math.max(6, rw / 2), Math.max(6, rh / 2), 0, 0, Math.PI * 2);
    g.fill(); g.stroke();
    return;
  }

  if (d.k === 'triangle') {
    const apexX = (x1 + x2) / 2;
    const baseY = Math.max(y1, y2);
    const topY = Math.min(y1, y2);
    g.fillStyle = 'rgba(59, 130, 246, 0.14)';
    g.strokeStyle = '#60A5FA';
    g.beginPath(); g.moveTo(apexX, topY); g.lineTo(left, baseY); g.lineTo(left + rw, baseY); g.closePath();
    g.fill(); g.stroke();
  }
}

function renderBrushOrStamp(g, d, { toX, toY, bars, fmtFn }) {
  if (d.k === 'anchored_vwap') {
    const startIdx = (bars || []).findIndex((b) => b.time >= d.a.t);
    if (startIdx >= 0) {
      let pvSum = 0, vSum = 0, lastX = null, lastY = null, lastVwap = 0;
      g.strokeStyle = '#F59E0B';
      g.lineWidth = 2;
      g.beginPath();
      let started = false;
      for (let i = startIdx; i < bars.length; i++) {
        const b = bars[i];
        const tp = (b.high + b.low + b.close) / 3;
        const vol = Math.max(1, b.volume || 1);
        pvSum += tp * vol;
        vSum += vol;
        const vw = pvSum / vSum;
        const px = toX(b.time), py = toY(vw);
        if (px == null || py == null) continue;
        if (!started) { g.moveTo(px, py); started = true; } else { g.lineTo(px, py); }
        lastX = px; lastY = py; lastVwap = vw;
      }
      g.stroke();
      const ax = toX(d.a.t), ay = toY(bars[startIdx].close);
      if (ax != null && ay != null) {
        g.fillStyle = '#F59E0B';
        g.beginPath(); g.arc(ax, ay, 4, 0, Math.PI * 2); g.fill();
      }
      if (lastX != null && lastY != null) {
        drawTag(g, lastX + 6, lastY + 8, `AVWAP ${fmtFn(lastVwap)}`, '#F59E0B', '#0B0E14');
      }
    }
    return;
  }

  if (d.k === 'brush' || d.k === 'hl_brush') {
    const pts = (d.pts || []).map((pt) => ({ x: toX(pt.t), y: toY(pt.p) })).filter((z) => z.x != null && z.y != null);
    if (pts.length < 2) return;
    g.strokeStyle = d.k === 'hl_brush' ? 'rgba(245, 158, 11, 0.45)' : '#60A5FA';
    g.lineWidth = d.k === 'hl_brush' ? 10 : 2.2;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    pts.forEach((pt, i) => (i === 0 ? g.moveTo(pt.x, pt.y) : g.lineTo(pt.x, pt.y)));
    g.stroke();
    return;
  }

  const x = toX(d.a.t), y = toY(d.a.p);
  if (x == null || y == null) return;

  if (['text_tool', 'anchored_text', 'note', 'anchored_note', 'callout', 'comment', 'price_label', 'price_note', 'signpost'].includes(d.k)) {
    const txt = (d.k === 'price_note' || d.k === 'price_label')
      ? `₹${fmtFn(d.a.p)}`
      : (d.text || TEXT_PROMPT_TOOLS[d.k] || 'Note');
    if (d.k === 'callout' || d.k === 'comment' || d.k === 'price_note' || d.k === 'price_label' || d.k === 'signpost') {
      const bg = d.k === 'price_note' || d.k === 'price_label' ? '#2962FF' : d.k === 'comment' ? '#1E293B' : '#F59E0B';
      const fg = d.k === 'callout' || d.k === 'signpost' ? '#0B0E14' : '#FFFFFF';
      drawTag(g, x, y, txt, bg, fg);
    } else {
      g.fillStyle = d.k.startsWith('anchored') ? '#60A5FA' : '#F59E0B';
      g.font = '600 12px Inter, sans-serif';
      g.fillText(txt, x + 4, y - 4);
    }
    return;
  }

  if (d.k === 'flag') {
    g.strokeStyle = '#F59E0B';
    g.fillStyle = '#F59E0B';
    g.beginPath(); g.moveTo(x, y + 12); g.lineTo(x, y - 10); g.stroke();
    g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 12, y - 5); g.lineTo(x, y); g.closePath(); g.fill();
    return;
  }

  if (d.k === 'mark_up' || d.k === 'mark_dn') {
    const up = d.k === 'mark_up';
    g.fillStyle = up ? '#089981' : '#F23645';
    g.beginPath();
    if (up) {
      g.moveTo(x, y - 8); g.lineTo(x + 7, y + 5); g.lineTo(x - 7, y + 5);
    } else {
      g.moveTo(x, y + 8); g.lineTo(x + 7, y - 5); g.lineTo(x - 7, y - 5);
    }
    g.closePath();
    g.fill();
    return;
  }

  if (d.k === 'mark_star') {
    g.fillStyle = '#F59E0B';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 8 : 3.5;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const sx = x + r * Math.cos(a), sy = y + r * Math.sin(a);
      i === 0 ? g.moveTo(sx, sy) : g.lineTo(sx, sy);
    }
    g.closePath();
    g.fill();
    return;
  }

  if (d.k === 'mark_target') {
    g.strokeStyle = '#EF4444';
    g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.stroke();
  }
}

export function renderDrawingItem(g, d, env, isPreview = false) {
  g.save();
  g.lineWidth = 1.5;
  if (isPreview) g.setLineDash([4, 4]);

  if (['hl', 'hray', 'vl', 'cross_line', 'tl', 'ray', 'info_line', 'ext_line', 'trend_angle', 'channel', 'reg_trend', 'arrow_mark'].includes(d.k)) {
    renderLineAndChannel(g, d, env);
  } else if (d.k.startsWith('fib') || d.k.startsWith('gann') || d.k === 'pitchfan') {
    renderFibAndGann(g, d, env);
  } else if (
    Array.isArray(d.pts) && !['brush', 'hl_brush'].includes(d.k) ||
    ['long_pos', 'short_pos', 'forecast', 'bars_pattern', 'ghost_feed', 'frvp', 'cyclic_lines', 'time_cycles', 'sine_line',
      'price_range', 'date_range', 'date_price_range', 'measure', 'rc', 'rot_rc', 'circle', 'ellipse', 'triangle'].includes(d.k)
  ) {
    renderProjectionAndShapes(g, d, env);
  } else {
    renderBrushOrStamp(g, d, env);
  }

  g.restore();
}

function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

const BOX_SHAPES = new Set([
  'rc', 'rot_rc', 'ellipse', 'gann_box', 'gann_sq', 'gann_sq_fixed',
  'fib', 'fib_ext', 'long_pos', 'short_pos', 'reg_trend', 'frvp',
  'forecast', 'bars_pattern', 'ghost_feed', 'price_range', 'date_range', 'date_price_range',
]);

export function hitTestDrawing(d, mx, my, { toX, toY }) {
  const R = 11;
  if (Array.isArray(d.pts)) {
    for (let i = 0; i < d.pts.length; i++) {
      const px = toX(d.pts[i].t), py = toY(d.pts[i].p);
      if (px != null && py != null && Math.hypot(mx - px, my - py) <= R) {
        return { mode: 'pts', ptIdx: i };
      }
    }
    for (let i = 1; i < d.pts.length; i++) {
      const x1 = toX(d.pts[i - 1].t), y1 = toY(d.pts[i - 1].p);
      const x2 = toX(d.pts[i].t), y2 = toY(d.pts[i].p);
      if (x1 != null && y1 != null && x2 != null && y2 != null && distToSeg(mx, my, x1, y1, x2, y2) <= R) {
        return { mode: 'all', ptIdx: -1 };
      }
    }
    return null;
  }

  const x1 = d.a ? toX(d.a.t) : null, y1 = d.a ? toY(d.a.p) : null;
  const x2 = d.b ? toX(d.b.t) : null, y2 = d.b ? toY(d.b.p) : null;
  if ((d.k === 'long_pos' || d.k === 'short_pos') && x1 != null && y1 != null && x2 != null && y2 != null) {
    if (d.hiddenZones) return null;
    const b = getProjectionBounds(d, x1, y1, x2, y2, toY);
    const midX = (b.left + b.right) / 2;
    if (Math.hypot(mx - midX, my - b.yTp) <= R + 3 || (mx >= b.left - R && mx <= b.right + R && Math.abs(my - b.yTp) <= 8)) {
      return { mode: 'tp', ptIdx: 1 };
    }
    if (Math.hypot(mx - midX, my - b.ySl) <= R + 3 || (mx >= b.left - R && mx <= b.right + R && Math.abs(my - b.ySl) <= 8)) {
      return { mode: 'sl', ptIdx: 2 };
    }
    if (mx >= b.left - R && mx <= b.right + R && my >= b.top - R && my <= b.bot + R) {
      return { mode: 'all', ptIdx: -1 };
    }
    return null;
  }
  if (x1 != null && y1 != null && Math.hypot(mx - x1, my - y1) <= R) return { mode: 'a', ptIdx: 0 };
  if (x2 != null && y2 != null && Math.hypot(mx - x2, my - y2) <= R) return { mode: 'b', ptIdx: 1 };
  if (BOX_SHAPES.has(d.k) && x1 != null && y1 != null && x2 != null && y2 != null) {
    if (Math.hypot(mx - x2, my - y1) <= R) return { mode: 'tr', ptIdx: 2 };
    if (Math.hypot(mx - x1, my - y2) <= R) return { mode: 'bl', ptIdx: 3 };
  }

  if ((d.k === 'hl' || d.k === 'hray') && y1 != null && Math.abs(my - y1) <= R) {
    if (d.k === 'hl' || (x1 != null && mx >= x1 - R)) return { mode: 'all', ptIdx: -1 };
  }
  if (d.k === 'vl' && x1 != null && Math.abs(mx - x1) <= R) return { mode: 'all', ptIdx: -1 };
  if (d.k === 'cross_line' && ((x1 != null && Math.abs(mx - x1) <= R) || (y1 != null && Math.abs(my - y1) <= R))) {
    return { mode: 'all', ptIdx: -1 };
  }
  if (!d.b && x1 != null && y1 != null && Math.hypot(mx - x1, my - y1) <= 20) {
    return { mode: 'all', ptIdx: -1 };
  }
  if (x1 != null && y1 != null && x2 != null && y2 != null) {
    const b = getProjectionBounds(d, x1, y1, x2, y2, toY);
    const left = b.left - R, right = b.right + R;
    const top = b.top - R, bot = b.bot + R;
    if (BOX_SHAPES.has(d.k)) {
      if (mx >= left && mx <= right && my >= top && my <= bot) return { mode: 'all', ptIdx: -1 };
    } else if (distToSeg(mx, my, x1, y1, x2, y2) <= R) {
      return { mode: 'all', ptIdx: -1 };
    }
  }
  return null;
}

export function drawingIntersectsRect(d, rect, { toX, toY }) {
  const rx1 = Math.min(rect.x1, rect.x2), rx2 = Math.max(rect.x1, rect.x2);
  const ry1 = Math.min(rect.y1, rect.y2), ry2 = Math.max(rect.y1, rect.y2);
  if (Array.isArray(d.pts)) {
    return d.pts.some((pt) => {
      const px = toX(pt.t), py = toY(pt.p);
      return px != null && py != null && px >= rx1 && px <= rx2 && py >= ry1 && py <= ry2;
    });
  }
  const x1 = d.a ? toX(d.a.t) : null, y1 = d.a ? toY(d.a.p) : null;
  const x2 = d.b ? toX(d.b.t) : null, y2 = d.b ? toY(d.b.p) : null;
  if (d.k === 'hl' && y1 != null) return y1 >= ry1 && y1 <= ry2;
  if (d.k === 'vl' && x1 != null) return x1 >= rx1 && x1 <= rx2;
  if (x1 == null || y1 == null) return false;
  if (x2 == null || y2 == null) return x1 >= rx1 && x1 <= rx2 && y1 >= ry1 && y1 <= ry2;
  const b = getProjectionBounds(d, x1, y1, x2, y2, toY);
  return !(b.right < rx1 || b.left > rx2 || b.bot < ry1 || b.top > ry2);
}

export function renderSelectionHandles(g, d, { toX, toY }, isMulti = false) {
  const handles = [];
  if (Array.isArray(d.pts)) {
    for (const pt of d.pts) {
      const px = toX(pt.t), py = toY(pt.p);
      if (px != null && py != null) handles.push([px, py]);
    }
  } else {
    const x1 = d.a ? toX(d.a.t) : null, y1 = d.a ? toY(d.a.p) : null;
    const x2 = d.b ? toX(d.b.t) : null, y2 = d.b ? toY(d.b.p) : null;
    if ((d.k === 'long_pos' || d.k === 'short_pos') && x1 != null && y1 != null && x2 != null && y2 != null) {
      const b = getProjectionBounds(d, x1, y1, x2, y2, toY);
      const midX = (b.left + b.right) / 2;
      handles.push([midX, b.yTp], [midX, b.ySl], [b.left, y1], [b.right, y1]);
    } else {
      if (x1 != null && y1 != null) handles.push([x1, y1]);
      if (x2 != null && y2 != null) handles.push([x2, y2]);
      if (BOX_SHAPES.has(d.k) && x1 != null && y1 != null && x2 != null && y2 != null) {
        handles.push([x2, y1], [x1, y2]);
      }
    }
  }
  g.save();
  for (const [px, py] of handles) {
    g.fillStyle = isMulti ? '#DBEAFE' : '#FFFFFF';
    g.strokeStyle = isMulti ? '#1D4ED8' : '#2962FF';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(px, py, 5, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  g.restore();
}
