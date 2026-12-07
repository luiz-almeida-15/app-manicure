// Leitura de nota fiscal / cupom / produtos por foto, para preencher o gasto.
// No aparelho: reduz as fotos e procura o QR code da NFC-e (jsQR, grátis, sem internet).
// No servidor (função "ler-nota"): a IA lê itens, valores, data e loja; com QR, confere na Sefaz.
import { callFunction } from './store.js';
import { GASTO_CATS, METHODS, today } from './lib.js';

const MAX_SIDE = 2400; // lado maior da foto enviada (nota comprida precisa de resolução)
export const MAX_PHOTOS = 4;

async function loadImage(file) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { /* cai no <img> */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

function draw(img, maxSide) {
  const w = img.width, h = img.height;
  const k = Math.min(1, maxSide / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, c.width, c.height);
  return { c, g };
}

let jsqrLoading = null;
function loadJsQR() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  if (!jsqrLoading) {
    jsqrLoading = new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = 'vendor/jsqr.js';
      s.onload = () => ok(window.jsQR);
      s.onerror = () => { jsqrLoading = null; fail(new Error('jsQR')); };
      document.head.appendChild(s);
    });
  }
  return jsqrLoading;
}

// Procura o QR em alguns tamanhos (QR pequeno no fim de um cupom comprido precisa de resolução).
async function findQR(img) {
  let jsQR;
  try { jsQR = await loadJsQR(); } catch (e) { return ''; }
  const big = Math.max(img.width, img.height);
  const sides = [1400, 2200, 3000].filter((x, i) => i === 0 || x <= big);
  for (const side of sides) {
    const { c, g } = draw(img, side);
    const d = g.getImageData(0, 0, c.width, c.height);
    const r = jsQR(d.data, c.width, c.height, { inversionAttempts: 'dontInvert' });
    if (r && r.data) return r.data.trim();
  }
  return '';
}

// Chave de acesso (44 dígitos) da NFC-e, dentro do link do QR. Serve para não lançar a mesma nota duas vezes.
export function nfceKey(qr) {
  const m = String(qr || '').match(/\d{44}/);
  return m ? m[0] : '';
}

// Data e CNPJ saem da própria chave: cUF(2) AAMM(4) CNPJ(14) ...
function fromKey(key) {
  if (!key) return {};
  return { cnpj: key.slice(6, 20), month: '20' + key.slice(2, 4) + '-' + key.slice(4, 6) };
}

const b64 = (canvas) => canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export async function readNota(files, onStep = () => {}) {
  onStep('Preparando as fotos…');
  const imgs = [];
  for (const f of files.slice(0, MAX_PHOTOS)) imgs.push(await loadImage(f));

  onStep('Procurando o QR code…');
  let qr = '';
  for (const img of imgs) { qr = await findQR(img); if (qr) break; }
  const key = nfceKey(qr);

  const images = imgs.map((img) => ({ type: 'image/jpeg', data: b64(draw(img, MAX_SIDE).c) }));
  imgs.forEach((img) => img.close && img.close());

  onStep(qr ? 'QR code encontrado. Lendo os itens…' : 'Lendo a nota…');
  const r = await callFunction('ler-nota', { images, qr: /^https?:/i.test(qr) ? qr : undefined });
  return clean(r, key);
}

// Deixa o resultado no formato do gasto do app, sem confiar cegamente no que voltou.
function clean(r, key) {
  const k = fromKey(key);
  const items = (Array.isArray(r.items) ? r.items : []).map((i) => ({
    name: String(i.name || '').trim().slice(0, 120),
    qty: Number(i.qty) > 0 ? Number(i.qty) : 1,
    unit: String(i.unit || '').slice(0, 10),
    unitPrice: round2(i.unitPrice),
    total: round2(i.total),
    cat: GASTO_CATS.includes(i.cat) ? i.cat : 'Outros'
  })).filter((i) => i.name);
  const sum = round2(items.reduce((t, i) => t + i.total, 0) - (Number(r.discount) || 0));
  const total = round2(r.total) || (sum > 0 ? sum : 0);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') && r.date <= today() ? r.date : '';
  return {
    kind: r.kind || 'nota',
    store: String(r.store || '').trim().slice(0, 60),
    cnpj: String(r.cnpj || '').replace(/\D/g, '') || k.cnpj || '',
    date,
    items,
    total,
    itemsSum: sum,
    method: METHODS.includes(r.method) ? r.method : '',
    cat: GASTO_CATS.includes(r.cat) ? r.cat : 'Material',
    desc: String(r.desc || '').trim().slice(0, 80),
    notes: String(r.notes || '').trim(),
    nfce: key,
    sefaz: !!r.sefaz
  };
}
