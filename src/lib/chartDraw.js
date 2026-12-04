// Modular Canvas Geometry Renderer for TradingView-style Chart Drawing Tools

export const POINTER_TOOLS = new Set(['cursor', 'dot', 'arrow', 'multi_select']);
export const ONE_CLICK_TOOLS = new Set([
  'hl', 'hray', 'vl', 'cross_line',
  'note', 'callout', 'price_note', 'flag',
  'mark_up', 'mark_dn', 'mark_star', 'mark_target',
]);
export const FREEHAND_TOOLS = new Set(['brush', 'hl_brush']);
export const MULTI_POINT_COUNTS = { xabcd: 5, elliott: 6 };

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

function renderProjectionAndShapes(g, d, { toX, toY, W, bars, fmtFn, ltp }) {
  if (d.k === 'xabcd' || d.k === 'elliott') {
    const pts = (d.pts || []).map((pt) => ({ x: toX(pt.t), y: toY(pt.p), p: pt.p })).filter((z) => z.x != null && z.y != null);
    if (!pts.length) return;
    g.strokeStyle = d.k === 'xabcd' ? '#A855F7' : '#3B82F6';
    g.beginPath();
    pts.forEach((pt, idx) => (idx === 0 ? g.moveTo(pt.x, pt.y) : g.lineTo(pt.x, pt.y)));
    g.stroke();
    if (d.k === 'xabcd' && pts.length >= 3) {
      g.fillStyle = 'rgba(168, 85, 247, 0.14)';
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[1].x, pts[1].y); g.lineTo(pts[2].x, pts[2].y); g.closePath(); g.fill();
      if (pts.length >= 5) {
        g.beginPath(); g.moveTo(pts[2].x, pts[2].y); g.lineTo(pts[3].x, pts[3].y); g.lineTo(pts[4].x, pts[4].y); g.closePath(); g.fill();
      }
    }
    const labels = d.k === 'xabcd' ? ['X', 'A', 'B', 'C', 'D'] : ['0', '1', '2', '3', '4', '5'];
    g.font = '700 11px "JetBrains Mono", monospace';
    pts.forEach((pt, idx) => {
      g.fillStyle = '#F59E0B';
      g.beginPath(); g.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2); g.fill();
      g.fillText(labels[idx] || String(idx), pt.x + 5, pt.y - 6);
    });
    return;
  }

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

  if (d.k === 'measure' || d.k === 'price_range' || d.k === 'date_range') {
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
      : `${diff >= 0 ? '+' : ''}${fmtFn(diff)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) · ${nb}b`;
    drawTag(g, left + rw / 2 - 48, top + rh + 22, lbl, up ? '#089981' : '#F23645');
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

function renderBrushOrStamp(g, d, { toX, toY, fmtFn }) {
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

  if (d.k === 'note' || d.k === 'callout' || d.k === 'price_note') {
    const txt = d.k === 'price_note' ? `₹${fmtFn(d.a.p)}` : (d.text || 'Key Level');
    if (d.k === 'callout' || d.k === 'price_note') {
      drawTag(g, x, y, txt, d.k === 'price_note' ? '#2962FF' : '#F59E0B', d.k === 'price_note' ? '#FFFFFF' : '#0B0E14');
    } else {
      g.fillStyle = '#F59E0B';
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

  if (['hl', 'hray', 'vl', 'cross_line', 'tl', 'ray', 'info_line', 'ext_line', 'channel', 'arrow_mark'].includes(d.k)) {
    renderLineAndChannel(g, d, env);
  } else if (d.k.startsWith('fib') || d.k.startsWith('gann') || d.k === 'pitchfan') {
    renderFibAndGann(g, d, env);
  } else if (['long_pos', 'short_pos', 'price_range', 'date_range', 'measure', 'rc', 'rot_rc', 'circle', 'triangle', 'xabcd', 'elliott'].includes(d.k)) {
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
  'rc', 'rot_rc', 'gann_box', 'gann_sq', 'gann_sq_fixed',
  'fib', 'fib_ext', 'long_pos', 'short_pos', 'price_range', 'date_range',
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
