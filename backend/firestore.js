/**
 * Lightweight Cloud Firestore REST API helper (zero external dependencies).
 * Syncs users and wallets to Firestore project `fiona-7432f`.
 */

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'fiona-7432f';
const API_KEY = process.env.FIREBASE_WEB_API_KEY || '';

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = toFsValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

async function syncDocToFirestore(collection, docId, data) {
  if (!API_KEY || !PROJECT_ID || !docId) return;
  try {
    const safeId = encodeURIComponent(String(docId).replace(/[\/#?]/g, '_'));
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collection}/${safeId}?key=${encodeURIComponent(API_KEY)}`;
    const fields = {};
    for (const [k, v] of Object.entries(data || {})) {
      if (v !== undefined) fields[k] = toFsValue(v);
    }
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      console.warn(`[Firestore sync ${collection}/${docId}]: ${res.status} ${txt.slice(0, 120)}`);
    }
  } catch (err) {
    console.warn(`[Firestore sync error ${collection}/${docId}]:`, err.message);
  }
}

function fromFsValue(v) {
  if (!v || 'nullValue' in v) return null;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('stringValue' in v) return v.stringValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFsValue);
  if ('mapValue' in v) {
    const out = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) out[k] = fromFsValue(val);
    return out;
  }
  return null;
}

async function listCollectionFromFirestore(collection) {
  if (!API_KEY || !PROJECT_ID) return [];
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collection}?pageSize=500&key=${encodeURIComponent(API_KEY)}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.documents || []).map((doc) => {
      const out = {};
      for (const [k, val] of Object.entries(doc.fields || {})) out[k] = fromFsValue(val);
      return out;
    });
  } catch {
    return [];
  }
}

module.exports = { syncDocToFirestore, listCollectionFromFirestore };
