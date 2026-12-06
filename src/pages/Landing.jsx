import { useState, useEffect, useRef } from 'react';
import { Link, go } from '../lib/router.jsx';
import LandingHeader from '../components/LandingHeader.jsx';
import {
  FiTrendingUp, FiBarChart2, FiZap, FiLayers,
  FiShield, FiBook, FiArrowRight, FiCheck,
  FiChevronDown, FiChevronUp, FiX, FiActivity,
  FiAward, FiPieChart, FiDollarSign,
  FiStar, FiSliders, FiHelpCircle, FiGlobe,
  FiCode, FiCpu, FiTerminal, FiRefreshCw, FiCopy, FiExternalLink,
  FiHeart, FiRepeat, FiRadio, FiMonitor, FiTarget, FiAlertCircle
} from 'react-icons/fi';

/* ─── Static Data ─────────────────────────────────────────── */

const OPINIONS_DATA = [
  {
    id: 'ev',
    badge: 'AUTOMOTIVE & CLEAN ENERGY',
    title: 'EV Adoption & Battery Localization will surge in 2026',
    question: 'Do you believe domestic EV manufacturing and local battery cells will capture 25%+ market share?',
    consensus: '78% Bullish Consensus',
    catalysts: [
      'PLI scheme tranches active for advanced chemistry cells (ACC)',
      'State governments expanding 10,000+ electric bus tenders',
      'Expanding commercial fleet electrification with fast charging networks'
    ],
    basketName: 'Clean Mobility & Battery Basket',
    stocks: [
      { sym: 'TATAMOTORS', name: 'Tata Motors Passenger EV', price: '₹985.30', chg: '+3.42%', weight: '35%' },
      { sym: 'OLECTRA', name: 'Olectra Greentech', price: '₹1,640.00', chg: '+4.80%', weight: '25%' },
      { sym: 'EXIDEIND', name: 'Exide Industries (Lithium Giga)', price: '₹472.50', chg: '+2.15%', weight: '20%' },
      { sym: 'KPITTECH', name: 'KPIT Technologies (EV Software)', price: '₹1,510.20', chg: '+1.90%', weight: '20%' },
    ],
  },
  {
    id: 'defence',
    badge: 'AEROSPACE & NATIONAL DEFENCE',
    title: 'Make in India Defence exports will double by 2027',
    question: 'Will Indian aerospace & defence shipbuilders sustain record order-book-to-bill ratios?',
    consensus: '84% Bullish Consensus',
    catalysts: [
      'Capital acquisition budget mandated at 75% for domestic vendors',
      'Record export demand for indigenous helicopters, radar, and frigates',
      'Multi-year order books with average visibility of 4.5+ years'
    ],
    basketName: 'Indigenous Defence Power Basket',
    stocks: [
      { sym: 'HAL', name: 'Hindustan Aeronautics Ltd', price: '₹4,320.00', chg: '+2.85%', weight: '35%' },
      { sym: 'BEL', name: 'Bharat Electronics Ltd', price: '₹294.60', chg: '+1.75%', weight: '30%' },
      { sym: 'MAZDOCK', name: 'Mazagon Dock Shipbuilders', price: '₹4,110.00', chg: '+5.10%', weight: '20%' },
      { sym: 'BDL', name: 'Bharat Dynamics Ltd', price: '₹1,180.50', chg: '+3.20%', weight: '15%' },
    ],
  },
  {
    id: 'it',
    badge: 'AI & ENTERPRISE TECHNOLOGY',
    title: 'Enterprise GenAI spending is entering multi-year acceleration',
    question: 'Are global Fortune 500 tech clients ready to ramp up discretionary cloud and AI engineering budgets?',
    consensus: '69% Bullish Consensus',
    catalysts: [
      'BFSI and healthcare discretionary IT spend rebounding',
      'High-margin generative AI modernization contracts signing up',
      'Attrition dropping to 5-year lows, stabilizing operating margins'
    ],
    basketName: 'Next-Gen IT & AI Champions Basket',
    stocks: [
      { sym: 'TCS', name: 'Tata Consultancy Services', price: '₹4,120.50', chg: '+0.85%', weight: '35%' },
      { sym: 'INFY', name: 'Infosys Ltd (Topaz AI)', price: '₹1,842.10', chg: '+1.20%', weight: '30%' },
      { sym: 'COFORGE', name: 'Coforge Ltd', price: '₹7,450.00', chg: '+3.40%', weight: '20%' },
      { sym: 'PERSISTENT', name: 'Persistent Systems', price: '₹5,180.00', chg: '+2.65%', weight: '15%' },
    ],
  },
  {
    id: 'banks',
    badge: 'FINANCIAL SERVICES & CREDIT',
    title: 'Private Banks will maintain healthy credit growth & low NPAs',
    question: 'Will retail credit expansion and corporate capex loan demand outpace cost of deposit pressures?',
    consensus: '74% Bullish Consensus',
    catalysts: [
      'System-wide Gross NPA levels holding near multi-decade lows of <2.8%',
      'Retail unsecured credit normalization with strong Tier-1 capital buffers',
      'Digital banking scale reducing cost-to-income ratios'
    ],
    basketName: 'Private Banking Fortress Basket',
    stocks: [
      { sym: 'HDFCBANK', name: 'HDFC Bank Ltd', price: '₹1,532.10', chg: '+1.45%', weight: '40%' },
      { sym: 'ICICIBANK', name: 'ICICI Bank Ltd', price: '₹1,210.80', chg: '+1.80%', weight: '30%' },
      { sym: 'AXISBANK', name: 'Axis Bank Ltd', price: '₹1,165.40', chg: '+0.95%', weight: '15%' },
      { sym: 'KOTAKBANK', name: 'Kotak Mahindra Bank', price: '₹1,780.00', chg: '+1.10%', weight: '15%' },
    ],
  },
];

const ACTIVE_TRADER_TOOLS = [
  {
    icon: <FiZap size={20} />,
    title: 'Precision Scalping',
    tag: '1-SEC TICK FEEDS',
    desc: 'Lightning-fast 1-second order book updates with keyboard hotkeys, bracket orders, and instant execution without slippage delays.',
  },
  {
    icon: <FiActivity size={20} />,
    title: 'Advanced F&O Terminal',
    tag: 'NSE REAL-TIME GREEKS',
    desc: 'Full option chain with live Delta, Gamma, Theta, Vega and real-time open interest PCR heatmaps for NIFTY, BANKNIFTY & FINNIFTY.',
  },
  {
    icon: <FiRefreshCw size={20} />,
    title: 'Admin-Controlled Virtual Desk',
    tag: 'CONTROLLED ALLOCATION',
    desc: 'Virtual capital allocations and sandbox resets are managed centrally with strict permission controls and zero real money risk.',
  },
  {
    icon: <FiCpu size={20} />,
    title: '5× Margin Trading Simulator',
    tag: 'MTF SANDBOX',
    desc: 'Simulate high-leverage intraday trading across 1,200+ NSE equities with real-time maintenance margin calculations and zero liquidation risk.',
  },
  {
    icon: <FiRadio size={20} />,
    title: 'Live Market Pulse',
    tag: 'BREADTH & TICK SENTIMENT',
    desc: 'Real-time advance/decline ratios, intraday volume shockers, and sector rotation indicators giving you the true pulse of Dalal Street.',
  },
  {
    icon: <FiMonitor size={20} />,
    title: 'Single-Screen Pro Workstation',
    tag: 'ALL-IN-ONE DESK',
    desc: 'Multiple watchlists, multi-chart splits, live positions, pending orders, and simulated tradebook organized into one unified interface.',
  },
];

const ALGO_METRICS = [
  { val: '<99ms', label: 'API Response Latency', desc: 'Simulated matching engine speed' },
  { val: '10/order', label: 'Order Modifications', desc: 'Flexible trailing stop updates' },
  { val: '10,000', label: 'Orders / Day', desc: 'Generous sandbox rate limit' },
  { val: '10/sec', label: 'Order Throughput', desc: 'Burst frequency for HFT strategies' },
  { val: 'Free', label: 'Python & Webhooks', desc: 'Zero API subscription fees' },
];

const ALGO_CODE = {
  python: `# Fiona Paper Trading Python SDK
import fiona

client = fiona.PaperClient(api_key="fiona_sandbox_free")

# Place a simulated Bracket Order on NIFTY Option
order = client.orders.place(
    symbol="NIFTY24200CE",
    exchange="NFO",
    quantity=50,
    order_type="LIMIT",
    price=142.50,
    stop_loss=120.00,
    target=180.00
)

print(f"Paper Order Executed: {order.id} | Status: {order.status}")
print(f"Virtual Funds Remaining: ₹{client.account.balance():,}")`,

  javascript: `// Fiona Node.js / Browser Webhook Integration
import { FionaPaperTrader } from '@fiona/sdk';

const trader = new FionaPaperTrader({ token: 'fiona_sandbox_free' });

// Listen to real-time 1-sec tick feeds
trader.onTick('NSE:TATASTEEL', (tick) => {
  if (tick.price <= 160.00) {
    trader.buy({ symbol: 'TATASTEEL', qty: 100 });
    console.log('Automated Dip Buy Executed on Virtual Wallet!');
  }
});`,

  webhook: `// TradingView Webhook Alert JSON Payload
{
  "secret": "fiona_paper_sandbox",
  "symbol": "{{ticker}}",
  "action": "{{strategy.order.action}}",
  "contracts": "{{strategy.order.contracts}}",
  "price": "{{close}}",
  "virtual_account": "default_sandbox",
  "comment": "PineScript SuperTrend Breakout"
}`
};

const THEMATIC_POCKETS = [
  {
    name: 'India Defence Titans',
    tag: 'THEMATIC BASKET',
    cagr: '+48.2% 1Y Sim',
    stocksCount: '5 Stocks',
    desc: 'Leading public and private sector defence manufacturers benefiting from indigenous modernization orders.',
    leaders: 'HAL, BEL, Mazagon Dock, BDL',
  },
  {
    name: 'Green Energy & EV Wave',
    tag: 'THEMATIC BASKET',
    cagr: '+39.4% 1Y Sim',
    stocksCount: '6 Stocks',
    desc: 'Solar, wind, green hydrogen, and electric vehicle value-chain powerhouses across India.',
    leaders: 'Tata Motors, Suzlon, Olectra, Exide',
  },
  {
    name: 'Superstar Value Portfolios',
    tag: 'MARQUEE TRACKER',
    cagr: '+31.8% 1Y Sim',
    stocksCount: '8 Stocks',
    desc: 'Track and paper-trade the high-conviction holdings of India’s top marquee value investors.',
    leaders: 'Titan, Trent, Crisil, Federal Bank',
  },
  {
    name: 'Nifty Dividend Aristocrats',
    tag: 'STABILITY & INCOME',
    cagr: '+22.5% 1Y Sim',
    stocksCount: '6 Stocks',
    desc: 'Cash-flow rich bluechips with 10+ consecutive years of regular dividend payouts.',
    leaders: 'ITC, Coal India, Power Grid, IOCL',
  },
];

const SUITE_SLIDES = [
  { id: 0, title: 'Split Option Trader Desk', anchor: 'opinion-desk' },
  { id: 1, title: '123+ Indicators & 5Y Simulator', anchor: 'active-traders' },
  { id: 2, title: '77+ Drawing Tools & Live Positions', anchor: 'investors-edge' },
  { id: 3, title: 'Admin-Managed Virtual Sandbox', anchor: 'features' },
];

const SUITE_SHOWCASE_DATA = [
  {
    id: 0,
    anchor: 'opinion-desk',
    tag: 'SPLIT OPTION TRADER',
    title: 'Option Chain + Live Chart in One Split Desk.',
    subtitle: 'Analyze Open Interest, Max Pain, and Call/Put prices alongside the live option chart and docked Positions table.',
    points: [
      {
        title: 'OI Support, Max Pain & Resistance',
        desc: 'Instant visual strike badges plus an inline Spot divider keep key option levels clear at a glance.',
      },
      {
        title: '1-Click Call & Put Chart Switch',
        desc: 'Click any CE or PE contract price to load its live candlestick chart without closing the chain.',
      },
      {
        title: 'Docked Positions & Orders Drawer',
        desc: 'Track real-time option P&L, reverse positions, or square off directly below the chart.',
      },
    ],
    ctaText: 'Open Split Option Desk',
    ctaLink: '/signup',
    badge: 'Live NIFTY · BANKNIFTY · SENSEX',
    svg: '/assets/trading-platform.svg',
    svgAlt: 'Split Option Trader and Live Candlestick Workspace',
  },
  {
    id: 1,
    anchor: 'active-traders',
    tag: 'QUANT CHARTS & SIMULATOR',
    title: '123+ Studies, Custom Formulas & 5Y Replay.',
    subtitle: 'Build multi-pane chart setups with zero fluctuation, write custom Pine-style formulas, and replay 5 years of history.',
    points: [
      {
        title: '123+ Quantitative Indicators',
        desc: 'Includes Williams Alligator, Squeeze Momentum, Anchored VWAP, Ichimoku, RSI, MACD, Supertrend, and Bollinger Bands.',
      },
      {
        title: 'Custom Formula Studio',
        desc: 'Create, color, configure, and plot your own expression-based oscillators or price overlays live.',
      },
      {
        title: '5-Year Historical Bar Replay',
        desc: 'Select any custom date window across 5 years of market archives and step through candles bar-by-bar.',
      },
    ],
    ctaText: 'Launch Pro Charts',
    ctaLink: '/signup',
    badge: 'Smooth Multi-Pane Layout',
    svg: '/assets/quant-studies.svg',
    svgAlt: '123+ Quant Indicators and 5-Year Historical Bar Replay',
  },
  {
    id: 2,
    anchor: 'investors-edge',
    tag: '77+ DRAWING TOOLS & POSITIONS',
    title: 'Institutional Drafting & Live Position Tracking.',
    subtitle: 'Analyze structures with full vector tools and monitor open trades moving up or down directly on your price chart.',
    points: [
      {
        title: 'Full Vector Drafting Suite',
        desc: 'Regression Trend, Andrew Pitchforks, Fixed Range Volume Profile (POC), Anchored VWAP, Harmonics, and Elliott Waves.',
      },
      {
        title: 'Live Chart Position Up/Down Band',
        desc: 'See Entry Price, favorable/adverse shaded profit zone, live ticking P&L, Reverse, and 1-click Close right on canvas.',
      },
      {
        title: 'Long / Short R:R Position Tool',
        desc: 'Drag risk-to-reward target & stop zones interactively with candle-anchored precision.',
      },
    ],
    ctaText: 'Explore Pro Drafting',
    ctaLink: '/signup',
    badge: '77+ Crisp Vector Tools',
    svg: '/assets/vector-drafting.svg',
    svgAlt: 'Precision Vector Drafting, Fibonacci and Risk Reward Zones',
  },
  {
    id: 3,
    anchor: 'features',
    tag: 'SAFE PAPER TRADING',
    title: 'Controlled Virtual Capital. Zero Real Exposure.',
    subtitle: 'Practice Equities, Futures, Options, and MCX Commodities in a disciplined sandbox with strict execution controls.',
    points: [
      {
        title: 'Zero Financial Exposure',
        desc: 'Experience genuine intraday and evening MCX volatility without risking personal savings.',
      },
      {
        title: 'Admin-Controlled Capital Desk',
        desc: 'Virtual capital balances and account allocations are centrally managed by authorized administrators.',
      },
      {
        title: 'Market, Limit, SL & SL-L Tickets',
        desc: 'Trade via streamlined 1-click Market triggers or precision Limit and Stop-Loss order tickets.',
      },
    ],
    ctaText: 'Create Free Account',
    ctaLink: '/signup',
    badge: '100% Free · No Demat Required',
    svg: '/assets/safe-trading.svg',
    svgAlt: 'Safe Paper Trading Simulator with Zero Real Financial Risk',
  },
];

const TRENDING_TABS = [
  { id: 'gainers', label: 'Top Gainers' },
  { id: 'losers', label: 'Top Losers' },
  { id: 'fno', label: 'Most Active F&O' },
  { id: 'mcx', label: 'Commodities' },
];

const TRENDING_ITEMS = {
  gainers: [
    { sym: 'TATASTEEL', name: 'Tata Steel Ltd', ex: 'NSE', price: '₹164.20', chg: '+4.85%', high: '₹165.40', low: '₹157.00', vol: '42.8M', up: true },
    { sym: 'SUZLON', name: 'Suzlon Energy Ltd', ex: 'NSE', price: '₹68.45', chg: '+4.98%', high: '₹68.45', low: '₹65.10', vol: '112.4M', up: true },
    { sym: 'TATAMOTORS', name: 'Tata Motors Ltd', ex: 'NSE', price: '₹985.30', chg: '+3.42%', high: '₹992.00', low: '₹955.50', vol: '18.2M', up: true },
    { sym: 'RVNL', name: 'Rail Vikas Nigam Ltd', ex: 'NSE', price: '₹412.80', chg: '+6.10%', high: '₹418.00', low: '₹388.20', vol: '29.5M', up: true },
  ],
  losers: [
    { sym: 'INFY', name: 'Infosys Ltd', ex: 'NSE', price: '₹1,842.10', chg: '-2.15%', high: '₹1,885.00', low: '₹1,836.00', vol: '8.4M', up: false },
    { sym: 'TCS', name: 'Tata Consultancy Services', ex: 'NSE', price: '₹4,120.50', chg: '-1.85%', high: '₹4,198.00', low: '₹4,105.00', vol: '3.1M', up: false },
    { sym: 'WIPRO', name: 'Wipro Ltd', ex: 'NSE', price: '₹534.60', chg: '-1.62%', high: '₹545.00', low: '₹531.20', vol: '12.6M', up: false },
    { sym: 'HCLTECH', name: 'HCL Technologies Ltd', ex: 'NSE', price: '₹1,765.00', chg: '-1.45%', high: '₹1,795.00', low: '₹1,758.00', vol: '4.2M', up: false },
  ],
  fno: [
    { sym: 'NIFTY 24200 CE', name: 'Nifty Weekly Call', ex: 'NFO', price: '₹142.50', chg: '+24.6%', high: '₹158.00', low: '₹105.20', oi: '1.42 Cr', up: true },
    { sym: 'NIFTY 24100 PE', name: 'Nifty Weekly Put', ex: 'NFO', price: '₹88.20', chg: '-18.4%', high: '₹122.00', low: '₹82.50', oi: '1.18 Cr', up: false },
    { sym: 'BANKNIFTY 52000 CE', name: 'BankNifty Call', ex: 'NFO', price: '₹285.00', chg: '+31.2%', high: '₹310.00', low: '₹195.00', oi: '68.5 L', up: true },
    { sym: 'RELIANCE FUT', name: 'Reliance Near Month', ex: 'NFO', price: '₹2,994.00', chg: '+1.12%', high: '₹3,010.00', low: '₹2,965.00', oi: '42.1 L', up: true },
  ],
  mcx: [
    { sym: 'CRUDEOIL FUT', name: 'Crude Oil 100 BBL', ex: 'MCX', price: '₹6,480.00', chg: '+1.65%', high: '₹6,520.00', low: '₹6,390.00', vol: '18.4k Lots', up: true },
    { sym: 'GOLD 1KG', name: 'Gold 995 Purity', ex: 'MCX', price: '₹72,450.00', chg: '+0.42%', high: '₹72,620.00', low: '₹72,180.00', vol: '4.2k Lots', up: true },
    { sym: 'SILVER FUT', name: 'Silver 30 KG', ex: 'MCX', price: '₹86,200.00', chg: '+1.10%', high: '₹86,800.00', low: '₹85,400.00', vol: '9.8k Lots', up: true },
    { sym: 'NATURALGAS', name: 'Natural Gas 1250 mmBtu', ex: 'MCX', price: '₹242.30', chg: '+3.15%', high: '₹246.00', low: '₹235.00', vol: '22.1k Lots', up: true },
  ],
};

const BENTO_CARDS = [
  {
    tag: 'EQUITIES & ETFS',
    title: 'Zero Brokerage Equity Simulator',
    desc: 'Simulate long-term investing or trade 5× leveraged intraday positions across NSE and BSE with live order book depth.',
    metric: '5× Leverage',
    metricLabel: 'Intraday Equities',
    span: 2,
  },
  {
    tag: 'F&O OPTIONS',
    title: 'Options Chain & Greeks',
    desc: 'Real-time Delta, Theta, Vega, Gamma and interactive payoff charts for NIFTY and BANKNIFTY weekly expirations.',
    metric: '1-Sec',
    metricLabel: 'Live Greek Calculations',
    span: 1,
  },
  {
    tag: 'COMMODITIES',
    title: 'MCX Evening Market Desk',
    desc: 'Trade Crude Oil, Gold, Silver, and Natural Gas contracts with extended market sessions active until 11:30 PM.',
    metric: '11:30 PM',
    metricLabel: 'Extended Trading Hours',
    span: 1,
  },
  {
    tag: 'SIMULATED IPOS',
    title: 'Mainboard & SME IPO Sandbox',
    desc: 'Practice analyzing red-herring prospectuses and bidding in virtual IPO tranches with algorithmic allotment simulations.',
    metric: '100% Risk-Free',
    metricLabel: 'Simulated Allotment Odds',
    span: 2,
  },
];

const MARKET_TABS = [
  {
    id: 'stocks',
    label: 'Stocks & ETFs',
    headline: 'Zero-brokerage delivery & 5× intraday leverage',
    desc: 'Practice buying and selling large-cap, mid-cap, and index ETFs listed on NSE and BSE with live order book depth.',
    tags: ['NSE & BSE Listed', '5x Intraday', 'Zero Delivery Fee', 'Bracket & Cover Orders'],
    samples: [
      { name: 'NIFTY 50', type: 'Index', price: '₹24,150.80', change: '+1.12%' },
      { name: 'RELIANCE', type: 'Equity', price: '₹2,985.40', change: '+0.85%' },
      { name: 'HDFCBANK', type: 'Equity', price: '₹1,532.10', change: '+1.45%' },
    ],
  },
  {
    id: 'fno',
    label: 'Futures & Options',
    headline: 'Real-time Greeks, Open Interest & Scalping Terminal',
    desc: 'Trade NIFTY and BANKNIFTY weekly options with live Delta, Gamma, Theta, Vega and real-time payoff simulation.',
    tags: ['Option Chain', 'Live Greeks', 'OI Analysis', '1-Sec Precision Desk'],
    samples: [
      { name: 'NIFTY 24200 CE', type: 'Call Option', price: '₹142.50', change: '+18.4%' },
      { name: 'NIFTY 24100 PE', type: 'Put Option', price: '₹88.20', change: '-12.6%' },
      { name: 'BANKNIFTY FUT', type: 'Future', price: '₹51,840.00', change: '+0.92%' },
    ],
  },
  {
    id: 'mcx',
    label: 'Commodities (MCX)',
    headline: 'Evening trading sessions open until 11:30 PM',
    desc: 'Trade high-liquidity commodity contracts including Crude Oil, Gold, Silver, and Natural Gas on direct MCX tick feeds.',
    tags: ['MCX Direct', 'Evening Sessions', 'Crude Oil & Gold', 'Leveraged Contracts'],
    samples: [
      { name: 'CRUDEOIL FUT', type: 'Energy', price: '₹6,480 / bbl', change: '+1.65%' },
      { name: 'GOLD 1KG', type: 'Precious Metal', price: '₹72,450 / 10g', change: '+0.42%' },
      { name: 'SILVER FUT', type: 'Precious Metal', price: '₹86,200 / kg', change: '+1.10%' },
    ],
  },
];

const FEATURES = [
  {
    Icon: FiBarChart2,
    title: 'Stocks & ETFs',
    desc: 'Trade NSE and BSE listed stocks and ETFs with zero-brokerage delivery and 5× intraday leverage on live price feeds.',
  },
  {
    Icon: FiZap,
    title: 'Scalping Terminal',
    desc: 'Dual-chart 1-second precision desk with bracket orders, trailing stops, and tick-by-tick P&L simulation.',
  },
  {
    Icon: FiTrendingUp,
    title: 'Options Chain',
    desc: 'Full NSE option chain with live Black-Scholes Greeks — Delta, Gamma, Theta, Vega — and open interest analysis.',
  },
  {
    Icon: FiLayers,
    title: 'MCX Commodities',
    desc: 'Crude Oil, Gold, Silver, and Natural Gas futures with extended evening market sessions on live MCX feeds.',
  },
  {
    Icon: FiActivity,
    title: 'Smart Orders',
    desc: 'Market, Limit, SL, SL-M, Cover, Bracket, and GTT orders with full order book and trade history.',
  },
  {
    Icon: FiBook,
    title: 'Portfolio & Reports',
    desc: 'Day-wise P&L, holdings overview, tradebook, and performance analytics all in one place.',
  },
];

const ACADEMY_TRACKS = [
  {
    tag: 'F&O MASTERCLASS',
    title: 'Option Greeks Demystified',
    desc: 'Understand Delta, Gamma, Theta decay, and Vega volatility shifts with live simulated payoff diagrams.',
    lessons: '4 Interactive Modules · 15 Min Practice',
  },
  {
    tag: 'INTRADAY SCALPING',
    title: 'Price Action & Order Flow',
    desc: 'Master multi-timeframe support/resistance, EMA crossovers, and volume breakouts on 1-second feeds.',
    lessons: '6 Interactive Modules · 20 Min Practice',
  },
  {
    tag: 'RISK MANAGEMENT',
    title: 'The 1% Capital Preservation Rule',
    desc: 'Learn position sizing, bracket orders, trailing stop-losses, and drawdown prevention before going live.',
    lessons: '3 Interactive Modules · 10 Min Practice',
  },
  {
    tag: 'COMMODITIES',
    title: 'MCX Energy & Bullion Setups',
    desc: 'Trade Crude Oil inventory releases and Gold evening sessions from 5:00 PM to 11:30 PM with zero risk.',
    lessons: '5 Interactive Modules · 25 Min Practice',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Create a Free Account',
    desc: 'Sign up in under 30 seconds. No PAN, no Aadhaar, no bank account details required.',
  },
  {
    num: '02',
    title: 'Get ₹10 Lakh Capital',
    desc: 'Your paper trading wallet is instantly credited with ₹10,00,000 in virtual funds.',
  },
  {
    num: '03',
    title: 'Trade Real Markets',
    desc: 'Execute trades on real NSE, BSE, and MCX price action without risking a single rupee.',
  },
];

const PRICING = [
  { label: 'Account Opening', price: '₹0', note: '100% Free Forever' },
  { label: 'Virtual Paper Capital', price: '₹10,00,000', note: 'Pre-funded wallet' },
  { label: 'Brokerage & Platform', price: '₹0', note: 'Zero commissions' },
  { label: 'All Exchanges (NSE · BSE · MCX)', price: '₹0', note: 'Free live tick feeds' },
];

const COMPARE_FEATURES = [
  ['Virtual Trading Capital', '₹50 K – ₹10 L (Capped)', '₹10,00,000 + Admin Desk'],
  ['Subscription / Brokerage Fee', '₹99 – ₹499/mo or ₹2,999/yr', '₹0 Forever'],
  ['Daily Trades Limit', '15/day on Free tiers', 'Unlimited'],
  ['NSE, BSE, MCX & World Forex', 'Paid Pro tiers only', 'Included Free'],
  ['4-Chart Split + 1m / 2m / 3m + Hollow & Vol Candles', 'Paid Pro tiers only', 'Included Free'],
  ['Option Chain + Live Greeks + Payoff Builder', 'Paid Pro tiers only', 'Included Free'],
  ['5-Year Replay & Strategy Backtesting Engine', '2yr Limit / Paid Only', 'Full 5Y + Backtester Free'],
  ['Auto Trade Journal, Skill Score & Pre-Trade Rules', 'Paid / Limited 30d', 'Unlimited Free'],
  ['Leaderboard, Trading Battles & CSV Export', 'Paid Pro tiers only', 'Included Free'],
  ['Price Alerts, Market News & Learn (EN · हिं · ಕನ್ನಡ)', 'Paid Add-ons', 'Included Free'],
];

const FAQS = [
  {
    q: 'Is Fiona really 100% free to use?',
    a: 'Yes, completely free forever. Fiona is strictly an educational paper trading simulator. There are no subscription fees, no brokerage commissions, no account opening charges, and no hidden costs.',
  },
  {
    q: 'Do I need a Demat account or KYC?',
    a: 'No. Fiona uses simulated virtual money only. You do not need a Demat account, PAN card, Aadhaar, or any KYC documents.',
  },
  {
    q: 'Are the prices real-time?',
    a: 'Yes. Fiona receives live tick-by-tick feeds from NSE, BSE, and MCX. Only your capital and P&L are virtual.',
  },
  {
    q: 'Can I lose any real money?',
    a: 'Never. You trade with a ₹10,00,000 virtual balance. There are zero real deposits, zero withdrawals, and zero financial risk.',
  },
  {
    q: 'How is virtual paper trading capital managed?',
    a: 'Fiona uses administrator-controlled virtual capital for practice simulation. Users cannot deposit or withdraw real money, ensuring 100% risk-free learning.',
  },
  {
    q: 'Is this affiliated with a real broker?',
    a: 'No. Fiona is an independent educational simulator. No real trades or orders are placed with brokers or exchanges.',
  },
];

const STOCK_ALPHABETS = ['All', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];

const POPULAR_TAGS = [
  'NIFTY 50', 'BANKNIFTY', 'FINNIFTY', 'SENSEX', 'RELIANCE', 'TCS', 'HDFCBANK',
  'TATA MOTORS', 'SUZLON ENERGY', 'CRUDE OIL', 'GOLD 1KG', 'SILVER FUT', 'NATURAL GAS',
  'Option Greeks Calculator', 'Intraday Margin 5x', 'Zero Brokerage Paper Trade'
];

const LEGAL = {
  terms: {
    title: 'Terms of Service',
    items: [
      ['Acceptance', 'By using Fiona you agree it is strictly an educational paper trading simulator. No real financial transactions occur.'],
      ['Virtual Capital', 'The ₹10,00,000 virtual balance has zero real monetary value and cannot be withdrawn or transferred.'],
      ['Fair Use', 'Automated abuse or spamming of live WebSocket streams is prohibited and may result in account termination.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    items: [
      ['Data Minimization', 'Fiona does not collect PAN, Aadhaar, or bank account details. Only your email is stored to identify your paper trading journal.'],
      ['No Third-Party Sharing', 'Your data is never sold, rented, or shared with brokers, advertisers, or any third parties.'],
      ['Security', 'All account data is encrypted at rest and in transit using industry-standard protocols.'],
    ],
  },
  disclaimer: {
    title: 'Paper Trading Disclosures',
    items: [
      ['No Financial Advice', 'Nothing on Fiona constitutes investment advice, brokerage services, or financial planning guidance.'],
      ['Simulated vs. Real', 'Paper trading results may differ from live execution due to slippage, liquidity gaps, and market impact costs not modelled here.'],
      ['Regulatory Status', 'Fiona is not registered with SEBI, AMFI, or any Indian financial regulator. It is an educational tool only.'],
    ],
  },
};

const HERO_TICKER_ITEMS = [
  { sym: 'NIFTY 50', px: '25,698.90', chg: '+0.44%', up: true },
  { sym: 'SENSEX', px: '83,796.94', chg: '+0.41%', up: true },
  { sym: 'BANKNIFTY', px: '64,118.75', chg: '+1.33%', up: true },
  { sym: 'RELIANCE', px: '₹1,341.60', chg: '+0.44%', up: true },
  { sym: 'TCS', px: '₹2,546.00', chg: '+1.84%', up: true },
  { sym: 'ICICIBANK', px: '₹1,663.00', chg: '+1.22%', up: true },
  { sym: 'INFY', px: '₹1,171.30', chg: '+1.69%', up: true },
  { sym: 'TATASTEEL', px: '₹164.20', chg: '+4.85%', up: true },
  { sym: 'CRUDEOIL MCX', px: '₹6,480.00', chg: '+1.65%', up: true },
  { sym: 'GOLD 1KG', px: '₹72,450.00', chg: '+0.42%', up: true },
  { sym: 'USDINR', px: '₹84.42', chg: '+0.09%', up: true },
  { sym: 'NIFTY 25700 CE', px: '₹142.50', chg: '+18.4%', up: true },
];

/* ─── Main Component ───────────────────────────────────────── */

export default function Landing() {
  const [activeTab, setActiveTab] = useState('stocks');
  const [trendingTab, setTrendingTab] = useState('gainers');
  const [tradeCount, setTradeCount] = useState(50);
  const [openFaq, setOpenFaq] = useState(null);
  const [modal, setModal] = useState(null);
  const [selectedAlpha, setSelectedAlpha] = useState('All');
  const [convInput, setConvInput] = useState('');
  const [opinionIdx, setOpinionIdx] = useState(0);
  const [algoLang, setAlgoLang] = useState('python');
  const [copiedCode, setCopiedCode] = useState(false);
  const [selectedPocket, setSelectedPocket] = useState(0);
  const [activeSuiteTab, setActiveSuiteTab] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [statCounts, setStatCounts] = useState({ studies: 123, tools: 77, free: 100 });
  const heroWrapRef = useRef(null);
  const lpRootRef = useRef(null);
  const statsAnimatedRef = useRef(false);

  useEffect(() => {
    document.documentElement.classList.add('lp-mode');
    document.body.classList.add('lp-mode');
    const faqSchema = document.createElement('script');
    faqSchema.type = 'application/ld+json';
    faqSchema.id = 'fiona-faq-ld';
    faqSchema.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQS.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
    document.head.appendChild(faqSchema);
    return () => {
      document.documentElement.classList.remove('lp-mode');
      document.body.classList.remove('lp-mode');
      document.getElementById('fiona-faq-ld')?.remove();
    };
  }, []);

  // Scroll choreography: progress bar, header elevation, parallax, staggered reveals & count-up
  useEffect(() => {
    const root = lpRootRef.current;
    if (!root) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const syncScrollMetrics = () => {
      rafId = 0;
      const y = window.scrollY || window.pageYOffset || 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const prog = Math.min(1, Math.max(0, y / maxScroll));
      root.style.setProperty('--scroll-prog', prog.toFixed(4));
      if (!prefersReduced) {
        const pxOffset = Math.max(-36, Math.min(0, -y * 0.065));
        root.style.setProperty('--hero-parallax', `${pxOffset.toFixed(1)}px`);
      }
      root.classList.toggle('is-scrolled', y > 28);
      setShowScrollTop(y > 420);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncScrollMetrics);
    };

    syncScrollMetrics();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    const revealGroups = [
      { sel: '.lp-sec-hd, .lp-tabs-container, .lp-tab-content, .lp-calc-box, .lp-cmp-card', cls: 'lp-reveal' },
      { sel: '.lp-stat, .lp-suite-mini-card, .lp-academy-card, .lp-price-card, .lp-faq-item', cls: 'lp-reveal', stagger: 65 },
      { sel: '.lp-market-analytics-visual, .lp-academy-banner-text, .lp-pricing-banner-text, .lp-faq-side, .lp-cta-text', cls: 'lp-reveal-left' },
      { sel: '.lp-market-analytics-text, .lp-academy-banner-visual, .lp-pricing-banner-visual, .lp-cta-visual', cls: 'lp-reveal-right' },
      { sel: '.lp-footer-conv-card', cls: 'lp-reveal-zoom' },
      { sel: '.lp-footer-wordmark-wrap', cls: 'lp-wm-observe' },
    ];

    const allTargets = [];
    revealGroups.forEach(({ sel, cls, stagger }) => {
      const nodes = root.querySelectorAll(sel);
      nodes.forEach((el, idx) => {
        if (cls !== 'lp-wm-observe') {
          el.classList.add('lp-anim-target', cls);
        }
        if (stagger) {
          el.style.setProperty('--reveal-delay', `${Math.min((idx % 4) * stagger, 240)}ms`);
        }
        allTargets.push(el);
      });
    });

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      allTargets.forEach((el) => el.classList.add('is-visible'));
      return () => {
        if (rafId) window.cancelAnimationFrame(rafId);
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
      };
    }

    const statsBar = root.querySelector('.lp-stats');
    const runStatCountUp = () => {
      if (statsAnimatedRef.current) return;
      statsAnimatedRef.current = true;
      const start = performance.now();
      const duration = 720;
      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setStatCounts({
          studies: Math.max(1, Math.round(123 * eased)),
          tools: Math.max(1, Math.round(77 * eased)),
          free: Math.max(1, Math.round(100 * eased)),
        });
        if (t < 1) window.requestAnimationFrame(tick);
      };
      window.requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            if (entry.target === statsBar) runStatCountUp();
          } else if (entry.boundingClientRect.top > 0) {
            entry.target.classList.remove('is-visible');
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
    );

    allTargets.forEach((el) => io.observe(el));
    if (statsBar) io.observe(statsBar);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      io.disconnect();
    };
  }, []);

  const handleHeroPointerMove = (e) => {
    const el = heroWrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(1, rect.width);
    const y = (e.clientY - rect.top) / Math.max(1, rect.height);
    const rx = (0.5 - y) * 10;
    const ry = (x - 0.5) * 12;
    el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    el.style.setProperty('--px', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--py', `${(y * 100).toFixed(1)}%`);
  };

  const handleHeroPointerLeave = () => {
    const el = heroWrapRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  const handleSpotlightMove = (e) => {
    const card = e.currentTarget;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--sx', `${Math.round(e.clientX - r.left)}px`);
    card.style.setProperty('--sy', `${Math.round(e.clientY - r.top)}px`);
  };

  const handleCopyCode = () => {
    try {
      navigator.clipboard?.writeText(ALGO_CODE[algoLang]);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (e) { }
  };

  // Handle incoming section path (/pricing, /markets) or hash anchor (#trending, #markets)
  useEffect(() => {
    const handleSectionNav = () => {
      try {
        let raw = (location.hash || '').replace(/^#+/, '') || location.pathname || '';
        if (raw.startsWith('/')) raw = raw.slice(1);
        const targetId = raw.split('?')[0].toLowerCase().trim();
        const suiteMap = {
          'opinion-desk': 0, 'opinions': 0,
          'active-traders': 1, 'traders': 1,
          'investors-edge': 2, 'pockets': 2,
          'features': 3, 'platform': 3, 'trading-suite': 0
        };
        if (suiteMap[targetId] !== undefined) {
          setActiveSuiteTab(suiteMap[targetId]);
          setTimeout(() => {
            document.getElementById('trading-suite')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
          return;
        }
        if (targetId && document.getElementById(targetId)) {
          setTimeout(() => {
            document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }
      } catch (e) { }
    };

    handleSectionNav();
    window.addEventListener('popstate', handleSectionNav);
    window.addEventListener('hashchange', handleSectionNav);
    window.addEventListener('finora:navigate', handleSectionNav);
    return () => {
      window.removeEventListener('popstate', handleSectionNav);
      window.removeEventListener('hashchange', handleSectionNav);
      window.removeEventListener('finora:navigate', handleSectionNav);
    };
  }, []);

  const handleConvSubmit = (e) => {
    e.preventDefault();
    const val = convInput.trim();
    if (!val) {
      go('/signup');
      return;
    }
    if (/^\+?\d{10,13}$/.test(val.replace(/[\s-]/g, ''))) {
      go('/signup?phone=' + encodeURIComponent(val.replace(/[\s-]/g, '')));
    } else if (val.includes('@')) {
      go('/signup?email=' + encodeURIComponent(val));
    } else {
      go('/signup');
    }
  };

  const selectedMarket = MARKET_TABS.find((t) => t.id === activeTab) || MARKET_TABS[0];

  const goAction = (path) => () => go('/signup');
  const scrollTo = (id) => () => {
    const suiteMap = {
      'opinion-desk': 0, 'opinions': 0,
      'active-traders': 1, 'traders': 1,
      'investors-edge': 2, 'pockets': 2,
      'features': 3, 'platform': 3, 'trading-suite': 0
    };
    if (suiteMap[id] !== undefined) {
      setActiveSuiteTab(suiteMap[id]);
      document.getElementById('trading-suite')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (id === 'trending') {
      document.getElementById('markets')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (id === 'how') {
      document.getElementById('trading-suite')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Calculations for savings simulator
  const calculatedBrokerFee = tradeCount * 40; // ₹20 buy + ₹20 sell
  const annualSavings = calculatedBrokerFee * 12;

  return (
    <div className="lp" ref={lpRootRef}>

      {/* ── Single-Hue Reading Scroll Progress Bar ────────── */}
      <div className="lp-scroll-progress" aria-hidden="true" />

      {/* ── Header ─────────────────────────────────── */}
      <LandingHeader onScrollTo={scrollTo} />

      {/* ── Hero with Interactive Aurora, Tilt & Orbit Visual ── */}
      <section className="lp-hero" onPointerMove={handleHeroPointerMove} onPointerLeave={handleHeroPointerLeave}>
        <div className="lp-hero-aurora" aria-hidden="true" />
        <div className="lp-wrap lp-hero-grid">
          <div className="lp-hero-content">
            <p className="lp-eyebrow lp-anim lp-anim-1">
              <span className="lp-eyebrow-dot" /> NSE &nbsp;·&nbsp; BSE &nbsp;·&nbsp; MCX &nbsp;·&nbsp; 100% Free Paper Trading
            </p>
            <h1 className="lp-hero-h1 lp-anim lp-anim-2">
              Practice Trading.<br />
              <span className="lp-accent">Zero Financial Risk.</span>
            </h1>
            <p className="lp-hero-sub lp-anim lp-anim-3">
              Trade equities, futures, options, and commodities with <strong>₹10,00,000 in virtual funds</strong> on real-time exchange prices. No fees. No KYC. Free forever.
            </p>

            <div className="lp-hero-actions lp-anim lp-anim-4">
              <Link to="/signup" className="lp-btn-primary lp-btn-lg">
                Open Free Account <FiArrowRight size={16} />
              </Link>
              <Link to="/login" className="lp-btn-ghost lp-btn-lg">Log In</Link>
            </div>

            <ul className="lp-checks lp-anim lp-anim-5">
              {['100% Free Paper Trading', 'No Demat or KYC required', '₹10 Lakh starting capital'].map((t) => (
                <li key={t}><FiCheck size={14} /> {t}</li>
              ))}
            </ul>
          </div>

          <div className="lp-hero-visual lp-anim lp-anim-3 lp-hero-parallax">
            <div className="lp-hero-img-wrap lp-tilt-stage" ref={heroWrapRef}>
              <div className="lp-hero-orbit" aria-hidden="true" />
              {/* Pocketful-style floating badges */}
              <div className="lp-float-badge lp-float-top">
                <span className="lp-float-icon">₹</span>
                <div>
                  <div className="lp-float-title">₹10,00,000</div>
                  <div className="lp-float-sub">Pre-funded Sim Balance</div>
                </div>
              </div>

              <img
                src="/assets/investment-target.svg"
                alt="Good investment makes it reach the target"
                className="lp-hero-img"
              />

              <div className="lp-float-badge lp-float-bottom">
                <span className="lp-pulse-dot" />
                <div>
                  <div className="lp-float-title">Live Exchange Feeds</div>
                  <div className="lp-float-sub">NSE · BSE · MCX</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Infinite Live Exchange Ticker Marquee ── */}
      <div className="lp-ticker-bar" aria-label="Live market snapshot ticker">
        <div className="lp-ticker-track">
          {[...HERO_TICKER_ITEMS, ...HERO_TICKER_ITEMS].map((item, idx) => (
            <button
              key={idx}
              type="button"
              className="lp-ticker-pill"
              onClick={() => go('/signup')}
            >
              <span className="lp-ticker-sym">{item.sym}</span>
              <span className="lp-ticker-px">{item.px}</span>
              <span className={'lp-ticker-chg ' + (item.up ? 'up' : 'dn')}>{item.chg}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Stats Bar with Live Indicator ── */}
      <section className="lp-stats">
        <div className="lp-wrap lp-stats-row">
          {[
            { val: `${statCounts.studies}+ Studies`, label: 'Built-in indicators & Custom Formulas' },
            { val: `${statCounts.tools}+ Tools`, label: 'Vector drafting, AVWAP & FRVP' },
            { val: 'Split Options', label: 'Live Chain, Greeks & Charting', live: true },
            { val: `${statCounts.free}% Free`, label: 'NSE · BSE · MCX Simulator' },
          ].map((s) => (
            <div key={s.label} className="lp-stat">
              <div className="lp-stat-val lp-stat-num">
                {s.live && <span className="lp-pulse-dot" />}
                {s.val}
              </div>
              <div className="lp-stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Scroll-Scrubbed Kinetic Capability Ribbon ─────── */}
      <div className="lp-scroll-ribbon" aria-hidden="true">
        <div className="lp-scroll-ribbon-track lp-ribbon-left">
          {['REAL-TIME NSE & BSE', 'MULTI-CHART 8x WORKSPACE', '123+ QUANT INDICATORS', 'OPTIONS CHAIN & GREEKS', 'ZERO REAL EXPOSURE', '5-YEAR BAR REPLAY', '77+ DRAFTING TOOLS', 'INSTANT ORDER EXECUTION', 'REAL-TIME NSE & BSE', 'MULTI-CHART 8x WORKSPACE', '123+ QUANT INDICATORS', 'OPTIONS CHAIN & GREEKS'].map((txt, idx) => (
            <span key={idx} className="lp-ribbon-item">
              <span className="lp-ribbon-dot" />
              {txt}
            </span>
          ))}
        </div>
        <div className="lp-scroll-ribbon-track lp-ribbon-right">
          {['BRACKET & COVER ORDERS', 'TRADINGVIEW PINE FORMULAS', '₹10,00,000 VIRTUAL CASH', 'MCX EVENING SESSION', 'AUTOMATED JOURNAL P&L', 'NO DEMAT OR KYC NEEDED', 'STRATEGY PAYOFF ENGINE', 'FREE FOREVER SIMULATOR', 'BRACKET & COVER ORDERS', 'TRADINGVIEW PINE FORMULAS', '₹10,00,000 VIRTUAL CASH', 'MCX EVENING SESSION'].map((txt, idx) => (
            <span key={idx} className="lp-ribbon-item">
              <span className="lp-ribbon-dot" />
              {txt}
            </span>
          ))}
        </div>
      </div>

      {/* ── MODERN STATIC TRADING SUITE SHOWCASE (NO SCROLL-HIJACK SLIDER) ── */}
      <section className="lp-section lp-alt" id="trading-suite">
        <div className="lp-wrap">
          <div className="lp-sec-hd">
            <span className="lp-sec-pill">UNIFIED WORKSTATION</span>
            <h2 className="lp-sec-title">
              Everything Pro Traders Use. <span className="lp-accent">Built Inside Fiona</span>.
            </h2>
            <p className="lp-sec-sub">
              Explore our Split Option Trader, 123+ chart indicators, 77+ TradingView drawing tools, and live on-chart position tracking with smooth natural scrolling.
            </p>
          </div>

          <div className="lp-tabs-container" id="features">
            <div className="lp-tabs-bar" role="tablist" aria-label="Platform Capabilities">
              {SUITE_SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  id={s.anchor}
                  type="button"
                  role="tab"
                  aria-selected={activeSuiteTab === idx}
                  className={'lp-tab ' + (activeSuiteTab === idx ? 'active' : '')}
                  onClick={() => setActiveSuiteTab(idx)}
                >
                  {s.title}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const slide = SUITE_SHOWCASE_DATA[activeSuiteTab] || SUITE_SHOWCASE_DATA[0];
            return (
              <div key={slide.id} className="lp-showcase-card lp-suite-panel lp-spotlight lp-tab-enter lp-showcase-with-art" id={slide.anchor} onPointerMove={handleSpotlightMove}>
                <div className="lp-showcase-info">
                  <div className="lp-showcase-header">
                    <span className="lp-sec-pill">{slide.tag}</span>
                    <h2 className="lp-showcase-h2">{slide.title}</h2>
                    <p className="lp-showcase-sub">{slide.subtitle}</p>
                  </div>

                  <div className="lp-showcase-points lp-showcase-points-compact">
                    {slide.points.map((pt, pIdx) => (
                      <div key={pt.title} className="lp-showcase-point">
                        <div className="lp-showcase-step-num">0{pIdx + 1}</div>
                        <div className="lp-showcase-pt-body">
                          <strong className="lp-showcase-pt-title">{pt.title}</strong>
                          <span className="lp-showcase-pt-desc">{pt.desc}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="lp-showcase-footer">
                    <button className="lp-btn-primary" onClick={goAction(slide.ctaLink)}>
                      {slide.ctaText} &rarr;
                    </button>
                    <span className="lp-showcase-badge">
                      <span className="lp-pulse-dot" /> {slide.badge}
                    </span>
                  </div>
                </div>

                <div className="lp-showcase-visual">
                  <img
                    src={slide.svg}
                    alt={slide.svgAlt}
                    className="lp-showcase-svg"
                    loading="lazy"
                  />
                </div>
              </div>
            );
          })()}

          <div className="lp-suite-overview-grid" id="platform">
            {SUITE_SHOWCASE_DATA.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={'lp-suite-mini-card' + (activeSuiteTab === idx ? ' active' : '')}
                onClick={() => setActiveSuiteTab(idx)}
              >
                <span className="lp-suite-mini-tag">{item.tag}</span>
                <strong>{SUITE_SLIDES[idx].title}</strong>
                <span>{item.badge}</span>
              </button>
            ))}
          </div>
        </div>
      </section>


      <section className="lp-section" id="markets">
        <div className="lp-wrap">
          <div className="lp-sec-hd">
            <span className="lp-sec-pill">EXPLORE ASSETS</span>
            <h2 className="lp-sec-title">Trade Across Every <span className="lp-accent">Asset Class</span>.</h2>
            <p className="lp-sec-sub">Switch between markets to preview real instrument capabilities with zero real money.</p>
          </div>

          {/* Tab Selector */}
          <div className="lp-tabs-container">
            <div className="lp-tabs-bar">
              {MARKET_TABS.map((t) => (
                <button
                  key={t.id}
                  className={'lp-tab ' + (activeTab === t.id ? 'active' : '')}
                  onClick={() => setActiveTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Card */}
          <div className="lp-tab-content">
            <div key={selectedMarket.id} className="lp-tab-card lp-spotlight lp-tab-enter" onPointerMove={handleSpotlightMove}>
              <div className="lp-tab-card-left">
                <span className="lp-tab-tag">{selectedMarket.label}</span>
                <h3 className="lp-tab-h3">{selectedMarket.headline}</h3>
                <p className="lp-tab-desc">{selectedMarket.desc}</p>
                <div className="lp-tab-chips">
                  {selectedMarket.tags.map((tag) => (
                    <span key={tag} className="lp-tab-chip">
                      <FiCheck size={12} /> {tag}
                    </span>
                  ))}
                </div>
                <div className="lp-tab-cta-wrap">
                  <button className="lp-btn-primary" onClick={goAction('/dashboard')}>
                    Practice {selectedMarket.label} <FiArrowRight size={14} />
                  </button>
                </div>
              </div>

              <div className="lp-tab-card-right">
                <div className="lp-tab-sample-head">Live Market Watch Preview</div>
                <div className="lp-tab-sample-list">
                  {selectedMarket.samples.map((s) => (
                    <div key={s.name} className="lp-sample-row">
                      <div>
                        <div className="lp-sample-name">{s.name}</div>
                        <div className="lp-sample-type">{s.type}</div>
                      </div>
                      <div className="lp-sample-price-col">
                        <div className="lp-sample-price">{s.price}</div>
                        <div className="lp-sample-chg">{s.change}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Multi-Asset Analytics Showcase */}
          <div className="lp-market-analytics-banner">
            <div className="lp-market-analytics-visual">
              <img src="/assets/market-analytics.svg" alt="Multi-Asset Paper Trading Analytics" className="lp-analytics-svg" />
            </div>
            <div className="lp-market-analytics-text">
              <span className="lp-sec-pill">PORTFOLIO TRACKER</span>
              <h3 className="lp-analytics-h3">Track performance like a professional trader.</h3>
              <p className="lp-analytics-p">
                Test swing strategies in equities, scalp weekly options with Greeks &amp; payoff diagrams, and hedge with MCX commodities. All unified in a zero-risk paper portfolio.
              </p>
              <div className="lp-analytics-bullets">
                <div className="lp-analytics-bullet">
                  <span className="lp-bullet-dot" />
                  <div><strong>₹10,00,000</strong> Virtual Capital per account</div>
                </div>
                <div className="lp-analytics-bullet">
                  <span className="lp-bullet-dot" />
                  <div><strong>1-Sec Feeds</strong> Live NSE, BSE &amp; MCX ticks</div>
                </div>
                <div className="lp-analytics-bullet">
                  <span className="lp-bullet-dot" />
                  <div><strong>Real-time Journal</strong> Automated P&L & drawdown analytics</div>
                </div>
              </div>
              <button className="lp-btn-primary" onClick={goAction('/dashboard')}>
                Explore Market Terminal <FiArrowRight size={14} />
              </button>
            </div>
          </div>

        </div>
      </section>

      {/* ── Knowledge Academy ──────────────────────────────── */}
      <section className="lp-section" id="academy">
        <div className="lp-wrap">
          <div className="lp-sec-hd">
            <span className="lp-sec-pill">KNOWLEDGE ACADEMY</span>
            <h2 className="lp-sec-title">
              Master Market Mechanics. <span className="lp-accent">Zero Risk</span>.
            </h2>
            <p className="lp-sec-sub">
              Interactive, bite-sized modules paired with real simulation drills before you commit real capital.
            </p>
          </div>

          <div className="lp-academy-banner">
            <div className="lp-academy-banner-text">
              <span className="lp-sec-pill">MULTILINGUAL CURRICULUM</span>
              <h3 className="lp-academy-banner-h3">Learn in English, Hindi &amp; Kannada.</h3>
              <p className="lp-academy-banner-p">
                Every module pairs bite-sized explanations with certification drills you can test directly inside the zero-risk paper simulator.
              </p>
              <button className="lp-btn-primary" onClick={goAction('/academy')}>
                Open Knowledge Academy <FiArrowRight size={14} />
              </button>
            </div>
            <div className="lp-academy-banner-visual">
              <img
                src="/assets/academy-multilang.svg"
                alt="Fiona Academy Multilingual Learning in English, Hindi and Kannada"
                className="lp-academy-svg"
                loading="lazy"
              />
            </div>
          </div>

          <div className="lp-academy-grid">
            {ACADEMY_TRACKS.map((t) => (
              <div key={t.title} className="lp-academy-card lp-spotlight" onPointerMove={handleSpotlightMove}>
                <span className="lp-academy-tag">{t.tag}</span>
                <h3 className="lp-academy-title">{t.title}</h3>
                <p className="lp-academy-desc">{t.desc}</p>
                <div className="lp-academy-foot">
                  <span className="lp-academy-lessons">{t.lessons}</span>
                  <button className="lp-academy-link" onClick={goAction('/dashboard')}>
                    Practice in Simulator <FiArrowRight size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-section lp-alt" id="pricing">
        <div className="lp-wrap">
          <div className="lp-sec-hd">
            <span className="lp-sec-pill">TRANSPARENCY</span>
            <h2 className="lp-sec-title">100% Free Paper Trading. <span className="lp-accent">Zero Brokerage</span>.</h2>
            <p className="lp-sec-sub">Fiona is strictly a paper trading simulator. You never pay a single rupee to trade, learn, or test strategies.</p>
          </div>

          {/* Pricing Highlight Banner with Free Pricing SVG */}
          <div className="lp-pricing-banner">
            <div className="lp-pricing-banner-text">
              <span className="lp-pricing-badge">GUARANTEED FREE FOREVER</span>
              <h3 className="lp-pricing-banner-h3">Virtual funds, real markets — ₹0 cost.</h3>
              <p className="lp-pricing-banner-p">
                Practice intraday equities, scalp options with live Greeks, and trade MCX commodities without risking real money or paying brokerage fees.
              </p>
              <div className="lp-pricing-checks">
                <span><FiCheck size={14} /> ₹0 Account Opening</span>
                <span><FiCheck size={14} /> ₹0 Brokerage Fees</span>
                <span><FiCheck size={14} /> ₹10,00,000 Virtual Funds</span>
              </div>
            </div>
            <div className="lp-pricing-banner-visual">
              <img src="/assets/free-pricing.svg" alt="100% Free Paper Trading" className="lp-pricing-svg" />
            </div>
          </div>

          {/* Interactive Brokerage Savings Calculator */}
          <div className="lp-calc-box">
            <div className="lp-calc-left">
              <span className="lp-sec-pill">SAVINGS SIMULATOR</span>
              <h3 className="lp-calc-h3">See How Much You Save Practicing Here.</h3>
              <p className="lp-calc-p">
                Traditional discount brokers charge ₹20 per executed order. See how much money you keep in your pocket while mastering your trading setups:
              </p>
              <div className="lp-slider-group">
                <div className="lp-slider-hd">
                  <span>Simulated Monthly Trades:</span>
                  <strong>{tradeCount} Trades / Month</strong>
                </div>
                <div className="lp-trade-pills" role="group" aria-label="Monthly Trade Volume Presets">
                  {[25, 50, 100, 150, 200].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      className={'lp-trade-pill' + (tradeCount === cnt ? ' active' : '')}
                      onClick={() => setTradeCount(cnt)}
                    >
                      {cnt} / mo
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lp-calc-right">
              <div className="lp-calc-result-card">
                <div className="lp-calc-card-lbl">Real Broker Charges You'd Pay</div>
                <div className="lp-calc-fee-val">₹{calculatedBrokerFee.toLocaleString('en-IN')}<small>/month</small></div>
                <div className="lp-calc-fiona-row">
                  <span>Fiona Simulator Cost:</span>
                  <strong className="lp-calc-free">₹0 (Free Forever)</strong>
                </div>
                <div className="lp-calc-divider" />
                <div className="lp-calc-annual-box">
                  <div className="lp-calc-annual-lbl">YOUR ANNUAL PRACTICE SAVINGS</div>
                  <div className="lp-calc-annual-val">+₹{annualSavings.toLocaleString('en-IN')}</div>
                  <p className="lp-calc-annual-sub">100% risk-free learning without spending a dime on brokerage.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lp-price-grid">
            {PRICING.map((p) => (
              <div key={p.label} className="lp-price-card lp-spotlight" onPointerMove={handleSpotlightMove}>
                <div className="lp-price-label">{p.label}</div>
                <div className="lp-price-val">{p.price}</div>
                <div className="lp-price-note">{p.note}</div>
              </div>
            ))}
          </div>

          <div className="lp-cmp-card">
            <div className="lp-cmp-hd">
              <div>
                <span className="lp-sec-pill">EVERY PRO FEATURE INCLUDED FREE</span>
                <h3>How Fiona Compares to Paid Simulators</h3>
              </div>
              <Link to="/signup" className="lp-btn-primary">
                Unlock All Features Free <FiArrowRight size={14} />
              </Link>
            </div>
            <div className="lp-cmp-table-wrap">
              <table className="lp-cmp-table">
                <thead>
                  <tr>
                    <th>Platform Capability</th>
                    <th>Typical Other Simulators</th>
                    <th className="fiona-col">Fiona (₹0 Forever)</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE_FEATURES.map(([feat, other, fiona]) => (
                    <tr key={feat}>
                      <td>{feat}</td>
                      <td className="mut">{other}</td>
                      <td className="fiona-col"><FiCheck size={14} /> {fiona}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="lp-price-note-foot">
            * 100% simulated paper trading with ₹10,00,000 virtual balance. No real money deposits or withdrawals.
          </p>
        </div>
      </section>

      <section className="lp-section" id="faq">
        <div className="lp-wrap lp-faq-layout">
          <div className="lp-faq-side">
            <div className="lp-sec-hd lp-faq-hd">
              <span className="lp-sec-pill">CLARITY</span>
              <h2 className="lp-sec-title">Frequently Asked <span className="lp-accent">Questions</span>.</h2>
              <p className="lp-sec-sub">Clear, transparent answers on virtual balances, historical backtesting, and 100% zero-risk simulation.</p>
            </div>
            <div className="lp-faq-visual">
              <img
                src="/assets/backtest-curve.svg"
                alt="Historical Strategy Backtest Curve and Paper Trading Safety Metrics"
                className="lp-faq-svg"
                loading="lazy"
              />
            </div>
          </div>

          <div className="lp-faq-list">
            {FAQS.map((f, i) => (
              <div key={i} className={'lp-faq-item ' + (openFaq === i ? 'open' : '')}>
                <button
                  className="lp-faq-q"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  <span>{f.q}</span>
                  <span className="lp-faq-icon-wrap">
                    <FiChevronDown size={16} className="lp-faq-icon" />
                  </span>
                </button>
                {openFaq === i && <p className="lp-faq-a">{f.a}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* ── SECTION 10: CTA with Start Journey SVG ─────────────── */}
      <section className="lp-cta">
        <div className="lp-wrap lp-cta-grid">
          <div className="lp-cta-text">
            <span className="lp-cta-badge">ZERO RISK · 100% FREE FOREVER</span>
            <h2 className="lp-cta-h2">Start paper trading in 30 seconds.</h2>
            <p className="lp-cta-sub">No money. No KYC. No credit cards. Just real markets, live feeds, and real learning.</p>
            <div className="lp-cta-btns">
              <Link to="/signup" className="lp-btn-primary lp-btn-lg">Create Free Account <FiArrowRight size={16} /></Link>
              <Link to="/login" className="lp-btn-ghost lp-btn-lg">Log In</Link>
            </div>
            <div className="lp-cta-checks">
              <span><FiCheck size={14} /> ₹10,00,000 Virtual Capital</span>
              <span><FiCheck size={14} /> No PAN or Aadhaar needed</span>
              <span><FiCheck size={14} /> Instant activation</span>
            </div>
          </div>
          <div className="lp-cta-visual">
            <img src="/assets/start-journey.svg" alt="Start Your Paper Trading Journey" className="lp-cta-svg" />
          </div>
        </div>
      </section>

      {/* ── Comprehensive Pocketful-Style Footer ──────────────── */}
      <footer className="lp-footer">
        <div className="lp-wrap">

          {/* ── Pocketful Signature Conversion Box ─────────────── */}
          <div className="lp-footer-conv-card">
            <div className="lp-footer-conv-glow" />
            <div className="lp-footer-conv-content">
              <div className="lp-footer-conv-badge">
                <span className="lp-conv-dot" />
                <span>100% FREE PAPER TRADING · ZERO FINANCIAL RISK</span>
              </div>
              <h2 className="lp-footer-conv-title">
                Open Your <span className="lp-text-purple">Free</span> Paper Trading Account Now!
              </h2>
              <p className="lp-footer-conv-sub">
                Step into a world of zero fees, ₹10 Lakh virtual funds, and real-time simulator trading.
              </p>

              <form className="lp-footer-conv-form" onSubmit={handleConvSubmit}>
                <input
                  type="text"
                  className="lp-footer-conv-input"
                  placeholder="Enter your phone or email here"
                  value={convInput}
                  onChange={(e) => setConvInput(e.target.value)}
                />
                <button type="submit" className="lp-footer-conv-btn">
                  <span>Get Started</span>
                  <FiArrowRight size={16} />
                </button>
              </form>

              <div className="lp-footer-conv-perks">
                <span className="lp-footer-conv-perk"><FiZap size={13} style={{ marginRight: 6, color: '#6E52FA' }} /> Instant 60-Second Setup</span>
                <span className="lp-footer-conv-perk"><FiShield size={13} style={{ marginRight: 6, color: '#6E52FA' }} /> ₹0 Brokerage &amp; 100% Free</span>
                <span className="lp-footer-conv-perk"><FiDollarSign size={13} style={{ marginRight: 6, color: '#6E52FA' }} /> ₹10,00,000 Virtual Capital</span>
                <span className="lp-footer-conv-perk"><FiTrendingUp size={13} style={{ marginRight: 6, color: '#6E52FA' }} /> Real-Time NSE / BSE Quotes</span>
              </div>
            </div>
          </div>

          <div className="lp-footer-divider" />

          {/* Top Row: Brand & Quick Action Bar */}
          <div className="lp-footer-top-row">
            <div className="lp-footer-brand">
              <Link to="/" className="lp-logo">
                <span className="lp-logo-mark">F</span>
                <span className="lp-logo-name">FIONA</span>
              </Link>
              <p className="lp-footer-tagline">
                India's 100% free educational paper trading platform. Experience real-time NSE, BSE &amp; MCX market action with ₹10,00,000 virtual balance and zero financial risk.
              </p>
              <div className="lp-footer-perk-badge">
                <span className="lp-pulse-dot" />
                <span>Zero Brokerage · Zero Commission · No Demat / KYC</span>
              </div>
            </div>

            <div className="lp-footer-top-cta">
              <span className="lp-footer-cta-sub">Ready to master the markets?</span>
              <div className="lp-footer-cta-btns">
                <Link to="/signup" className="lp-btn-primary">
                  Open Free Account <FiArrowRight size={14} />
                </Link>
                <Link to="/login" className="lp-btn-ghost">Log In</Link>
              </div>
            </div>
          </div>

          <div className="lp-footer-divider" />

          {/* 5-Column Navigation Directory (Matches Pocketful Architecture) */}
          <div className="lp-footer-cols-5">
            {/* Col 1: Products & Markets */}
            <div className="lp-footer-col">
              <div className="lp-footer-col-title">Markets &amp; Segments</div>
              <button className="lp-footer-link" onClick={scrollTo('trending')}>Trending Equities</button>
              <button className="lp-footer-link" onClick={scrollTo('markets')}>NSE &amp; BSE Stocks</button>
              <button className="lp-footer-link" onClick={scrollTo('markets')}>Index Options &amp; Greeks</button>
              <button className="lp-footer-link" onClick={scrollTo('markets')}>MCX Commodities (Crude/Gold)</button>
              <button className="lp-footer-link" onClick={scrollTo('platform')}>Scalping 2.0 Terminal</button>
              <button className="lp-footer-link" onClick={scrollTo('markets')}>Virtual IPO Sandbox</button>
            </div>

            {/* Col 2: Tools & Calculators */}
            <div className="lp-footer-col">
              <div className="lp-footer-col-title">Calculators &amp; Tools</div>
              <button className="lp-footer-link" onClick={scrollTo('pricing')}>Brokerage Savings Simulator</button>
              <button className="lp-footer-link" onClick={goAction('/dashboard')}>Intraday 5× Margin Desk</button>
              <button className="lp-footer-link" onClick={goAction('/dashboard')}>Option Greeks Payoff Tool</button>
              <button className="lp-footer-link" onClick={goAction('/dashboard')}>Risk-to-Reward Calculator</button>
              <button className="lp-footer-link" onClick={goAction('/dashboard')}>Order Book Depth (5-Depth)</button>
              <button className="lp-footer-link" onClick={goAction('/dashboard')}>Portfolio P&amp;L Tradebook</button>
            </div>

            {/* Col 3: Knowledge Academy */}
            <div className="lp-footer-col">
              <div className="lp-footer-col-title">Trading Academy</div>
              <button className="lp-footer-link" onClick={scrollTo('academy')}>Option Chain Masterclass</button>
              <button className="lp-footer-link" onClick={scrollTo('academy')}>1% Capital Preservation Rule</button>
              <button className="lp-footer-link" onClick={scrollTo('academy')}>Price Action &amp; Scalping</button>
              <button className="lp-footer-link" onClick={scrollTo('academy')}>MCX Evening Market Hours</button>
              <button className="lp-footer-link" onClick={scrollTo('how')}>3-Step Simulator Onboarding</button>
              <button className="lp-footer-link" onClick={scrollTo('faq')}>Simulator FAQs</button>
            </div>

            {/* Col 4: Platform & Pricing */}
            <div className="lp-footer-col">
              <div className="lp-footer-col-title">Platform</div>
              <button className="lp-footer-link" onClick={scrollTo('pricing')}>₹0 Fee Guarantee</button>
              <button className="lp-footer-link" onClick={goAction('/dashboard')}>Virtual ₹10 Lakh Wallet</button>
              <button className="lp-footer-link" onClick={goAction('/dashboard')}>Admin-Controlled Wallet</button>
              <button className="lp-footer-link" onClick={scrollTo('trending')}>Live Ticker Tape</button>
              <Link to="/signup" className="lp-footer-link">Instant Registration</Link>
              <Link to="/login" className="lp-footer-link">Trader Sign In</Link>
            </div>

            {/* Col 5: Company & Legal */}
            <div className="lp-footer-col">
              <div className="lp-footer-col-title">Legal &amp; Policy</div>
              <Link to="/terms" className="lp-footer-link">Terms of Service</Link>
              <Link to="/privacy" className="lp-footer-link">Privacy Policy</Link>
              <Link to="/disclaimer" className="lp-footer-link">Paper Trading Disclosures</Link>
              <Link to="/compliance" className="lp-footer-link">Regulatory Compliance</Link>
              <Link to="/about" className="lp-footer-link">About Fiona</Link>
              <span className="lp-footer-meta">Version 2.4.0 (2026)</span>
              <span className="lp-footer-meta">Built with <FiHeart size={12} style={{ color: '#ef4444', verticalAlign: 'middle', margin: '0 2px' }} /> in India</span>
            </div>
          </div>

          <div className="lp-footer-divider" />

          {/* Alphabetical Stock Directory Bar (Pocketful Feature) */}
          <div className="lp-footer-alpha-bar">
            <span className="lp-footer-alpha-lbl">Stocks Directory:</span>
            <div className="lp-footer-alpha-list">
              {STOCK_ALPHABETS.map((letter) => (
                <button
                  key={letter}
                  className={'lp-footer-alpha-btn ' + (selectedAlpha === letter ? 'active' : '')}
                  onClick={() => setSelectedAlpha(letter)}
                >
                  {letter}
                </button>
              ))}
            </div>
          </div>

          {/* Popular Market Tags Cloud (Pocketful Feature) */}
          <div className="lp-footer-tags-bar">
            <span className="lp-footer-tags-lbl">Popular Assets:</span>
            <div className="lp-footer-tags-cloud">
              {POPULAR_TAGS.map((tag) => (
                <span key={tag} className="lp-footer-tag-pill" onClick={goAction('/dashboard')}>
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="lp-footer-divider" />

          {/* Regulatory & Educational Compliance Notice (Pocketful Style) */}
          <div className="lp-footer-disclaimer-box">
            <p className="lp-footer-disclaimer-title">IMPORTANT REGULATORY &amp; EDUCATIONAL DISCLOSURE:</p>
            <p className="lp-footer-disclaimer-text">
              Fiona Technologies is strictly an educational paper trading simulation platform designed for learning, testing trading strategies, and practicing technical analysis without financial risk. Fiona is NOT a SEBI-registered broker, investment adviser, or portfolio manager. All funds provided (₹10,00,000) are purely virtual and carry zero real monetary value. No actual orders are routed to National Stock Exchange of India (NSE), Bombay Stock Exchange (BSE), or Multi Commodity Exchange (MCX). Market prices and quotes are displayed for educational simulation purposes only. Past paper trading performance does not guarantee future results in live financial markets.
            </p>
          </div>

          {/* Bottom Copyright Row */}
          <div className="lp-footer-bottom">
            <span>(c) 2026 Fiona Technologies. All rights reserved. 100% Free Educational Trading Simulator.</span>
            <div className="lp-footer-bottom-links">
              <Link to="/terms" className="lp-footer-link-inline">Terms</Link>
              <span>·</span>
              <Link to="/privacy" className="lp-footer-link-inline">Privacy</Link>
              <span>·</span>
              <Link to="/disclaimer" className="lp-footer-link-inline">Disclosures</Link>
              <span>·</span>
              <Link to="/compliance" className="lp-footer-link-inline">Compliance</Link>
              <span>·</span>
              <Link to="/about" className="lp-footer-link-inline">About</Link>
            </div>
          </div>

        </div>

        {/* ── Giant Bottom Brand Wordmark (Scroll Kinetic Stroke-to-Fill) ── */}
        <div className="lp-footer-wordmark-wrap" aria-label="FIONA">
          <div className="lp-footer-wordmark" role="presentation">
            {'FIONA'.split('').map((ch, idx) => (
              <span key={ch} className="lp-wm-char" style={{ '--ci': idx }}>
                {ch}
              </span>
            ))}
          </div>
        </div>
      </footer>

      {/* ── Legal Modal ──────────────────────────────── */}
      {modal && (
        <div className="lp-modal-bg" onClick={() => setModal(null)}>
          <div className="lp-modal" onClick={(e) => e.stopPropagation()}>
            <div className="lp-modal-head">
              <span className="lp-modal-title">{LEGAL[modal].title}</span>
              <button className="lp-modal-close" onClick={() => setModal(null)}>
                <FiX size={18} />
              </button>
            </div>
            <div className="lp-modal-body">
              {LEGAL[modal].items.map(([k, v]) => (
                <p key={k}><strong>{k}:</strong> {v}</p>
              ))}
            </div>
            <div className="lp-modal-foot">
              <button className="lp-btn-primary" onClick={() => setModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Scroll Back to Top with Progress Ring ──── */}
      <button
        type="button"
        className={'lp-scroll-top' + (showScrollTop ? ' visible' : '')}
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Scroll back to top"
      >
        <svg className="lp-scroll-ring" viewBox="0 0 44 44" aria-hidden="true">
          <circle className="lp-scroll-ring-track" cx="22" cy="22" r="19" />
          <circle className="lp-scroll-ring-fill" cx="22" cy="22" r="19" />
        </svg>
        <FiChevronUp size={18} />
      </button>

    </div>
  );
}
