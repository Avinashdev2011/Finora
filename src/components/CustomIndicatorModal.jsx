import { useEffect, useMemo, useState } from 'react';
import { FiX, FiCode, FiCheck, FiSliders, FiAlertCircle, FiDownload } from 'react-icons/fi';
import { CUSTOM_PRESETS, DEFAULT_IND_CONFIG, evaluateCustomFormula } from '../lib/customInd.js';
import { agg, TF } from '../lib/market.js';

const COLOR_SWATCHES = ['#2962FF', '#22C55E', '#F59E0B', '#EF4444', '#A855F7', '#06B6D4', '#EC4899', '#84CC16'];

export default function CustomIndicatorModal({
  open,
  onClose,
  mode = 'custom', // 'custom' | 'settings'
  sym = 'RELIANCE',
  tf = '5m',
  editCustom = null,
  onSaveCustom = null,
  editBuiltIn = null, // { id, name, full, tag }
  builtInConfig = {},
  onSaveBuiltIn = null,
}) {
  // Custom indicator form state
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [formula, setFormula] = useState('ema(close, 9) - ema(close, 21)');
  const [placement, setPlacement] = useState('Pane');
  const [plotType, setPlotType] = useState('line'); // 'line' | 'hist' | 'area'
  const [color, setColor] = useState('#3B82F6');
  const [width, setWidth] = useState(1.6);
  const [refLevel, setRefLevel] = useState('0');
  const [showJson, setShowJson] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [jsonErr, setJsonErr] = useState('');

  // Built-in indicator settings state
  const [cfgState, setCfgState] = useState({});

  useEffect(() => {
    if (!open) return;
    if (mode === 'settings' && editBuiltIn) {
      const base = DEFAULT_IND_CONFIG[editBuiltIn.id] || {};
      const cur = builtInConfig[editBuiltIn.id] || {};
      setCfgState({ ...base, ...cur, placement: cur.placement || editBuiltIn.tag });
    } else if (editCustom) {
      setName(editCustom.name || 'Custom Indicator');
      setShortName(editCustom.short || editCustom.name || 'Custom');
      setFormula(editCustom.formula || 'ema(close, 9) - ema(close, 21)');
      setPlacement(editCustom.placement || 'Pane');
      setPlotType(editCustom.plotType || 'line');
      setColor(editCustom.color || '#3B82F6');
      setWidth(editCustom.width || 1.6);
      setRefLevel(editCustom.refLevel ?? '0');
    } else {
      setName('Custom Momentum');
      setShortName('CustMom');
      setFormula('ema(close, 9) - ema(close, 21)');
      setPlacement('Pane');
      setPlotType('line');
      setColor('#3B82F6');
      setWidth(1.6);
      setRefLevel('0');
    }
    setShowJson(false);
    setJsonErr('');
  }, [open, mode, editCustom, editBuiltIn, builtInConfig]);

  const previewEval = useMemo(() => {
    if (!open || mode !== 'custom') return null;
    try {
      const bars = agg(sym, TF[tf] || 5);
      const sample = (bars && bars.length)
        ? bars
        : Array.from({ length: 60 }, (_, i) => ({
            t: Date.now() - (60 - i) * 300000,
            o: 100 + i * 0.2,
            h: 102 + i * 0.2,
            l: 99 + i * 0.2,
            c: 101 + i * 0.2,
            v: 10000,
          }));
      const out = evaluateCustomFormula(formula, sample);
      let latest = null;
      for (let i = out.length - 1; i >= 0; i--) {
        if (out[i] != null && Number.isFinite(out[i])) { latest = out[i]; break; }
      }
      return { ok: true, latest };
    } catch (e) {
      return { ok: false, err: e.message || 'Invalid syntax' };
    }
  }, [open, mode, formula, sym, tf]);

  if (!open) return null;

  const handleSaveCustom = (e) => {
    e.preventDefault();
    if (!previewEval?.ok) return;
    const cleanName = (name || 'Custom Indicator').trim();
    const id = editCustom?.id || `custom_${Date.now().toString(36)}`;
    onSaveCustom?.({
      id,
      name: (shortName || cleanName).trim().slice(0, 18),
      full: cleanName,
      formula: formula.trim(),
      placement,
      plotType,
      color,
      width: Math.max(1, Math.min(4, Number(width) || 1.5)),
      refLevel: String(refLevel || '').trim(),
    });
    onClose();
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      if (!parsed || typeof parsed !== 'object' || !parsed.formula) {
        throw new Error('JSON must include a "formula" string');
      }
      setName(parsed.name || parsed.full || 'Imported Indicator');
      setShortName(parsed.short || parsed.name || 'Custom');
      setFormula(String(parsed.formula));
      if (parsed.placement === 'Overlay' || parsed.placement === 'Pane') setPlacement(parsed.placement);
      if (parsed.color) setColor(parsed.color);
      if (parsed.refLevel != null) setRefLevel(String(parsed.refLevel));
      setShowJson(false);
      setJsonErr('');
    } catch (err) {
      setJsonErr(err.message || 'Invalid JSON');
    }
  };

  return (
    <div className="tv-ind-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={mode === 'settings' ? 'Indicator Settings' : 'Custom Indicator Studio'}>
      <div className="tv-ind-modal tv-cust-modal" onClick={(e) => e.stopPropagation()}>
        <div className="tv-ind-hd">
          <div className="tv-ind-title">
            {mode === 'settings' ? <FiSliders size={16} /> : <FiCode size={16} />}
            <span>
              {mode === 'settings' && editBuiltIn
                ? `${editBuiltIn.full} — Settings`
                : editCustom ? `Edit Custom Indicator: ${editCustom.full}` : 'Create & Insert Custom Indicator'}
            </span>
          </div>
          <button type="button" className="tv-ind-close" onClick={onClose} aria-label="Close Custom Modal">
            <FiX size={16} />
          </button>
        </div>

        {mode === 'settings' && editBuiltIn ? (
          <div className="tv-cust-body">
            <div className="tv-cust-grid">
              {cfgState.period !== undefined && (
                <label className="tv-cust-field">
                  <span>Length / Period</span>
                  <input
                    type="number"
                    min={1}
                    max={400}
                    value={cfgState.period}
                    onChange={(e) => setCfgState((s) => ({ ...s, period: Math.max(1, parseInt(e.target.value, 10) || 14) }))}
                    aria-label="Indicator Period"
                  />
                </label>
              )}
              {cfgState.mult !== undefined && (
                <label className="tv-cust-field">
                  <span>Multiplier / StdDev</span>
                  <input
                    type="number"
                    step="0.1"
                    min={0.1}
                    max={10}
                    value={cfgState.mult}
                    onChange={(e) => setCfgState((s) => ({ ...s, mult: parseFloat(e.target.value) || 2 }))}
                    aria-label="Indicator Multiplier"
                  />
                </label>
              )}
              {cfgState.kPeriod !== undefined && (
                <label className="tv-cust-field">
                  <span>%K Period</span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={cfgState.kPeriod}
                    onChange={(e) => setCfgState((s) => ({ ...s, kPeriod: parseInt(e.target.value, 10) || 14 }))}
                  />
                </label>
              )}
              {cfgState.upper !== undefined && (
                <label className="tv-cust-field">
                  <span>Upper Band Level</span>
                  <input
                    type="number"
                    value={cfgState.upper}
                    onChange={(e) => setCfgState((s) => ({ ...s, upper: parseFloat(e.target.value) || 70 }))}
                  />
                </label>
              )}
              {cfgState.lower !== undefined && (
                <label className="tv-cust-field">
                  <span>Lower Band Level</span>
                  <input
                    type="number"
                    value={cfgState.lower}
                    onChange={(e) => setCfgState((s) => ({ ...s, lower: parseFloat(e.target.value) || 30 }))}
                  />
                </label>
              )}
              <label className="tv-cust-field">
                <span>Line Thickness (px)</span>
                <input
                  type="number"
                  step="0.2"
                  min={1}
                  max={4}
                  value={cfgState.width ?? 1.5}
                  onChange={(e) => setCfgState((s) => ({ ...s, width: parseFloat(e.target.value) || 1.5 }))}
                />
              </label>
              {editBuiltIn.id !== 'vol' && (
                <label className="tv-cust-field">
                  <span>Placement (Move Between Price &amp; Sub-Pane)</span>
                  <select
                    value={cfgState.placement || editBuiltIn.tag}
                    onChange={(e) => setCfgState((s) => ({ ...s, placement: e.target.value }))}
                    aria-label="Indicator Placement"
                  >
                    <option value="Overlay">Overlay on Price Chart</option>
                    <option value="Pane">Separate Sub-Pane</option>
                  </select>
                </label>
              )}
            </div>

            {cfgState.color !== undefined && (
              <div className="tv-cust-colors">
                <span>Plot Color</span>
                <div className="tv-cust-swatches">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={'tv-swatch ' + (cfgState.color === c ? 'on' : '')}
                      style={{ background: c }}
                      onClick={() => setCfgState((s) => ({ ...s, color: c }))}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={cfgState.color}
                    onChange={(e) => setCfgState((s) => ({ ...s, color: e.target.value }))}
                  />
                </div>
              </div>
            )}

            <div className="tv-ind-ft">
              <button
                type="button"
                className="to-btn-outline sm"
                onClick={() => {
                  const base = DEFAULT_IND_CONFIG[editBuiltIn.id] || {};
                  onSaveBuiltIn?.(editBuiltIn.id, { ...base, placement: editBuiltIn.tag });
                  onClose();
                }}
              >
                Reset Defaults
              </button>
              <button
                type="button"
                className="to-btn-primary sm"
                onClick={() => {
                  onSaveBuiltIn?.(editBuiltIn.id, cfgState);
                  onClose();
                }}
                aria-label="Apply Indicator Settings"
              >
                <FiCheck size={13} /> Apply Settings
              </button>
            </div>
          </div>
        ) : (
          <form className="tv-cust-body" onSubmit={handleSaveCustom}>
            {/* One-Click Formula Templates */}
            <div className="tv-cust-presets">
              <span className="mut">Templates:</span>
              {CUSTOM_PRESETS.map((pr) => (
                <button
                  key={pr.name}
                  type="button"
                  className="tv-preset-chip"
                  onClick={() => {
                    setName(pr.name);
                    setShortName(pr.short);
                    setFormula(pr.formula);
                    setPlacement(pr.placement);
                    setColor(pr.color);
                    setRefLevel(pr.refLevel);
                  }}
                  title={pr.desc}
                >
                  {pr.short}
                </button>
              ))}
              <button
                type="button"
                className="tv-preset-chip import"
                onClick={() => setShowJson((v) => !v)}
              >
                <FiDownload size={11} /> Import JSON
              </button>
            </div>

            {showJson && (
              <div className="tv-cust-json">
                <textarea
                  rows={3}
                  placeholder={'{"name":"My Spread","formula":"ema(close,9)-ema(close,21)","placement":"Pane","color":"#3B82F6","refLevel":"0"}'}
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                />
                {jsonErr && <div className="tv-cust-err"><FiAlertCircle size={12} /> {jsonErr}</div>}
                <button type="button" className="to-btn-outline sm" onClick={handleImportJson}>
                  Load Into Builder
                </button>
              </div>
            )}

            <div className="tv-cust-grid">
              <label className="tv-cust-field">
                <span>Indicator Name</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. VWAP Z-Score"
                  aria-label="Custom Indicator Name"
                />
              </label>
              <label className="tv-cust-field">
                <span>HUD Label</span>
                <input
                  type="text"
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value)}
                  placeholder="e.g. VWAP-Z"
                  aria-label="Custom HUD Label"
                />
              </label>
              <label className="tv-cust-field">
                <span>Placement</span>
                <select value={placement} onChange={(e) => setPlacement(e.target.value)} aria-label="Custom Indicator Placement">
                  <option value="Pane">Separate Sub-Pane</option>
                  <option value="Overlay">Overlay on Price Chart</option>
                </select>
              </label>
              <label className="tv-cust-field">
                <span>Plot Style</span>
                <select value={plotType} onChange={(e) => setPlotType(e.target.value)} aria-label="Plot Style">
                  <option value="line">Line</option>
                  <option value="area">Area</option>
                  <option value="hist">Histogram</option>
                </select>
              </label>
            </div>

            <label className="tv-cust-field full">
              <span>Formula Expression (Pine-Style OHLCV Functions)</span>
              <textarea
                rows={2}
                required
                className="tv-cust-formula mono"
                value={formula}
                onChange={(e) => setFormula(e.target.value)}
                placeholder="ema(close, 9) - ema(close, 21)"
                aria-label="Custom Indicator Formula"
              />
              <small className="mut">
                Series: <code>open, high, low, close, volume, hl2, hlc3</code> · Functions:{' '}
                <code>sma(x,n), ema(x,n), wma(x,n), hma(x,n), rsi(x,n), atr(n), cci(n), willr(n), mfi(n), vwap(), roc(x,n), stddev(x,n), highest(x,n), lowest(x,n)</code>
              </small>
            </label>

            <div className="tv-cust-grid">
              <label className="tv-cust-field">
                <span>Reference Lines (comma-separated, e.g. 70, 50, 30)</span>
                <input
                  type="text"
                  value={refLevel}
                  onChange={(e) => setRefLevel(e.target.value)}
                  placeholder="0 or 70, 30"
                />
              </label>
              <div className="tv-cust-colors">
                <span>Plot Color &amp; Width</span>
                <div className="tv-cust-swatches">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={'tv-swatch ' + (color === c ? 'on' : '')}
                      style={{ background: c }}
                      onClick={() => setColor(c)}
                    />
                  ))}
                  <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
                </div>
              </div>
            </div>

            <div className={'tv-cust-status ' + (previewEval?.ok ? 'ok' : 'bad')}>
              {previewEval?.ok ? (
                <>
                  <FiCheck size={13} />
                  <span>
                    Formula verified on {sym} ({tf}): latest output ={' '}
                    <b>{previewEval.latest != null ? previewEval.latest.toFixed(2) : 'n/a'}</b>
                  </span>
                </>
              ) : (
                <>
                  <FiAlertCircle size={13} />
                  <span>{previewEval?.err || 'Invalid expression'}</span>
                </>
              )}
            </div>

            <div className="tv-ind-ft">
              <button type="button" className="to-btn-outline sm" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="to-btn-primary sm"
                disabled={!previewEval?.ok}
                aria-label="Save & Add Indicator"
              >
                <FiCheck size={13} /> Save &amp; Apply to Chart
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
