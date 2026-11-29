import { useState } from 'react';
import { useLive, getS, cancelGTT, cancelAllOrders, createBasket, deleteBasket, addBasketItem, removeBasketItem, execBasket, inst, notify, toastErr } from '../lib/engine.js';
import { fmt, dt } from '../lib/util.js';
import { openGTT } from '../lib/ui.js';
import { Card, Pills, Table, Seg, Field, SymbolPicker, Empty, ClosedBanner } from '../components/ui.jsx';
import { OrdersTable, TradesTable } from '../components/tables.jsx';
import { FiXCircle, FiPlusCircle, FiList, FiCheckCircle, FiActivity, FiLayers, FiX } from 'react-icons/fi';

export default function Orders() {
  useLive();
  const S = getS();
  const [tab, setTab] = useState('orders');
  const [orderFilter, setOrderFilter] = useState('ALL');

  const openOrders = S.orders.filter((o) => o.status === 'OPEN');
  const openCount = openOrders.length;
  const filledCount = S.orders.filter((o) => o.status === 'EXECUTED').length;
  const rejectedCount = S.orders.filter((o) => o.status === 'REJECTED').length;
  const gttCount = S.gtts.filter((g) => g.status === 'ACTIVE').length;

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
