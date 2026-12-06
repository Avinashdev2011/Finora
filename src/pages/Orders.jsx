import { useState } from 'react';
import { useLive, getS, cancelGTT, cancelAllOrders, createBasket, deleteBasket, addBasketItem, removeBasketItem, execBasket, inst, notify, toastErr, exportTradesCSV, addAlert, deleteAlert } from '../lib/engine.js';
import { fmt, dt } from '../lib/util.js';
import { openGTT } from '../lib/ui.js';
import { Card, Pills, Table, Seg, Field, SymbolPicker, Empty, ClosedBanner } from '../components/ui.jsx';
import { OrdersTable, TradesTable } from '../components/tables.jsx';
import { FiXCircle, FiPlusCircle, FiList, FiCheckCircle, FiActivity, FiLayers, FiX, FiDownload, FiBell } from 'react-icons/fi';

export default function Orders() {
  useLive();
  const S = getS();
  const [tab, setTab] = useState('orders');
  const [orderFilter, setOrderFilter] = useState('ALL');
  const [alertSym, setAlertSym] = useState('NIFTY');
  const [alertCond, setAlertCond] = useState('above');
  const [alertPx, setAlertPx] = useState('');
  const [alertPush, setAlertPush] = useState(false);

  const openOrders = S.orders.filter((o) => o.status === 'OPEN');
  const openCount = openOrders.length;
  const filledCount = S.orders.filter((o) => o.status === 'EXECUTED').length;
  const rejectedCount = S.orders.filter((o) => o.status === 'REJECTED').length;
  const gttCount = S.gtts.filter((g) => g.status === 'ACTIVE').length;
  const activeAlerts = (S.alerts || []).filter((a) => !a.done).length;

  const handleDownloadCSV = () => {
    try {
      const csv = exportTradesCSV();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiona-trades-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Trade history exported to CSV', 'ok');
    } catch (e) {
      toastErr('Failed to export CSV');
    }
  };

  const handleCreateAlert = (e) => {
    e.preventDefault();
    if (alertPush && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    const r = addAlert({ sym: alertSym, cond: alertCond, price: alertPx, push: alertPush });
    if (r.ok) setAlertPx('');
    else toastErr(r.msg);
  };

  const handleCancelAll = () => {
    if (!openCount) return;
    cancelAllOrders();
    notify(`Cancelled all ${openCount} open orders.`, 'ok');
  };

  return (
    <div className="page">
      <ClosedBanner seg="EQ" />

      <div className="row between wrapr">
        <div>
          <h1>Order Book & Trade Execution Logs</h1>
          <div className="mut sm">Live tracking of active pending orders, filled executions, conditional GTT triggers, and multi-leg order baskets.</div>
        </div>
        <div className="row g8">
          <button className="btn sm" onClick={handleDownloadCSV} title="Download full trade history as CSV">
            <FiDownload /> Export CSV
          </button>
          {openCount > 0 && (
            <button className="btn sell sm" onClick={handleCancelAll}>
              <FiXCircle /> Cancel All Open ({openCount})
            </button>
          )}
          {tab === 'gtt' && (
            <button className="btn pri sm" onClick={() => openGTT('RELIANCE', 'SELL')}>
              <FiPlusCircle /> New GTT Trigger
            </button>
          )}
        </div>
      </div>

      <div className="grid g4" style={{ marginTop: 12 }}>
        <Card>
          <div className="stat">
            <small>Open / Pending Orders</small>
            <b className={`mono ${openCount > 0 ? 'buy' : ''}`}>{openCount}</b>
            <span className="mut sm">Awaiting limit or trigger price</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <small>Executed Orders Today</small>
            <b className="mono up">{filledCount}</b>
            <span className="mut sm">Completed paper fills</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <small>Active GTT Rules</small>
            <b className="mono">{gttCount}</b>
            <span className="mut sm">Good-till-triggered triggers</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <small>Total Trade Book Fills</small>
            <b className="mono">{S.trades.length}</b>
            <span className="mut sm">Historical fills in session</span>
          </div>
        </Card>
      </div>

      <div className="row between wrapr" style={{ marginTop: 14 }}>
        <Pills
          label="Module View"
          value={tab}
          onChange={setTab}
          options={[
            ['orders', `Order Book${openCount ? ` (${openCount} open)` : ''}`],
            ['trades', `Trade Book (${S.trades.length})`],
            ['gtt', `GTT Orders${gttCount ? ` (${gttCount})` : ''}`],
            ['baskets', `Order Baskets (${S.baskets.length})`],
            ['alerts', `Price Alerts${activeAlerts ? ` (${activeAlerts})` : ''}`],
          ]}
        />

        {tab === 'orders' && (
          <Pills
            label="Filter Status"
            value={orderFilter}
            onChange={setOrderFilter}
            options={[
              ['ALL', `All (${S.orders.length})`],
              ['OPEN', `Open (${openCount})`],
              ['EXECUTED', `Executed (${filledCount})`],
              ['REJECTED', `Rejected (${rejectedCount})`],
            ]}
          />
        )}
      </div>

      {tab === 'orders' && (
        <Card flush style={{ marginTop: 10 }}>
          <OrdersTable limit={200} status={orderFilter} />
        </Card>
      )}

      {tab === 'trades' && (
        <Card flush style={{ marginTop: 10 }}>
          <TradesTable limit={200} />
        </Card>
      )}

      {tab === 'gtt' && (
        <Card
          title="Good Till Triggered (GTT) Conditional Orders"
          actions={<span className="mut sm">GTT triggers are monitored against real-time market ticks and place orders automatically.</span>}
          style={{ marginTop: 10 }}
        >
          <Table
            rows={S.gtts}
            rowKey={(g) => g.id}
            empty="No active GTT orders. Set a GTT rule from any stock details page or order ticket."
            cols={[
              { h: 'Created', l: 1, render: (g) => dt(g.ts) },
              { h: 'Instrument', l: 1, render: (g) => <b>{g.label}</b> },
              { h: 'Side', render: (g) => <span className={'tag ' + (g.side === 'BUY' ? 'buy' : 'sell')}>{g.side}</span> },
              { h: 'Type', render: (g) => g.kind },
              { h: 'Qty', render: (g) => g.qty },
              {
                h: 'Triggers',
                l: 1,
                render: (g) => g.legs.map((l) => `${l.dir === 'up' ? '≥' : '≤'} ₹${fmt(l.trig)}${l.price ? ' @ ₹' + fmt(l.price) : ' (market)'}`).join('  |  '),
              },
              {
                h: 'Status',
                render: (g) => <span title={g.note}>{g.status}</span>,
                cls: (g) => (g.status === 'TRIGGERED' ? 'up' : g.status === 'FAILED' ? 'dn' : ''),
              },
              {
                h: 'Action',
                render: (g) => (g.status === 'ACTIVE' ? <button className="btn sm sell" onClick={() => cancelGTT(g.id)}>Cancel</button> : null),
              },
            ]}
          />
        </Card>
      )}

      {tab === 'baskets' && (
        <div style={{ marginTop: 10 }}>
          <Baskets />
        </div>
      )}

      {tab === 'alerts' && (
        <div style={{ marginTop: 10 }}>
          <Card title="Create Price Alert" actions={<span className="mut sm">Real-time threshold monitor with optional browser/phone push alerts.</span>}>
            <form className="row wrapr g8" onSubmit={handleCreateAlert}>
              <SymbolPicker value={alertSym} onPick={setAlertSym} placeholder="Symbol (e.g. NIFTY, RELIANCE)" />
              <select className="mini" value={alertCond} onChange={(e) => setAlertCond(e.target.value)}>
                <option value="above">Crosses Above (&ge;)</option>
                <option value="below">Crosses Below (&le;)</option>
              </select>
              <input
                type="number"
                step="0.05"
                placeholder="Trigger Price (₹)"
                value={alertPx}
                onChange={(e) => setAlertPx(e.target.value)}
                style={{ minWidth: 140 }}
              />
              <label className="row g6 sm" style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={alertPush} onChange={(e) => setAlertPush(e.target.checked)} />
                <span>Push Notification</span>
              </label>
              <button type="submit" className="btn pri sm">
                <FiBell /> Set Alert
              </button>
            </form>
          </Card>

          <Card flush style={{ marginTop: 10 }}>
            <Table
              rows={S.alerts || []}
              rowKey={(a) => a.id || a.ts}
              empty="No price alerts created yet. Set an alert above or right-click directly on any price level inside the chart."
              cols={[
                { h: 'Created', l: 1, render: (a) => dt(a.ts) },
                { h: 'Symbol', l: 1, render: (a) => <b>{a.sym}</b> },
                { h: 'Condition', render: (a) => a.cond === 'below' ? 'Below ≤' : 'Above ≥' },
                { h: 'Target Price', render: (a) => <span className="mono">₹{fmt(a.price)}</span> },
                { h: 'Push', render: (a) => (a.push ? 'Enabled' : 'In-App') },
                { h: 'Status', render: (a) => <span className={a.done ? 'up' : 'buy'}>{a.done ? 'Triggered' : 'Active'}</span> },
                { h: 'Action', render: (a) => <button className="btn sm sell" onClick={() => deleteAlert(a.id || a.ts)}>Delete</button> },
              ]}
            />
          </Card>
        </div>
      )}
    </div>
  );
}

function Baskets() {
  const S = getS(), [name, setName] = useState('');
  return (
    <>
      <Card title="Create New Order Basket" actions={<span className="mut sm">Bundle multiple stocks and options into a single 1-click execution.</span>}>
        <div className="row">
          <input
            className="grow"
            placeholder="Basket Name (e.g. Nifty Banking Spread, Bluechip Momentum)"
            aria-label="Basket name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            className="btn pri"
            onClick={() => {
              if (!name.trim()) return toastErr('Please provide a basket name.');
              createBasket(name.trim());
              setName('');
              notify('Order basket created.', 'ok');
            }}
          >
            Create Basket
          </button>
        </div>
      </Card>

      <div style={{ marginTop: 14 }}>
        {S.baskets.length ? (
          <div className="grid g2">
            {S.baskets.map((b) => <BasketCard key={b.id} b={b} />)}
          </div>
        ) : (
          <Card><Empty>No order baskets created yet. Enter a name above to create one.</Empty></Card>
        )}
      </div>
    </>
  );
}

function BasketCard({ b }) {
  const [iid, setIid] = useState('RELIANCE');
  const [side, setSide] = useState('BUY');
  const [qty, setQty] = useState('1');
  const [product, setProduct] = useState('INTRADAY');

  const add = () => {
    const q = parseInt(qty, 10);
    if (!(q > 0)) return toastErr('Enter a valid quantity.');
    addBasketItem(b.id, { iid, side, qty: q, product, type: 'MARKET' });
    notify(`Added ${q} ${iid} to basket.`, 'ok', false);
  };

  return (
    <Card
      title={b.name}
      actions={
        <div className="row g6">
          <button className="btn sm pri" disabled={!b.items.length} onClick={() => execBasket(b.id)}>
            Execute Basket ({b.items.length})
          </button>
          <button className="btn sm sell" onClick={() => deleteBasket(b.id)}>
            Delete
          </button>
        </div>
      }
    >
      {b.items.length ? (
        <div className="scroll" style={{ marginBottom: 12 }}>
          <table className="tbl">
            <thead>
              <tr>
                <th className="l">Instrument</th>
                <th>Side</th>
                <th>Qty</th>
                <th>Product</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {b.items.map((it) => (
                <tr key={it.k}>
                  <td className="l"><b>{inst(it.iid)?.label || it.iid}</b></td>
                  <td><span className={'tag ' + (it.side === 'BUY' ? 'buy' : 'sell')}>{it.side}</span></td>
                  <td>{it.qty}</td>
                  <td>{it.product}</td>
                  <td>
                    <button className="btn sm sell" aria-label="Remove" onClick={() => removeBasketItem(b.id, it.k)}><FiX size={12} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No instruments in basket. Add items below.</Empty>
      )}

      <div className="tk" style={{ paddingTop: 10, borderTop: '1px solid var(--line)' }}>
        <SymbolPicker placeholder={'Search instrument: ' + iid} onPick={setIid} filter={(u) => u.seg === 'EQ' || u.seg === 'ETF'} />
        <div className="row" style={{ marginTop: 8 }}>
          <Seg label="Side" value={side} onChange={setSide} options={[['BUY', 'Buy', 'b'], ['SELL', 'Sell', 's']]} />
          <Pills label="Product" value={product} onChange={setProduct} options={[['INTRADAY', 'Intraday'], ['DELIVERY', 'Delivery']]} />
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <Field label="Quantity">
            <input className="mono mini" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <button className="btn" onClick={add}>+ Add Leg to Basket</button>
        </div>
      </div>
    </Card>
  );
}
export { notify };
