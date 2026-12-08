import { Component, useEffect } from 'react';
import { Analytics } from '@vercel/analytics/react';
import Shell from './components/Shell.jsx';
import { useRoute, go, getQuery } from './lib/router.jsx';
import { useAuth } from './lib/auth.js';
import { syncServerWallet } from './lib/engine.js';
import Landing from './pages/Landing.jsx';
import AuthPage from './pages/Auth.jsx';
import Terms from './pages/Terms.jsx';
import Privacy from './pages/Privacy.jsx';
import Disclaimer from './pages/Disclaimer.jsx';
import Compliance from './pages/Compliance.jsx';
import About from './pages/About.jsx';
import NotFound from './pages/NotFound.jsx';
import Home from './pages/Home.jsx';
import DashboardHome from './pages/DashboardHome.jsx';
import Charts from './pages/Charts.jsx';
import Scalper from './pages/Scalper.jsx';
import Options from './pages/Options.jsx';
import Orders from './pages/Orders.jsx';
import Portfolio from './pages/Portfolio.jsx';
import Account from './pages/Account.jsx';
import Admin from './pages/Admin.jsx';
import Backtest from './pages/Backtest.jsx';
import Journal from './pages/Journal.jsx';
import AcademyNews from './pages/AcademyNews.jsx';

const ROUTES = {
  '/dashboard': ['Home Dashboard', DashboardHome, true],
  '/tradeone': ['TradeOne Workstation', Home, true],
  '/charts': ['Multi-Chart Terminal', Charts, true],
  '/scalper': ['Pro Scalper', Scalper, true],
  '/options': ['Option Chain', Options],
  '/orders': ['Order & Trade Book', Orders],
  '/portfolio': ['Portfolio & Holdings', Portfolio],
  '/backtest': ['Strategy Backtesting Engine', Backtest],
  '/journal': ['Trade Journal & Leaderboard', Journal],
  '/news': ['Market News & Academy', AcademyNews],
  '/learn': ['Market News & Academy', AcademyNews],
  '/account': ['Account & Profile', Account],
  '/profile': ['Account & Profile', Account],
  '/admin': ['Administrator Console', Admin],
};

function Redirect({ to }) {
  useEffect(() => {
    go(to, { replace: true });
  }, [to]);
  return null;
}

class Boundary extends Component {
  state = { e: null };
  static getDerivedStateFromError(e) { return { e }; }
  componentDidUpdate(p) { if (p.k !== this.props.k && this.state.e) this.setState({ e: null }); }
  render() {
    return this.state.e ? (
      <div className="page">
        <div className="card">
          <h2>Something went wrong</h2>
          <p className="mut">{String(this.state.e.message || this.state.e)}</p>
          <button className="btn pri" onClick={() => { go('/dashboard'); this.setState({ e: null }); }}>
            Back to Dashboard
          </button>
        </div>
      </div>
    ) : this.props.children;
  }
}

function AppRoutes() {
  const { path, rawPath, parts, query } = useRoute();
  const user = useAuth();

  useEffect(() => {
    const ROUTE_SEO = {
      '/': ['Fiona — Free Paper Trading Simulator for NSE, BSE, F&O & MCX', 'Practice stocks, NIFTY/BankNifty options with live Greeks, MCX commodities, and strategy backtesting with ₹10,00,000 virtual funds at ₹0 cost.', true],
      '/login': ['Log In | Fiona Paper Trading Simulator', 'Sign in to access your Fiona ₹10 Lakh virtual paper trading desk for NSE, BSE, and MCX.', true],
      '/signup': ['Create Free Account | Fiona Paper Trading Simulator', 'Open a free ₹0 paper trading account with ₹10,00,000 virtual capital and zero brokerage.', true],
      '/about': ['About Fiona | Free Educational Trading Simulator', 'Learn how Fiona empowers Indian traders to test equities, F&O, and commodities risk-free.', true],
      '/terms': ['Terms of Service | Fiona Paper Trading', 'Read the terms and educational usage policy of the Fiona paper trading platform.', true],
      '/privacy': ['Privacy Policy | Fiona Paper Trading', 'Read how Fiona protects your email, mobile OTP verification, and account privacy.', true],
      '/disclaimer': ['Paper Trading Disclosures | Fiona', 'Educational simulation disclaimer — no real money or SEBI advisory activity occurs on Fiona.', true],
      '/compliance': ['Regulatory Compliance | Fiona Paper Trading', 'Regulatory notice and simulation disclosures for Fiona educational paper trading.', true],
    };
    const [t, desc, indexable] = ROUTE_SEO[path] || [
      (ROUTES[path]?.[0] ? `${ROUTES[path][0]} | Fiona` : 'Fiona · Paper Trading Platform'),
      'Fiona live paper trading terminal for NSE, BSE, MCX, multi-chart analytics, and backtesting.',
      false,
    ];
    document.title = t;
    const setMeta = (attr, key, val) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', val);
    };
    setMeta('name', 'description', desc);
    setMeta('name', 'robots', indexable ? 'index, follow' : 'noindex, nofollow');
    setMeta('property', 'og:title', t);
    setMeta('property', 'og:description', desc);
    let canon = document.querySelector('link[rel="canonical"]');
    if (!canon) {
      canon = document.createElement('link');
      canon.setAttribute('rel', 'canonical');
      document.head.appendChild(canon);
    }
    const cleanUrl = (typeof window !== 'undefined' ? window.location.origin : 'https://fiona.trade') + (rawPath || '/');
    canon.setAttribute('href', cleanUrl);
  }, [path, rawPath]);

  useEffect(() => {
    if (user?.email) syncServerWallet(user.email);
  }, [user?.email]);

  // Stock overview route redirects seamlessly into Multi-Chart Terminal with symbol selected
  if (parts[0] === 'stock' && parts[1]) {
    const sym = decodeURIComponent(parts[1]);
    if (!user) return <Redirect to="/login" />;
    return <Redirect to={'/charts?sym=' + encodeURIComponent(sym)} />;
  }

  // Root route '/' and all landing sections ALWAYS render the Welcome / Landing page
  if (
    path === '/' ||
    path === '' ||
    path === '/welcome' ||
    path === '/home' ||
    path === '/trending' ||
    path === '/markets' ||
    path === '/platform' ||
    path === '/features' ||
    path === '/academy' ||
    path === '/pricing' ||
    path === '/how' ||
    path === '/faq' ||
    path === '/reviews' ||
    path === '/opinion-desk' ||
    path === '/active-traders' ||
    path === '/algo-api' ||
    path === '/investors-edge'
  ) {
    return (
      <Boundary k={path}>
        <Landing />
      </Boundary>
    );
  }

  // Dedicated Standalone Commercial Admin Console (separate credentials, direct URL)
  if (path === '/admin') {
    return (
      <Boundary k="/admin">
        <Admin />
      </Boundary>
    );
  }

  // Dedicated Login & Sign Up Pages
  if (path === '/login') {
    if (user) return <Redirect to="/dashboard" />;
    return <AuthPage mode="login" />;
  }
  if (path === '/signup' || path === '/register') {
    if (user) return <Redirect to="/dashboard" />;
    return <AuthPage mode="signup" />;
  }

  // Dedicated Legal & Information Pages
  if (path === '/terms' || path === '/terms-and-conditions') {
    return <Terms />;
  }
  if (path === '/privacy' || path === '/privacy-policy') {
    return <Privacy />;
  }
  if (path === '/disclaimer' || path === '/disclosures') {
    return <Disclaimer />;
  }
  if (path === '/compliance' || path === '/compliance-links') {
    return <Compliance />;
  }
  if (path === '/about' || path === '/about-us') {
    return <About />;
  }

  // Explicit 404 route or any route not in ROUTES renders the 404 Not Found page
  if (path === '/404' || !ROUTES[path]) {
    return <NotFound />;
  }

  // Forward deep-linked chart params on /dashboard?sym=... or ?view= or ?dock= to TradeOne
  if (path === '/dashboard' && (query.get('sym') || query.get('view') || query.get('dock'))) {
    const q = query.toString();
    if (user && user.phoneVerified && q) {
      return <Redirect to={'/tradeone?' + q} />;
    }
  }

  // Protected Trading Desk Routes: Require active session and mandatory verified mobile number
  if (!user || !user.phoneVerified) {
    return <Redirect to="/login" />;
  }

  const [title, Page, fill] = ROUTES[path];

  return (
    <Shell title={title} fill={fill}>
      <Boundary k={path}>
        <Page />
      </Boundary>
    </Shell>
  );
}

export default function App() {
  return (
    <>
      <AppRoutes />
      <Analytics />
    </>
  );
}
