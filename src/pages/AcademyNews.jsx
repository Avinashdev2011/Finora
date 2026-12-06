import { useState, useEffect } from 'react';
import { FiRefreshCw, FiBookOpen, FiGlobe, FiExternalLink, FiCheckCircle, FiBarChart2 } from 'react-icons/fi';
import { getApiBase } from '../lib/market.js';
import { notify } from '../lib/engine.js';
import { go } from '../lib/router.jsx';
import { Card, Pills } from '../components/ui.jsx';

const ACADEMY_CONTENT = {
  en: {
    label: 'English',
    title: 'Master Market Mechanics — English',
    subtitle: 'Structured modules designed for Indian equities, index options, and commodity futures.',
    modules: [
      {
        id: 'eq',
        tag: 'EQUITIES & RISK',
        name: '1% Capital Preservation & Position Sizing',
        summary: 'Never risk more than 1–2% of your ₹10,00,000 paper capital on one trade. Always define Stop-Loss before entering.',
        actionLabel: 'Practice on TradeOne',
        actionRoute: '/tradeone?sym=RELIANCE',
      },
      {
        id: 'opt',
        tag: 'F&O OPTIONS',
        name: 'Option Greeks: Delta, Theta, Gamma & Vega',
        summary: 'Understand how time decay (Theta) affects weekly option buyers vs sellers and inspect live IV skew before entering spreads.',
        actionLabel: 'Open Option Chain',
        actionRoute: '/options',
      },
      {
        id: 'scalp',
        tag: 'SCALPING & PRICE ACTION',
        name: 'Multi-Timeframe Analysis (1m / 2m / 5m)',
        summary: 'Align 15m trend structure with 1m/2m entry triggers using VWAP, EMA 9/21, and Volume Candles.',
        actionLabel: 'Open Multi-Chart',
        actionRoute: '/charts',
      },
      {
        id: 'backtest',
        tag: 'QUANTITATIVE TESTING',
        name: 'Validating Strategies on Historical Data',
        summary: 'Run 2-year to 5-year historical backtests to check Profit Factor and Max Drawdown before deploying live setups.',
        actionLabel: 'Open Backtester',
        actionRoute: '/backtest',
      },
    ],
  },
  hi: {
    label: 'हिंदी (Hindi)',
    title: 'बाज़ार के नियम सीखें — हिंदी',
    subtitle: 'NSE इक्विटी, निफ्टी/बैंकनिफ्टी ऑप्शंस और MCX कमोडिटी पेपर ट्रेडिंग के लिए आसान गाइड।',
    modules: [
      {
        id: 'eq',
        tag: 'इक्विटी और जोखिम प्रबंधन',
        name: '1% पूंजी सुरक्षा और स्टॉप-लॉस नियम',
        summary: 'किसी एक ट्रेड में अपनी कुल ₹10,00,000 वर्चुअल पूंजी का 1–2% से अधिक जोखिम न लें। ट्रेड से पहले स्टॉप-लॉस तय करें।',
        actionLabel: 'ट्रेड टर्मिनल खोलें',
        actionRoute: '/tradeone?sym=RELIANCE',
      },
      {
        id: 'opt',
        tag: 'फ्यूचर्स और ऑप्शंस',
        name: 'ऑप्शन ग्रीक्स: डेल्टा, थीटा और ओपन इंटरेस्ट',
        summary: 'साप्ताहिक एक्सपायरी में थीटा डीके (समय मूल्य क्षय) और लाइव PCR तथा मैक्स पेन स्तरों को समझें।',
        actionLabel: 'ऑप्शन चेन देखें',
        actionRoute: '/options',
      },
      {
        id: 'scalp',
        tag: 'स्कैल्पिंग और चार्ट्स',
        name: '1m, 2m और 5m मल्टी-चार्ट विश्लेषण',
        summary: 'VWAP, EMA और वॉल्यूम कैंडल्स की मदद से सही एंट्री और एग्जिट सिग्नल पहचानें।',
        actionLabel: 'मल्टी-चार्ट खोलें',
        actionRoute: '/charts',
      },
      {
        id: 'backtest',
        tag: 'बैकटेस्टिंग इंजन',
        name: '5 साल के डेटा पर रणनीति की जांच',
        summary: 'पिछले 5 वर्षों के वास्तविक बाजार डेटा पर अपनी रणनीति का विन-रेट और ड्रॉडाउन टेस्ट करें।',
        actionLabel: 'बैकटेस्ट चलाएं',
        actionRoute: '/backtest',
      },
    ],
  },
  kn: {
    label: 'ಕನ್ನಡ (Kannada)',
    title: 'ಮಾರುಕಟ್ಟೆ ತಂತ್ರಗಳನ್ನು ಕಲಿಯಿರಿ — ಕನ್ನಡ',
    subtitle: 'NSE ಷೇರುಗಳು, ನಿಫ್ಟಿ/ಬ್ಯಾಂಕ್‌ನಿಫ್ಟಿ ಆಪ್ಷನ್ಸ್ ಮತ್ತು MCX ಕಮಾಡಿಟಿ ಪೇಪರ್ ಟ್ರೇಡಿಂಗ್ ಮಾರ್ಗದರ್ಶಿ.',
    modules: [
      {
        id: 'eq',
        tag: 'ಷೇರು ಮತ್ತು ಅಪಾಯ ನಿರ್ವಹಣೆ',
        name: '1% ಬಂಡವಾಳ ಸುರಕ್ಷತೆ ಮತ್ತು ಸ್ಟಾಪ್-ಲಾಸ್',
        summary: 'ಒಂದೇ ಟ್ರೇಡ್‌ನಲ್ಲಿ ನಿಮ್ಮ ₹10,00,000 ವರ್ಚುವಲ್ ಬಂಡವಾಳದ 1–2% ಕ್ಕಿಂತ ಹೆಚ್ಚು ಅಪಾಯ ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ.',
        actionLabel: 'ಟ್ರೇಡ್ ಟರ್ಮಿನಲ್ ತೆರೆಯಿರಿ',
        actionRoute: '/tradeone?sym=RELIANCE',
      },
      {
        id: 'opt',
        tag: 'ಆಪ್ಷನ್ಸ್ ಮತ್ತು ಗ್ರೀಕ್ಸ್',
        name: 'ಡೆಲ್ಟಾ, ಥೀಟಾ ಮತ್ತು ಓಪನ್ ಇಂಟರೆಸ್ಟ್ ವಿಶ್ಲೇಷಣೆ',
        summary: 'ವಾರದ ಎಕ್ಸ್‌ಪೈರಿಯಲ್ಲಿ ಥೀಟಾ ಕ್ಷಯ (Time Decay), PCR ಮತ್ತು ಮ್ಯಾಕ್ಸ್ ಪೇನ್ ಮಟ್ಟಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
        actionLabel: 'ಆಪ್ಷನ್ ಚೈನ್ ತೆರೆಯಿರಿ',
        actionRoute: '/options',
      },
      {
        id: 'scalp',
        tag: 'ಸ್ಕ್ಯಾಲ್ಪಿಂಗ್ ಮತ್ತು ಚಾರ್ಟ್ಸ್',
        name: '1m, 2m ಮತ್ತು 5m ಮಲ್ಟಿ-ಚಾರ್ಟ್ ತಂತ್ರಗಳು',
        summary: 'VWAP, EMA ಮತ್ತು ವಾಲ್ಯೂಮ್ ಕ್ಯಾಂಡಲ್‌ಗಳ ಸಹಾಯದಿಂದ ನಿಖರವಾದ ಎಂಟ್ರಿ ಮತ್ತು ಎಕ್ಸಿಟ್ ಗುರುತಿಸಿ.',
        actionLabel: 'ಮಲ್ಟಿ-ಚಾರ್ಟ್ ತೆರೆಯಿರಿ',
        actionRoute: '/charts',
      },
      {
        id: 'backtest',
        tag: 'ಬ್ಯಾಕ್‌ಟೆಸ್ಟಿಂಗ್ ಇಂಜಿನ್',
        name: '5 ವರ್ಷದ ಐತಿಹಾಸಿಕ ಡೇಟಾದಲ್ಲಿ ಪರೀಕ್ಷೆ',
        summary: 'ಹಿಂದಿನ 5 ವರ್ಷಗಳ ಮಾರುಕಟ್ಟೆ ಡೇಟಾದಲ್ಲಿ ನಿಮ್ಮ ತಂತ್ರದ ಲಾಭ ಮತ್ತು ಡ್ರಾಡೌನ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ.',
        actionLabel: 'ಬ್ಯಾಕ್‌ಟೆಸ್ಟ್ ತೆರೆಯಿರಿ',
        actionRoute: '/backtest',
      },
    ],
  },
};

export default function AcademyNews() {
  const initialTab = typeof location !== 'undefined' && location.hash.includes('/learn') ? 'learn' : 'news';
  const [tab, setTab] = useState(initialTab);
  const [lang, setLang] = useState('en');
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [doneMods, setDoneMods] = useState(() => {
    try { return JSON.parse(localStorage.getItem('fiona.academy_done') || '[]'); } catch (e) { return []; }
  });

  const loadNews = async () => {
    setLoading(true);
    try {
      const base = getApiBase();
      const r = await fetch(`${base}/api/news`, { cache: 'no-store' });
      const j = await r.json();
      if (j && Array.isArray(j.items)) setNews(j.items);
    } catch (e) {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNews();
  }, []);

  const toggleMod = (id) => {
    const next = doneMods.includes(id) ? doneMods.filter((x) => x !== id) : [...doneMods, id];
    setDoneMods(next);
    try { localStorage.setItem('fiona.academy_done', JSON.stringify(next)); } catch (e) {}
    notify(doneMods.includes(id) ? 'Module unmarked' : 'Lesson marked completed (+Discipline)!', 'ok');
  };

  const curLang = ACADEMY_CONTENT[lang] || ACADEMY_CONTENT.en;

  return (
    <div className="page">
      <div className="row between wrapr">
        <div>
          <h1>Market News &amp; Multi-Language Academy</h1>
          <div className="mut sm">Live Indian market headlines alongside interactive learning modules in English, हिंदी, and ಕನ್ನಡ.</div>
        </div>
        {tab === 'news' && (
          <button className="btn sm" onClick={loadNews} disabled={loading}>
            <FiRefreshCw /> {loading ? 'Refreshing...' : 'Refresh News'}
          </button>
        )}
      </div>

      <div className="row between wrapr" style={{ marginTop: 14 }}>
        <Pills
          label="Section"
          value={tab}
          onChange={setTab}
          options={[
            ['news', `Market News (${news.length})`],
            ['learn', 'Academy (EN · हिं · ಕನ್ನಡ)'],
          ]}
        />

        {tab === 'learn' && (
          <div className="seg sm">
            {Object.entries(ACADEMY_CONTENT).map(([code, meta]) => (
              <button key={code} aria-pressed={lang === code} onClick={() => setLang(code)}>
                {meta.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'news' && (
        <div className="grid g2" style={{ marginTop: 12 }}>
          {news.map((item, idx) => (
            <Card key={idx}>
              <div className="row between" style={{ marginBottom: 6 }}>
                <span className="tag">{item.source || 'Market News'}</span>
                <span className="mut sm">{item.pubDate ? new Date(item.pubDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Today'}</span>
              </div>
              <div style={{ fontWeight: 600, fontSize: 14.5, lineHeight: 1.45, marginBottom: 10 }}>
                {item.title}
              </div>
              <div className="row g8">
                {item.link && item.link.startsWith('http') ? (
                  <a href={item.link} target="_blank" rel="noreferrer" className="btn sm">
                    Read Article <FiExternalLink size={12} />
                  </a>
                ) : (
                  <button className="btn sm pri" onClick={() => go(item.link?.replace(/^#/, '') || '/dashboard')}>
                    Open Desk <FiBarChart2 size={12} />
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'learn' && (
        <div style={{ marginTop: 12 }}>
          <Card title={curLang.title} actions={<span className="mut sm">{doneMods.length}/{curLang.modules.length} Completed</span>}>
            <p className="mut sm" style={{ marginTop: 0 }}>{curLang.subtitle}</p>
            <div className="grid g2" style={{ marginTop: 12 }}>
              {curLang.modules.map((m) => {
                const done = doneMods.includes(m.id);
                return (
                  <div key={m.id} className="wd-pos-card" style={{ padding: 14 }}>
                    <div className="row between" style={{ marginBottom: 6 }}>
                      <span className="tag">{m.tag}</span>
                      <button className={'btn sm ' + (done ? 'buy' : '')} onClick={() => toggleMod(m.id)}>
                        <FiCheckCircle size={12} /> {done ? 'Completed' : 'Mark Done'}
                      </button>
                    </div>
                    <h3 style={{ margin: '4px 0 6px', fontSize: 15 }}>{m.name}</h3>
                    <p className="mut sm" style={{ lineHeight: 1.5, marginBottom: 10 }}>{m.summary}</p>
                    <button className="btn pri sm" onClick={() => go(m.actionRoute)}>
                      {m.actionLabel}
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
