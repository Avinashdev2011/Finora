import { Component, useEffect } from 'react';
import Shell from './components/Shell.jsx';
import { useRoute, go } from './lib/router.jsx';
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
          <button className="btn pri" onClick={() => { location.hash = '/dashboard'; this.setState({ e: null }); }}>
            Back to Dashboard
          </button>
        </div>
      </div>
    ) : this.props.children;
  }
}

export default function App() {
  const { path, parts } = useRoute();
  const user = useAuth();

  useEffect(() => {
    document.title = 'Fiona · Paper Trading Platform';
  }, []);

  useEffect(() => {
    if (user?.email) syncServerWallet(user.email);
  }, [user?.email]);

  // Stock overview route redirects seamlessly into Trading Terminal with symbol selected
  if (parts[0] === 'stock' && parts[1]) {
    const sym = decodeURIComponent(parts[1]);
    if (!user) {
      go('/login');
      return <AuthPage mode="login" />;
    }
    go('/charts?sym=' + encodeURIComponent(sym));
    return null;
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

  // Dedicated Login & Sign Up Pages
  if (path === '/login') {
    if (user) {
      go('/dashboard');
      return null;
    }
    return <AuthPage mode="login" />;
  }
  if (path === '/signup' || path === '/register') {
    if (user) {
      go('/dashboard');
      return null;
    }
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
  if (path === '/dashboard' && typeof location !== 'undefined' && /(?:\?|&)(?:sym|view|dock)=/.test(location.hash || '')) {
    const q = (location.hash || '').split('?')[1] || '';
    if (user && user.phoneVerified) {
      go('/tradeone?' + q);
      return null;
    }
  }

  // Protected Trading Desk Routes: Require active session and mandatory verified mobile number
  if (!user || !user.phoneVerified) {
    go('/login');
    return <AuthPage mode="login" />;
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
