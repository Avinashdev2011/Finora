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
    title: 'Instant 1-Click Capital Reset',
    tag: '₹10,00,000 ON DEMAND',
    desc: 'Blow up your paper account testing risky strategies? Reset your virtual balance back to ₹10,00,000 instantly with 1 click. Zero penalty.',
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
  { id: 0, title: 'Opinion-Led Paper Trading Desk', anchor: 'opinion-desk' },
  { id: 1, title: 'Pro Active Trading Tools', anchor: 'active-traders' },
  { id: 2, title: 'Curated Thematic Baskets', anchor: 'investors-edge' },
  { id: 3, title: 'Smart Platform Ecosystem', anchor: 'features' },
];

const SUITE_SHOWCASE_DATA = [
  {
    id: 0,
    anchor: 'opinion-desk',
    tag: 'OPINION-LED MARKET DESK',
    title: 'Turn Market Conviction into Practice Trades.',
    subtitle: 'Formulate macro hypotheses, analyze catalysts, and practice basket execution on Dalal Street feeds.',
    points: [
      {
        icon: <FiTrendingUp size={18} />,
        title: 'Macro Catalysts & Sentiment',
        desc: 'Track sector tailwinds, earnings triggers, and consensus sentiment before taking a position.',
      },
      {
        icon: <FiPieChart size={18} />,
        title: 'Curated Basket Weightage',
        desc: 'Practice executing balanced multi-stock thematic portfolios with transparent weight distribution.',
      },
      {
        icon: <FiZap size={18} />,
        title: '1-Click Sandbox Execution',
        desc: 'Deploy simulated capital directly into the paper orderbook with zero financial exposure.',
      },
    ],
    ctaText: 'Simulate Basket Desk',
    ctaLink: '/dashboard',
    badge: 'Pre-loaded ₹10,00,000 Capital',
    svg: '/assets/market-analytics.svg',
    svgAlt: 'Fiona Market Analytics & Macro Opinion Desk',
  },
  {
    id: 1,
    anchor: 'active-traders',
    tag: 'PRO ACTIVE DESK',
    title: 'Engineered for High-Frequency Precision.',
    subtitle: 'Master level-2 market depth, real-time option Greeks, and fast bracket order execution.',
    points: [
      {
        icon: <FiActivity size={18} />,
        title: 'Real-Time Option Greeks',
        desc: 'Live Delta, Gamma, Theta, and Vega calculated every tick alongside payoff visualizers.',
      },
      {
        icon: <FiTerminal size={18} />,
        title: 'Sub-Second Depth & Ladder',
        desc: 'Direct-feed simulated ladder trading for ultra-fast scalping and spread entries.',
      },
      {
        icon: <FiLayers size={18} />,
        title: 'MCX Extended Commodities',
        desc: 'Practice evening sessions on Crude Oil, Gold, Silver, and Natural Gas until 11:30 PM.',
      },
    ],
    ctaText: 'Open Pro Simulator',
    ctaLink: '/dashboard',
    badge: 'Zero Commission · Free Forever',
    svg: '/assets/trading-platform.svg',
    svgAlt: 'Fiona Pro Workstation & Terminal Desk',
  },
  {
    id: 2,
    anchor: 'investors-edge',
    tag: "THE INVESTOR'S EDGE",
    title: 'Diversified Baskets & Marquee Trackers.',
    subtitle: 'Simulate long-term compounding with institutional thematic baskets and superstar investor portfolios.',
    points: [
      {
        icon: <FiTarget size={18} />,
        title: 'High-Conviction Themes',
        desc: 'Practice holding curated baskets in Defence, Green Energy, Tech, and Dividend Aristocrats.',
      },
      {
        icon: <FiAward size={18} />,
        title: 'Superstar Investor Portfolios',
        desc: "Track and test portfolios mirroring India's top marquee value investors with simulated trades.",
      },
      {
        icon: <FiBarChart2 size={18} />,
        title: 'Simulated CAGR Tracking',
        desc: 'Experience real portfolio rebalancing, dividend accruals, and risk metrics over time.',
      },
    ],
    ctaText: 'Explore Thematic Baskets',
    ctaLink: '/dashboard',
    badge: 'Curated Dalal Street Portfolios',
    svg: '/assets/investment-target.svg',
    svgAlt: 'Fiona Thematic Baskets and Investment Goals',
  },
  {
    id: 3,
    anchor: 'features',
    tag: 'SAFE PAPER TRADING',
    title: '₹10,00,000 Virtual Capital. Zero Risk.',
    subtitle: "Dalal Street's most comprehensive simulation environment for traders, students, and systematic quants.",
    points: [
      {
        icon: <FiShield size={18} />,
        title: 'Zero Financial Exposure',
        desc: 'Experience genuine market volatility without risking real savings or personal funds.',
      },
      {
        icon: <FiDollarSign size={18} />,
        title: '₹10 Lakh Pre-Funded Wallet',
        desc: 'Ready to deploy immediately across Equities, F&O options, MTF intraday, and commodities.',
      },
      {
        icon: <FiRefreshCw size={18} />,
        title: '1-Click Portfolio Reset',
        desc: 'Test high-risk strategies boldly and reset your virtual balance to ₹10,00,000 whenever you wish.',
      },
    ],
    ctaText: 'Start Free Paper Trading',
    ctaLink: '/auth',
    badge: '100% Free · No Demat Required',
    svg: '/assets/safe-trading.svg',
    svgAlt: 'Fiona 100% Risk-Free Paper Trading Ecosystem',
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
    q: 'Can I reset my paper portfolio balance?',
    a: 'Yes. You can reset your virtual balance back to ₹10,00,000 at any time from your dashboard settings.',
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
  const [activeSuiteSlide, setActiveSuiteSlide] = useState(0);
  const [suiteProgress, setSuiteProgress] = useState(0);
  const suiteRef = useRef(null);
  const activeSlideRef = useRef(0);
  const isTransitioningRef = useRef(false);
  const transitionTimerRef = useRef(null);
  const wheelAccumulatorRef = useRef(0);
  const wheelTimerRef = useRef(null);
  const touchStartXRef = useRef(null);
  const touchStartYRef = useRef(null);
  const touchStartTimeRef = useRef(null);

  useEffect(() => {
    document.documentElement.classList.add('lp-mode');
    document.body.classList.add('lp-mode');
    return () => {
      document.documentElement.classList.remove('lp-mode');
      document.body.classList.remove('lp-mode');
    };
  }, []);

  useEffect(() => {
    activeSlideRef.current = activeSuiteSlide;
  }, [activeSuiteSlide]);

  const TOTAL_SUITE_SLIDES = SUITE_SHOWCASE_DATA.length;

  // Jump or transition to a specific slide with transition lock and optional smooth scroll sync
  const goToSlide = (nextIdx, syncScroll = true) => {
    const clamped = Math.max(0, Math.min(TOTAL_SUITE_SLIDES - 1, nextIdx));
    if (clamped === activeSlideRef.current && isTransitioningRef.current) return;

    setActiveSuiteSlide(clamped);
    activeSlideRef.current = clamped;
    isTransitioningRef.current = true;

    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = setTimeout(() => {
      isTransitioningRef.current = false;
      wheelAccumulatorRef.current = 0;
    }, 550);

    if (syncScroll && suiteRef.current) {
      const rect = suiteRef.current.getBoundingClientRect();
      const suiteTop = rect.top + window.scrollY;
      const totalDist = suiteRef.current.offsetHeight - window.innerHeight;
      if (totalDist > 0) {
        const targetProgress = clamped / (TOTAL_SUITE_SLIDES - 1);
        const targetY = suiteTop + targetProgress * totalDist;
        window.scrollTo({ top: targetY, behavior: 'auto' });
      }
    }
  };

  const jumpToSuiteSlide = (idx) => {
    goToSlide(idx, true);
  };

  // Touch gesture handling: horizontal and vertical swipes
  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartTimeRef.current = Date.now();
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const diffX = touchStartXRef.current - e.changedTouches[0].clientX;
    const diffY = touchStartYRef.current - e.changedTouches[0].clientY;

    const isHorizontalSwipe = Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY);
    const isVerticalSwipe = Math.abs(diffY) > 45 && Math.abs(diffY) > Math.abs(diffX);

    const cur = activeSlideRef.current;

    if (isHorizontalSwipe) {
      if (diffX > 0 && cur < TOTAL_SUITE_SLIDES - 1) {
        goToSlide(cur + 1, true);
      } else if (diffX < 0 && cur > 0) {
        goToSlide(cur - 1, true);
      }
    } else if (isVerticalSwipe) {
      if (!suiteRef.current) return;
      const rect = suiteRef.current.getBoundingClientRect();
      const windowH = window.innerHeight;
      const isPinned = rect.top <= 10 && rect.bottom >= windowH - 10;

      if (isPinned) {
        if (diffY > 0 && cur < TOTAL_SUITE_SLIDES - 1) {
          goToSlide(cur + 1, true);
        } else if (diffY < 0 && cur > 0) {
          goToSlide(cur - 1, true);
        }
      }
    }

    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  // Global Wheel, Scroll, and Keyboard Handlers
  useEffect(() => {
    const handleSuiteScroll = () => {
      if (!suiteRef.current) return;
      const rect = suiteRef.current.getBoundingClientRect();
      const windowH = window.innerHeight;
      const totalDist = suiteRef.current.offsetHeight - windowH;
      if (totalDist <= 0) return;

      const scrolled = -rect.top;
      const progress = Math.min(Math.max(scrolled / totalDist, 0), 1);
      setSuiteProgress(progress);

      // Map native scrollbar drag to active slide when not in active transition
      if (!isTransitioningRef.current) {
        const slideIdx = Math.min(
          Math.floor(progress * TOTAL_SUITE_SLIDES + 0.05),
          TOTAL_SUITE_SLIDES - 1
        );
        if (slideIdx !== activeSlideRef.current && slideIdx >= 0) {
          setActiveSuiteSlide(slideIdx);
          activeSlideRef.current = slideIdx;
        }
      }
    };

    const handleWheel = (e) => {
      if (!suiteRef.current) return;
      const rect = suiteRef.current.getBoundingClientRect();
      const windowH = window.innerHeight;

      // Pinned condition: top has reached top (<= 4px) and bottom hasn't scrolled past (>= windowH - 4px)
      const isPinned = rect.top <= 4 && rect.bottom >= windowH - 4;

      if (!isPinned) {
        wheelAccumulatorRef.current = 0;
        return;
      }

      const cur = activeSlideRef.current;

      // Downward Wheel (Advance)
      if (e.deltaY > 0) {
        if (cur < TOTAL_SUITE_SLIDES - 1) {
          // Inside slides: prevent page scroll and step to next slide
          e.preventDefault();
          if (isTransitioningRef.current) return;

          wheelAccumulatorRef.current += e.deltaY;
          if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
          wheelTimerRef.current = setTimeout(() => {
            wheelAccumulatorRef.current = 0;
          }, 300);

          if (wheelAccumulatorRef.current >= 24) {
            wheelAccumulatorRef.current = 0;
            goToSlide(cur + 1, true);
          }
        } else {
          // On the LAST slide: Release pinned section to continue natural page scroll downward!
          wheelAccumulatorRef.current = 0;
        }
      }
      // Upward Wheel (Reverse)
      else if (e.deltaY < 0) {
        if (cur > 0) {
          // Inside slides: prevent page scroll and step to previous slide
          e.preventDefault();
          if (isTransitioningRef.current) return;

          wheelAccumulatorRef.current += e.deltaY;
          if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
          wheelTimerRef.current = setTimeout(() => {
            wheelAccumulatorRef.current = 0;
          }, 300);

          if (wheelAccumulatorRef.current <= -24) {
            wheelAccumulatorRef.current = 0;
            goToSlide(cur - 1, true);
          }
        } else {
          // On the FIRST slide: Release pinned section to continue natural page scroll upward!
          wheelAccumulatorRef.current = 0;
        }
      }
    };

    // Keyboard navigation (Arrow keys)
    const handleKeyDown = (e) => {
      if (!suiteRef.current) return;
      const rect = suiteRef.current.getBoundingClientRect();
      const windowH = window.innerHeight;
      const isInView = rect.top <= windowH * 0.6 && rect.bottom >= windowH * 0.4;
      if (!isInView) return;

      const cur = activeSlideRef.current;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        if (cur < TOTAL_SUITE_SLIDES - 1) {
          e.preventDefault();
          goToSlide(cur + 1, true);
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        if (cur > 0) {
          e.preventDefault();
          goToSlide(cur - 1, true);
        }
      }
    };

    window.addEventListener('scroll', handleSuiteScroll, { passive: true });
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    handleSuiteScroll();

    return () => {
      window.removeEventListener('scroll', handleSuiteScroll);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
    };
  }, []);

  const handleCopyCode = () => {
    try {
      navigator.clipboard?.writeText(ALGO_CODE[algoLang]);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (e) { }
  };

  // Handle incoming hash anchor from other pages (e.g. #trending, #markets)
  useEffect(() => {
    const handleHash = () => {
      try {
        let h = location.hash || '';
        while (h.startsWith('#')) h = h.slice(1);
        if (h.startsWith('/#')) h = h.slice(2);
        if (h.startsWith('/')) h = h.slice(1);
        const targetId = h.split('?')[0].toLowerCase().trim();
        const suiteMap = {
          'opinion-desk': 0, 'opinions': 0,
          'active-traders': 1, 'traders': 1,
          'investors-edge': 2, 'pockets': 2,
          'features': 3, 'platform': 3, 'trading-suite': 0
        };
        if (suiteMap[targetId] !== undefined) {
          setTimeout(() => jumpToSuiteSlide(suiteMap[targetId]), 100);
          return;
        }
        if (targetId && document.getElementById(targetId)) {
          setTimeout(() => {
            document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }
      } catch (e) { }
    };

    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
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
      jumpToSuiteSlide(suiteMap[id]);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Calculations for savings simulator
  const calculatedBrokerFee = tradeCount * 40; // ₹20 buy + ₹20 sell
  const annualSavings = calculatedBrokerFee * 12;

  return (
    <div className="lp">

      {/* ── Header ─────────────────────────────────── */}
      <LandingHeader onScrollTo={scrollTo} />

      {/* ── Hero with Investment Target SVG Illustration ── */}
      <section className="lp-hero">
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

          <div className="lp-hero-visual lp-anim lp-anim-3">
            <div className="lp-hero-img-wrap">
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

      {/* ── Stats Bar with Live Indicator ── */}
      <section className="lp-stats">
        <div className="lp-wrap lp-stats-row">
          {[
            { val: '₹10 Lakh', label: 'Virtual capital per account' },
            { val: 'Live Feeds', label: 'Tick-by-tick NSE · BSE · MCX', live: true },
            { val: '1,200+', label: 'NSE, BSE & MCX Instruments' },
            { val: '100% Free', label: 'No fees, zero brokerage' },
          ].map((s) => (
            <div key={s.label} className="lp-stat">
              <div className="lp-stat-val">
                {s.live && <span className="lp-pulse-dot" />}
                {s.val}
              </div>
              <div className="lp-stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      </section>


      {/* ── ADVANCED SCROLL-DRIVEN PINNED FULL-SCREEN TRADING SUITE ── */}
      <div className="lp-suite-outer" ref={suiteRef} id="trading-suite">
        <div className="lp-suite-sticky">

          {/* Sticky Header with Unified Command Pill & Top Indicators */}
          <div className="lp-wrap lp-suite-hd">
            <div className="lp-suite-hd-bar">
              <div className="lp-suite-hd-left">
                <span className="lp-suite-tag">TRADING SUITE</span>
                <span className="lp-suite-tag-sep">/</span>
              </div>

              <div className="lp-suite-center-pill">
                <span className="lp-suite-pill-dot" />
                <span className="lp-suite-active-title" key={activeSuiteSlide}>
                  {SUITE_SLIDES[activeSuiteSlide].title}
                </span>
              </div>

              <div className="lp-suite-hd-right">
                <div className="lp-suite-stepper" aria-label="Suite slide progression">
                  {SUITE_SLIDES.map((s, idx) => (
                    <button
                      key={s.id}
                      id={s.anchor}
                      className={'lp-suite-step-bar ' + (activeSuiteSlide === idx ? 'active' : activeSuiteSlide > idx ? 'passed' : '')}
                      onClick={() => goToSlide(idx, true)}
                      aria-label={s.title}
                      title={s.title}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Slide Stage Track with Smooth Horizontal Translation & Touch Gestures */}
          <div
            className="lp-suite-stage"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div
              className="lp-suite-track"
              style={{ transform: `translateX(-${activeSuiteSlide * 100}%)` }}
            >
              {SUITE_SHOWCASE_DATA.map((slide, idx) => {
                const isActive = activeSuiteSlide === idx;
                const isPrev = activeSuiteSlide > idx;
                const isNext = activeSuiteSlide < idx;
                return (
                  <div
                    key={slide.id}
                    className={`lp-suite-slide ${isActive ? 'is-active' : isPrev ? 'is-prev' : 'is-next'}`}
                    id={slide.anchor}
                    aria-hidden={!isActive}
                  >
                    <div className="lp-wrap">
                      <div className="lp-showcase-card">
                        {/* Left: Text & actionable points with independent staggered entrance */}
                        <div className="lp-showcase-info">
                          <div className="lp-showcase-header">
                            <span className="lp-sec-pill">{slide.tag}</span>
                            <h2 className="lp-showcase-h2">{slide.title}</h2>
                            <p className="lp-showcase-sub">{slide.subtitle}</p>
                          </div>

                          <div className="lp-showcase-points">
                            {slide.points.map((pt, pIdx) => (
                              <div
                                key={pt.title}
                                className={`lp-showcase-point pt-stagger-${pIdx + 1}`}
                              >
                                <div className="lp-showcase-ic">{pt.icon}</div>
                                <div className="lp-showcase-pt-body">
                                  <strong className="lp-showcase-pt-title">{pt.title}</strong>
                                  <span className="lp-showcase-pt-desc">{pt.desc}</span>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="lp-showcase-footer">
                            <button className="lp-btn-primary" onClick={goAction(slide.ctaLink)}>
                              {slide.ctaText} <FiArrowRight size={14} />
                            </button>
                            <span className="lp-showcase-badge">
                              <span className="lp-pulse-dot" /> {slide.badge}
                            </span>
                          </div>
                        </div>

                        {/* Right: Large Vector Graphic Illustration with independent staggered scale & fade */}
                        <div className="lp-showcase-media">
                          <div className="lp-showcase-svg-card">
                            <img
                              src={slide.svg}
                              alt={slide.svgAlt}
                              className="lp-showcase-svg"
                              loading="eager"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sticky Bottom Nav Controls with Dedicated Animated Progress Bar */}
          <div className="lp-wrap lp-suite-bottom-nav">
            {/* Full-width Animated Bottom Progress Bar */}
            <div
              className="lp-suite-bottom-progress-track"
              role="progressbar"
              aria-valuenow={activeSuiteSlide + 1}
              aria-valuemin={1}
              aria-valuemax={SUITE_SHOWCASE_DATA.length}
              aria-label="Trading Suite Slide Progress"
            >
              <div
                className="lp-suite-bottom-progress-fill"
                style={{ width: `${((activeSuiteSlide + 1) / SUITE_SHOWCASE_DATA.length) * 100}%` }}
              />
            </div>

            <div className="lp-suite-bottom-row">
              {/* Active Slide Counter */}
              <div className="lp-suite-counter">
                <span className="lp-suite-counter-num">0{activeSuiteSlide + 1}</span>
                <span className="lp-suite-counter-sep">/</span>
                <span className="lp-suite-counter-total">0{SUITE_SHOWCASE_DATA.length}</span>
              </div>

              {/* Step Navigation Dots */}
              <div className="lp-suite-dots" role="tablist" aria-label="Slide Selector">
                {SUITE_SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    role="tab"
                    aria-selected={activeSuiteSlide === idx}
                    className={'lp-suite-dot ' + (activeSuiteSlide === idx ? 'active' : '')}
                    onClick={() => goToSlide(idx, true)}
                    aria-label={`Jump to ${s.title}`}
                    title={s.title}
                  />
                ))}
              </div>

              {/* Storytelling Status Hint & Prev/Next Arrows */}
              <div className="lp-suite-controls-right">
                <div className="lp-suite-hint">
                  {activeSuiteSlide === 0 ? (
                    <span>Scroll down or press &darr; for next slide</span>
                  ) : activeSuiteSlide === SUITE_SHOWCASE_DATA.length - 1 ? (
                    <span>Scroll down to continue to Markets &darr;</span>
                  ) : (
                    <span>Scroll or use arrow keys &uarr; &darr;</span>
                  )}
                </div>

                <div className="lp-suite-arrows">
                  <button
                    className="lp-suite-arrow-btn"
                    disabled={activeSuiteSlide === 0}
                    onClick={() => goToSlide(activeSuiteSlide - 1, true)}
                    aria-label="Previous slide"
                  >
                    &larr; Prev
                  </button>
                  <button
                    className="lp-suite-arrow-btn"
                    disabled={activeSuiteSlide === SUITE_SHOWCASE_DATA.length - 1}
                    onClick={() => goToSlide(activeSuiteSlide + 1, true)}
                    aria-label="Next slide"
                  >
                    Next &rarr;
                  </button>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>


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
            <div className="lp-tab-card">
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

          <div className="lp-academy-grid">
            {ACADEMY_TRACKS.map((t) => (
              <div key={t.title} className="lp-academy-card">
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
                <input
                  type="range"
                  min="10"
                  max="200"
                  step="5"
                  value={tradeCount}
                  onChange={(e) => setTradeCount(Number(e.target.value))}
                  className="lp-slider"
                />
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
              <div key={p.label} className="lp-price-card">
                <div className="lp-price-label">{p.label}</div>
                <div className="lp-price-val">{p.price}</div>
                <div className="lp-price-note">{p.note}</div>
              </div>
            ))}
          </div>
          <p className="lp-price-note-foot">
            * 100% simulated paper trading with ₹10,00,000 virtual balance. No real money deposits or withdrawals.
          </p>
        </div>
      </section>

      <section className="lp-section" id="faq">
        <div className="lp-wrap lp-faq-wrap">
          <div className="lp-sec-hd">
            <span className="lp-sec-pill">CLARITY</span>
            <h2 className="lp-sec-title">Frequently Asked <span className="lp-accent">Questions</span>.</h2>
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
              <button className="lp-footer-link" onClick={goAction('/dashboard')}>Reset Virtual Balance</button>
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
            <span>© 2026 Fiona Technologies. All rights reserved. 100% Free Educational Trading Simulator.</span>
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

    </div>
  );
}
