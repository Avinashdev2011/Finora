import { useState } from 'react';
import {
  FiAward, FiBook, FiShield, FiDownload, FiCheckCircle, FiSliders, FiUsers, FiPlusCircle, FiZap
} from 'react-icons/fi';
import {
  useLive, getS, mutate, notify, toastErr, equity,
  computeSkillMetrics, upsertJournalEntry, exportTradesCSV
} from '../lib/engine.js';
import { useAuth } from '../lib/auth.js';
import { fmt, inr, sg, cl, dt } from '../lib/util.js';
import { Card, Pills, Stat } from '../components/ui.jsx';

const SETUP_TAGS = ['Breakout', 'Pullback', 'VWAP Reclaim', 'Scalp', 'Option Spread', 'Swing', 'Discretionary'];
const EMOTION_TAGS = ['Focused', 'Disciplined', 'Neutral', 'FOMO', 'Impatient'];

const BASE_LEADERBOARD = [
  { rank: 1, name: 'AaravMehta_NSE', style: 'Index Options · Strangle', retPct: 34.8, winRate: 68.4, skill: 91, disc: 420 },
  { rank: 2, name: 'QuantVikram', style: 'Intraday Equity Momentum', retPct: 28.1, winRate: 63.0, skill: 87, disc: 385 },
  { rank: 3, name: 'NiftyScalper_Riya', style: '1m Precision Scalping', retPct: 22.4, winRate: 61.2, skill: 84, disc: 350 },
  { rank: 4, name: 'MCX_CrudeDesk', style: 'Evening Commodities', retPct: 16.9, winRate: 57.5, skill: 79, disc: 290 },
  { rank: 5, name: 'SwingArjun', style: 'Delivery & Bluechips', retPct: 11.4, winRate: 54.0, skill: 74, disc: 245 },
];

const INITIAL_BATTLES = [
  { id: 'nifty_weekly', title: 'NIFTY Weekly Options Sprint', segment: 'NFO Index Options', duration: 'Weekly (Thu Expiry)', traders: 38, maxTraders: 50, reward: '+150 Discipline Pts' },
  { id: 'discipline_cup', title: '1% Risk Rule Discipline Cup', segment: 'NSE Equities + SL Rule', duration: '7 Days', traders: 24, maxTraders: 50, reward: '+200 Discipline Pts' },
  { id: 'mcx_evening', title: 'MCX Evening Commodities Arena', segment: 'Crude Oil, Gold & Silver', duration: '5 Days (5PM–11:30PM)', traders: 19, maxTraders: 50, reward: '+120 Discipline Pts' },
];

export default function Journal() {
  useLive();
  const S = getS();
  const user = useAuth() || {};
  const [tab, setTab] = useState('journal');
  const [joinedBattles, setJoinedBattles] = useState(() => {
    try { return JSON.parse(localStorage.getItem('fiona.joined_battles') || '["discipline_cup"]'); } catch (e) { return ['discipline_cup']; }
  });
  const [customBattles, setCustomBattles] = useState([]);
  const [newBattleTitle, setNewBattleTitle] = useState('');

  const metrics = computeSkillMetrics();
  const prefs = S.tradingPrefs || {};
  const journalMap = new Map((S.journal || []).map((j) => [j.tradeId, j]));
  const trades = S.trades || [];

  const userReturnPct = S.start > 0 ? ((equity() - S.start) / S.start) * 100 : 0;
  const boardRows = [
    ...BASE_LEADERBOARD.map((r) => ({ ...r, isYou: false })),
    {
      name: user.name || S.name || 'You',
      style: 'Your Paper Desk',
      retPct: Number(userReturnPct.toFixed(2)),
      winRate: Number(metrics.winRate.toFixed(1)),
      skill: metrics.skillScore,
      disc: metrics.disciplinePoints,
      isYou: true,
    },
  ]
    .sort((a, b) => b.retPct - a.retPct || b.skill - a.skill)
    .map((r, i) => ({ ...r, rank: i + 1 }));

  const updateRule = (key, val) => {
    mutate((st) => {
      st.tradingPrefs = { ...(st.tradingPrefs || {}), [key]: val };
    });
    notify('Trading rule updated', 'ok');
  };

  const handleExportCSV = () => {
    try {
      const blob = new Blob([exportTradesCSV()], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiona-journal-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Trade journal CSV downloaded', 'ok');
    } catch (e) {
      toastErr('Failed to export CSV');
    }
  };

  const toggleJoinBattle = (id) => {
    const exists = joinedBattles.includes(id);
    const next = exists ? joinedBattles.filter((x) => x !== id) : [...joinedBattles, id];
    setJoinedBattles(next);
    try { localStorage.setItem('fiona.joined_battles', JSON.stringify(next)); } catch (e) {}
    notify(exists ? 'Left battle arena' : 'Joined paper trading battle!', 'ok');
  };

  const createBattle = (e) => {
    e.preventDefault();
    if (!newBattleTitle.trim()) return toastErr('Enter a battle name.');
    const id = 'custom_' + Date.now();
    setCustomBattles((prev) => [
      { id, title: newBattleTitle.trim(), segment: 'Multi-Asset NSE/NFO/MCX', duration: 'Custom Arena', traders: 1, maxTraders: 50, reward: '+100 Discipline Pts' },
      ...prev,
    ]);
    setJoinedBattles((prev) => [...prev, id]);
    setNewBattleTitle('');
    notify('Hosted new Trading Battle arena!', 'ok');
  };

  return (
    <div className="page">
      <div className="row between wrapr">
        <div>
          <h1>Trade Journal, Skill Score &amp; Leaderboard</h1>
          <div className="mut sm">Auto-logged paper trade journal, trade quality grading, pre-order discipline rules, and community battles.</div>
        </div>
        <div className="row g8">
          <button className="btn sm" onClick={handleExportCSV}>
            <FiDownload /> Export CSV
          </button>
        </div>
      </div>

      {/* Top Skill Score & Analytics KPIs */}
      <div className="grid g4" style={{ marginTop: 12 }}>
        <Card>
          <Stat
            label="Skill Score & Quality Grade"
            value={`${metrics.skillScore} / 100 (Grade ${metrics.grade})`}
            cls={metrics.skillScore >= 70 ? 'up' : ''}
          />
        </Card>
        <Card>
          <Stat
            label="Win Rate & Profit Factor"
            value={`${metrics.winRate.toFixed(1)}% · PF ${metrics.profitFactor.toFixed(2)}`}
          />
        </Card>
        <Card>
          <Stat
            label="Discipline Points"
            value={`${metrics.disciplinePoints} pts`}
            cls="up"
          />
        </Card>
        <Card>
          <Stat
            label="Pre-Order Rule Guard"
            value={prefs.rulesEnabled ? 'ACTIVE' : 'OFF (Optional)'}
            cls={prefs.rulesEnabled ? 'up' : ''}
          />
        </Card>
      </div>

      <div className="row between wrapr" style={{ marginTop: 14 }}>
        <Pills
          label="Journal Sections"
          value={tab}
          onChange={setTab}
          options={[
            ['journal', `Auto Trade Journal (${trades.length})`],
            ['rules', 'Pre-Trade Rules'],
            ['leaderboard', 'Leaderboard & Battles'],
          ]}
        />
      </div>

      {/* TAB 1: Auto-filled Journal */}
      {tab === 'journal' && (
        <Card
          title="Auto-Filled Trade Journal"
          actions={<span className="mut sm">Tag your setups and review execution discipline on every trade.</span>}
          style={{ marginTop: 10 }}
        >
          {!trades.length ? (
            <div className="empty">No executed trades yet. Place paper trades in TradeOne, Multi-Chart, or Option Chain and they appear here automatically.</div>
          ) : (
            <div className="scroll">
              <table className="tbl">
                <thead>
                  <tr>
                    <th className="l">Time</th>
                    <th className="l">Instrument</th>
                    <th>Side / Qty</th>
                    <th>Fill Price</th>
                    <th>Realized P&amp;L</th>
                    <th>Setup Tag</th>
                    <th>Mindset</th>
                    <th className="l">Reflection Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {trades.slice(0, 60).map((t) => {
                    const j = journalMap.get(t.id) || {};
                    return (
                      <tr key={t.id}>
                        <td className="l mut sm">{dt(t.ts)}</td>
                        <td className="l"><b>{t.label || t.iid}</b></td>
                        <td>
                          <span className={'tag ' + (t.side === 'BUY' ? 'buy' : 'sell')}>{t.side}</span>{' '}
                          <span className="mono">{t.qty}</span>
                        </td>
                        <td className="mono">₹{fmt(t.price)}</td>
                        <td className={'mono ' + cl(t.realized)}>{t.realized ? sg(t.realized) : 'Open Leg'}</td>
                        <td>
                          <select
                            className="mini"
                            value={j.setup || 'Discretionary'}
                            onChange={(e) => upsertJournalEntry(t.id, { setup: e.target.value })}
                          >
                            {SETUP_TAGS.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </td>
                        <td>
                          <select
                            className="mini"
                            value={j.emotion || 'Focused'}
                            onChange={(e) => upsertJournalEntry(t.id, { emotion: e.target.value })}
                          >
                            {EMOTION_TAGS.map((em) => <option key={em} value={em}>{em}</option>)}
                          </select>
                        </td>
                        <td className="l">
                          <input
                            type="text"
                            placeholder="Add review note..."
                            defaultValue={j.notes || ''}
                            onBlur={(e) => upsertJournalEntry(t.id, { notes: e.target.value })}
                            style={{ minWidth: 160, fontSize: 12 }}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* TAB 2: Pre-Trade Discipline Rules */}
      {tab === 'rules' && (
        <Card
          title="Pre-Trade Risk & Discipline Rules"
          actions={<span className="mut sm">Checked automatically before every paper order executes.</span>}
          style={{ marginTop: 10 }}
        >
          <div className="acct-toggles">
            <label className="acct-toggle-row">
              <span>
                <strong>Enable Pre-Order Rule Enforcement</strong>
                <small>Block orders that violate your daily trade cap, max position size, or daily loss circuit breaker (+10 Discipline Pts per compliant trade)</small>
              </span>
              <input
                type="checkbox"
                checked={!!prefs.rulesEnabled}
                onChange={(e) => updateRule('rulesEnabled', e.target.checked)}
              />
            </label>
          </div>

          <div className="grid g3" style={{ marginTop: 14 }}>
            <div className="acct-pref-item">
              <label htmlFor="rule-max-trades">Max Trades Per Day</label>
              <input
                id="rule-max-trades"
                type="number"
                min="1"
                max="500"
                className="mono"
                value={prefs.maxDailyTrades ?? 30}
                onChange={(e) => updateRule('maxDailyTrades', Math.max(1, parseInt(e.target.value, 10) || 30))}
              />
            </div>

            <div className="acct-pref-item">
              <label htmlFor="rule-max-risk">Max Capital Per Order (% of Equity)</label>
              <input
                id="rule-max-risk"
                type="number"
                min="1"
                max="100"
                className="mono"
                value={prefs.maxRiskPerOrderPct ?? 25}
                onChange={(e) => updateRule('maxRiskPerOrderPct', Math.min(100, Math.max(1, parseInt(e.target.value, 10) || 25)))}
              />
            </div>

            <div className="acct-pref-item">
              <label htmlFor="rule-max-loss">Daily Loss Circuit Breaker (₹)</label>
              <input
                id="rule-max-loss"
                type="number"
                min="500"
                step="1000"
                className="mono"
                value={prefs.dailyMaxLoss ?? 50000}
                onChange={(e) => updateRule('dailyMaxLoss', Math.max(500, parseInt(e.target.value, 10) || 50000))}
              />
            </div>
          </div>
        </Card>
      )}

      {/* TAB 3: Leaderboard & Battles */}
      {tab === 'leaderboard' && (
        <div className="grid g2" style={{ marginTop: 10 }}>
          <Card title="Fiona Paper Trading Leaderboard" actions={<span className="mut sm">Ranked by Return % &amp; Skill Score</span>} flush>
            <div className="scroll">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th className="l">Trader</th>
                    <th>Return</th>
                    <th>Win Rate</th>
                    <th>Skill</th>
                    <th>Discipline</th>
                  </tr>
                </thead>
                <tbody>
                  {boardRows.map((r) => (
                    <tr key={r.name} style={r.isYou ? { background: 'rgba(110, 82, 250, 0.12)' } : undefined}>
                      <td className="mono bold">#{r.rank}</td>
                      <td className="l">
                        <b>{r.name}{r.isYou ? ' (You)' : ''}</b>
                        <div className="mut sm">{r.style}</div>
                      </td>
                      <td className={'mono ' + cl(r.retPct)}>{r.retPct >= 0 ? '+' : ''}{r.retPct.toFixed(2)}%</td>
                      <td className="mono">{r.winRate}%</td>
                      <td className="mono bold">{r.skill}</td>
                      <td className="mono up">{r.disc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Trading Battles (Free Entry)">
            <form className="row g8" onSubmit={createBattle} style={{ marginBottom: 12 }}>
              <input
                className="grow"
                placeholder="Host a new Battle (e.g. BankNifty Expiry Challenge)"
                value={newBattleTitle}
                onChange={(e) => setNewBattleTitle(e.target.value)}
              />
              <button type="submit" className="btn pri sm">
                <FiPlusCircle /> Host Battle
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[...customBattles, ...INITIAL_BATTLES].map((b) => {
                const joined = joinedBattles.includes(b.id);
                return (
                  <div key={b.id} className="wd-pos-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <b>{b.title}</b>
                      <div className="mut sm">{b.segment} · {b.duration}</div>
                      <div className="sm up" style={{ marginTop: 2 }}>{b.traders + (joined ? 1 : 0)}/{b.maxTraders} Traders · {b.reward}</div>
                    </div>
                    <button
                      className={'btn sm ' + (joined ? 'sell' : 'pri')}
                      onClick={() => toggleJoinBattle(b.id)}
                    >
                      {joined ? 'Joined' : 'Join Battle'}
                    </button>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
