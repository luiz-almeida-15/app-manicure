import { html, render, useState, useEffect, useMemo, useRef } from './vendor/preact-htm.js';
import * as S from './store.js';
import {
  WDS, WDL, MONTHS, METHODS, ORIGINS, STAGES, BADGES, GASTO_CATS, MSGS, FIELDS, SAMPLE, presenceText, GROUP_KEY,
  uid, pd, iso, today, addD, diffD, ddmm, dm, dayLabel, longToday, toMin, first, initials, norm,
  money, num, fmt2, waLink, waNumber, homeDDD, phoneKey, phoneHint, maskPhone, maskBday, bdayOk, emptyData, payDay, apptName, apptPhone, freeTimes, timeWarning,
  clientProfiles, backDays, backTarget, agoDays, rhythmLine, lastShort, clientMessage, lateUnpaid, clashOf, keptDay, keptIn, moneyIn, sumIn,
  msgTpl, fillMsg, msgText, apptVals, personVals, confirmText, stampChanges, mergeData,
  dayWord, waitDur, waitGone, waitWhen, waitMatches
} from './lib.js';
import { readFiles, guessOwner, buildCandidates, applyImport } from './importer.js';
import { buildSheets, saveSheets } from './exportar.js';

const ACCENT = '#B23A64';
const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// ---------- ícones ----------
const P = {
  inicio: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  agenda: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4',
  leads: 'M3 5h18l-7 8v6l-4 2v-8z',
  clientes: 'M9 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8zM2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-5.5',
  fin: 'M5 6h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM3 10h18M16 15h2',
  wa: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-5A8 8 0 1 1 21 12z',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  search: 'M11 4a7 7 0 1 1 0 14a7 7 0 1 1 0-14zM20 20l-4-4',
  left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6',
  cal: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4',
  share: 'M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7',
  ig: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 8a4 4 0 1 1 0 8a4 4 0 1 1 0-8zM17.5 6.5h.01',
  filter: 'M4 6h16M7 12h10M10 18h4',
  // atalhos do Início
  calPlus: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5',
  check: 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18zM8 12.5l3 3 5-6',
  leadPlus: 'M10 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8zM3 21c0-4 3-6 7-6c1.3 0 2.5.2 3.5.7M19 14v6M16 17h6',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
  clock: 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18zM12 7v5l3 2',
  tag: 'M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9zM8 7.5h.01',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  user: 'M12 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8zM4 21c0-4 3.5-6 8-6s8 2 8 6',
  phone: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2'
};
const Icon = ({ d, size = 18, sw = 2 }) => html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${d} /></svg>`;

const Pill = ({ on, onClick, children, small }) => html`<button type="button" class=${'pill' + (on ? ' on' : '') + (small ? ' small' : '')} aria-pressed=${on ? 'true' : 'false'} onClick=${onClick}>${children}</button>`;

// Horários livres + "Outro horário" (digitado à mão, só avisa se bater)
function TimePick({ data, day, len, ignoreId, times, st, set, empty, past }) {
  const manual = st.manual != null;
  const warn = manual ? timeWarning(data, day, st.manual, len, ignoreId, past) : '';
  return html`<div class="pills">
      ${times.map((t) => html`<${Pill} small on=${!manual && st.time === t} onClick=${() => set({ time: t, manual: null })}>${t}</${Pill}>`)}
      <${Pill} small on=${manual} onClick=${() => set({ manual: manual ? null : (st.time || '') })}>Outro horário</${Pill}>
    </div>
    ${times.length === 0 && !manual ? html`<p class="muted small">${empty}</p>` : null}
    ${manual ? html`<div class="col">
      <input type="time" class="time-in" value=${st.manual} onInput=${(e) => set({ manual: e.target.value })} aria-label="Digite o horário" />
      ${warn ? html`<span class="small amber">${warn} Dá para marcar assim mesmo.</span>` : null}
    </div>` : null}`;
}
const Toggle = ({ on, onClick, label }) => html`<button type="button" class=${'toggle' + (on ? ' on' : '')} role="switch" aria-checked=${on ? 'true' : 'false'} aria-label=${label} onClick=${onClick}><span /></button>`;
const Badge = ({ name }) => html`<span class="badge" style=${{ background: BADGES[name][0], color: BADGES[name][1] }}>${name}</span>`;

function Sheet({ title, onClose, children, footer }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return html`<div class="overlay" onClick=${(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div class="sheet" role="dialog" aria-modal="true" aria-label=${title}>
      <div class="sheet-head"><h2>${title}</h2><button class="icon-btn" aria-label="Fechar" onClick=${onClose}><${Icon} d=${P.close} /></button></div>
      <div class="sheet-body">${children}</div>
      ${footer ? html`<div class="sheet-foot">${footer}</div>` : null}
    </div>
  </div>`;
}

const Field = ({ label, children, hint }) => html`<label class="field"><span class="field-label">${label}</span>${children}${hint ? html`<span class="field-hint">${hint}</span>` : null}</label>`;

// =====================================================================
// LOGIN
// =====================================================================
function Login({ onIn, notice }) {
  const [mode, setMode] = useState('entrar');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState(notice || '');

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    if (!email.trim()) return setErr('Digite seu e-mail.');
    setBusy(true);
    try {
      if (mode === 'esqueci') { await S.sendReset(email); setMsg('Enviamos um link para ' + email.trim() + '. Abra o e-mail e toque no link para criar uma senha nova.'); setMode('entrar'); }
      else if (mode === 'criar') {
        if (!name.trim()) throw new Error('Digite seu nome.');
        if (pw.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
        const r = await S.signUp(email, pw, name);
        if (r.session) onIn(r.session.user, name.trim());
        else { setMsg('Conta criada! Enviamos um e-mail de confirmação para ' + email.trim() + '. Toque no link do e-mail e depois entre aqui com sua senha.'); setMode('entrar'); }
      } else { const s = await S.signIn(email, pw); onIn(s.user); }
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  return html`<div class="login">
    <div class="login-card">
      <img src="icons/icon-192.png" alt="" width="72" height="72" class="login-logo" />
      <h1>App da Manicure</h1>
      <p class="muted">${mode === 'criar' ? 'Crie sua conta. Seus dados ficam guardados com segurança e só você vê.' : mode === 'esqueci' ? 'Digite seu e-mail e enviamos um link para criar uma senha nova.' : 'Agenda, clientes, leads e caixa num lugar só.'}</p>
      ${msg ? html`<p class="notice">${msg}</p>` : null}
      <form onSubmit=${submit} class="stack">
        ${mode === 'criar' ? html`<${Field} label="Seu nome"><input value=${name} onInput=${(e) => setName(e.target.value)} autocomplete="name" /></${Field}>` : null}
        <${Field} label="E-mail"><input type="email" inputmode="email" autocomplete="email" autocapitalize="none" value=${email} onInput=${(e) => setEmail(e.target.value)} /></${Field}>
        ${mode !== 'esqueci' ? html`<${Field} label="Senha" hint=${mode === 'criar' ? 'Pelo menos 6 caracteres.' : ''}><input type="password" autocomplete=${mode === 'criar' ? 'new-password' : 'current-password'} value=${pw} onInput=${(e) => setPw(e.target.value)} /></${Field}>` : null}
        ${err ? html`<p class="error" role="alert">${err}</p>` : null}
        <button class="btn primary" disabled=${busy}>${busy ? 'Aguarde…' : mode === 'criar' ? 'Criar conta' : mode === 'esqueci' ? 'Enviar link' : 'Entrar'}</button>
      </form>
      <div class="login-links">
        ${mode === 'entrar' ? html`<button class="link" onClick=${() => { setMode('criar'); setErr(''); }}>Criar uma conta</button><button class="link" onClick=${() => { setMode('esqueci'); setErr(''); }}>Esqueci a senha</button>` : html`<button class="link" onClick=${() => { setMode('entrar'); setErr(''); }}>Já tenho conta</button>`}
      </div>
    </div>
  </div>`;
}

function NewPassword({ onDone }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 6) return setErr('A senha precisa ter pelo menos 6 caracteres.');
    setBusy(true);
    try { await S.setNewPassword(pw); onDone(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return html`<div class="login"><div class="login-card">
    <h1>Nova senha</h1>
    <form onSubmit=${submit} class="stack">
      <${Field} label="Senha nova"><input type="password" autocomplete="new-password" value=${pw} onInput=${(e) => setPw(e.target.value)} /></${Field}>
      ${err ? html`<p class="error" role="alert">${err}</p>` : null}
      <button class="btn primary" disabled=${busy}>Salvar senha</button>
    </form>
  </div></div>`;
}

// =====================================================================
// PRIMEIROS PASSOS (conta nova): nome, horário, serviços e mensagens
// =====================================================================
const OB_STEPS = ['Você', 'Horário', 'Serviços', 'Mensagens'];
const OB_MSGS = ['confirm', 'presence', 'lead'];

function Onboarding({ data, update, user }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(data.profile.name || user.name || '');
  const [start, setStart] = useState(data.settings.start || '08:00');
  const [end, setEnd] = useState(data.settings.end || '19:00');
  const [dep, setDep] = useState(() => ({ on: !!(data.settings.deposit || {}).on, value: fmt2(num((data.settings.deposit || {}).value || 20)) }));
  const [svcs, setSvcs] = useState(() => data.services.map((x) => ({ id: x.id, name: x.name, price: fmt2(x.price), dur: String(x.dur), on: true })));
  const [msgs, setMsgs] = useState(() => Object.fromEntries(OB_MSGS.map((k) => [k, msgTpl(data.settings, k)])));
  const [err, setErr] = useState('');
  const top = useRef(null);
  useEffect(() => { if (top.current) top.current.scrollIntoView({ block: 'start' }); setErr(''); }, [step]);

  const setSvc = (i, p) => setSvcs((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const addSvc = () => setSvcs((l) => [...l, { id: uid(), name: '', price: '', dur: '60', on: true, isNew: true }]);

  const finish = (skip) => {
    update((n) => {
      if (!skip) {
        n.profile.name = name.trim();
        n.settings.start = start || '08:00';
        n.settings.end = end || '19:00';
        n.settings.deposit = { on: dep.on, value: num(dep.value) || 20 };
        n.services = svcs.filter((x) => x.on && x.name.trim()).map((x) => {
          const old = n.services.find((y) => y.id === x.id) || {};
          return { ...old, id: x.id, name: x.name.trim(), price: num(x.price), dur: parseInt(x.dur, 10) > 0 ? parseInt(x.dur, 10) : 60 };
        });
        n.settings.msgs = n.settings.msgs || {};
        OB_MSGS.forEach((k) => { const t = (msgs[k] || '').trim(); if (!t || t === MSGS[k].text) delete n.settings.msgs[k]; else n.settings.msgs[k] = t; });
      }
      n.settings.servicesChecked = !skip;
      n.settings.onboarded = true;
    });
  };

  const next = () => {
    if (step === 0 && !name.trim()) return setErr('Digite seu nome.');
    if (step === 1 && start && end && toMin(end) <= toMin(start)) return setErr('O horário de terminar precisa ser depois do de começar.');
    if (step === 2) {
      const on = svcs.filter((x) => x.on && x.name.trim());
      if (!on.length) return setErr('Deixe pelo menos um serviço marcado (dá para mudar depois).');
      if (on.some((x) => !(parseInt(x.dur, 10) > 0))) return setErr('Coloque quantos minutos cada serviço leva.');
    }
    if (step === OB_STEPS.length - 1) return finish(false);
    setStep(step + 1);
  };

  const durIn = (i, x) => html`<input inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="60" aria-label=${'Duração de ' + (x.name || 'serviço') + ' em minutos'} value=${x.dur} onInput=${(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 3); e.target.value = d; setSvc(i, { dur: d }); }} />`;

  return html`<div class="login onb"><div class="login-card" ref=${top}>
    <div class="onb-steps" aria-label=${'Passo ' + (step + 1) + ' de ' + OB_STEPS.length}>${OB_STEPS.map((t, i) => html`<span class=${'onb-dot' + (i <= step ? ' on' : '')} title=${t} />`)}</div>
    ${step === 0 ? html`
      <h1>Boas-vindas!</h1>
      <p class="muted">Em 4 passos rápidos o app fica com a sua cara. Tudo isso dá para mudar depois em Minha conta.</p>
      <${Field} label="Seu nome" hint="Aparece no topo do app."><input value=${name} autocomplete="name" onInput=${(e) => setName(e.target.value)} /></${Field}>
    ` : null}
    ${step === 1 ? html`
      <h1>Seu horário</h1>
      <p class="muted">A agenda só oferece horários livres dentro deste intervalo.</p>
      <div class="grid2">
        <${Field} label="Começa"><input type="time" step="1800" value=${start} onChange=${(e) => setStart(e.target.value)} /></${Field}>
        <${Field} label="Termina"><input type="time" step="1800" value=${end} onChange=${(e) => setEnd(e.target.value)} /></${Field}>
      </div>
      <div class="card">
        <div class="row between gap"><div class="col"><strong>Pedir sinal para marcar</strong><span class="muted small">Aparece no horário. Para pôr nas mensagens, use o campo [sinal].</span></div><${Toggle} label="Pedir sinal" on=${dep.on} onClick=${() => setDep({ ...dep, on: !dep.on })} /></div>
        ${dep.on ? html`<${Field} label="Valor do sinal"><div class="money-in wide"><span>R$</span><input inputmode="decimal" value=${dep.value} onInput=${(e) => setDep({ ...dep, value: e.target.value })} /></div></${Field}>` : null}
      </div>
    ` : null}
    ${step === 2 ? html`
      <h1>Seus serviços</h1>
      <p class="muted">Desmarque o que você não faz e ajuste preço e duração. A agenda usa a duração e o caixa usa o preço.</p>
      <div class="stack">${svcs.map((x, i) => html`<div class=${'card onb-svc' + (x.on ? '' : ' off')} key=${x.id}>
        <div class="row gap">
          <${Toggle} label=${'Faço ' + (x.name || 'este serviço')} on=${x.on} onClick=${() => setSvc(i, { on: !x.on })} />
          ${x.isNew ? html`<input class="onb-name" placeholder="Nome do serviço" aria-label="Nome do serviço" value=${x.name} onInput=${(e) => setSvc(i, { name: e.target.value })} />` : html`<strong class="grow">${x.name}</strong>`}
        </div>
        ${x.on ? html`<div class="grid2">
          <${Field} label="Preço"><div class="money-in wide"><span>R$</span><input inputmode="decimal" placeholder="0,00" value=${x.price} onInput=${(e) => setSvc(i, { price: e.target.value })} /></div></${Field}>
          <${Field} label="Duração (min)">${durIn(i, x)}</${Field}>
        </div>` : null}
      </div>`)}</div>
      <button type="button" class="btn ghost" onClick=${addSvc}><${Icon} d=${P.plus} /> Outro serviço</button>
    ` : null}
    ${step === 3 ? html`
      <h1>Suas mensagens</h1>
      <p class="muted">Estes textos abrem prontos no WhatsApp. Escreva do seu jeito: os campos entre colchetes, como [nome] e [horário], o app troca sozinho.</p>
      ${OB_MSGS.map((k) => html`<div class="stack tight" key=${k}>
        <${Field} label=${MSGS[k].title}><textarea rows="4" value=${msgs[k]} onInput=${(e) => setMsgs({ ...msgs, [k]: e.target.value })} /></${Field}>
        <span class="muted small">Exemplo: ${fillMsg(msgs[k] || MSGS[k].text, SAMPLE)}</span>
      </div>`)}
      <p class="muted small">Lembrete, aniversário, cliente sumida e as outras ficam em Minha conta > Minhas mensagens.</p>
    ` : null}
    ${err ? html`<p class="error" role="alert">${err}</p>` : null}
    <button class="btn primary" onClick=${next}>${step === OB_STEPS.length - 1 ? 'Começar a usar' : 'Continuar'}</button>
    <div class="login-links">
      ${step > 0 ? html`<button class="link" onClick=${() => setStep(step - 1)}>Voltar</button>` : html`<span />`}
      <button class="link" onClick=${() => finish(true)}>Pular por agora</button>
    </div>
  </div></div>`;
}

// =====================================================================
// APP
// =====================================================================
function Root() {
  const [phase, setPhase] = useState('boot');
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');

  const start = async (u, name) => {
    setUser(u);
    const local = S.loadLocal(u.id);
    if (local) { setData(local); setPhase('app'); }
    else setPhase('loading');
    if (!S.CLOUD) { if (!local) { const d = emptyData(name || ''); S.save(u.id, d); setData(d); setPhase('app'); } return; }
    if (S.isDirty(u.id)) { S.retryDirty(u.id); return; }
    try {
      const remote = await S.loadRemote(u.id);
      if (remote) { localStorage.setItem('mani:data:' + u.id, JSON.stringify(remote)); setData(remote); }
      else if (!local) { const d = emptyData(name || u.name || ''); S.save(u.id, d); setData(d); }
      setPhase('app');
    } catch (e) {
      if (!local) { setNotice(e.message); setPhase('login'); }
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const t = await S.consumeHashLogin();
        if (t === 'recovery') { setPhase('recovery'); return; }
      } catch (e) { setNotice(e.message && /link/.test(e.message) ? e.message : 'O link do e-mail expirou. Entre com sua senha ou peça outro link.'); }
      const u = S.currentUser();
      if (u) start(u); else setPhase('login');
    })();
  }, []);

  if (phase === 'boot' || phase === 'loading') return html`<div class="center muted">Carregando…</div>`;
  if (phase === 'recovery') return html`<${NewPassword} onDone=${() => start(S.currentUser())} />`;
  if (phase === 'login' || !data) return html`<${Login} notice=${notice} onIn=${(u, name) => start(u, name)} />`;
  return html`<${Main} user=${user} data=${data} setData=${setData} onSignOut=${async () => { await S.signOut(); setData(null); setUser(null); setPhase('login'); }} onDeleted=${() => { setData(null); setUser(null); setNotice('Sua conta e todos os dados foram apagados.'); setPhase('login'); }} />`;
}

function Main({ user, data, setData, onSignOut, onDeleted }) {
  const [screen, setScreen] = useState('inicio');
  const [hint, setHint] = useState(null); // pedido de um atalho para a tela aberta (ex.: abrir "A receber" no Caixa)
  const [hintN, setHintN] = useState(0);
  const [finMonth, setFinMonth] = useState(() => today().slice(0, 7)); // mês aberto no Caixa (o atalho A receber não volta para o mês atual) // muda a cada atalho: o mesmo atalho de novo reabre a parte certa
  const [sheet, setSheet] = useState(null);
  const [toastText, setToast] = useState(null);
  const [sync, setSync] = useState(() => (S.sessionLost() ? 'expired' : 'saved'));
  const [day, setDay] = useState(today());
  const tt = useRef(null);
  const mainRef = useRef(null);

  useEffect(() => S.onSyncStatus(setSync), []);
  // o que veio de outro aparelho entra na tela (juntado com o que está aberto aqui)
  useEffect(() => { S.watchRemote(user.id); return S.onRemoteData((m) => setData((d) => mergeData(d, m))); }, []);
  useEffect(() => { if (mainRef.current) mainRef.current.scrollTop = 0; }, [screen]);
  // virou o dia com o app aberto: a agenda que estava em "hoje" passa para o dia novo e a tela se atualiza
  const [, setTick] = useState(0);
  const todayRef = useRef(today());
  useEffect(() => {
    const i = setInterval(() => {
      const t = today();
      if (t !== todayRef.current) { const old = todayRef.current; todayRef.current = t; setDay((d) => (d === old ? t : d)); setTick((x) => x + 1); }
    }, 30000);
    return () => clearInterval(i);
  }, []);

  const update = (fn) => setData((d) => { const n = structuredClone(d); fn(n); stampChanges(d, n); S.save(user.id, n); return n; });
  const toast = (t) => { setToast(t); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(null), 3500); };
  const open = (s) => setSheet(s);
  const close = () => setSheet(null);
  const go = (s, h) => { setScreen(s); setSheet(null); setHint(h || null); if (h) setHintN((x) => x + 1); if (s === 'fin' && !(screen === 'fin' && (h === 'receber' || h === 'atrasados'))) setFinMonth(today().slice(0, 7)); };
  const profiles = useMemo(() => clientProfiles(data), [data]);

  const ctx = { data, update, open, close, toast, go, profiles, day, setDay, user, sync, onSignOut, onDeleted, screen, hint, finMonth, setFinMonth };

  // Converte lead em cliente (sem duplicar)
  ctx.leadToClient = (n, leadId) => {
    const l = n.leads.find((x) => x.id === leadId);
    if (!l) return null;
    let c = l.clientId && n.clients.find((x) => x.id === l.clientId);
    // já existe cliente com o mesmo WhatsApp: junta com ela em vez de criar outra ficha
    const pk = phoneKey(l.phone);
    if (!c && pk.length === 8) c = n.clients.find((x) => phoneKey(x.phone) === pk);
    if (c && !l.clientId) {
      if (!c.phone && l.phone) c.phone = l.phone;
      if (!c.handle && l.handle) c.handle = l.handle;
      if (!c.bday && l.bday) c.bday = l.bday;
      if (!c.interest && l.interest) c.interest = l.interest;
      if (l.note && !(c.notes || '').includes(l.note)) c.notes = c.notes ? c.notes + '\n' + l.note : l.note;
    }
    if (!c) {
      c = { id: uid(), name: l.name, phone: l.phone || '', handle: l.handle || '', origin: l.origin, bday: l.bday || '', interest: l.interest || '', pref: '', notes: l.note || '', refs: 0, createdAt: today(), fromLead: l.id };
      n.clients.push(c);
    }
    l.stage = 2; l.clientId = c.id;
    n.appts.forEach((a) => { if (a.leadId === l.id) { a.clientId = c.id; } });
    (n.cancels || []).forEach((x) => { if (x.leadId === l.id) x.clientId = c.id; });
    (n.waits || []).forEach((x) => { if (x.leadId === l.id) x.clientId = c.id; });
    return c;
  };
  // Horário de um lead que foi excluído: ao pagar, ela vira cliente com o nome e o WhatsApp guardados no horário
  // (junta com uma cliente que já tenha o mesmo WhatsApp)
  ctx.orphanToClient = (n, x) => {
    const pk = phoneKey(x.phone);
    let c = pk.length === 8 ? n.clients.find((y) => phoneKey(y.phone) === pk) : null;
    if (!c) { c = { id: uid(), name: x.name || 'Sem nome', phone: x.phone || '', handle: '', origin: 'WhatsApp', bday: '', interest: '', pref: '', notes: '', refs: 0, createdAt: today() }; n.clients.push(c); }
    const lid = x.leadId;
    n.appts.forEach((a) => { if (a.leadId === lid && !a.clientId) a.clientId = c.id; });
    (n.cancels || []).forEach((y) => { if (y.leadId === lid && !y.clientId) y.clientId = c.id; });
    return c;
  };

  const titles = { inicio: data.profile.name ? 'Olá, ' + first(data.profile.name) + '!' : 'Olá! Seu dia', agenda: 'Agenda', leads: 'Leads', clientes: 'Clientes', fin: 'Caixa', servicos: 'Serviços e preços' };
  if (data.settings.onboarded === false) return html`<${Onboarding} data=${data} update=${update} user=${user} />`;
  const TABS = [['inicio', 'Início'], ['agenda', 'Agenda'], ['leads', 'Leads'], ['clientes', 'Clientes'], ['fin', 'Caixa']];

  return html`<div class="app">
    <header class="top">
      <div class="top-text">
        ${screen === 'servicos' ? html`<button class="back" onClick=${() => go('inicio')}><${Icon} d=${P.left} size=${16} /> Voltar</button>` : html`<span class="muted small">${longToday()}</span>`}
        <h1>${titles[screen]}</h1>
      </div>
      <button class="avatar" aria-label="Menu" onClick=${() => open({ type: 'menu' })}>${initials(data.profile.name || user.email || 'Eu')}${sync === 'offline' || sync === 'expired' ? html`<span class="dot-off" aria-hidden="true" />` : menuHot(data) ? html`<span class="dot-new" aria-hidden="true" />` : null}</button>
    </header>
    ${sync === 'offline' ? html`<div class="offline">Sem internet: o que você fizer fica salvo no aparelho e sobe quando a conexão voltar.</div>` : null}
    ${sync === 'expired' ? html`<button class="offline expired" onClick=${onSignOut}>Sua sessão expirou e os dados não estão subindo para a nuvem. <u>Toque aqui para entrar de novo</u>: nada do que você fez se perde.</button>` : null}
    <main ref=${mainRef} class="content">
      ${screen === 'inicio' ? html`<${Inicio} ...${ctx} />` : null}
      ${screen === 'agenda' ? html`<${Agenda} ...${ctx} />` : null}
      ${screen === 'leads' ? html`<${Leads} ...${ctx} />` : null}
      ${screen === 'clientes' ? html`<${Clientes} ...${ctx} />` : null}
      ${screen === 'fin' ? html`<${Caixa} key=${hint ? hint + hintN : 'fin'} ...${ctx} />` : null}
      ${screen === 'servicos' ? html`<${Servicos} ...${ctx} />` : null}
    </main>
    <nav class="tabs" aria-label="Menu">
      ${TABS.map(([id, label]) => html`<button class=${'tab' + (screen === id ? ' on' : '')} aria-current=${screen === id ? 'page' : null} onClick=${() => go(id)}><${Icon} d=${P[id]} size=${22} /><span>${label}</span></button>`)}
    </nav>
    ${sheet ? html`<${SheetRouter} sheet=${sheet} ctx=${ctx} />` : null}
    ${toastText ? html`<div class="toast" role="status">${toastText}</div>` : null}
  </div>`;
}

function SheetRouter({ sheet, ctx }) {
  const M = {
    msg: MsgSheet, group: GroupSheet, conta: ContaSheet, newAppt: NewApptSheet, resched: ReschedSheet, pay: PaySheet,
    cal: CalSheet, leadForm: LeadForm, clientForm: ClientForm, client: ClientSheet, svc: ServiceForm, gasto: GastoForm,
    filters: FiltersSheet, appt: ApptMenu, deposit: DepositSheet, cancelView: CancelSheet, apptView: ApptView, install: InstallSheet, importWa: ImportSheet,
    msgs: MsgsSheet, msgEdit: MsgEditSheet, pickPay: PickPaySheet, menu: MenuSheet, goal: GoalSheet, exportar: ExportSheet,
    waitlist: WaitListSheet, waitForm: WaitForm, slot: SlotSheet
  };
  const C = M[sheet.type];
  return C ? html`<${C} ...${ctx} s=${sheet} />` : null;
}

// =====================================================================
// INÍCIO
// =====================================================================
function Inicio(ctx) {
  const { data, profiles, open, go } = ctx;
  const T = today();
  const todays = data.appts.filter((a) => a.day === T).sort((a, b) => toMin(a.time) - toMin(b.time));
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const next = todays.find((a) => !a.paid && toMin(a.time) + (a.dur || 30) > nowMin);
  const rest = todays.filter((a) => a !== next);
  const dayTotal = todays.reduce((t, a) => t + (a.price || 0), 0);
  // só quem tem data de retorno até hoje (as atrasadas primeiro); sem data não é "para hoje"
  const leadsToday = data.leads.filter((l) => l.stage === 0 && l.ret && l.ret <= T).sort((a, b) => (a.ret < b.ret ? -1 : a.ret > b.ret ? 1 : 0));
  const noDate = data.leads.filter((l) => l.stage === 0 && !l.ret).length;
  const bdays = profiles.filter((c) => c.bdIn <= 6).sort((a, b) => a.bdIn - b.bdIn);
  const callNow = profiles.filter((c) => c.toCall).sort((a, b) => b.lateBy - a.lateBy);
  // dinheiro do mês
  const month = T.slice(0, 7);
  const received = sumIn(moneyIn(data, (d) => d.slice(0, 7) === month));
  const spent = data.purchases.filter((p) => p.date.slice(0, 7) === month).reduce((t, p) => t + num(p.amount), 0);
  const wk0 = addD(T, -pd(T).getDay()), wk1 = addD(wk0, 6);
  const weekOpen = data.appts.filter((a) => !a.paid && a.day >= wk0 && a.day <= wk1);
  const toReceive = weekOpen.reduce((t, a) => t + due(a), 0);
  const late = lateUnpaid(data, wk0);
  const mName = MONTHS[pd(T).getMonth()];
  const toCall = bdays.map((c) => ['bday', c]).concat(callNow.filter((c) => !bdays.includes(c)).map((c) => ['call', c]));

  const callBtn = ([kind, c]) => kind === 'bday'
    ? html`<button class="btn small outline-green" onClick=${() => open({ type: 'msg', key: 'bday', title: 'Aniversário', to: c.name, phone: c.phone, make: (cfg) => msgText(cfg, 'bday', personVals(c.name, c.fav)) })}>Parabéns</button>`
    : (() => { const [, , title, key] = clientMessage(c, data.settings); return html`<button class="btn small outline-green" onClick=${() => open({ type: 'msg', key, title, to: c.name, phone: c.phone, make: (cfg) => clientMessage(c, cfg)[1], onSent: () => markCalled(ctx, c.id) })}>Chamar</button>`; })();

  return html`
    <section class="card">
      <button class="row between baseline head-tap" onClick=${() => go('agenda')}>
        <h2>Hoje</h2><span class="muted small">${todays.length ? todays.length + ' atendimento' + (todays.length === 1 ? '' : 's') + ' · ' + money(dayTotal) : 'nenhum horário'} ›</span>
      </button>
      ${next ? html`<${ApptRow} a=${next} ctx=${ctx} compact />` : html`<p class="muted small">${!todays.length ? 'Nenhum horário hoje.' : todays.every((a) => a.paid) ? 'Todos os atendimentos de hoje já foram pagos.' : 'Os horários de hoje já passaram. Toque em quem ainda não pagou para marcar.'}</p>`}
      ${rest.length ? html`<div class="day-list">${rest.map((a) => html`<button class="day-line" onClick=${() => open({ type: 'apptView', id: a.id })}>
        <strong class="day-time">${a.time}</strong>
        <span class="grow col left"><span class="ell">${apptName(data, a)}</span><span class="muted tiny ell">${(a.services || []).join(' + ')}${clashOf(data, a) ? html` · <span class="amber">bate com ${first(apptName(data, clashOf(data, a)))}</span>` : ''}</span></span>
        ${a.paid ? html`<span class="badge" style=${{ background: '#E3F4EA', color: '#0F6B3A' }}>Pago</span>` : toMin(a.time) + (a.dur || 30) <= nowMin ? html`<span class="badge" style=${{ background: '#FDF0DC', color: '#8A5300' }}>A receber</span>` : html`<span class="muted small">${money(a.price)}</span>`}
      </button>`)}</div>` : null}
      <div class="row gap">
        <button class="btn primary grow" onClick=${() => open({ type: 'newAppt' })}><${Icon} d=${P.plus} /> Novo horário</button>
        <button class="btn ghost grow" onClick=${() => go('agenda')}>Ver agenda</button>
      </div>
    </section>

    <section class="col gap6">
      <button class="row between baseline head-tap px4" onClick=${() => go('fin')}><h2>Dinheiro de ${mName}</h2><span class="muted small">Ver caixa ›</span></button>
      <div class="grid2">
        <button class="card stat tap dark-stat" onClick=${() => go('fin')}><span class="small">Recebido</span><strong>${money(received)}</strong></button>
        <button class="card stat tap" onClick=${() => go('fin', 'receber')}><span class="muted small">A receber na semana</span><strong>${money(toReceive)}</strong></button>
        <button class="card stat tap" onClick=${() => go('fin', 'gastos')}><span class="muted small">Gastos</span><strong>${money(spent)}</strong></button>
        <button class="card stat tap" onClick=${() => go('fin', 'analise')}><span class="muted small">Lucro</span><strong class=${received - spent < 0 ? 'amber' : 'green'}>${money(received - spent)}</strong></button>
      </div>
      <${GoalCard} data=${data} month=${month} received=${received} open=${open} />
      ${late.length ? html`<button class="card line plain late-line" onClick=${() => go('fin', 'atrasados')}>
        <span class="grow col left"><strong class="small">${late.length === 1 ? '1 atendimento' : late.length + ' atendimentos'} de semanas anteriores sem pagamento</strong><span class="small amber">${money(late.reduce((t, a) => t + due(a), 0))} a receber. Toque para ver.</span></span>
        <${Icon} d=${P.right} />
      </button>` : null}
    </section>

    ${toCall.length ? html`<section class="card">
      <button class="row between baseline head-tap" onClick=${() => go('clientes')}><div class="col left"><h2>Clientes para chamar</h2><span class="muted small">Aniversários da semana e quem está na hora de voltar</span></div><span class="muted small">${toCall.length} ›</span></button>
      ${toCall.slice(0, 5).map((it) => { const [kind, c] = it; return html`<div class="line">
        <div class="grow col">${kind === 'bday'
          ? html`<strong>${c.name}</strong><span class="muted small">🎂 Aniversário ${c.bdIn === 0 ? 'hoje' : c.bdIn === 1 ? 'amanhã' : 'dia ' + c.bday}${c.fav ? ' · gosta de ' + c.fav.toLowerCase() : ''}</span>`
          : html`<span class="row gap6"><strong>${c.name}</strong><${Badge} name=${c.badge} /></span><span class="muted small">${c.backNow && c.badge !== 'Sumida' ? html`<span class="amber">Hora de ${c.back.service.toLowerCase()}</span> · ${c.back.did !== c.back.service ? 'fez ' + c.back.did.toLowerCase() + ' ' : 'fez '}${agoDays(c.back.days)}` : (c.every ? 'Costuma vir a cada ' + c.every + ' dias · ' : '') + lastShort(c)}</span>`}</div>
        ${callBtn(it)}
      </div>`; })}
      ${toCall.length > 5 ? html`<button class="link self-start" onClick=${() => go('clientes')}>Ver mais ${toCall.length - 5}</button>` : null}
    </section>` : null}

    <section class="card">
      <button class="row between baseline head-tap" onClick=${() => go('leads')}><h2>Leads para retornar hoje</h2><span class="muted small">${leadsToday.length ? leadsToday.length + ' ' : ''}›</span></button>
      ${leadsToday.length === 0 ? html`<p class="muted small">Nenhum lead para retornar hoje.${noDate ? ' ' + (noDate === 1 ? '1 interessada está' : noDate + ' interessadas estão') + ' sem data de retorno.' : ''}</p>` : null}
      ${leadsToday.slice(0, 5).map((l) => html`<div class="line">
        <div class="grow col"><strong>${l.name}</strong><span class="muted small">${l.ret < T ? html`<span class="amber">desde ${dm(l.ret)}</span> · ` : ''}${l.origin}${l.note ? ' · ' + l.note : ''}</span></div>
        <button class="btn small outline-green" onClick=${() => open(leadMsgSheet(ctx, l))}>Chamar</button>
      </div>`)}
      <div class="row gap">
        <button class="link" onClick=${() => go('leads')}>Ver todos os leads</button>
        <button class="link" onClick=${() => open({ type: 'leadForm' })}>+ Novo lead</button>
      </div>
    </section>
`;
}

// Meta do mês: quanto ela quer receber (settings.goal, vale para todos os meses até ela mudar) e quanto falta
function GoalCard({ data, month, received, open }) {
  const goal = num(data.settings.goal);
  const mName = MONTHS[Number(month.slice(5, 7)) - 1];
  const edit = () => open({ type: 'goal' });
  if (!(goal > 0)) return html`<button class="card line plain goal-new" onClick=${edit}>
    <span class="grow col left"><strong class="small">Definir meta do mês</strong><span class="muted small">Diga quanto quer faturar e veja aqui quanto falta.</span></span>
    <${Icon} d=${P.right} />
  </button>`;
  const miss = Math.round((goal - received) * 100) / 100;
  const pct = Math.max(0, Math.min(100, Math.floor((received / goal) * 100)));
  // o que ainda vai entrar dos atendimentos deste mês (mesma conta da previsão da Análise)
  const booked = data.appts.filter((a) => !a.paid && a.day.slice(0, 7) === month).reduce((t, a) => t + (data.settings.paidBy === 'pay' ? due(a) : (a.price || 0)), 0);
  const after = Math.round((miss - booked) * 100) / 100;
  return html`<button class="card stat tap goal" onClick=${edit}>
    <span class="row between baseline"><span class="muted small">Meta de ${mName}</span><span class="muted small">${money(goal)} ›</span></span>
    <strong class=${miss <= 0 ? 'green' : ''}>${miss > 0 ? 'Faltam ' + money(miss) : miss < 0 ? 'Meta batida! ' + money(-miss) + ' a mais' : 'Meta batida!'}</strong>
    <span class="track" aria-hidden="true"><span class=${'fill' + (miss <= 0 ? ' done' : '')} style=${{ width: pct + '%' }} /></span>
    <span class="muted small">${pct}% da meta${miss > 0 && booked > 0 ? (after > 0 ? '. Recebendo os horários já marcados, faltam ' + money(after) + '.' : '. Recebendo os horários já marcados, você bate a meta.') : ''}</span>
  </button>`;
}

function GoalSheet({ data, close, update, toast }) {
  const cur = num(data.settings.goal);
  const [v, setV] = useState(() => (cur > 0 ? fmt2(cur).replace(',00', '') : ''));
  const amount = num(v);
  const T = today(), lastM = iso(new Date(pd(T).getFullYear(), pd(T).getMonth() - 1, 1)).slice(0, 7);
  const last = sumIn(moneyIn(data, (d) => d.slice(0, 7) === lastM));
  const save = () => {
    if (!(amount > 0)) return;
    update((n) => { n.settings.goal = amount; });
    toast('Meta de ' + money(amount) + ' por mês salva.');
    close();
  };
  const remove = () => { update((n) => { delete n.settings.goal; }); toast('Meta removida.'); close(); };
  return html`<${Sheet} title="Meta do mês" onClose=${close} footer=${html`<button class="btn primary" disabled=${!(amount > 0)} onClick=${save}>Salvar meta</button>`}>
    <${Field} label="Quanto você quer faturar por mês?" hint=${last > 0 ? 'Em ' + MONTHS[Number(lastM.slice(5, 7)) - 1] + ' você recebeu ' + money(last) + '.' : ''}><div class="money-in wide"><span>R$</span><input inputmode="decimal" placeholder="Ex.: 4.000" value=${v} onInput=${(e) => setV(e.target.value)} /></div></${Field}>
    <p class="muted small">Conta o que você recebeu, sem descontar os gastos. A meta se repete todo mês até você mudar.</p>
    ${cur > 0 ? html`<button class="link self-start" onClick=${remove}>Remover meta</button>` : null}
  </${Sheet}>`;
}

// Menu do botão com as iniciais: atalhos rápidos a um toque + Minha conta.
// Os avisos (instalar o app, conferir serviços) viram atalhos com um pontinho, e o botão mostra um pontinho enquanto houver aviso.
const showInstallOf = (data) => !isStandalone() && !data.settings.installHidden;
const menuHot = (data) => showInstallOf(data) || !data.settings.servicesChecked;

function MenuSheet(ctx) {
  const { data, profiles, open, go, close } = ctx;
  const showInstall = showInstallOf(data);
  const items = [
    ['Novo horário', P.calPlus, () => open({ type: 'newAppt' })],
    ['Marcar pago', P.check, () => open({ type: 'pickPay' })],
    ['Novo lead', P.leadPlus, () => open({ type: 'leadForm' })],
    ['Lançar gasto', P.receipt, () => open({ type: 'gasto' })],
    ['A receber', P.clock, () => go('fin', 'receber')],
    ['Serviços e preços', P.tag, () => go('servicos'), !data.settings.servicesChecked],
    ['Mensagem p/ clientes', P.wa, () => open({ type: 'group', key: 'gAll', people: profiles.slice().sort((a, b) => a.name.localeCompare(b.name)) })],
    ['Importar WhatsApp', P.download, () => open({ type: 'importWa' })],
    ['Minha conta', P.user, () => open({ type: 'conta' })]
  ];
  return html`<${Sheet} title="Atalhos" onClose=${close}>
    <nav class="quick" aria-label="Atalhos">
      ${items.map(([label, d, fn, dot]) => html`<button class=${'quick-btn' + (dot ? ' hot' : '')} onClick=${fn}>
        <span class="quick-ic"><${Icon} d=${d} size=${22} />${dot ? html`<span class="quick-dot" aria-label="novo" />` : null}</span>
        <span class="quick-lb">${label}</span>
      </button>`)}
    </nav>
    ${showInstall ? html`<button class="card line plain hot-line" onClick=${() => open({ type: 'install' })}>
      <span class="quick-ic small"><${Icon} d=${P.phone} size=${20} /><span class="quick-dot" aria-hidden="true" /></span>
      <div class="grow col left"><strong>Instalar o app na tela de início</strong><span class="muted small">Assim ele abre em tela cheia, igual a um app.</span></div>
      <${Icon} d=${P.right} />
    </button>` : null}
  </${Sheet}>`;
}

// "Marcar pago" pelo atalho: escolhe o atendimento (hoje e dias anteriores que ainda não foram pagos)
function PickPaySheet({ data, open, close, go }) {
  const T = today();
  const list = data.appts.filter((a) => !a.paid && a.day <= T)
    .sort((a, b) => (a.day + a.time < b.day + b.time ? 1 : -1));
  const svcOf = (a) => (a.services || []).join(' + ');
  return html`<${Sheet} title="Quem pagou?" onClose=${close}>
    ${list.length === 0 ? html`<p class="muted small">Nenhum atendimento de hoje ou de dias anteriores esperando pagamento.</p>
      <button class="btn ghost" onClick=${() => go('agenda')}>Ver agenda</button>` : html`<span class="muted small">Atendimentos de hoje e dos dias anteriores que ainda não foram pagos.</span>
      <div class="stack">${list.map((a) => html`<button class="line plain" onClick=${() => open({ type: 'pay', id: a.id })}>
        <div class="grow col left"><strong>${apptName(data, a)}</strong><span class="muted small">${a.day === T ? 'Hoje' : a.day === addD(T, -1) ? 'Ontem' : a.day.slice(8) + '/' + a.day.slice(5, 7)} · ${a.time}${svcOf(a) ? ' · ' + svcOf(a) : ''}</span></div>
        <strong>${money(a.price)}</strong>
      </button>`)}</div>`}
  </${Sheet}>`;
}

// Abriu a mensagem para a cliente: ela sai de "Clientes para chamar" por 7 dias
const markCalled = (ctx, id) => ctx.update((n) => { const x = n.clients.find((y) => y.id === id); if (x) x.called = today(); });

function leadMsgSheet(ctx, l) {
  const ig = l.origin === 'Instagram' && l.handle && !l.phone;
  return {
    type: 'msg', key: 'lead', title: 'Retorno do lead', to: l.name, phone: l.phone, handle: ig ? l.handle : '', make: (cfg) => msgText(cfg, 'lead', personVals(l.name, '', l.interest)),
    onSent: () => ctx.update((n) => { const x = n.leads.find((y) => y.id === l.id); if (x && x.stage === 0) { x.ret = addD(today(), 2); x.contacted = today(); } })
  };
}

// =====================================================================
// AGENDA
// =====================================================================
function apptStatus(a) {
  if (a.paid) return ['Pago' + ((a.pays || []).length ? ' · ' + a.pays.map((p) => p.method).join(' + ') : ''), '#E3F4EA', '#0F6B3A'];
  return a.confirmed ? ['Confirmado', 'var(--tint)', 'var(--accent)'] : ['A confirmar', 'var(--seg)', 'var(--muted)'];
}

// Quanto ainda falta receber de um horário (desconta o sinal que ela já pagou)
const due = (a) => Math.max(0, (a.price || 0) - ((a.deposit && a.deposit.amount) || 0));

const markConfirmed = (update, id) => update((n) => { const x = n.appts.find((y) => y.id === id); if (x && !x.paid) x.confirmed = true; });

function ApptRow({ a, ctx, compact }) {
  const { data, open, update } = ctx;
  const vals = () => apptVals(name, a.day, a.time, svc, a.price);
  const name = apptName(data, a);
  const phone = apptPhone(data, a);
  const svc = (a.services || []).join(' + ');
  const [st, bg, fg] = apptStatus(a);
  const confirm = () => {
    // só fica "Confirmado" quando ela abre o WhatsApp (ou copia o texto), não ao abrir a mensagem
    open({ type: 'msg', key: 'presence', title: 'Confirmar presença', to: name, phone, make: (cfg) => presenceText(cfg, vals()), onSent: () => markConfirmed(update, a.id) });
  };
  const late = toMin(a.time) + (a.dur || 30) <= new Date().getHours() * 60 + new Date().getMinutes() && a.day === today();
  const status = !a.paid && (late || a.day < today()) ? ['A receber', '#FDF0DC', '#8A5300'] : [st, bg, fg];
  // sinal: mostra se já recebeu; se ainda não, um toque marca como recebido (só antes do atendimento passar)
  const depV = num((data.settings.deposit || {}).value);
  const markDep = (e) => { e.stopPropagation(); open({ type: 'deposit', id: a.id }); };
  const sinal = a.paid ? null : a.deposit ? html`<span class="small green">Sinal de ${money(a.deposit.amount)} recebido</span>`
    : (data.settings.deposit || {}).on && depV > 0 && !(late || a.day < today()) ? html`<button type="button" class="sinal-btn small amber" onClick=${markDep}>Sinal de ${money(depV)} · marcar recebido</button>` : null;
  const clash = clashOf(data, a);
  const clashTxt = clash ? html`<span class="small amber">Bate com ${first(apptName(data, clash))} (${clash.time}–${toT(toMin(clash.time) + (clash.dur || 30))})</span>` : null;
  const gone = late || a.day < today(); // já passou: só faz sentido Marcar pago
  const actions = html`<div class="row gap wrap">
      ${gone ? null : !a.confirmed ? html`<button class="btn small wa" onClick=${confirm}><${Icon} d=${P.wa} size=${16} /> Confirmar</button>` : html`<button class="btn small outline-green" onClick=${() => open({ type: 'msg', key: 'remind', title: 'Lembrete', to: name, phone, make: (cfg) => msgText(cfg, 'remind', vals()) })}><${Icon} d=${P.wa} size=${16} /> Lembrete</button>`}
      <button class="btn small primary grow" onClick=${() => open({ type: 'pay', id: a.id })}>Marcar pago</button>
      <button class="btn small ghost" onClick=${() => open({ type: 'appt', id: a.id })}>Mais</button>
    </div>`;
  if (compact) {
    // Início: o próximo atendimento do dia, em destaque
    const mins = toMin(a.time) - (new Date().getHours() * 60 + new Date().getMinutes());
    const when = mins > 0 ? 'Próxima · em ' + (mins >= 60 ? Math.floor(mins / 60) + 'h' + (mins % 60 ? String(mins % 60).padStart(2, '0') : '') : mins + ' min') : 'Agora';
    return html`<article class="appt compact hero">
      <div class="row between"><span class="hero-top">${when}</span><span class="badge">${st}</span></div>
      <div class="row gap12 baseline">
        <strong class="big">${a.time}</strong>
        <div class="grow col"><strong>${name}</strong><span class="muted small">${svc} · ${money(a.price)}</span>${sinal}${clashTxt}</div>
      </div>
      ${actions}
    </article>`;
  }
  return html`<article class="card appt">
    <div class="row gap12 start">
      <div class="col center-x time-col"><strong class="time">${a.time}</strong><span class="muted small">${a.dur} min</span></div>
      <div class="grow col">
        <strong>${name}</strong>
        <span class="muted small">${svc}</span>
        ${sinal}
        ${clashTxt}
      </div>
      <div class="st-col"><span class="badge" style=${{ background: status[1], color: status[2] }}>${status[0]}</span><span class="price">${money(a.price)}</span></div>
    </div>
    ${!a.paid ? actions : html`<div class="row gap"><button class="link small" onClick=${() => open({ type: 'appt', id: a.id })}>Mais opções</button></div>`}
  </article>`;
}

// Horário cancelado (desmarcou/faltou): ver e trocar se ficou com o sinal ou devolveu
function CancelSheet({ data, s, close, update, toast, open }) {
  const c = (data.cancels || []).find((x) => x.id === s.id);
  if (!c) return null;
  const slot = freedSlot(data, c);
  const dep = c.deposit && c.deposit.amount;
  const setKept = (keep) => { update((n) => { const x = (n.cancels || []).find((y) => y.id === c.id); if (x) x.kept = keep ? dep : 0; }); toast(keep ? 'Sinal de ' + money(dep) + ' entrou no Recebido.' : 'Sinal anotado como devolvido. Saiu do Recebido.'); };
  return html`<${Sheet} title=${c.name} onClose=${s.back ? () => open(s.back) : close}>
    <p class="small"><strong>${c.reason === 'faltou' ? 'Faltou' : 'Desmarcou'}</strong> o horário de ${dayLabel(c.day)} às ${c.time}${(c.services || []).length ? ' (' + c.services.join(' + ') + ')' : ''}.</p>
    ${dep ? html`<div class="section"><h3>Sinal de ${money(dep)} (${c.deposit.method || 'Pix'})</h3>
      <div class="pills"><${Pill} on=${c.kept > 0} onClick=${() => setKept(true)}>Fiquei com o sinal</${Pill}><${Pill} on=${!(c.kept > 0)} onClick=${() => setKept(false)}>Devolvi para ela</${Pill}></div>
      <span class="muted small">${c.kept > 0 ? 'Está contando no Recebido do mês.' : 'Não entra no caixa.'}</span></div>` : html`<p class="muted small">Ela não tinha pago sinal.</p>`}
    ${slot ? html`<button class="btn ghost" onClick=${() => open({ ...slot, back: s })}>Ver quem está esperando esse horário</button>` : null}
  </${Sheet}>`;
}

// Sinal recebido: valor (vem o do Minha conta) e forma de pagamento
function DepositSheet({ data, s, close, update, toast }) {
  const a = data.appts.find((x) => x.id === s.id);
  const [v, setV] = useState(() => fmt2(num((data.settings.deposit || {}).value)));
  const [method, setMethod] = useState(() => lastMethod(data, a && a.clientId) || 'Pix');
  if (!a) return null;
  const amount = num(v);
  const bad = !(amount > 0) ? 'Digite o valor do sinal.' : amount > (a.price || 0) ? 'O sinal passa do valor do horário (' + money(a.price) + ').' : '';
  const save = () => {
    if (bad) return;
    update((n) => { const x = n.appts.find((y) => y.id === a.id); if (x && !x.paid) x.deposit = { amount, method, at: new Date().toISOString() }; });
    toast('Sinal de ' + money(amount) + ' de ' + first(apptName(data, a)) + ' recebido. No Marcar pago, falta só o resto.');
    close();
  };
  return html`<${Sheet} title=${'Sinal · ' + apptName(data, a)} onClose=${close} footer=${html`${bad ? html`<span class="muted small center-t">${bad}</span>` : null}<button class="btn primary" disabled=${!!bad} onClick=${save}>${bad ? 'Marcar sinal recebido' : 'Marcar ' + money(amount) + ' recebido'}</button>`}>
    <p class="muted small">${dayLabel(a.day)} às ${a.time} · ${(a.services || []).join(' + ')} · ${money(a.price)}</p>
    <div class="row between section"><strong>Valor do sinal</strong><div class="money-in"><span>R$</span><input inputmode="decimal" aria-label="Valor do sinal" value=${v} onInput=${(e) => setV(e.target.value)} /></div></div>
    <div class="section"><h3>Pagou com</h3><div class="pills">${METHODS.map((m) => html`<${Pill} on=${method === m} onClick=${() => setMethod(m)}>${m}</${Pill}>`)}</div></div>
  </${Sheet}>`;
}

function ApptMenu({ data, s, open, close, update, toast }) {
  const [ask, setAsk] = useState(false);
  const [keepDep, setKeepDep] = useState(true); // sinal já pago: ficou com ele (entra no Recebido) ou devolveu
  const a = data.appts.find((x) => x.id === s.id);
  if (!a) return null;
  const name = apptName(data, a);
  // desfazer pagamento: volta os serviços e o valor de antes; lançamento de atendimento passado só pode ser apagado
  const undoPay = () => {
    update((n) => {
      const x = n.appts.find((y) => y.id === a.id);
      x.paid = false; x.pays = []; delete x.paidAt; delete x.items;
      if (x.orig) { x.services = x.orig.services; x.price = x.orig.price; delete x.orig; }
    });
    toast('Pagamento desfeito.'); close();
  };
  // cancelar: guarda o motivo (desmarcou ou faltou) para a ficha da cliente; o horário sai da agenda
  const cancel = (reason) => {
    let back = false;
    update((n) => {
      n.appts = n.appts.filter((y) => y.id !== a.id);
      if (reason) {
        n.cancels = n.cancels || [];
        const dep = !a.paid && a.deposit ? { deposit: a.deposit, kept: keepDep ? (a.deposit.amount || 0) : 0 } : {};
        n.cancels.push({ id: uid(), apptId: a.id, clientId: a.clientId || null, leadId: a.leadId || null, name, day: a.day, time: a.time, dur: a.dur || 30, services: a.services || [], price: a.price || 0, reason, at: new Date().toISOString(), ...dep });
      }
      // lead que só tinha este horário volta para Interessada (e aparece para retornar hoje)
      const l = a.leadId && n.leads.find((y) => y.id === a.leadId);
      if (l && l.stage === 1 && !n.appts.some((y) => y.leadId === l.id)) { l.stage = 0; l.ret = today(); back = true; }
    });
    const depTxt = !a.paid && a.deposit && reason ? (keepDep ? ' Sinal de ' + money(a.deposit.amount) + ' entrou no Recebido.' : ' Sinal anotado como devolvido.') : '';
    toast((a.paid ? 'Atendimento apagado.' : reason === 'faltou' ? 'Anotado: ' + first(name) + ' faltou.' : 'Horário cancelado.') + depTxt + (back ? ' ' + first(name) + ' voltou para Interessadas.' : ''));
    // vagou: se alguém da lista de espera cabe nesse horário, já mostra quem
    const slot = !a.paid && reason ? freedSlot({ ...data, appts: data.appts.filter((y) => y.id !== a.id) }, a) : null;
    if (slot) open(slot); else close();
  };
  return html`<${Sheet} title=${name + ' · ' + a.time} onClose=${close}>
    <p class="muted small">${dayLabel(a.day)} · ${(a.services || []).join(' + ')} · ${money(a.price)}</p>
    <div class="stack">
      ${!a.paid ? html`<button class="btn ghost" onClick=${() => open({ type: 'resched', id: a.id })}>Remarcar</button>` : null}
      ${a.paid && !a.past ? html`<button class="btn ghost" onClick=${undoPay}>Desfazer pagamento</button>` : null}
      ${!a.paid && a.deposit ? html`<button class="btn ghost" onClick=${() => { update((n) => { const x = n.appts.find((y) => y.id === a.id); delete x.deposit; }); toast('Sinal desmarcado.'); close(); }}>Desfazer "sinal recebido"</button>` : null}
      ${a.clientId ? html`<button class="btn ghost" onClick=${() => open({ type: 'client', id: a.clientId })}>Ver ficha da cliente</button>` : null}
      ${!ask ? html`<button class="btn danger-ghost" onClick=${() => setAsk(true)}>${a.paid ? (a.past ? 'Apagar este lançamento' : 'Apagar atendimento') : 'Cancelar horário'}</button>`
        : a.paid ? html`<div class="card tint"><strong>Apagar este atendimento?</strong><span class="small">Ele sai do caixa, da ficha e da agenda. Não dá para desfazer.</span><div class="row gap"><button class="btn small danger" onClick=${() => cancel('')}>Sim, apagar</button><button class="btn small ghost" onClick=${() => setAsk(false)}>Não</button></div></div>`
        : html`<div class="card tint"><strong>Cancelar este horário?</strong><span class="small">Fica anotado na ficha dela se desmarcou ou faltou.</span>${a.deposit ? html`<div class="col gap6"><span class="small">Ela já pagou <strong>${money(a.deposit.amount)}</strong> de sinal. Ficou com você ou devolveu?</span><div class="pills"><${Pill} small on=${keepDep} onClick=${() => setKeepDep(true)}>Fiquei com o sinal</${Pill}><${Pill} small on=${!keepDep} onClick=${() => setKeepDep(false)}>Devolvi para ela</${Pill}></div><span class="muted tiny">${keepDep ? 'O sinal entra no Recebido do mês.' : 'Fica só anotado; não entra no caixa.'}</span></div>` : null}<div class="row gap wrap"><button class="btn small danger" onClick=${() => cancel('desmarcou')}>Ela desmarcou</button><button class="btn small danger" onClick=${() => cancel('faltou')}>Ela faltou</button><button class="btn small ghost" onClick=${() => setAsk(false)}>Não</button></div></div>`}
    </div>
  </${Sheet}>`;
}

const AG_VIEW = 'mani:agendaView';
const HOUR_PX = 64;
const cap1 = (x) => x[0].toUpperCase() + x.slice(1);
const fullDay = (id) => { const d = pd(id); const w = d.getDay(); return cap1(WDL[w]) + (w === 0 || w === 6 ? '' : '-feira') + ', ' + d.getDate() + ' de ' + MONTHS[d.getMonth()]; };
const toT = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

function Agenda(ctx) {
  const { data, day, setDay, open } = ctx;
  const T = today();
  const [view, setView] = useState(() => { try { return localStorage.getItem(AG_VIEW) || 'dia'; } catch (e) { return 'dia'; } });
  const pickView = (v) => { setView(v); try { localStorage.setItem(AG_VIEW, v); } catch (e) { /* sem espaço */ } };
  const ws = addD(day, -pd(day).getDay());
  const waiting = (data.waits || []).filter((w) => !waitGone(w)).length;
  const count = (id) => data.appts.filter((a) => a.day === id).length;
  const list = data.appts.filter((a) => a.day === day).sort((a, b) => toMin(a.time) - toMin(b.time));
  const dayTotal = list.reduce((t, a) => t + (a.price || 0), 0);
  // horários que batem no dia: aviso fixo no topo (na linha do tempo os blocos ficam lado a lado)
  const seen = new Set();
  const clashes = list.map((a) => { const o = clashOf(data, a); if (!o || seen.has(a.id)) return ''; seen.add(a.id); seen.add(o.id); return first(apptName(data, a)) + ' (' + a.time + ') e ' + first(apptName(data, o)) + ' (' + o.time + ')'; }).filter(Boolean);
  return html`<div class="ag-top">
    <div class="row gap6">
      <button class="icon-btn boxed" aria-label="Semana anterior" onClick=${() => setDay(addD(day, -7))}><${Icon} d=${P.left} /></button>
      <button class="btn ghost grow cap ag-month" onClick=${() => open({ type: 'cal', mode: 'agenda', month: day.slice(0, 7) })}><${Icon} d=${P.cal} size=${16} /> ${MONTHS[pd(day).getMonth()]} ${pd(day).getFullYear()}</button>
      <button class="icon-btn boxed" aria-label="Próxima semana" onClick=${() => setDay(addD(day, 7))}><${Icon} d=${P.right} /></button>
      <button class="btn ghost ag-wait" aria-label=${'Lista de espera' + (waiting ? ', ' + waiting : '')} onClick=${() => open({ type: 'waitlist' })}>Espera${waiting ? html` <span class="ag-wait-n">${waiting}</span>` : null}</button>
    </div>
    <div class="week">
      ${[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const id = addD(ws, i); const sel = id === day; const n = count(id);
        return html`<button class=${'wday' + (sel ? ' on' : '') + (id === T ? ' today' : '')} onClick=${() => setDay(id)} aria-label=${dayLabel(id) + (n ? ', ' + n + ' horários' : '')}>
          <span class="small">${WDS[i]}</span><strong>${pd(id).getDate()}</strong><span class="tiny">${n ? n + ' hor.' : ''}</span>
        </button>`;
      })}
    </div>
    <div class="row between ag-head">
      <div class="col"><strong class="ag-day">${fullDay(day)}</strong>
        <span class="muted small">${day === T ? 'Hoje · ' : ''}${list.length ? list.length + (list.length > 1 ? ' horários · ' : ' horário · ') + money(dayTotal) : 'Nenhum horário'}</span></div>
      ${day !== T ? html`<button class="btn small ghost today-btn" onClick=${() => setDay(T)}>Hoje</button>` : null}
    </div>
    ${clashes.length ? html`<p class="dg-warn" role="note">Horários batendo: ${clashes.join('; ')}.</p>` : null}
    <div class="row gap6 ag-tools">
      <div class="seg two grow" role="tablist">${[['dia', 'Linha do tempo'], ['lista', 'Lista']].map(([id, label]) => html`<button role="tab" aria-selected=${view === id ? 'true' : 'false'} class=${view === id ? 'on' : ''} onClick=${() => pickView(id)}>${label}</button>`)}</div>
      <button class="btn primary small ag-new" onClick=${() => open({ type: 'newAppt', day })}><${Icon} d=${P.plus} /> Novo</button>
    </div>
    </div>
    ${view === 'dia' ? html`<${DayGrid} ctx=${ctx} list=${list} />` : html`
      ${list.length === 0 ? html`<p class="empty">Nenhum horário marcado neste dia.</p>` : null}
      ${list.map((a) => html`<${ApptRow} key=${a.id} a=${a} ctx=${ctx} />`)}`}`;
}

// Linha do tempo do dia: horas na lateral, atendimentos como blocos do tamanho da duração
function DayGrid({ ctx, list }) {
  const { data, day, open } = ctx;
  const T = today();
  const ref = useRef(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(t); }, []);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const st = toMin(data.settings.start || '08:00'), en = toMin(data.settings.end || '19:00');
  // a grade mostra o dia inteiro, de 0h a 24h (abre rolada perto do horário certo)
  let from = 0, to = 24 * 60;
    const y = (m) => ((m - from) / 60) * HOUR_PX;
  // horários que se sobrepõem dividem a largura
  const items = list.map((a) => ({ a, b: toMin(a.time), e: toMin(a.time) + (a.dur || 30), col: 0, cols: 1 }));
  let group = [], gEnd = -1;
  const close = () => { const n = Math.max(1, ...group.map((g) => g.col + 1)); group.forEach((g) => { g.cols = n; }); group = []; };
  items.forEach((it) => {
    if (it.b >= gEnd) { close(); gEnd = -1; }
    const used = group.filter((g) => g.e > it.b).map((g) => g.col);
    let c = 0; while (used.includes(c)) c++;
    it.col = c; group.push(it); gEnd = Math.max(gEnd, it.e);
  });
  close();
  const tapFree = (e) => {
    if (e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    const m = from + Math.floor(((e.clientY - r.top) / HOUR_PX) * 2) * 30;
    if (m < from || m >= to) return;
    open({ type: 'newAppt', day, time: toT(m) });
  };
  useEffect(() => {
    // abre já perto do horário atual (hoje) ou do primeiro atendimento
    const el = ref.current; if (!el) return;
    const target = day === T ? nowMin - 60 : list.length ? toMin(list[0].time) - 30 : st;
    const main = el.closest('main') || document.scrollingElement;
    // espera a troca de tela (que volta a rolagem para o topo) antes de rolar
    const t = setTimeout(() => { if (!main) return; if (target <= from + 120) { main.scrollTo({ top: 0 }); return; } { const top = el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop + y(target); const head = main.querySelector('.ag-top'); main.scrollTo({ top: top - 24 - (head ? head.offsetHeight : 0) }); } }, 30);
    return () => clearTimeout(t);
  }, [day]);
  const hours = [];
  for (let m = from; m <= to; m += 60) hours.push(m);
  return html`<div class="daygrid" ref=${ref} style=${{ height: y(to) + 'px' }}>
    ${hours.map((m) => html`<div class="dg-hour" style=${{ top: y(m) + 'px' }}><span>${m === 1440 ? '24:00' : toT(m)}</span></div>`)}
    ${(st > from || en < to) ? html`
      ${st > from ? html`<div class="dg-off" style=${{ top: 0, height: y(st) + 'px' }} />` : null}
      ${en < to ? html`<div class="dg-off" style=${{ top: y(en) + 'px', height: (y(to) - y(en)) + 'px' }} />` : null}` : null}
    <div class="dg-area" onClick=${tapFree} aria-hidden="true">
      ${items.map(({ a, b, e, col, cols }) => {
        const h = Math.max(Math.min(y(e), y(to)) - y(b) - 3, 26);
        const short = h < 44;
        const narrow = cols > 1;
        const late = !a.paid && (a.day < T || (a.day === T && e <= nowMin));
        const cls = 'dg-ev' + (a.paid ? ' paid' : late ? ' due' : a.confirmed ? ' conf' : '') + (short ? ' short' : '');
        const tag = a.paid ? 'Pago' : late ? 'A receber' : a.confirmed ? 'Confirmado' : 'A confirmar';
        return html`<button key=${a.id} class=${cls} aria-label=${apptName(data, a) + ', ' + a.time + ' a ' + toT(e) + ', ' + tag} title=${apptName(data, a) + ' · ' + a.time + '–' + toT(e) + ' · ' + tag} style=${{ top: y(b) + 1 + 'px', height: h + 'px', left: `calc(${(col / cols) * 100}% + 2px)`, width: `calc(${100 / cols}% - 4px)` }} onClick=${() => open({ type: 'apptView', id: a.id })}>
          <strong class="dg-name">${apptName(data, a)}</strong>
          <span class="dg-time">${a.time}–${toT(e)}${short || narrow ? '' : ' · ' + tag}</span>
          ${narrow && !short ? html`<span class="dg-time">${tag}</span>` : null}
          ${!short && h >= 70 && (a.services || []).length ? html`<span class="dg-svc">${a.services.join(' + ')}</span>` : null}
        </button>`;
      })}
      ${day === T && nowMin >= from && nowMin <= to ? html`<div class="dg-now" style=${{ top: y(nowMin) + 'px' }} />` : null}
    </div>
  </div>
  <p class="muted small center-t">Toque num espaço livre para marcar naquele horário (ou use o botão Novo).</p>`;
}

// Toque num bloco da linha do tempo: o card completo com as ações
function ApptView(ctx) {
  const { data, s, close } = ctx;
  const a = data.appts.find((x) => x.id === s.id);
  if (!a) return null;
  return html`<${Sheet} title=${fullDay(a.day)} onClose=${close}>
    <${ApptRow} a=${a} ctx=${ctx} />
  </${Sheet}>`;
}

function CalSheet({ data, s, open, close, setDay }) {
  const [month, setMonth] = useState(s.month);
  const [y, m] = month.split('-').map(Number);
  const pad = new Date(y, m - 1, 1).getDay();
  const dim = new Date(y, m, 0).getDate();
  const T = today();
  const shift = (k) => { const dt = new Date(y, m - 1 + k, 1); setMonth(dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0')); };
  const pick = (id) => {
    if (s.mode === 'agenda') { setDay(id); close(); }
    else if (s.back) open({ ...s.back, day: id });
  };
  const selected = s.selected || null;
  return html`<${Sheet} title=${s.mode === 'agenda' ? 'Calendário' : 'Escolha o dia'} onClose=${s.back ? () => open(s.back) : close}>
    <div class="row between">
      <button class="icon-btn boxed" aria-label="Mês anterior" onClick=${() => shift(-1)}><${Icon} d=${P.left} /></button>
      <strong class="cap">${MONTHS[m - 1]} ${y}</strong>
      <button class="icon-btn boxed" aria-label="Próximo mês" onClick=${() => shift(1)}><${Icon} d=${P.right} /></button>
    </div>
    <div class="calgrid">
      ${WDS.map((w) => html`<span class="muted tiny center-t">${w[0]}</span>`)}
      ${Array.from({ length: pad }).map(() => html`<span />`)}
      ${Array.from({ length: dim }).map((_, i) => {
        const id = y + '-' + String(m).padStart(2, '0') + '-' + String(i + 1).padStart(2, '0');
        const n = data.appts.filter((a) => a.day === id).length;
        const blocked = s.mode === 'remarcar' && id < T;
        return html`<button class=${'cday' + (id === selected ? ' on' : '') + (id === T ? ' today' : '')} disabled=${blocked} onClick=${() => pick(id)}><span>${i + 1}</span><span class="tiny">${n || ''}</span></button>`;
      })}
    </div>
    <p class="muted small">${s.mode === 'agenda' ? 'O número embaixo do dia mostra quantos horários tem.' : s.mode === 'novo' ? 'Pode escolher um dia que já passou para lançar um atendimento já feito e pago.' : 'Dias que já passaram ficam apagados.'}</p>
  </${Sheet}>`;
}

// ---------- Novo horário ----------
function NewApptSheet(ctx) {
  const { data, s, open, close, update, toast, setDay, go, leadToClient } = ctx;
  const [st, setSt] = useState(() => ({
    person: s.person || '', query: '', services: s.services || [], day: s.day || today(), time: s.time || '',
    // veio da linha do tempo: se o horário tocado não está entre os livres (já passou, por exemplo), entra como digitado
    manual: s.time && !freeTimes(data, s.day || today(), 30).includes(s.time) ? s.time : null, confirm: true,
    newName: '', newPhone: '', waitId: s.waitId || null, done: null, pays: null, total: null, ...(s.keep || {}), ...(s.day ? { day: s.day } : {})
  }));
  const set = (p) => setSt((x) => ({ ...x, ...p }));
  const svcBy = Object.fromEntries(data.services.map((x) => [x.name, x]));
  const dur = st.services.reduce((t, n) => t + (svcBy[n] ? svcBy[n].dur : 0), 0);
  const price = st.services.reduce((t, n) => t + (svcBy[n] ? svcBy[n].price : 0), 0);
  const T = today();
  const nowT = new Date().toTimeString().slice(0, 5);
  // dia que já passou (ou hoje, horário que já passou): vira lançamento de atendimento feito e pago
  const pastDay = st.day < T;
  const times = freeTimes(data, st.day, dur || 30, null, pastDay || st.done === true);
  const time = st.manual != null ? (/^\d\d:\d\d$/.test(st.manual) ? st.manual : '') : times.includes(st.time) ? st.time : '';
  const isPast = pastDay || (st.day === T && !!time && time <= nowT);
  const done = (pastDay || st.day === T) && (st.done != null ? st.done : isPast);
  const prev = useMemo(() => lastMethod(data, st.person.startsWith('c:') ? st.person.slice(2) : null), [st.person]);
  const pays = st.pays || [{ method: prev || 'Pix', value: '' }];
  const pm = payMath(pays, st.total != null ? num(st.total) : price);
  const people = data.clients.map((c) => ({ key: 'c:' + c.id, label: c.name, name: c.name, phone: c.phone }))
    .concat(data.leads.filter((l) => l.stage < 2).map((l) => ({ key: 'l:' + l.id, label: l.name + ' (lead)', name: l.name, phone: l.phone, interest: l.interest })))
    .sort((a, b) => a.label.localeCompare(b.label));
  const q = norm(st.query.trim());
  const shown0 = people.filter((p) => (!q || norm(p.label).includes(q)) || p.key === st.person).slice(0, q ? 30 : 12);
  // quem está escolhida sempre aparece (ex.: "Usar ela" numa pessoa que fica depois das 12 primeiras)
  const picked = people.find((p) => p.key === st.person);
  const shown = picked && !shown0.includes(picked) ? [picked, ...shown0] : shown0;
  const isNew = st.person === 'new';
  // cliente nova com telefone de alguém que já está cadastrada (evita ficha repetida)
  const pk = st.newPhone.replace(/\D/g, '').slice(-8);
  const same = isNew && pk.length === 8 ? (people.find((p) => phoneKey(p.phone) === pk) || null) : null;
  const who = isNew ? (st.newName.trim() ? { name: st.newName.trim(), phone: st.newPhone } : null) : people.find((p) => p.key === st.person);
  const missing = !who ? (isNew ? 'Digite o nome da cliente nova.' : 'Escolha para quem é o horário.') : !st.services.length ? 'Escolha pelo menos um serviço.' : !time ? (st.manual != null ? 'Digite o horário.' : 'Escolha um horário.') : (done && st.total != null && !st.total.trim()) ? 'Digite o valor total.' : (done && pm.rest < 0) ? 'Os valores passam do total.' : done && st.day === T && time > nowT ? 'Esse horário ainda não chegou. Desligue "Já atendi e ela pagou".' : '';
  const keepBack = { type: 'newAppt', keep: { ...st, time } };
  // trocar serviço: o total volta a ser o da tabela e o horário escolhido não some
  // (se com a duração nova ele não está mais livre, fica como digitado, com o aviso de que bate)
  const pickSvc = (name) => {
    const services = st.services.includes(name) ? st.services.filter((n) => n !== name) : st.services.concat([name]);
    const len = services.reduce((t, n) => t + (svcBy[n] ? svcBy[n].dur : 0), 0) || 30;
    const keepT = st.manual == null && st.time && !freeTimes(data, st.day, len, null, pastDay || st.done === true).includes(st.time);
    set({ services, total: null, ...(keepT ? { manual: st.time } : {}) });
  };

  const save = () => {
    if (missing) return;
    const svc = st.services.join(' + ');
    let clientId = null, leadId = null, name = who.name, phone = who.phone || '';
    const apptId = uid();
    const total = done ? pm.total : price;
    update((n) => {
      if (isNew) {
        const c = { id: uid(), name, phone: st.newPhone, origin: 'WhatsApp', bday: '', pref: '', notes: '', refs: 0, createdAt: done && st.day < T ? st.day : T };
        n.clients.push(c); clientId = c.id;
      } else if (st.person.startsWith('c:')) clientId = st.person.slice(2);
      else {
        leadId = st.person.slice(2);
        const l = n.leads.find((x) => x.id === leadId);
        if (l) { l.stage = 1; l.ret = ''; }
      }
      const a = { id: apptId, day: st.day, time, dur: dur || 30, clientId, leadId, name, services: st.services.slice(), price: total, confirmed: false, paid: false, createdAt: new Date().toISOString() };
      if (done) {
        // atendimento que já aconteceu: entra pago no Caixa, na ficha e nos selos, sem mensagem
        Object.assign(a, { paid: true, confirmed: true, past: true, paidAt: new Date(st.day + 'T' + time + ':00').toISOString(), items: splitItems(st.services, svcBy, total), pays: payList(pays, pm) });
        if (leadId) { const c = leadToClient(n, leadId); if (c) { a.clientId = clientId = c.id; if (st.day < (c.createdAt || T)) c.createdAt = st.day; } }
      }
      n.appts.push(a);
      if (st.waitId) n.waits = (n.waits || []).filter((w) => w.id !== st.waitId); // conseguiu horário: sai da lista de espera
    });
    setDay(st.day);
    if (done) { toast('Atendimento de ' + first(name) + ' lançado: ' + money(total) + ' em ' + dayLabel(st.day) + '.'); close(); return; }
    if (leadId) toast(first(name) + ' foi para Agendou.');
    else toast('Horário marcado para ' + dayLabel(st.day) + ' às ' + time + '.');
    // mensagem de agendamento: não marca "Confirmado"; quem confirma é o botão Confirmar do horário (confirmação de presença)
    if (st.confirm) open({ type: 'msg', key: 'confirm', title: 'Mensagem de agendamento', to: name, phone, make: (cfg) => confirmText(cfg, apptVals(name, st.day, time, svc, price)) });
    else close();
  };

  return html`<${Sheet} title="Novo horário" onClose=${close} footer=${html`
      ${missing ? html`<span class="muted small center-t">${missing}</span>` : null}
      <button class="btn primary" disabled=${!!missing} onClick=${save}>${done ? (time ? 'Lançar ' + money(pm.total) + ' · ' + dayLabel(st.day) + ' às ' + time : 'Lançar atendimento') : time ? 'Marcar ' + dayLabel(st.day) + ' às ' + time : 'Marcar horário'}</button>`}>
    <div class="section">
      <h3>Para quem?</h3>
      <div class="search"><${Icon} d=${P.search} size=${16} /><input type="search" placeholder="Buscar cliente ou lead" value=${st.query} onInput=${(e) => set({ query: e.target.value })} /></div>
      <div class="pills">
        ${shown.map((p) => html`<${Pill} on=${st.person === p.key} onClick=${() => set({ person: p.key, services: st.services.length ? st.services : (p.interest && svcBy[p.interest] ? [p.interest] : st.services) })}>${p.label}</${Pill}>`)}
        <${Pill} on=${isNew} onClick=${() => set({ person: 'new', newName: st.newName || st.query })}>+ Cliente nova</${Pill}>
      </div>
      ${q && shown.length === 0 ? html`<p class="muted small">Ninguém com esse nome. Toque em "+ Cliente nova".</p>` : null}
      ${isNew ? html`<div class="grid2">
        <${Field} label="Nome"><input value=${st.newName} onInput=${(e) => set({ newName: e.target.value })} autocapitalize="words" /></${Field}>
        <${Field} label="WhatsApp"><input type="tel" inputmode="tel" value=${st.newPhone} onInput=${(e) => set({ newPhone: maskPhone(e.target.value) })} placeholder="(11) 90000-0000" />${phoneHint(st.newPhone, homeDDD(data)) ? html`<span class="field-hint amber">${phoneHint(st.newPhone, homeDDD(data))}</span>` : null}</${Field}>
      </div>` : null}
      ${same ? html`<div class="card tint row between gap"><span class="small">Já existe <strong>${same.name}</strong>${same.key.startsWith('l:') ? ' nos leads' : ''} com esse WhatsApp.</span><button type="button" class="btn small primary" onClick=${() => set({ person: same.key })}>Usar ela</button></div>` : null}
    </div>
    <div class="section">
      <h3>Serviços</h3>
      <div class="pills">${data.services.map((x) => html`<${Pill} on=${st.services.includes(x.name)} onClick=${() => pickSvc(x.name)}>${x.name}</${Pill}>`)}</div>
      <span class="muted small">${st.services.length ? 'Duração ' + dur + ' min · ' + money(price) + ' (da sua tabela)' : 'A duração e o preço vêm da sua tabela.'}</span>
    </div>
    <div class="section">
      <h3>Dia</h3>
      <div class="week">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const id = addD(T, i); return html`<button class=${'wday' + (st.day === id ? ' on' : '')} onClick=${() => set({ day: id })}><span class="small">${i === 0 ? 'Hoje' : WDS[pd(id).getDay()]}</span><strong>${pd(id).getDate()}</strong></button>`; })}</div>
      <div class="row between"><span class="muted small">Dia escolhido: ${dayLabel(st.day)}</span><button class="link small" onClick=${() => open({ type: 'cal', mode: 'novo', month: st.day.slice(0, 7), selected: st.day, back: keepBack })}>Outra data</button></div>
      ${!pastDay ? html`<span class="muted tiny">Atendimento que já aconteceu? Toque em Outra data e escolha o dia que passou.</span>` : null}
    </div>
    <div class="section">
      <h3>${pastDay ? 'Horário' : 'Horários livres'}</h3>
      <${TimePick} data=${data} day=${st.day} len=${dur || 30} times=${times} st=${st} set=${set} past=${done} empty=${toMin(data.settings.end || '19:00') <= toMin(data.settings.start || '08:00') ? 'Seu horário de atendimento está invertido (termina antes de começar). Arrume em Minha conta ou toque em Outro horário.' : 'Sem horário livre neste dia para essa duração. Escolha outro dia ou toque em Outro horário.'} />
      ${!pastDay && !done && !st.waitId ? html`<button class="link small self-start" onClick=${() => open({ type: 'waitForm', init: { person: st.person, newName: st.newName, newPhone: st.newPhone, services: st.services, ...(st.day > T ? { mode: 'dia', day: st.day } : {}) } })}>Nenhum horário serve? Pôr na lista de espera</button>` : null}
    </div>
    ${pastDay || st.day === T ? html`<div class="row between section">
      <div class="col"><strong>Já atendi e ela pagou</strong><span class="muted small">${pastDay ? 'Fica só como registro: entra no Caixa, na ficha e nos selos. Não manda mensagem.' : 'Use para lançar um atendimento de hoje que já aconteceu.'}</span></div>
      <${Toggle} label="Já atendi e ela pagou" on=${done} onClick=${() => set({ done: !done })} />
    </div>` : null}
    ${done ? html`<${PayBox} data=${data} st=${{ pays, total: st.total }} set=${set} tableTotal=${price} prev=${prev} pm=${pm} />` : html`<div class="row between section">
      <div class="col"><strong>Mandar mensagem no WhatsApp</strong><span class="muted small">Abre a mensagem de agendamento pronta para você enviar.</span></div>
      <${Toggle} label="Mandar mensagem de agendamento" on=${st.confirm} onClick=${() => set({ confirm: !st.confirm })} />
    </div>`}
  </${Sheet}>`;
}

// ---------- Lista de espera ----------
// Folha com quem cabe no horário que vagou (x = horário ou cancelamento); null se ninguém cabe
function freedSlot(data, x) {
  const slot = { day: x.day, time: x.time, dur: x.dur || 30 };
  const except = { clientId: x.clientId, leadId: x.leadId };
  return waitMatches(data, slot, except).length ? { type: 'slot', slot, except } : null;
}
// Próximo horário que ela já tem marcado (quem só quer adiantar também pode esperar)
function waitBooked(data, w) {
  const a = data.appts.filter((x) => !x.paid && x.day >= today() && ((w.clientId && x.clientId === w.clientId) || (w.leadId && x.leadId === w.leadId))).sort((p, q) => (p.day + p.time < q.day + q.time ? -1 : 1))[0];
  return a ? 'Já tem horário ' + dayWord(a.day) + ' às ' + a.time : '';
}
const waitAppt = (w, extra) => ({
  type: 'newAppt', waitId: w.id, services: w.services.slice(), ...extra,
  ...(w.clientId ? { person: 'c:' + w.clientId } : w.leadId ? { person: 'l:' + w.leadId } : { keep: { person: 'new', newName: w.name, newPhone: w.phone || '' } })
});

function SlotSheet({ data, s, open, close, update }) {
  const { slot, except } = s;
  const list = waitMatches(data, slot, except);
  const call = (w, time) => {
    const name = apptName(data, w), phone = apptPhone(data, w);
    const l = !w.clientId && w.leadId ? data.leads.find((x) => x.id === w.leadId) : null;
    const price = w.services.reduce((t, n) => { const x = data.services.find((y) => y.name === n); return t + (x ? x.price : 0); }, 0);
    open({
      type: 'msg', key: 'wait', title: 'Vagou um horário', to: name, phone, handle: !phone && l && l.origin === 'Instagram' ? l.handle : '', next: s,
      make: (cfg) => msgText(cfg, 'wait', apptVals(name, slot.day, time, w.services.join(' + '), price)),
      onSent: () => update((n) => { const x = (n.waits || []).find((y) => y.id === w.id); if (x) x.called = { day: slot.day, time }; })
    });
  };
  return html`<${Sheet} title=${'Vagou ' + dayWord(slot.day) + ' às ' + slot.time} onClose=${s.back ? () => open(s.back) : close}>
    <p class="muted small">${list.length ? 'Quem cabe nesse horário. Primeiro quem tem prazo acabando, depois Fiel e VIP, outras clientes e, por último, leads. Quando ela aceitar, toque em Marcar.' : 'Ninguém mais da lista de espera cabe nesse horário.'}</p>
    ${list.map(({ w, time, badge, last }) => {
      const called = w.called && w.called.day === slot.day && w.called.time === time;
      const booked = waitBooked(data, w);
      return html`<article class="card" key=${w.id}>
        <div class="row between start">
          <div class="col grow"><span class="row gap6 wrap"><strong>${apptName(data, w)}</strong>${badge ? html`<${Badge} name=${badge} />` : html`<span class="badge" style=${{ background: 'var(--seg)', color: 'var(--muted)' }}>${w.leadId ? 'Lead' : 'Pessoa nova'}</span>`}</span><span class="muted small">${w.services.join(' + ')}</span><span class="muted small">Pode ${waitWhen(w)}</span>${last ? html`<span class="small amber">${w.day ? 'Só serve nesse dia' : 'Prazo: até ' + dayWord(last)}</span>` : null}${w.note ? html`<span class="small">${w.note}</span>` : null}${booked ? html`<span class="small amber">${booked}</span>` : null}</div>
          <div class="st-col"><strong class="time">${time}</strong>${called ? html`<span class="badge" style=${{ background: '#E3F4EA', color: '#0F6B3A' }}>Chamada</span>` : null}</div>
        </div>
        <div class="row gap"><button class="btn small wa grow" onClick=${() => call(w, time)}><${Icon} d=${P.wa} size=${16} /> ${called ? 'Chamar de novo' : 'Chamar'}</button><button class="btn small primary grow" onClick=${() => open(waitAppt(w, { day: slot.day, time }))}>Marcar</button></div>
      </article>`;
    })}
  </${Sheet}>`;
}

function WaitListSheet({ data, s, open, close }) {
  const list = (data.waits || []).slice().sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  return html`<${Sheet} title="Lista de espera" onClose=${close} footer=${html`<button class="btn primary" onClick=${() => open({ type: 'waitForm', back: s })}><${Icon} d=${P.plus} /> Pôr alguém na lista</button>`}>
    <p class="muted small">${list.length ? 'Quando alguém desmarcar ou remarcar, o app mostra quem daqui cabe no horário que vagou.' : 'Ninguém esperando. Ponha aqui quem queria um horário que não tinha: quando alguém desmarcar, o app mostra quem cabe na vaga.'}</p>
    ${list.map((w) => { const booked = waitBooked(data, w); return html`<article class="card" key=${w.id}>
      <div class="col"><strong>${apptName(data, w)}</strong><span class="muted small">${w.services.join(' + ')}</span>${waitGone(w) ? html`<span class="small amber">${w.day ? 'Queria ' + dayLabel(w.day) + ', que já passou' : 'O prazo dela acabou ' + dayLabel(w.until)}</span>` : html`<span class="muted small">Pode ${waitWhen(w)}</span>${w.until ? html`<span class="muted small">Prazo: até ${dayWord(w.until)}</span>` : null}`}${w.note ? html`<span class="small">${w.note}</span>` : null}${booked ? html`<span class="small amber">${booked}</span>` : null}</div>
      <div class="row gap"><button class="btn small ghost grow" onClick=${() => open({ type: 'waitForm', id: w.id, back: s })}>Editar ou tirar</button><button class="btn small primary grow" onClick=${() => open(waitAppt(w, w.day && !waitGone(w) ? { day: w.day } : {}))}>Marcar</button></div>
    </article>`; })}
  </${Sheet}>`;
}

// Horário que ela pode num dia: qualquer um ou de tal hora até tal hora (v = { any, from, to })
function WaitHours({ v, set, label }) {
  return html`<div class="col gap6">
    <div class="pills"><${Pill} small on=${v.any} onClick=${() => set({ ...v, any: true })}>Qualquer horário</${Pill}><${Pill} small on=${!v.any} onClick=${() => set({ ...v, any: false })}>Escolher horário</${Pill}></div>
    ${v.any ? null : html`<div class="grid2">
      <${Field} label="A partir das"><input type="time" aria-label=${'A partir das' + label} value=${v.from} onInput=${(e) => set({ ...v, from: e.target.value })} /></${Field}>
      <${Field} label="Terminar até"><input type="time" aria-label=${'Terminar até' + label} value=${v.to} onInput=${(e) => set({ ...v, to: e.target.value })} /></${Field}>
    </div>`}
  </div>`;
}
const hoursIn = (h) => ({ any: !(h.from || h.to), from: h.from || '', to: h.to || '' });
const hoursOut = (v) => (v.any ? { from: '', to: '' } : { from: v.from, to: v.to });

function WaitForm({ data, s, open, close, update, toast }) {
  const w = s.id ? (data.waits || []).find((x) => x.id === s.id) : null;
  const [st, setSt] = useState(() => ({
    person: '', query: '', newName: '', newPhone: '', services: [], mode: 'qualquer', days: {}, day: '', hours: hoursIn({}), until: '', note: '',
    ...(w ? { services: w.services.slice(), mode: w.day ? 'dia' : Object.keys(w.days || {}).length ? 'semana' : 'qualquer', days: Object.fromEntries(Object.entries(w.days || {}).map(([d, h]) => [d, hoursIn(h)])), day: w.day || '', hours: hoursIn(w), until: w.until || '', note: w.note || '' } : {}), ...(s.init || {})
  }));
  const set = (p) => setSt((x) => ({ ...x, ...p }));
  const flip = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : list.concat([v]));
  const leave = s.back ? () => open(s.back) : close;
  const people = data.clients.map((c) => ({ key: 'c:' + c.id, label: c.name, name: c.name, phone: c.phone }))
    .concat(data.leads.filter((l) => l.stage < 2).map((l) => ({ key: 'l:' + l.id, label: l.name + ' (lead)', name: l.name, phone: l.phone, interest: l.interest })))
    .sort((a, b) => a.label.localeCompare(b.label));
  const q = norm(st.query.trim());
  const picked = people.find((p) => p.key === st.person);
  const found = people.filter((p) => p !== picked && (!q || norm(p.label).includes(q))).slice(0, q ? 30 : 12);
  const shown = picked ? [picked, ...found] : found;
  const isNew = st.person === 'new';
  // serviço que saiu da tabela continua aparecendo para poder ser tirado
  const names = data.services.map((x) => x.name).concat(((w && w.services) || []).filter((n) => !data.services.some((x) => x.name === n)));
  const wds = Object.keys(st.days).sort();
  const len = waitDur(data, st);
  // confere um horário: os dois campos vazios, invertido ou curto demais para o serviço
  const badHours = (v, where) => v.any ? '' : !v.from && !v.to ? 'Digite o horário' + where + ' ou toque em Qualquer horário.'
    : v.from && v.to && toMin(v.to) <= toMin(v.from) ? 'O horário' + where + ' termina antes de começar.'
    : v.from && v.to && toMin(v.to) - toMin(v.from) < len ? 'O serviço leva ' + len + ' min e não cabe no horário' + where + '.' : '';
  const missing = !w && !picked && !(isNew && st.newName.trim()) ? (isNew ? 'Digite o nome dela.' : 'Escolha quem está esperando.')
    : !st.services.length ? 'Escolha pelo menos um serviço.'
    : st.mode === 'semana' && !wds.length ? 'Escolha os dias da semana.'
    : st.mode === 'dia' && !(st.day >= today()) ? 'Escolha um dia a partir de hoje.'
    : (st.mode === 'semana' ? wds.map((d) => badHours(st.days[d], ' de ' + WDL[d])).find(Boolean) : badHours(st.hours, ''))
    || (st.mode !== 'dia' && st.until && st.until < today() ? 'O prazo já passou.' : '');
  const save = () => {
    if (missing) return;
    const v = { services: st.services, day: st.mode === 'dia' ? st.day : '', days: st.mode === 'semana' ? Object.fromEntries(wds.map((d) => [d, hoursOut(st.days[d])])) : {}, ...(st.mode === 'semana' ? { from: '', to: '' } : hoursOut(st.hours)), until: st.mode === 'dia' ? '' : st.until, note: st.note.trim() };
    let name = w ? apptName(data, w) : '';
    if (w) update((n) => { Object.assign(n.waits.find((x) => x.id === w.id), v); });
    else {
      // pessoa nova com o WhatsApp de alguém já cadastrada: usa a ficha que existe
      const pk = phoneKey(st.newPhone);
      const p = picked || (pk.length === 8 && people.find((x) => phoneKey(x.phone) === pk)) || { key: '', name: st.newName.trim(), phone: st.newPhone };
      name = p.name;
      update((n) => { n.waits = (n.waits || []).concat([{ id: uid(), clientId: p.key.startsWith('c:') ? p.key.slice(2) : null, leadId: p.key.startsWith('l:') ? p.key.slice(2) : null, name, phone: p.phone || '', ...v, createdAt: new Date().toISOString() }]); });
    }
    toast(w ? 'Lista de espera atualizada.' : first(name) + ' entrou na lista de espera.');
    leave();
  };
  const remove = () => { update((n) => { n.waits = n.waits.filter((x) => x.id !== w.id); }); toast(first(apptName(data, w)) + ' saiu da lista de espera.'); leave(); };
  return html`<${Sheet} title=${w ? apptName(data, w) : 'Pôr na lista de espera'} onClose=${leave} footer=${html`${missing ? html`<span class="muted small center-t">${missing}</span>` : null}<button class="btn primary" disabled=${!!missing} onClick=${save}>${w ? 'Salvar' : 'Pôr na lista'}</button>`}>
    ${w ? null : html`<div class="section">
      <h3>Quem está esperando?</h3>
      <div class="search"><${Icon} d=${P.search} size=${16} /><input type="search" placeholder="Buscar cliente ou lead" value=${st.query} onInput=${(e) => set({ query: e.target.value })} /></div>
      <div class="pills">
        ${shown.map((p) => html`<${Pill} on=${st.person === p.key} onClick=${() => set({ person: p.key, services: st.services.length ? st.services : names.includes(p.interest) ? [p.interest] : [] })}>${p.label}</${Pill}>`)}
        <${Pill} on=${isNew} onClick=${() => set({ person: 'new', newName: st.newName || st.query })}>+ Pessoa nova</${Pill}>
      </div>
      ${isNew ? html`<div class="grid2">
        <${Field} label="Nome"><input value=${st.newName} onInput=${(e) => set({ newName: e.target.value })} autocapitalize="words" /></${Field}>
        <${Field} label="WhatsApp" hint=${phoneHint(st.newPhone, homeDDD(data))}><input type="tel" inputmode="tel" value=${st.newPhone} onInput=${(e) => set({ newPhone: maskPhone(e.target.value) })} placeholder="(11) 90000-0000" /></${Field}>
      </div>` : null}
    </div>`}
    <div class="section"><h3>Serviços</h3>
      <div class="pills">${names.map((n) => html`<${Pill} on=${st.services.includes(n)} onClick=${() => set({ services: flip(st.services, n) })}>${n}</${Pill}>`)}</div>
    </div>
    <div class="section"><h3>Que dia ela pode?</h3>
      <div class="pills">${[['qualquer', 'Qualquer dia'], ['semana', 'Dias da semana'], ['dia', 'Um dia só']].map(([k, label]) => html`<${Pill} on=${st.mode === k} onClick=${() => set({ mode: k })}>${label}</${Pill}>`)}</div>
      ${st.mode === 'semana' ? html`<div class="week">${WDS.map((d, i) => html`<button type="button" class=${'wday wait-wd' + (st.days[i] ? ' on' : '')} aria-pressed=${st.days[i] ? 'true' : 'false'} onClick=${() => { const days = { ...st.days }; if (days[i]) delete days[i]; else days[i] = hoursIn({}); set({ days }); }}><span class="small">${d}</span></button>`)}</div>` : null}
      ${st.mode === 'dia' ? html`<${Field} label="Dia"><input type="date" min=${today()} value=${st.day} onInput=${(e) => set({ day: e.target.value })} /></${Field}>` : null}
    </div>
    ${st.mode === 'semana' ? wds.map((d) => html`<div class="section" key=${d}><h3>${WDL[d]}: que horas?</h3>
      <${WaitHours} v=${st.days[d]} set=${(v) => set({ days: { ...st.days, [d]: v } })} label=${' de ' + WDL[d]} />
      ${wds.length > 1 && !st.days[d].any && (st.days[d].from || st.days[d].to) && wds.some((x) => JSON.stringify(st.days[x]) !== JSON.stringify(st.days[d])) ? html`<button type="button" class="link small self-start" onClick=${() => set({ days: Object.fromEntries(wds.map((x) => [x, { ...st.days[d] }])) })}>Usar este horário nos outros dias</button>` : null}
    </div>`) : html`<div class="section"><h3>Que horas?</h3><${WaitHours} v=${st.hours} set=${(v) => set({ hours: v })} label="" /></div>`}
    ${st.mode === 'dia' ? null : html`<${Field} label="Até quando serve? (opcional)" hint="Depois desse dia o app para de sugerir. Ex.: precisa antes de uma festa."><input type="date" min=${today()} value=${st.until} onInput=${(e) => set({ until: e.target.value })} /></${Field}>`}
    <${Field} label="Observação"><input value=${st.note} onInput=${(e) => set({ note: e.target.value })} placeholder="Ex.: quer cor nude" /></${Field}>
    ${w ? html`<button class="btn danger-ghost" onClick=${remove}>Tirar da lista de espera</button>` : null}
  </${Sheet}>`;
}

// ---------- Remarcar ----------
function ReschedSheet({ data, s, open, close, update, toast, setDay }) {
  const a = data.appts.find((x) => x.id === s.id);
  const [st, setSt] = useState({ day: s.day || (a && a.day >= today() ? a.day : today()), time: '', manual: null, notify: true, services: a ? (a.services || []).slice() : [], ...(s.keep || {}), ...(s.day ? { day: s.day } : {}) });
  if (!a) return null;
  const set = (p) => setSt((x) => ({ ...x, ...p }));
  const T = today();
  // troca de serviço junto com a remarcação: duração e preço vêm da tabela; sem troca, fica tudo como estava
  const svcBy = Object.fromEntries(data.services.map((x) => [x.name, x]));
  const orig = a.services || [];
  const changed = st.services.length !== orig.length || st.services.some((n) => !orig.includes(n));
  const dur = changed ? (st.services.reduce((t, n) => t + (svcBy[n] ? svcBy[n].dur : 0), 0) || a.dur || 30) : (a.dur || 30);
  const price = changed ? st.services.reduce((t, n) => t + (svcBy[n] ? svcBy[n].price : 0), 0) : a.price;
  // serviço que saiu da tabela continua aparecendo para poder ser tirado
  const svcNames = data.services.map((x) => x.name).concat(orig.filter((n) => !svcBy[n]));
  const times = freeTimes(data, st.day, dur, a.id).filter((t) => !(st.day === a.day && t === a.time));
  const time = st.manual != null ? (/^\d\d:\d\d$/.test(st.manual) && !(st.day === a.day && st.manual === a.time) ? st.manual : '') : times.includes(st.time) ? st.time : '';
  const name = apptName(data, a);
  const svc = st.services.join(' + ');
  const missing = !st.services.length ? 'Escolha pelo menos um serviço.' : '';
  const save = () => {
    if (!time || missing) return;
    update((n) => {
      const x = n.appts.find((y) => y.id === a.id); x.day = st.day; x.time = time; x.confirmed = false;
      if (changed) { x.services = st.services.slice(); x.dur = dur; x.price = price; }
    });
    setDay(st.day);
    toast('Horário de ' + first(name) + ' remarcado para ' + dayLabel(st.day) + ' às ' + time + '.');
    // o horário antigo vagou: depois do aviso, mostra quem da lista de espera cabe nele
    const slot = freedSlot({ ...data, appts: data.appts.map((y) => (y.id === a.id ? { ...y, day: st.day, time, dur } : y)) }, a);
    if (st.notify) open({ type: 'msg', next: slot, key: 'resched', title: 'Avisar remarcação', to: name, phone: apptPhone(data, a), make: (cfg) => msgText(cfg, 'resched', apptVals(name, st.day, time, svc, price)) });
    else if (slot) open(slot);
    else close();
  };
  return html`<${Sheet} title="Remarcar" onClose=${close} footer=${html`${missing ? html`<span class="muted small center-t">${missing}</span>` : null}<button class="btn primary" disabled=${!time || !!missing} onClick=${save}>${time ? 'Remarcar para ' + dayLabel(st.day) + ' às ' + time : 'Escolha o novo horário'}</button>`}>
    <div class="card tint"><strong>${name} · ${orig.join(' + ')} · ${a.dur} min</strong><span class="small">Estava em ${dayLabel(a.day)} às ${a.time}</span></div>
    <div class="section">
      <h3>Serviço</h3>
      <div class="pills">${svcNames.map((nm) => html`<${Pill} on=${st.services.includes(nm)} onClick=${() => set({ services: st.services.includes(nm) ? st.services.filter((n) => n !== nm) : st.services.concat([nm]) })}>${nm}</${Pill}>`)}</div>
      <span class="muted small">${!st.services.length ? 'Escolha pelo menos um serviço.' : changed ? 'Trocou o serviço: ' + dur + ' min · ' + money(price) + ' (da sua tabela)' + (a.price !== price ? ', antes ' + money(a.price) : '') + '.' : 'Mesmo serviço. Toque para trocar, se ela quiser outro.'}</span>
    </div>
    <div class="section">
      <h3>Novo dia</h3>
      <div class="week">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const id = addD(T, i); return html`<button class=${'wday' + (st.day === id ? ' on' : '')} onClick=${() => set({ day: id })}><span class="small">${i === 0 ? 'Hoje' : WDS[pd(id).getDay()]}</span><strong>${pd(id).getDate()}</strong></button>`; })}</div>
      <div class="row between"><span class="muted small">${dayLabel(st.day)}</span><button class="link small" onClick=${() => open({ type: 'cal', mode: 'remarcar', month: st.day.slice(0, 7), selected: st.day, back: { type: 'resched', id: a.id, keep: st } })}>Outra data</button></div>
    </div>
    <div class="section">
      <h3>Horários livres</h3>
      <${TimePick} data=${data} day=${st.day} len=${dur} ignoreId=${a.id} times=${times} st=${st} set=${set} empty="Sem horário livre neste dia. Escolha outro dia ou toque em Outro horário." />
    </div>
    <div class="row between section">
      <div class="col"><strong>Avisar no WhatsApp</strong><span class="muted small">Abre a mensagem pronta com o novo horário.</span></div>
      <${Toggle} label="Avisar no WhatsApp" on=${st.notify} onClick=${() => set({ notify: !st.notify })} />
    </div>
  </${Sheet}>`;
}

// ---------- Marcar pago ----------
function PaySheet(ctx) {
  const { data, s, close, update, toast, leadToClient, orphanToClient } = ctx;
  const a = data.appts.find((x) => x.id === s.id);
  const svcBy = Object.fromEntries(data.services.map((x) => [x.name, x]));
  const prev = useMemo(() => lastMethod(data, a && a.clientId), []);
  const [st, setSt] = useState(() => ({ services: (a.services || []).slice(), pays: [{ method: prev || 'Pix', value: '' }], total: null }));
  if (!a) return null;
  const set = (p) => setSt((x) => ({ ...x, ...p }));
  // serviço do horário que saiu da tabela (excluído): continua aparecendo, com o preço que ficou no horário
  const gone = (a.services || []).filter((n) => !svcBy[n]);
  const goneEach = gone.length ? Math.max(0, (a.price || 0) - (a.services || []).reduce((t, n) => t + (svcBy[n] ? svcBy[n].price : 0), 0)) / gone.length : 0;
  const priceOf = (n) => (svcBy[n] ? svcBy[n].price : gone.includes(n) ? goneEach : 0);
  const tableTotal = st.services.reduce((t, n) => t + priceOf(n), 0) || a.price || 0;
  const pm = payMath(st.pays, st.total != null ? num(st.total) : tableTotal, (a.deposit && a.deposit.amount) || 0);
  const noTotal = st.total != null && !st.total.trim();
  const { total, rest } = pm;
  const name = apptName(data, a);
  const toggleSvc = (n) => {
    const on = st.services.includes(n);
    if (on && st.services.length === 1) return;
    set({ services: on ? st.services.filter((x) => x !== n) : st.services.concat([n]), total: null });
  };
  const confirm = () => {
    if (rest < 0 || noTotal) return;
    let became = false;
    update((n) => {
      const x = n.appts.find((y) => y.id === a.id);
      if (x.leadId && !x.clientId) { const c = n.leads.some((l) => l.id === x.leadId) ? leadToClient(n, x.leadId) : orphanToClient(n, x); became = !!c; }
      else if (x.leadId) { const l = n.leads.find((y) => y.id === x.leadId); if (l && l.stage < 2) { leadToClient(n, x.leadId); became = true; } }
      if (!x.orig) x.orig = { services: (x.services || []).slice(), price: x.price };
      x.paid = true; x.paidAt = new Date().toISOString();
      x.services = st.services.slice(); x.price = total; x.confirmed = true;
      x.items = splitItems(st.services, { ...svcBy, ...Object.fromEntries(gone.map((g) => [g, { price: goneEach }])) }, total);
      x.pays = payList(st.pays, pm, x.deposit);
    });
    toast(became ? first(name) + ' fez o primeiro atendimento e virou cliente.' : 'Pagamento de ' + first(name) + ' registrado.');
    close();
  };
  return html`<${Sheet} title=${'Marcar pago · ' + name} onClose=${close} footer=${html`${noTotal ? html`<span class="muted small center-t">Digite o valor total.</span>` : null}<button class="btn primary" disabled=${rest < 0 || noTotal} onClick=${confirm}>${noTotal ? 'Confirmar' : 'Confirmar ' + money(total)}</button>`}>
    <div class="section">
      <h3>O que ela fez</h3>
      <div class="pills">${data.services.map((x) => x.name).concat(gone).map((nm) => html`<${Pill} on=${st.services.includes(nm)} onClick=${() => toggleSvc(nm)}>${nm}</${Pill}>`)}</div>
      ${gone.length ? html`<span class="muted small">${gone.join(', ')} não ${gone.length > 1 ? 'estão' : 'está'} mais na sua tabela de serviços; o valor vem do que foi marcado no horário.</span>` : null}
    </div>
    <${PayBox} data=${data} st=${st} set=${set} tableTotal=${tableTotal} prev=${prev} pm=${pm} />
  </${Sheet}>`;
}

// Última forma de pagamento da cliente (já deixa marcada)
function lastMethod(data, clientId) {
  if (!clientId) return '';
  const last = data.appts.filter((x) => x.paid && x.clientId === clientId && x.pays && x.pays[0]).sort((p, q) => (p.day < q.day ? 1 : -1))[0];
  return last ? last.pays[0].method : '';
}

// Valores de cada forma de pagamento (a última fica com o que falta)
// pre = sinal já recebido antes (entra como a primeira parte do pagamento)
function payMath(pays, total, pre = 0) {
  const amounts = pays.map((p, i) => (i < pays.length - 1 ? num(p.value) : 0));
  const rest = total - pre - amounts.reduce((t, v) => t + v, 0);
  amounts[amounts.length - 1] = rest;
  return { total, amounts, rest, pre };
}
function payList(pays, pm, dep) {
  const out = pays.map((p, i) => ({ method: p.method, amount: Math.round(pm.amounts[i] * 100) / 100 })).filter((p) => p.amount > 0);
  if (dep && pm.pre) out.unshift({ method: dep.method || 'Pix', amount: Math.round(pm.pre * 100) / 100, sinal: true });
  return out.length ? out : [{ method: pays[pays.length - 1].method, amount: 0 }];
}

// Total + forma de pagamento (inclusive dividido). Usado em Marcar pago e no lançamento de atendimento passado.
function PayBox({ st, set, tableTotal, prev, pm }) {
  const { amounts, rest } = pm;
  const toggleMethod = (m) => {
    const on = st.pays.some((p) => p.method === m);
    if (on) { if (st.pays.length > 1) set({ pays: st.pays.filter((p) => p.method !== m) }); return; }
    const half = Math.round((rest / 2) * 100) / 100;
    set({ pays: st.pays.map((p, i) => (i === st.pays.length - 1 ? { ...p, value: fmt2(half) } : p)).concat([{ method: m, value: '' }]) });
  };
  return html`<div class="row between section">
      <strong>Total</strong>
      <div class="money-in"><span>R$</span><input inputmode="decimal" aria-label="Total" placeholder="0,00" value=${st.total != null ? st.total : fmt2(tableTotal)} onInput=${(e) => set({ total: e.target.value })} /></div>
    </div>
    ${pm.pre ? html`<div class="card tint col"><span class="small">Sinal já recebido: <strong>${money(pm.pre)}</strong></span><strong>Falta receber agora: ${money(Math.max(0, pm.total - pm.pre))}</strong></div>` : null}
    <div class="section">
      <h3>Forma de pagamento</h3>
      <span class="muted small">${prev ? 'Da última vez ela pagou com ' + prev + '. Já deixei marcado.' : 'Toque em mais de uma se ela dividiu o pagamento.'}</span>
      <div class="pills">${METHODS.map((m) => html`<${Pill} on=${st.pays.some((p) => p.method === m)} onClick=${() => toggleMethod(m)}>${m}</${Pill}>`)}</div>
      ${st.pays.length > 1 ? html`<div class="stack">${st.pays.map((p, i) => html`<div class="row between">
        <span>${p.method}</span>
        ${i < st.pays.length - 1 ? html`<div class="money-in"><span>R$</span><input inputmode="decimal" aria-label=${'Valor em ' + p.method} value=${p.value} onInput=${(e) => set({ pays: st.pays.map((q, j) => (j === i ? { ...q, value: e.target.value } : q)) })} /></div>` : html`<strong>${money(Math.max(0, amounts[i]))} <span class="muted small">(o que falta)</span></strong>`}
      </div>`)}</div>` : null}
      ${rest < 0 ? html`<p class="error">Os valores passam do total em ${money(-rest)}. Diminua algum.</p>` : null}
    </div>`;
}

// Divide o total pago entre os serviços, na proporção da tabela (com desconto, cada um fica com a sua parte)
function splitItems(services, svcBy, total) {
  const base = services.map((sv) => (svcBy[sv] ? svcBy[sv].price : 0));
  const sum = base.reduce((t, v) => t + v, 0);
  const parts = base.map((v) => Math.round((sum ? (v / sum) * total : total / services.length) * 100) / 100);
  if (parts.length) parts[parts.length - 1] = Math.round((total - parts.slice(0, -1).reduce((t, v) => t + v, 0)) * 100) / 100;
  return services.map((sv, i) => ({ service: sv, price: parts[i] }));
}

// ---------- Mensagem pronta ----------
function MsgSheet({ s, close, data, open }) {
  const leave = s.next ? () => open(s.next) : close; // próxima folha depois da mensagem (ex.: quem espera o horário que vagou)
  const [text, setText] = useState(() => (s.make ? s.make(data.settings) : s.text));
  const [copied, setCopied] = useState(false);
  const ig = !!s.handle;
  const ddd = homeDDD(data);
  const hasPhone = !!waNumber(s.phone, ddd);
  const link = ig ? 'https://ig.me/m/' + s.handle.replace('@', '') : waLink(s.phone, text, ddd);
  const go = () => {
    if (ig) { try { navigator.clipboard && navigator.clipboard.writeText(text); } catch (e) { /* segue */ } }
    if (s.onSent) s.onSent();
    setTimeout(leave, 300);
  };
  return html`<${Sheet} title=${s.title} onClose=${leave} footer=${html`
      <a class=${'btn ' + (ig ? 'black' : 'green-solid')} href=${link} target="_blank" rel="noopener" onClick=${go}><${Icon} d=${ig ? P.ig : P.wa} /> ${ig ? 'Copiar e abrir o Instagram' : 'Abrir no WhatsApp'}</a>
      <button class="btn ghost" onClick=${async () => { try { await navigator.clipboard.writeText(text); setCopied(true); if (s.onSent && !copied) s.onSent(); } catch (e) { setCopied(false); } }}>${copied ? 'Copiado!' : 'Só copiar o texto'}</button>`}>
    <span class="muted small">Para: <strong>${s.to}</strong>${s.phone ? ' · ' + s.phone : ''}${ig ? ' · ' + s.handle : ''}</span>
    <textarea class="msg" rows="7" aria-label="Mensagem" value=${text} onInput=${(e) => setText(e.target.value)} />
    ${s.key ? html`<button class="link small self-start" onClick=${() => open({ type: 'msgEdit', key: s.key, back: s })}>Mudar o texto padrão desta mensagem</button>` : null}
    <span class="muted small">${ig ? 'O Instagram não deixa abrir com texto pronto. O app copia a mensagem e abre a conversa: é só colar e enviar.' : hasPhone ? 'A mensagem abre pronta no WhatsApp. Você pode mudar o texto aqui antes.' : 'Sem número salvo: o WhatsApp vai pedir para você escolher o contato.'}</span>
  </${Sheet}>`;
}

function GroupSheet({ s, close, data, open }) {
  const ddd = homeDDD(data);
  const [text, setText] = useState(() => (s.key ? msgTpl(data.settings, s.key) : s.text));
  const [sent, setSent] = useState([]);
  return html`<${Sheet} title="Mensagem para o grupo" onClose=${close}>
    <textarea class="msg" rows="5" aria-label="Mensagem" value=${text} onInput=${(e) => setText(e.target.value)} />
    <span class="muted small">Toque em cada nome para abrir a conversa com a mensagem pronta. O app troca [nome] pelo nome de cada uma.</span>
    ${s.key ? html`<button class="link small self-start" onClick=${() => open({ type: 'msgEdit', key: s.key, back: s })}>Mudar o texto padrão desta mensagem</button>` : null}
    <div class="stack">${s.people.map((c) => html`<div class="line">
      <div class="grow col"><strong>${c.name}</strong><span class="muted small">${c.phone || 'sem número salvo'}</span></div>
      <a class=${'btn small ' + (sent.includes(c.id) ? 'ghost' : 'green-solid')} href=${waLink(c.phone, fillMsg(text, personVals(c.name, c.fav)), ddd)} target="_blank" rel="noopener" onClick=${() => setSent((x) => x.concat([c.id]))}>${sent.includes(c.id) ? 'Aberta' : 'Abrir'}</a>
    </div>`)}</div>
  </${Sheet}>`;
}

// =====================================================================
// LEADS
// =====================================================================
function Leads(ctx) {
  const { data, open, update, toast, leadToClient } = ctx;
  const [filter, setFilter] = useState('ativos');
  const counts = STAGES.map((_, i) => data.leads.filter((l) => l.stage === i).length);
  const FIL = [['ativos', 'Em aberto'], [0, 'Interessadas'], [1, 'Agendaram'], [2, 'Clientes']];
  const list = data.leads.filter((l) => (filter === 'ativos' ? l.stage < 2 : l.stage === filter))
    .sort((a, b) => (a.stage - b.stage) || ((a.ret || '9') < (b.ret || '9') ? -1 : 1));
  const T = today();
  // próximo horário de cada lead que agendou (mostrado no card, sem mexer na observação)
  const booked = {};
  data.appts.filter((a) => a.leadId).sort((a, b) => (a.day + a.time < b.day + b.time ? -1 : 1))
    .forEach((a) => { if (!booked[a.leadId] || (booked[a.leadId].day < T && a.day >= T)) booked[a.leadId] = a; });
  return html`
    <section class="card funnel">
      ${STAGES.map((st, i) => html`<div class="col center-x"><strong class="big" style=${{ color: st.fg }}>${counts[i]}</strong><span class="small">${st.label}</span></div>`)}
    </section>
    <div class="grid2">
      <button class="btn primary" onClick=${() => open({ type: 'leadForm' })}><${Icon} d=${P.plus} /> Novo lead</button>
      <button class="btn outline-green" onClick=${() => open({ type: 'importWa' })}><${Icon} d=${P.wa} /> Importar</button>
    </div>
    <div class="pills scroll-x">${FIL.map(([id, label]) => html`<${Pill} on=${filter === id} onClick=${() => setFilter(id)}>${label}</${Pill}>`)}</div>
    ${list.length === 0 ? html`<p class="empty">${data.leads.length === 0 ? 'Nenhum lead ainda. Toque em "Importar" para trazer de uma vez as conversas do WhatsApp, ou em "Novo lead" para cadastrar uma pessoa.' : 'Nenhum lead neste filtro.'}</p>` : null}
    ${list.map((l) => {
      const st = STAGES[l.stage];
      const ig = l.origin === 'Instagram' && l.handle && !l.phone;
      const late = l.stage === 0 && l.ret && l.ret <= T;
      return html`<article class="card" key=${l.id}>
        <div class="row between start">
          <div class="col grow"><strong>${l.name}</strong><span class="muted small">${l.origin} · ${l.interest || 'interesse a definir'}</span>${l.phone || l.handle ? html`<span class="muted small">${l.phone || l.handle}</span>` : null}</div>
          <span class="badge" style=${{ background: st.bg, color: st.fg }}>${st.label}</span>
        </div>
        ${l.note ? html`<p class="small note">${l.note}</p>` : null}
        ${l.stage === 1 && booked[l.id] ? html`<span class="small muted">Horário: ${dayLabel(booked[l.id].day)} às ${booked[l.id].time}</span>` : null}
        ${l.stage === 0 ? html`<span class=${'small ' + (late ? 'amber' : 'muted')}>${l.ret ? (late ? (l.ret < T ? 'Retornar: atrasado desde ' + dm(l.ret) : 'Retornar hoje') : 'Retornar ' + dayLabel(l.ret)) : 'Sem data de retorno'}</span>` : null}
        <div class="row gap wrap">
          <button class=${'btn small ' + (ig ? 'ghost' : 'wa')} onClick=${() => open(leadMsgSheet(ctx, l))}><${Icon} d=${ig ? P.ig : P.wa} size=${16} /> ${ig ? 'Instagram' : 'WhatsApp'}</button>
          ${l.stage === 0 ? html`<button class="btn small primary" onClick=${() => open({ type: 'newAppt', person: 'l:' + l.id, services: l.interest && data.services.some((x) => x.name === l.interest) ? [l.interest] : [] })}>Agendar horário</button>` : null}
          ${l.stage === 1 ? html`<button class="btn small primary" onClick=${() => { update((n) => leadToClient(n, l.id)); toast(first(l.name) + ' virou cliente e já está em Clientes.'); }}>Virou cliente</button>` : null}
          ${l.stage === 2 && l.clientId && data.clients.some((c) => c.id === l.clientId) ? html`<button class="btn small ghost" onClick=${() => open({ type: 'client', id: l.clientId })}>Ver ficha</button>` : null}
          <button class="btn small ghost" onClick=${() => open({ type: 'leadForm', id: l.id })}>Editar</button>
        </div>
      </article>`;
    })}`;
}

function LeadForm({ data, s, close, update, toast, open }) {
  const l = s.id ? data.leads.find((x) => x.id === s.id) : null;
  const [f, setF] = useState(() => l ? { ...l } : { name: '', phone: '', handle: '', origin: 'WhatsApp', interest: '', bday: '', note: '', stage: 0 });
  const [ask, setAsk] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  // horários que ela ainda tem marcados (não pagos): continuam na agenda depois de excluir o lead
  const openAppts = l ? data.appts.filter((a) => a.leadId === l.id && !a.paid && !a.clientId) : [];
  // mesmo WhatsApp de uma cliente ou de outro lead: avisa para não criar ficha repetida
  const pk = phoneKey(f.phone);
  const dupC = pk.length === 8 ? data.clients.find((c) => phoneKey(c.phone) === pk && c.id !== (l && l.clientId)) : null;
  const dupL = !dupC && pk.length === 8 ? data.leads.find((x) => phoneKey(x.phone) === pk && (!l || x.id !== l.id)) : null;
  const [err, setErr] = useState('');
  const save = (e) => {
    e.preventDefault();
    if (!f.name.trim() && !f.phone.trim() && !f.handle.trim()) return setErr('Digite pelo menos o nome, o WhatsApp ou o Instagram.');
    if (!bdayOk(f.bday)) return setErr('Esse aniversário não existe. Use dia/mês, por exemplo 05/09.');
    const v = { ...f, name: f.name.trim() || (f.phone.trim() ? 'Contato ' + f.phone.trim() : 'Contato ' + f.handle.trim()), note: f.note.trim(), handle: f.handle.trim() ? '@' + f.handle.trim().replace(/^@/, '') : '' };
    update((n) => {
      if (l) { const i = n.leads.findIndex((x) => x.id === l.id); n.leads[i] = { ...n.leads[i], ...v }; }
      else n.leads.unshift({ ...v, id: uid(), stage: 0, createdAt: today(), ret: today() });
    });
    toast(l ? 'Lead atualizado.' : first(v.name) + ' entrou nos leads. Ela aparece em "Retornar hoje" no Início.');
    close();
  };
  return html`<${Sheet} title=${l ? 'Editar lead' : 'Novo lead'} onClose=${close}>
    <form class="stack" onSubmit=${save}>
      <${Field} label="Nome"><input value=${f.name} onInput=${(e) => set({ name: e.target.value })} autocapitalize="words" /></${Field}>
      <div class="section"><h3>De onde veio</h3><div class="pills">${ORIGINS.map((o) => html`<${Pill} on=${f.origin === o} onClick=${() => set({ origin: o })}>${o}</${Pill}>`)}</div></div>
      <div class="grid2">
        <${Field} label="WhatsApp" hint=${phoneHint(f.phone, homeDDD(data))}><input type="tel" inputmode="tel" placeholder="(11) 90000-0000" value=${f.phone} onInput=${(e) => set({ phone: maskPhone(e.target.value) })} /></${Field}>
        <${Field} label="Instagram"><input autocapitalize="none" placeholder="@usuario" value=${f.handle} onInput=${(e) => set({ handle: e.target.value })} /></${Field}>
      </div>
      ${dupC ? html`<div class="card tint row between gap dup-warn"><span class="small">Esse WhatsApp é de <strong>${dupC.name}</strong>, que já é sua cliente.</span><button type="button" class="btn small ghost" onClick=${() => open({ type: 'client', id: dupC.id })}>Ver ficha</button></div>` : null}
      ${dupL ? html`<div class="card tint dup-warn"><span class="small">Esse WhatsApp já está nos leads como <strong>${dupL.name}</strong>.</span></div>` : null}
      <div class="section"><h3>Interesse</h3><div class="pills">${data.services.map((x) => html`<${Pill} on=${f.interest === x.name} onClick=${() => set({ interest: f.interest === x.name ? '' : x.name })}>${x.name}</${Pill}>`)}</div></div>
      <div class="grid2">
        <${Field} label="Aniversário" hint=${f.bday && f.bday.length === 5 && !bdayOk(f.bday) ? 'Data que não existe.' : 'Opcional, dia/mês'}><input inputmode="numeric" placeholder="dd/mm" value=${f.bday} onInput=${(e) => set({ bday: maskBday(e.target.value) })} /></${Field}>
        ${l && l.stage === 0 ? html`<${Field} label="Retornar em"><input type="date" value=${f.ret || ''} onInput=${(e) => set({ ret: e.target.value })} /></${Field}>` : html`<span />`}
      </div>
      <${Field} label="Observação"><textarea rows="2" value=${f.note} onInput=${(e) => set({ note: e.target.value })} placeholder="Ex.: perguntou preço do alongamento" /></${Field}>
      ${err ? html`<p class="error" role="alert">${err}</p>` : null}
      <button class="btn primary">Salvar</button>
      ${l ? (!ask ? html`<button type="button" class="btn danger-ghost" onClick=${() => setAsk(true)}>Excluir lead</button>` : html`<div class="card tint"><strong>Excluir ${l.name} dos leads?</strong>${openAppts.length ? html`<span class="small">Ela tem horário marcado (${openAppts.map((a) => dayLabel(a.day) + ' às ' + a.time).join(', ')}). O horário continua na agenda; se quiser tirar, cancele por lá. Quando ela pagar, vira cliente.</span>` : null}<div class="row gap"><button type="button" class="btn small danger" onClick=${() => { update((n) => { n.appts.forEach((a) => { if (a.leadId === l.id && !a.clientId) { a.name = l.name; if (l.phone) a.phone = l.phone; } }); n.leads = n.leads.filter((x) => x.id !== l.id); n.waits = (n.waits || []).filter((w) => w.leadId !== l.id || w.clientId); }); toast('Lead excluído.'); close(); }}>Sim, excluir</button><button type="button" class="btn small ghost" onClick=${() => setAsk(false)}>Não</button></div></div>`) : null}
    </form>
  </${Sheet}>`;
}

// =====================================================================
// CLIENTES
// =====================================================================
const EMPTY_CF = { fav: '', method: '', origin: '', bday: '', sort: 'nome' };
const SORTS = { nome: 'Nome', gasto: 'Maior gasto', antiga: 'Sem vir há mais tempo', recente: 'Veio mais recente' };
const BDF = { mes: 'Faz aniversário este mês', semana: 'Próximos 7 dias' };

function filterClients(profiles, badge, q, cf) {
  const nq = norm(q.trim());
  const mm = String(new Date().getMonth() + 1).padStart(2, '0');
  const sorters = {
    nome: (a, b) => a.name.localeCompare(b.name), gasto: (a, b) => b.spent - a.spent,
    antiga: (a, b) => (b.days ?? -1) - (a.days ?? -1), recente: (a, b) => (a.days ?? 99999) - (b.days ?? 99999)
  };
  return profiles.filter((c) => (badge === 'Todas' || c.badge === badge) && (!nq || norm(c.name).includes(nq) || (c.phone || '').replace(/\D/g, '').includes(nq.replace(/\D/g, '') || '#'))
    && (!cf.fav || c.fav === cf.fav) && (!cf.method || c.method === cf.method) && (!cf.origin || c.origin === cf.origin)
    && (!cf.bday || (cf.bday === 'mes' ? (c.bday || '').endsWith('/' + mm) : c.bdIn <= 6))).sort(sorters[cf.sort]);
}

function Clientes(ctx) {
  const { data, profiles, open } = ctx;
  const [badge, setBadge] = useState('Todas');
  const [q, setQ] = useState('');
  const [cf, setCf] = useState(EMPTY_CF);
  const shown = filterClients(profiles, badge, q, cf);
  const active = [cf.fav, cf.method, cf.origin, cf.bday && BDF[cf.bday]].filter(Boolean);
  const anyFilter = badge !== 'Todas' || active.length > 0 || !!q;
  const FIL = ['Todas', 'Nova', 'Fiel', 'VIP', 'Voltou', 'Sumida'];
  const groupKey = GROUP_KEY[cf.bday ? 'bday' : badge];
  const groupText = msgTpl(data.settings, groupKey);
  return html`
    <div class="row gap">
      <div class="search grow"><${Icon} d=${P.search} size=${16} /><input type="search" placeholder="Buscar por nome" value=${q} onInput=${(e) => setQ(e.target.value)} /></div>
      <button class=${'btn ghost' + (active.length ? ' on' : '')} onClick=${() => open({ type: 'filters', cf, setCf, profiles, badge, q })}><${Icon} d=${P.filter} size=${16} /> ${active.length ? 'Filtros (' + active.length + ')' : 'Filtros'}</button>
    </div>
    ${active.length || cf.sort !== 'nome' ? html`<div class="row between"><span class="muted small">${active.concat(cf.sort !== 'nome' ? ['ordem: ' + SORTS[cf.sort].toLowerCase()] : []).join(' · ')}</span><button class="link small" onClick=${() => setCf(EMPTY_CF)}>Limpar</button></div>` : null}
    <div class="pills scroll-x">${FIL.map((f) => html`<${Pill} on=${badge === f} onClick=${() => setBadge(f)}>${f}${f === 'Todas' ? '' : ' (' + profiles.filter((x) => x.badge === f).length + ')'}</${Pill}>`)}</div>
    <div class="row gap">
      <button class="btn primary grow" onClick=${() => open({ type: 'clientForm' })}><${Icon} d=${P.plus} /> Nova cliente</button>
      ${anyFilter && shown.length > 0 ? html`<button class="btn outline-green grow" onClick=${() => open({ type: 'group', key: groupKey, text: groupText, people: shown })}><${Icon} d=${P.wa} size=${16} /> Mensagem para ${shown.length === 1 ? first(shown[0].name) : 'as ' + shown.length}</button>` : null}
    </div>
    ${shown.length === 0 ? html`<p class="empty">${data.clients.length === 0 ? 'Nenhuma cliente ainda. Elas entram aqui quando você cadastra, marca um horário para alguém novo ou quando um lead vira cliente.' : 'Nenhuma cliente com esse filtro.'}</p>` : null}
    ${shown.map((c) => html`<button class="card client-row" key=${c.id} onClick=${() => open({ type: 'client', id: c.id })}>
      <span class="avatar small-av">${initials(c.name)}</span>
      <span class="col grow left">
        <span class="row gap6"><strong>${c.name}</strong><${Badge} name=${c.badge} /></span>
        <span class="muted small">${c.visits} visita${c.visits === 1 ? '' : 's'} · ${lastShort(c)}${c.spent ? ' · ' + money(c.spent) : ''}</span>
      </span>
    </button>`)}`;
}

function FiltersSheet({ s, close, open }) {
  const [cf, setCfLocal] = useState(s.cf);
  const setK = (k, v) => setCfLocal((x) => ({ ...x, [k]: x[k] === v && k !== 'sort' ? '' : v }));
  const uniq = (k) => Array.from(new Set(s.profiles.map((c) => c[k]).filter(Boolean))).sort();
  const n = filterClients(s.profiles, s.badge, s.q, cf).length;
  const apply = () => { s.setCf(cf); close(); };
  const Group = ({ title, k, values, labels }) => values.length ? html`<div class="section"><h3>${title}</h3><div class="pills">${values.map((v, i) => html`<${Pill} on=${cf[k] === v} onClick=${() => setK(k, v)}>${labels ? labels[i] : v}</${Pill}>`)}</div></div>` : null;
  return html`<${Sheet} title="Filtros" onClose=${close} footer=${html`<button class="btn primary" onClick=${apply}>Ver ${n} cliente${n === 1 ? '' : 's'}</button><button class="btn ghost" onClick=${() => setCfLocal(EMPTY_CF)}>Limpar filtros</button>`}>
    <${Group} title="Ordenar por" k="sort" values=${Object.keys(SORTS)} labels=${Object.values(SORTS)} />
    <${Group} title="Aniversário" k="bday" values=${['mes', 'semana']} labels=${[BDF.mes, BDF.semana]} />
    <${Group} title="Serviço favorito" k="fav" values=${uniq('fav')} />
    <${Group} title="Forma de pagamento" k="method" values=${uniq('method')} />
    <${Group} title="Como conheceu" k="origin" values=${uniq('origin')} />
  </${Sheet}>`;
}

function ClientSheet({ data, profiles, s, open, close, update }) {
  const c = profiles.find((x) => x.id === s.id);
  if (!c) return null;
  const [label, text, title, key] = clientMessage(c, data.settings);
  const overdue = !c.booked && (c.overdue || c.backNow || c.badge === 'Sumida');
  return html`<${Sheet} title=${c.name} onClose=${close}>
    <div class="row gap6 wrap"><${Badge} name=${c.badge} />${c.phone ? html`<span class="muted small">${c.phone}</span>` : null}${c.handle ? html`<span class="muted small">${c.handle}</span>` : null}</div>
    <div class="rhythm" style=${{ background: overdue ? '#FDF0DC' : '#E3F4EA', color: overdue ? '#8A5300' : '#0F6B3A' }}>${rhythmLine(c)}</div>
    <div class="row gap wrap">
      <button class="btn small wa" onClick=${() => open({ type: 'msg', key, title, to: c.name, phone: c.phone, make: (cfg) => clientMessage(c, cfg)[1], onSent: () => markCalled({ update }, c.id) })}><${Icon} d=${P.wa} size=${16} /> ${label}</button>
      <button class="btn small primary" onClick=${() => open({ type: 'newAppt', person: 'c:' + c.id })}>Agendar</button>
      <button class="btn small ghost" onClick=${() => open({ type: 'clientForm', id: c.id })}>Editar</button>
    </div>
    <div class="section"><h3>Perfil automático</h3>
      <dl class="facts">
        <dt>Serviço favorito</dt><dd>${c.fav || 'a definir'}</dd>
        <dt>Costuma voltar</dt><dd>${c.every ? 'a cada ' + c.every + ' dias' : 'ainda sem ritmo'}</dd>
        ${c.due || !c.back ? html`<dt>Próxima volta prevista</dt><dd>${c.due ? ddmm(c.due) : '—'}</dd>` : null}
        ${c.back ? html`<dt>Hora de ${c.back.service.toLowerCase()}</dt><dd>${ddmm(c.back.due)}</dd>` : null}
        ${c.called ? html`<dt>Última vez que você chamou</dt><dd>${ddmm(c.called)}</dd>` : null}
        <dt>Forma de pagamento</dt><dd>${c.method || '—'}</dd>
        <dt>Visitas</dt><dd>${c.visits}</dd>
        ${(() => { const cs = (data.cancels || []).filter((x) => x.clientId === c.id); const d = cs.filter((x) => x.reason === 'desmarcou').length, f = cs.filter((x) => x.reason === 'faltou').length; return cs.length ? html`<dt>Desmarcou / faltou</dt><dd>${d} desmarcou · ${f} faltou</dd>` : null; })()}
        <dt>Total gasto</dt><dd>${money(c.spent)}</dd>
      </dl>
    </div>
    <div class="section"><h3>Preenchido por você</h3>
      <dl class="facts">
        <dt>Aniversário</dt><dd>${c.bday || 'não informado'}</dd>
        <dt>Como conheceu</dt><dd>${c.origin || '—'}</dd>
        <dt>Indicou</dt><dd>${c.refs ? c.refs + (c.refs > 1 ? ' clientes' : ' cliente') : 'ninguém ainda'}</dd>
        <dt>Preferências</dt><dd>${c.pref || '—'}</dd>
        <dt>Observações</dt><dd>${c.notes || '—'}</dd>
      </dl>
    </div>
    <div class="section"><h3>Histórico</h3>
      ${c.history.length === 0 ? html`<p class="muted small">Nenhum atendimento pago ainda.</p>` : c.history.map((h) => html`<div class="line"><span class="muted small w48">${ddmm(h.date)}</span><span class="grow small">${h.service}</span><strong class="small">${h.before ? '' : money(h.price)}</strong></div>`)}
    </div>
    ${(() => { const cs = (data.cancels || []).filter((x) => x.clientId === c.id).sort((p, q) => (p.day < q.day ? 1 : -1)); return cs.length ? html`<div class="section"><h3>Desmarcou ou faltou</h3>
      ${cs.map((x) => html`<button class="line plain" key=${x.id} onClick=${() => open({ type: 'cancelView', id: x.id, back: { type: 'client', id: c.id } })}><span class="muted small w48">${ddmm(x.day)}</span><span class="grow small left">${x.reason === 'faltou' ? 'Faltou' : 'Desmarcou'}${(x.services || []).length ? ' · ' + x.services.join(' + ') : ''}</span><span class="small muted">${x.deposit ? (x.kept > 0 ? 'ficou com o sinal' : 'sinal devolvido') : ''}</span></button>`)}
    </div>` : null; })()}
  </${Sheet}>`;
}

function ClientForm({ data, s, close, update, toast, open }) {
  const c = s.id ? data.clients.find((x) => x.id === s.id) : null;
  const [f, setF] = useState(() => c ? { refs: 0, ...c } : { name: '', phone: '', handle: '', origin: 'WhatsApp', bday: '', pref: '', notes: '', refs: 0, lastVisit: '' });
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState('');
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const hasAppts = c && data.appts.some((a) => a.clientId === c.id);
  const pk = phoneKey(f.phone);
  const dupC = pk.length === 8 ? data.clients.find((x) => phoneKey(x.phone) === pk && (!c || x.id !== c.id)) : null;
  const save = (e) => {
    e.preventDefault();
    if (!f.name.trim()) return;
    if (!bdayOk(f.bday)) { setErr('Esse aniversário não existe. Use dia/mês, por exemplo 05/09.'); return; }
    const v = { ...f, name: f.name.trim(), refs: Number(f.refs) || 0, handle: f.handle.trim() ? '@' + f.handle.trim().replace(/^@/, '') : '' };
    let id = c && c.id;
    update((n) => {
      if (c) { const i = n.clients.findIndex((x) => x.id === c.id); n.clients[i] = { ...n.clients[i], ...v }; }
      else { id = uid(); n.clients.push({ ...v, id, createdAt: today() }); }
    });
    toast(c ? 'Ficha atualizada.' : first(v.name) + ' foi cadastrada.');
    open({ type: 'client', id });
  };
  return html`<${Sheet} title=${c ? 'Editar cliente' : 'Nova cliente'} onClose=${close}>
    <form class="stack" onSubmit=${save}>
      <${Field} label="Nome"><input required value=${f.name} onInput=${(e) => set({ name: e.target.value })} autocapitalize="words" /></${Field}>
      <div class="grid2">
        <${Field} label="WhatsApp" hint=${phoneHint(f.phone, homeDDD(data))}><input type="tel" inputmode="tel" placeholder="(11) 90000-0000" value=${f.phone} onInput=${(e) => set({ phone: maskPhone(e.target.value) })} /></${Field}>
        <${Field} label="Aniversário" hint=${f.bday && f.bday.length === 5 && !bdayOk(f.bday) ? 'Data que não existe.' : ''}><input inputmode="numeric" placeholder="dd/mm" value=${f.bday} onInput=${(e) => set({ bday: maskBday(e.target.value) })} /></${Field}>
      </div>
      ${dupC ? html`<div class="card tint row between gap dup-warn"><span class="small">Esse WhatsApp já é da cliente <strong>${dupC.name}</strong>.</span><button type="button" class="btn small ghost" onClick=${() => open({ type: 'client', id: dupC.id })}>Ver ficha</button></div>` : null}
      <div class="section"><h3>Como conheceu</h3><div class="pills">${ORIGINS.map((o) => html`<${Pill} on=${f.origin === o} onClick=${() => set({ origin: o })}>${o}</${Pill}>`)}</div></div>
      <${Field} label="Preferências"><textarea rows="2" value=${f.pref} onInput=${(e) => set({ pref: e.target.value })} placeholder="Ex.: tons nude, unha curta quadrada" /></${Field}>
      <${Field} label="Observações" hint="Alergias e cuidados ficam aqui."><textarea rows="2" value=${f.notes} onInput=${(e) => set({ notes: e.target.value })} /></${Field}>
      <div class="grid2">
        <${Field} label="Instagram"><input autocapitalize="none" placeholder="@usuario" value=${f.handle} onInput=${(e) => set({ handle: e.target.value })} /></${Field}>
        <${Field} label="Quantas clientes indicou"><input inputmode="numeric" pattern="[0-9]*" maxlength="3" value=${f.refs} onInput=${(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 3); e.target.value = d; set({ refs: d }); }} /></${Field}>
      </div>
      <${Field} label="Última vez que veio (antes do app)" hint="Opcional. Ajuda o app a saber quando chamar de novo."><input type="date" max=${today()} value=${f.lastVisit || ''} onInput=${(e) => set({ lastVisit: e.target.value })} /></${Field}>
      ${err ? html`<p class="error" role="alert">${err}</p>` : null}
      <button class="btn primary">Salvar</button>
      ${c ? (!ask ? html`<button type="button" class="btn danger-ghost" onClick=${() => setAsk(true)}>Excluir cliente</button>` : html`<div class="card tint"><strong>Excluir ${c.name}?</strong>${hasAppts ? html`<span class="small">Os atendimentos dela continuam no caixa e na agenda.</span>` : null}<div class="row gap"><button type="button" class="btn small danger" onClick=${() => { update((n) => { n.clients = n.clients.filter((x) => x.id !== c.id); n.waits = (n.waits || []).filter((w) => w.clientId !== c.id); n.appts.forEach((a) => { if (a.clientId === c.id) { a.name = c.name; a.clientId = null; } }); }); toast('Cliente excluída.'); close(); }}>Sim, excluir</button><button type="button" class="btn small ghost" onClick=${() => setAsk(false)}>Não</button></div></div>`) : null}
    </form>
  </${Sheet}>`;
}

// =====================================================================
// CAIXA
// =====================================================================
function Caixa(ctx) {
  const { data, open } = ctx;
  const [tab, setTab] = useState(ctx.hint === 'gastos' || ctx.hint === 'analise' ? ctx.hint : 'resumo');
  const month = ctx.finMonth, setMonth = ctx.setFinMonth;
  const [y, m] = month.split('-').map(Number);
  const shift = (k) => { const dt = new Date(y, m - 1 + k, 1); setMonth(dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0')); };
  const byPay = data.settings.paidBy === 'pay';
  const when = (a) => (byPay && a.paidAt ? a.paidAt : a.day + 'T' + a.time);
  const paid = data.appts.filter((a) => a.paid && payDay(data.settings, a).slice(0, 7) === month).sort((a, b) => (when(a) < when(b) ? 1 : -1));
  const apptTotal = paid.reduce((t, a) => t + (a.price || 0), 0);
  // tudo que entrou no mês: atendimentos, sinais (em "dia do pagamento") e sinais que ela ficou ao cancelar
  const entries = moneyIn(data, (d) => d.slice(0, 7) === month).sort((a, b) => (a.day === b.day ? (a.type === 'appt' && b.type === 'appt' ? (when(a.a) < when(b.a) ? 1 : -1) : 0) : a.day < b.day ? 1 : -1));
  const total = sumIn(entries);
  const sinalTotal = sumIn(entries.filter((x) => x.type !== 'appt'));
  const gastos = data.purchases.filter((p) => p.date.slice(0, 7) === month).sort((a, b) => (a.date < b.date ? 1 : -1));
  const gTotal = gastos.reduce((t, p) => t + num(p.amount), 0);
  const T = today();
  const wk0 = addD(T, -pd(T).getDay()), wk1 = addD(wk0, 6);
  const weekOpen = data.appts.filter((a) => !a.paid && a.day >= wk0 && a.day <= wk1).sort((a, b) => (a.day + a.time < b.day + b.time ? -1 : 1));
  const toReceive = weekOpen.reduce((t, a) => t + due(a), 0);
  const [showWeek, setShowWeek] = useState(ctx.hint === 'receber' || ctx.hint === 'atrasados');
  const nowT = new Date().toTimeString().slice(0, 5);
  const [per, setPer] = useState(ctx.hint === 'atrasados' ? 'late' : 'week');
  // não pagos de semanas anteriores: não entram em "esta semana" e não podem sumir do Caixa
  const late = lateUnpaid(data, wk0);
  const lateTotal = late.reduce((t, a) => t + due(a), 0);
  const [rng, setRng] = useState({ from: wk0, to: wk1 });
  const mo0 = T.slice(0, 8) + '01', mo1 = addD(iso(new Date(pd(T).getFullYear(), pd(T).getMonth() + 1, 1)), -1);
  const PERIODS = [...(late.length || per === 'late' ? [['late', 'Semanas anteriores', late.length ? late[0].day : addD(wk0, -7), addD(wk0, -1)]] : []), ['week', 'Esta semana', wk0, wk1], ['next', 'Próxima semana', addD(wk0, 7), addD(wk1, 7)], ['month', 'Este mês', mo0, mo1], ['custom', 'Escolher datas', rng.from, rng.to]];
  const [, , r0, r1Raw] = PERIODS.find((x) => x[0] === per) || PERIODS.find((x) => x[0] === 'week');
  const r1 = r1Raw < r0 ? r0 : r1Raw;
  const perList = data.appts.filter((a) => !a.paid && a.day >= r0 && a.day <= r1).sort((a, b) => (a.day + a.time < b.day + b.time ? -1 : 1));
  const perTotal = perList.reduce((t, a) => t + due(a), 0);

  return html`
    <div class="row gap6">
      <button class="icon-btn boxed" aria-label="Mês anterior" onClick=${() => shift(-1)}><${Icon} d=${P.left} /></button>
      <strong class="grow center-t cap">${MONTHS[m - 1]} ${y}</strong>
      <button class="icon-btn boxed" aria-label="Próximo mês" onClick=${() => shift(1)}><${Icon} d=${P.right} /></button>
    </div>
    <div class="seg" role="tablist">${[['resumo', 'Recebido'], ['analise', 'Análise'], ['gastos', 'Gastos']].map(([id, label]) => html`<button role="tab" aria-selected=${tab === id ? 'true' : 'false'} class=${tab === id ? 'on' : ''} onClick=${() => setTab(id)}>${label}</button>`)}</div>

    ${tab === 'resumo' ? html`
      <section class="card dark"><div class="col"><span class="small" style="color:var(--on-hero-muted)">Recebido em ${MONTHS[m - 1]}</span><strong class="big">${money(total)}</strong><span class="small" style="color:var(--on-hero-muted)">${paid.length} atendimento${paid.length === 1 ? '' : 's'}${sinalTotal ? ' + ' + money(sinalTotal) + ' de sinal' : ''} · lucro ${money(total - gTotal)}</span></div></section>
      <div class="grid2">
        <div class="card stat"><span class="muted small">Ticket médio</span><strong>${money(paid.length ? apptTotal / paid.length : 0)}</strong></div>
        <button class=${'card stat tap' + (showWeek ? ' on' : '')} aria-expanded=${showWeek ? 'true' : 'false'} onClick=${() => setShowWeek(!showWeek)}>
          <span class="muted small">A receber esta semana</span>
          <span class="row between"><strong>${money(toReceive)}</strong><span class="muted tiny">${weekOpen.length} horário${weekOpen.length === 1 ? '' : 's'} ${showWeek ? '▴' : '▾'}</span></span>
        </button>
      </div>
      ${late.length ? html`<button class="card line plain late-line" onClick=${() => { setShowWeek(true); setPer('late'); }}>
        <span class="grow col left"><strong class="small">${late.length === 1 ? '1 atendimento' : late.length + ' atendimentos'} de semanas anteriores sem pagamento</strong><span class="small amber">${money(lateTotal)} · o mais antigo é de ${dm(late[0].day)}. Toque para ver e marcar pago.</span></span>
        <${Icon} d=${P.right} />
      </button>` : null}
      ${showWeek ? html`<section class="card">
        <div class="row between"><h2>A receber</h2><button class="link small" onClick=${() => setShowWeek(false)}>Fechar</button></div>
        <div class="pills">${PERIODS.map(([id, label]) => html`<${Pill} small on=${per === id} onClick=${() => setPer(id)}>${label}</${Pill}>`)}</div>
        ${per === 'custom' ? html`<div class="grid2">
          <${Field} label="De"><input type="date" value=${rng.from} onInput=${(e) => e.target.value && setRng((x) => ({ ...x, from: e.target.value }))} /></${Field}>
          <${Field} label="Até"><input type="date" value=${rng.to} min=${rng.from} onInput=${(e) => e.target.value && setRng((x) => ({ ...x, to: e.target.value }))} /></${Field}>
        </div>` : null}
        <div class="card tint"><span class="small">${per === 'late' ? 'Antes desta semana (desde ' + dm(r0) + ')' : 'De ' + WDS[pd(r0).getDay()].toLowerCase() + ' ' + dm(r0) + ' a ' + WDS[pd(r1).getDay()].toLowerCase() + ' ' + dm(r1)}</span><strong class="big">${money(perTotal)}</strong><span class="muted tiny">${perList.length} horário${perList.length === 1 ? '' : 's'} marcado${perList.length === 1 ? '' : 's'} ainda não pago${perList.length === 1 ? '' : 's'}</span></div>
        ${perList.length === 0 ? html`<p class="muted small">Nenhum horário a receber neste período.</p>` : null}
        ${perList.map((a) => { const past = a.day < T || (a.day === T && toMin(a.time) + (a.dur || 30) <= toMin(nowT)); return html`<button class="line plain" key=${a.id} onClick=${() => open({ type: 'apptView', id: a.id })}>
          <span class="col left nowrap" style="flex:0 0 62px"><span class="small">${WDS[pd(a.day).getDay()]} ${dm(a.day)}</span><span class="muted tiny">${a.time}</span></span>
          <span class="grow col left"><strong class="small">${apptName(data, a)}</strong><span class="muted tiny">${(a.services || []).join(' + ')}${past ? html` · <span class="amber">já passou, marcar pago</span>` : ''}</span></span>
          <strong class="small nowrap">${money(due(a))}</strong>
        </button>`; })}
      </section>` : null}
      <section class="card">
        <h2>Pagamentos</h2>
        ${entries.length === 0 ? html`<p class="muted small">Nenhum pagamento neste mês. Na agenda, toque em "Marcar pago" depois de cada atendimento.</p>` : null}
        ${entries.map((x) => x.type === 'kept' ? html`<button class="line plain" key=${x.c.id} onClick=${() => open({ type: 'cancelView', id: x.c.id })}>
          <span class="muted small w48">${ddmm(x.day)}</span>
          <span class="grow col left"><strong class="small">${x.c.name}</strong><span class="muted tiny">Sinal que ficou · ${x.c.reason === 'faltou' ? 'faltou' : 'desmarcou'} o horário de ${dm(x.c.day)} · ${(x.c.deposit || {}).method || 'Pix'}</span></span>
          <strong class="small">${money(x.amount)}</strong>
        </button>` : html`<button class="line plain" key=${x.type + x.a.id} onClick=${() => open({ type: x.a.paid ? 'appt' : 'apptView', id: x.a.id })}>
          <span class="muted small w48">${ddmm(x.day)}</span>
          <span class="grow col left"><strong class="small">${apptName(data, x.a)}</strong><span class="muted tiny">${x.type === 'dep' ? 'Sinal do horário de ' + dm(x.a.day) + ' · ' + (x.a.deposit.method || 'Pix') : (x.a.services || []).join(' + ') + ' · ' + (x.a.pays || []).filter((p) => !(x.lessDep && p.sinal)).map((p) => p.method).join(' + ') + (x.lessDep ? ' · sem o sinal de ' + money(x.lessDep) + ', que entrou antes' : '')}</span></span>
          <strong class="small">${money(x.amount)}</strong>
        </button>`)}
      </section>` : null}

    ${tab === 'analise' ? html`<${Analise} data=${data} month=${month} />` : null}

    ${tab === 'gastos' ? html`
      <section class="card dark"><div class="col"><span class="small" style="color:var(--on-hero-muted)">Gastos em ${MONTHS[m - 1]}</span><strong class="big">${money(gTotal)}</strong><span class="small" style="color:var(--on-hero-muted)">Lucro do mês: ${money(total - gTotal)}</span></div></section>
      <button class="btn primary" onClick=${() => open({ type: 'gasto' })}><${Icon} d=${P.plus} /> Lançar gasto</button>
      <p class="muted small">Em breve: ler o QR code da nota fiscal para preencher sozinho.</p>
      ${gastos.length === 0 ? html`<p class="empty">Nenhum gasto neste mês.</p>` : null}
      ${gastos.map((p) => html`<button class="card line plain" key=${p.id} onClick=${() => open({ type: 'gasto', id: p.id })}>
        <span class="muted small w48">${ddmm(p.date)}</span>
        <span class="grow col left"><strong class="small">${p.desc || p.cat}</strong><span class="muted tiny">${[p.cat, p.store, p.method].filter(Boolean).join(' · ')}</span></span>
        <strong class="small">${money(num(p.amount))}</strong>
      </button>`)}` : null}`;
}

// ---------- Análise ----------
const prevMonth = (month, k = 1) => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 1 - k, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const groupSum = (rows) => { const m = {}; rows.forEach(([k, v]) => { m[k] = m[k] || { label: k, count: 0, sum: 0 }; m[k].count += 1; m[k].sum += v || 0; }); return Object.values(m).sort((a, b) => b.sum - a.sum); };
// Números de um mês; cut = só até esse dia do mês (para comparar com o mês em andamento)
function monthStats(data, month, cut) {
  const inCut = (d) => d.slice(0, 7) === month && (!cut || +d.slice(8, 10) <= cut);
  const rows = data.appts.filter((a) => a.paid && inCut(payDay(data.settings, a)));
  const apptTotal = rows.reduce((t, a) => t + (a.price || 0), 0);
  // tudo que entrou (sinais incluídos); sinal não conta como atendimento nem no ticket médio
  const total = sumIn(moneyIn(data, inCut));
  const spent = data.purchases.filter((p) => inCut(p.date)).reduce((t, p) => t + num(p.amount), 0);
  return { rows, total, n: rows.length, avg: rows.length ? apptTotal / rows.length : 0, spent, profit: total - spent };
}
const AN_ICONS = {
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  card: 'M3 6h18v12H3zM3 10h18'
};
// bad: subir é ruim (gastos)
function Delta({ now, before, bad }) {
  if (!before) return html`<span class="delta tag none">—</span>`;
  const p = Math.round(((now - before) / before) * 100);
  const up = now >= before;
  const good = bad ? !up : up;
  return html`<span class=${'delta tag ' + (good ? 'up' : bad ? 'alert' : 'down')}>${up ? '▲' : '▼'} ${Math.abs(p)}%</span>`;
}

function Analise({ data, month }) {
  const [cmp, setCmpRaw] = useState(() => localStorage.getItem('mani:anCmp') || '1');
  const setCmp = (k) => { setCmpRaw(k); localStorage.setItem('mani:anCmp', k); };
  const [allCli, setAllCli] = useState(false);
  const T = today(); const cur = T.slice(0, 7) === month; const cut = cur ? +T.slice(8, 10) : 0;
  const [y, mm] = month.split('-').map(Number); const dim = new Date(y, mm, 0).getDate();
  const mName = (k) => MONTHS[(mm - 1 - k + 120) % 12];
  const a = monthStats(data, month);
  // primeiro mês com atendimento pago no app: antes dele não há dados (não conta como mês zerado)
  const firstMonth = data.appts.filter((x) => x.paid).map((x) => payDay(data.settings, x).slice(0, 7)).sort()[0] || month;
  const avgKs = [1, 2, 3].filter((k) => prevMonth(month, k) >= firstMonth);
  // mês sem atendimento pago (ex.: mês futuro) não compara nada
  const hasHist = a.n > 0 && [1, 2, 3].some((k) => monthStats(data, prevMonth(month, k)).n > 0);
  const cmpK = (cmp === 'avg' && avgKs.length < 2) || (cmp === '2' && !avgKs.includes(2)) ? '1' : cmp;
  const b = cmpK === 'avg'
    ? (() => { const L = avgKs.map((k) => monthStats(data, prevMonth(month, k), cut)); const f = (key) => L.reduce((t, x) => t + x[key], 0) / L.length; const n = f('n'), total = f('total'); return { n, total, avg: n ? total / n : 0, spent: f('spent'), profit: f('profit') }; })()
    : monthStats(data, prevMonth(month, +cmpK), cut);
  // previsão do mês: o que já está marcado e ainda não foi pago entra sempre; o ritmo só a partir do dia 7
  // (nos primeiros dias, um atendimento caro vira uma previsão absurda)
  // marcados e ainda não pagos do mês, inclusive os que já passaram e ela ainda vai acertar
  // (em "dia do pagamento" o sinal já pago está no recebido; em "dia do atendimento" ele entra junto com o horário)
  const booked = cur ? data.appts.filter((x) => !x.paid && x.day.slice(0, 7) === month).reduce((t, x) => t + (data.settings.paidBy === 'pay' ? due(x) : (x.price || 0)), 0) : 0;
  const byPace = cur && cut >= 7 ? Math.round((a.total / cut) * dim / 10) * 10 : 0;
  const proj = cur ? Math.max(byPace, a.total + booked) : a.total;
  const projTxt = !cur || !a.n ? '' : cut >= 7 ? 'se continuar assim, fecha o mês em ' : booked ? 'com o que já está marcado, chega a ' : '';
  // destaques
  const itemsOf = (x) => { const sum = x.items.reduce((t, i) => t + (i.price || 0), 0); const f = sum ? (x.price || 0) / sum : 0; return x.items.map((i) => [i.service, sum ? (i.price || 0) * f : (x.price || 0) / x.items.length]); };
  const svc = groupSum(a.rows.flatMap((x) => (x.items && x.items.length ? itemsOf(x) : [[(x.services || []).join(' + '), x.price]])));
  const wd = groupSum(a.rows.map((x) => [WDL[pd(x.day).getDay()], x.price]));
  const pay = groupSum(a.rows.flatMap((x) => (x.pays || []).map((p) => [p.method, p.amount])));
  const key = (x) => x.clientId || x.leadId || x.name;
  const firstDay = {}; data.appts.filter((x) => x.paid).forEach((x) => { const k = key(x); if (!firstDay[k] || x.day < firstDay[k]) firstDay[k] = x.day; });
  const ids = [...new Set(a.rows.map(key))];
  // 1ª vez: primeiro atendimento pago no app é deste mês e não tinha visita antes do app
  const before = (k) => { const c = data.clients.find((x) => x.id === k); return !!c && ((c.lastVisit && c.lastVisit < month + '-01') || Number(c.visitsBefore) > 0); };
  const firstAppMonth = month <= firstMonth;
  const novas = ids.filter((k) => (firstDay[k] || '').slice(0, 7) === month && !before(k)).length;
  const cli = groupSum(a.rows.map((x) => [key(x), x.price])).map((r) => { const x = a.rows.find((z) => key(z) === r.label); return { ...r, name: apptName(data, x) }; });
  const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
  const m0 = (v) => money(Math.round(v));
  const line = (label, now, before, fmt, bad) => html`<div class="cmp-row"><span class="grow">${label}</span><strong>${fmt(now)}</strong><span class="cmp-was muted small">${fmt(before)}</span><${Delta} now=${now} before=${before} bad=${bad} /></div>`;
  // 6 meses
  const ms = [5, 4, 3, 2, 1, 0].map((k) => prevMonth(month, k));
  const vals = ms.map((x) => monthStats(data, x).total);
  const lastV = cur ? proj : vals[5];
  const maxV = Math.max(1, ...vals, lastV); const W = 300, H = 96, bw = 32;
  const past = vals.slice(0, 5).filter((v) => v > 0); const avgPast = past.length ? past.reduce((t, v) => t + v, 0) / past.length : 0;
  const dAvg = avgPast ? Math.round(((lastV - avgPast) / avgPast) * 100) : null;
  const kfmt = (v) => (v / 1000).toFixed(1).replace('.', ',');
  const bar = (x, h, fill, extra) => html`<path d=${`M${x},${H} V${H - h + 4} q0,-4 4,-4 h${bw - 8} q4,0 4,4 V${H} Z`} fill=${fill} ...${extra || {}} />`;

  return html`
    <section class="card dark an-hero"><div class="col">
      <span class="small" style="color:var(--on-hero-muted)">Recebido ${cur ? 'até hoje' : 'em ' + MONTHS[mm - 1]}</span>
      <strong class="big">${money(a.total)}</strong>
      <span class="hero-sub">${a.n} atendimento${a.n === 1 ? '' : 's'} · lucro <b>${money(a.profit)}</b>${a.spent ? html` (gastos ${money(a.spent)})` : ''}</span>
      ${projTxt ? html`<span class="hero-sub">${cap(projTxt)}<b>${money(proj)}</b></span>` : null}
    </div></section>

    ${!a.n ? null : hasHist ? html`<section class="card">
      <div class="row between"><h2>Comparar com</h2><span class="muted tiny">${cur ? 'até dia ' + cut : 'mês todo'}</span></div>
      <div class="pills cmp-pills">${[['1', cap(mName(1))], ...(avgKs.includes(2) ? [['2', cap(mName(2))]] : []), ...(avgKs.length >= 2 ? [['avg', 'Média ' + avgKs.length + ' meses']] : [])].map(([k, l]) => html`<${Pill} small=${true} on=${cmpK === k} onClick=${() => setCmp(k)}>${l}</${Pill}>`)}</div>
      <div class="cmp-head muted tiny"><span class="grow"></span><span>${MONTHS[mm - 1].slice(0, 3)}</span><span class="cmp-was">${cmpK === 'avg' ? 'média' : mName(+cmpK).slice(0, 3)}</span><span class="cmp-d"></span></div>
      ${line('Atendimentos', a.n, b.n, (v) => String(Math.round(v)))}
      ${line('Ticket médio', a.avg, b.avg, m0)}
      ${line('Gastos', a.spent, b.spent, m0, true)}
      ${line('Lucro', a.profit, b.profit, m0)}
    </section>` : html`<section class="card an-empty"><span class="hl-ic"><${Icon} d=${AN_ICONS.cal} /></span><span class="col grow"><strong>A comparação aparece no mês que vem</strong><span class="muted small">Assim que tiver um mês completo no app, esta tela compara cada mês com os anteriores e mostra a evolução.</span></span></section>`}

    ${a.n ? html`<section class="card">
      <h2>Destaques do mês</h2>
      ${[[AN_ICONS.star, 'Serviço que mais rendeu', svc[0] && svc[0].label, svc[0] && money(Math.round(svc[0].sum))],
         [AN_ICONS.cal, 'Dia mais forte', wd[0] && cap(wd[0].label), wd[0] && money(wd[0].sum)],
         firstAppMonth ? [AN_ICONS.heart, 'Clientes do mês', ids.length === 1 ? '1 cliente atendida' : ids.length + ' clientes atendidas', '1º mês no app'] : [AN_ICONS.heart, 'Clientes do mês', novas === 1 ? '1 veio pela 1ª vez' : novas + ' vieram pela 1ª vez', (ids.length - novas) + ' já tinham vindo'],
         [AN_ICONS.card, 'Pagamento preferido', pay[0] && pay[0].label, pay[0] && Math.round((pay[0].sum / (pay.reduce((t, x) => t + x.sum, 0) || 1)) * 100) + '%']]
        .map(([ic, t, v, s]) => html`<div class="hl-row"><span class="hl-ic"><${Icon} d=${ic} /></span><span class="col grow"><span class="muted small">${t}</span><strong>${v || '—'}</strong></span><span class="muted small right-t">${s || ''}</span></div>`)}
    </section>` : html`<p class="muted small center-t">Nenhum atendimento pago neste mês ainda.</p>`}

    ${hasHist ? html`<section class="card">
      <div class="row between baseline"><h2>Últimos 6 meses</h2>${dAvg !== null ? html`<span class=${'delta tag ' + (dAvg >= 0 ? 'up' : 'down')}>${dAvg >= 0 ? '▲' : '▼'} ${Math.abs(dAvg)}% vs média</span>` : null}</div>
      <svg viewBox="0 0 ${W} ${H + 30}" class="an-svg" role="img" aria-label="Recebido nos últimos 6 meses">
        <line x1="0" x2=${W} y1=${H} y2=${H} stroke="#E8DADF" />
        ${vals.map((v, i) => { const x = 9 + i * 49, h = Math.max(3, (v / maxV) * (H - 20)); const last = i === 5; const ph = (lastV / maxV) * (H - 20); const lab = last ? lastV : v;
          return html`<g>
            ${last && cur ? bar(x, Math.max(3, ph), 'none', { stroke: '#B23A64', 'stroke-dasharray': '3 3', 'stroke-width': 1.2 }) : null}
            ${v ? bar(x, h, last ? '#B23A64' : '#E7C1CF') : null}
            ${lab ? html`<text x=${x + bw / 2} y=${H - (last && cur ? ph : h) - 6} text-anchor="middle" class=${'svg-val' + (last ? '' : ' soft')}>${kfmt(lab)}</text>` : null}
            <text x=${x + bw / 2} y=${H + 18} text-anchor="middle" class=${'svg-lab' + (last ? ' on' : '')}>${MONTHS[+ms[i].slice(5) - 1].slice(0, 3)}</text></g>`; })}
      </svg>
      <div class="row legend-mini muted small">${cur ? html`<i class="sw" style="background:#B23A64" />até hoje<i class="sw dash" />${cut >= 7 ? 'previsão do mês' : 'com o já marcado'}` : null}<span class="grow right-t">em R$ mil</span></div>
    </section>` : null}

    ${cli.length ? html`<section class="card">
      <h2>Quem mais gastou</h2>
      ${(allCli ? cli : cli.slice(0, 3)).map((r, i) => html`<div class="rank-row"><span class="rank-n">${i + 1}</span><span class="avatar small-av">${initials(r.name)}</span><span class="col grow"><strong>${r.name}</strong><span class="muted small">${r.count} visita${r.count > 1 ? 's' : ''}</span></span><strong>${money(r.sum)}</strong></div>`)}
      ${cli.length > 3 ? html`<button class="link small self-start" onClick=${() => setAllCli(!allCli)}>${allCli ? 'Mostrar menos' : 'Ver todas (' + cli.length + ')'}</button>` : null}
    </section>` : null}`;
}

function GastoForm({ data, s, close, update, toast }) {
  const g = s.id ? data.purchases.find((x) => x.id === s.id) : null;
  const [f, setF] = useState(() => g ? { ...g, amount: fmt2(num(g.amount)) } : { desc: '', amount: '', date: today(), cat: 'Material', store: '', method: 'Pix' });
  const [ask, setAsk] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const save = (e) => {
    e.preventDefault();
    if (!(num(f.amount) > 0)) return;
    const v = { ...f, amount: num(f.amount), desc: f.desc.trim(), store: f.store.trim() };
    update((n) => {
      if (g) { const i = n.purchases.findIndex((x) => x.id === g.id); n.purchases[i] = { ...n.purchases[i], ...v }; }
      else n.purchases.push({ ...v, id: uid() });
    });
    toast(g ? 'Gasto atualizado.' : 'Gasto de ' + money(v.amount) + ' lançado.');
    close();
  };
  return html`<${Sheet} title=${g ? 'Editar gasto' : 'Lançar gasto'} onClose=${close}>
    <form class="stack" onSubmit=${save}>
      <div class="grid2">
        <${Field} label="Valor"><div class="money-in wide"><span>R$</span><input required inputmode="decimal" value=${f.amount} onInput=${(e) => set({ amount: e.target.value })} placeholder="0,00" /></div></${Field}>
        <${Field} label="Data"><input type="date" value=${f.date} onInput=${(e) => set({ date: e.target.value || today() })} /></${Field}>
      </div>
      <${Field} label="O que comprou"><input value=${f.desc} onInput=${(e) => set({ desc: e.target.value })} placeholder="Ex.: esmaltes e lixas" /></${Field}>
      <div class="section"><h3>Tipo</h3><div class="pills">${GASTO_CATS.map((c) => html`<${Pill} on=${f.cat === c} onClick=${() => set({ cat: c })}>${c}</${Pill}>`)}</div></div>
      <${Field} label="Loja" hint="Opcional"><input value=${f.store} onInput=${(e) => set({ store: e.target.value })} /></${Field}>
      <div class="section"><h3>Pagou com</h3><div class="pills">${METHODS.map((m) => html`<${Pill} on=${f.method === m} onClick=${() => set({ method: m })}>${m}</${Pill}>`)}</div></div>
      ${num(f.amount) < 0 ? html`<p class="error">O valor do gasto não pode ser negativo.</p>` : null}
      <button class="btn primary" disabled=${!(num(f.amount) > 0)}>Salvar</button>
      ${g ? (!ask ? html`<button type="button" class="btn danger-ghost" onClick=${() => setAsk(true)}>Excluir gasto</button>` : html`<div class="card tint"><strong>Excluir este gasto?</strong><div class="row gap"><button type="button" class="btn small danger" onClick=${() => { update((n) => { n.purchases = n.purchases.filter((x) => x.id !== g.id); }); toast('Gasto excluído.'); close(); }}>Sim, excluir</button><button type="button" class="btn small ghost" onClick=${() => setAsk(false)}>Não</button></div></div>`) : null}
    </form>
  </${Sheet}>`;
}

// =====================================================================
// SERVIÇOS
// =====================================================================
function Servicos({ data, update, open }) {
  useEffect(() => { if (!data.settings.servicesChecked) update((n) => { n.settings.servicesChecked = true; }); }, []);
  return html`
    <p class="muted small">A agenda usa a duração para mostrar só horários livres, e o caixa usa o preço. Quando chega a hora de a cliente voltar, ela aparece no Início em Clientes para chamar. Toque num serviço para mudar.</p>
    <section class="card">
      ${data.services.length === 0 ? html`<p class="muted small">Nenhum serviço cadastrado.</p>` : null}
      ${data.services.map((x) => html`<button class="line plain" key=${x.id} onClick=${() => open({ type: 'svc', id: x.id })}>
        <span class="grow col left"><strong>${x.name}</strong><span class="muted small">${x.dur} min · ${backDays(x) ? 'volta em ' + backDays(x) + ' dias' : 'sem lembrete de retorno'}</span></span>
        <strong>${money(x.price)}</strong>
      </button>`)}
    </section>
    <button class="btn primary" onClick=${() => open({ type: 'svc' })}><${Icon} d=${P.plus} /> Novo serviço</button>`;
}

function ServiceForm({ data, s, close, update, toast }) {
  const x = s.id ? data.services.find((v) => v.id === s.id) : null;
  const [f, setF] = useState(() => x ? { name: x.name, price: fmt2(x.price), dur: String(x.dur), back: String(backDays(x) || ''), backTo: backTarget(data.services, x).id } : { name: '', price: '', dur: '60', back: '', backTo: '' });
  const [ask, setAsk] = useState(false);
  const set = (p) => setF((v) => ({ ...v, ...p }));
  const save = (e) => {
    e.preventDefault();
    const dur = parseInt(f.dur, 10);
    if (!(dur > 0)) { toast('Coloque quantos minutos o serviço leva.'); return; }
    const v = { name: f.name.trim() || 'Serviço sem nome', price: num(f.price), dur, back: parseInt(f.back, 10) || 0, backTo: f.backTo && (!x || f.backTo !== x.id) ? f.backTo : '' };
    update((n) => {
      if (x) {
        const i = n.services.findIndex((y) => y.id === x.id);
        if (x.name !== v.name) {
          const ren = (sv) => (sv === x.name ? v.name : sv);
          n.appts.forEach((a) => { a.services = (a.services || []).map(ren); if (a.items) a.items.forEach((it) => { it.service = ren(it.service); }); });
          n.leads.forEach((l) => { if (l.interest === x.name) l.interest = v.name; });
          n.clients.forEach((c) => { if (c.interest === x.name) c.interest = v.name; });
        }
        n.services[i] = { ...n.services[i], ...v };
      } else n.services.push({ id: uid(), ...v });
    });
    toast('Serviço salvo.');
    close();
  };
  return html`<${Sheet} title=${x ? 'Editar serviço' : 'Novo serviço'} onClose=${close}>
    <form class="stack" onSubmit=${save}>
      <${Field} label="Nome"><input value=${f.name} onInput=${(e) => set({ name: e.target.value })} /></${Field}>
      <div class="grid2">
        <${Field} label="Preço"><div class="money-in wide"><span>R$</span><input inputmode="decimal" value=${f.price} onInput=${(e) => set({ price: e.target.value })} placeholder="0,00" /></div></${Field}>
        <${Field} label="Duração (min)"><input inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="60" value=${f.dur} onInput=${(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 3); e.target.value = d; set({ dur: d }); }} /></${Field}>
      </div>
      <div class="pills">${[30, 45, 60, 90, 120].map((m) => html`<button type="button" key=${m} class=${'pill small' + (f.dur === String(m) ? ' on' : '')} onClick=${() => set({ dur: String(m) })}>${m < 60 ? m + ' min' : (m / 60 | 0) + 'h' + (m % 60 ? m % 60 : '')}</button>`)}</div>
      <div class="section"><h3>Lembrete de retorno</h3>
        <span class="muted small">Depois de quantos dias a cliente deve voltar? Quando chegar a hora, ela aparece no Início com a mensagem pronta.</span>
        <div class="pills">${[['', 'Não lembrar'], ['7', '7 dias'], ['15', '15 dias'], ['21', '21 dias'], ['30', '30 dias']].map(([v, l]) => html`<${Pill} small key=${v} on=${f.back === v} onClick=${() => set({ back: v })}>${l}</${Pill}>`)}</div>
        <div class="grid2">
          <${Field} label="Outro prazo (dias)"><input inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="sem lembrete" value=${f.back} onInput=${(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 3).replace(/^0+/, ''); e.target.value = d; set({ back: d }); }} /></${Field}>
          ${f.back ? html`<${Field} label="Volta para fazer"><select value=${f.backTo || (x ? x.id : '')} onChange=${(e) => set({ backTo: e.target.value })}>
            ${x ? null : html`<option value="">Este serviço</option>`}
            ${data.services.map((y) => html`<option value=${y.id}>${x && y.id === x.id ? 'Este serviço' : y.name}</option>`)}
          </select></${Field}>` : null}
        </div>
      </div>
      <button class="btn primary">Salvar</button>
      ${x ? (!ask ? html`<button type="button" class="btn danger-ghost" onClick=${() => setAsk(true)}>Excluir serviço</button>` : html`<div class="card tint"><strong>Excluir ${x.name}?</strong><span class="small">Os atendimentos que já usaram este serviço continuam no caixa.</span><div class="row gap"><button type="button" class="btn small danger" onClick=${() => { update((n) => { n.services = n.services.filter((y) => y.id !== x.id); }); toast('Serviço excluído.'); close(); }}>Sim, excluir</button><button type="button" class="btn small ghost" onClick=${() => setAsk(false)}>Não</button></div></div>`) : null}
    </form>
  </${Sheet}>`;
}

// =====================================================================
// MINHA CONTA
// =====================================================================
function ContaSheet({ data, update, close, go, open, user, sync, onSignOut, onDeleted }) {
  const dep = data.settings.deposit;
  // termina precisa ser depois de começa (senão a agenda fica sem nenhum horário livre): só salva quando os dois fazem sentido
  const [hours, setHours] = useState({ start: data.settings.start || '08:00', end: data.settings.end || '19:00' });
  const hBad = toMin(hours.end || '00:00') <= toMin(hours.start || '00:00');
  const setHour = (k, v) => {
    const h = { ...hours, [k]: v || (k === 'start' ? '08:00' : '19:00') };
    setHours(h);
    if (toMin(h.end) > toMin(h.start)) update((n) => { n.settings.start = h.start; n.settings.end = h.end; });
  };
  return html`<${Sheet} title="Minha conta" onClose=${close}>
    <${Field} label="Seu nome"><input value=${data.profile.name} onInput=${(e) => update((n) => { n.profile.name = e.target.value; })} /></${Field}>
    ${S.CLOUD ? html`<p class="muted small">Entrou como ${user.email}. ${sync === 'expired' ? 'A sessão expirou: saia e entre de novo para voltar a salvar na nuvem.' : sync === 'offline' ? 'Sem internet agora: os dados sobem quando a conexão voltar.' : sync === 'saving' ? 'Salvando…' : 'Tudo salvo na nuvem.'}</p>` : html`<p class="notice small">Modo de teste: os dados ficam só neste aparelho.</p>`}
    <div class="section">
      <div class="row between"><div class="col"><strong>Pedir sinal</strong><span class="muted small">Aparece no horário. Para pôr nas mensagens, use o campo [sinal].</span></div><${Toggle} label="Pedir sinal" on=${dep.on} onClick=${() => update((n) => { n.settings.deposit.on = !dep.on; })} /></div>
      ${dep.on ? html`<${Field} label="Valor do sinal"><div class="money-in wide"><span>R$</span><input inputmode="decimal" value=${fmt2(num(dep.value))} onChange=${(e) => update((n) => { n.settings.deposit.value = num(e.target.value); })} /></div></${Field}>` : null}
    </div>
    <div class="section"><h3>O Recebido conta pelo</h3>
      <div class="pills">${[['day', 'Dia do atendimento'], ['pay', 'Dia do pagamento']].map(([v, l]) => html`<${Pill} on=${(data.settings.paidBy || 'day') === v} onClick=${() => update((n) => { n.settings.paidBy = v; })}>${l}</${Pill}>`)}</div>
      <span class="muted small">${data.settings.paidBy === 'pay' ? 'Ex.: atendeu dia 30/11 e recebeu dia 2/12, entra em dezembro.' : 'Ex.: atendeu dia 30/11 e recebeu dia 2/12, entra em novembro.'}</span>
    </div>
    <div class="section"><h3>Horário de atendimento</h3>
      <div class="grid2">
        <${Field} label="Começa"><input type="time" step="1800" value=${hours.start} onChange=${(e) => setHour('start', e.target.value)} /></${Field}>
        <${Field} label="Termina"><input type="time" step="1800" value=${hours.end} onChange=${(e) => setHour('end', e.target.value)} /></${Field}>
      </div>
      ${hBad ? html`<p class="error" role="alert">O horário de terminar precisa ser depois do de começar. Enquanto isso, a agenda continua usando ${data.settings.start} às ${data.settings.end}.</p>` : null}
    </div>
    <div class="stack">
      <button class="btn ghost" onClick=${() => go('servicos')}>Serviços e preços</button>
      <button class="btn ghost" onClick=${() => open({ type: 'msgs' })}>Minhas mensagens</button>
      <button class="btn ghost" onClick=${() => open({ type: 'exportar' })}>Exportar para planilha</button>
      ${!isStandalone() ? html`<button class="btn ghost" onClick=${() => open({ type: 'install' })}>Instalar na tela de início</button>` : null}
      ${S.CLOUD ? html`<button class="btn danger-ghost" onClick=${onSignOut}>Sair da conta</button>` : null}
    </div>
    ${S.CLOUD ? html`<${DeleteAccount} onDeleted=${onDeleted} />` : null}
  </${Sheet}>`;
}

// Apagar a conta: some tudo (agenda, clientes, leads, caixa) e o e-mail fica livre
function DeleteAccount({ onDeleted }) {
  const [ask, setAsk] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ok = norm(typed).trim() === 'apagar';
  const go = async () => {
    setBusy(true); setErr('');
    try { await S.deleteAccount(); onDeleted(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  if (!ask) return html`<button class="link danger-link" onClick=${() => setAsk(true)}>Apagar minha conta</button>`;
  return html`<div class="card tint">
    <strong>Apagar a conta e todos os dados?</strong>
    <span class="small">Agenda, clientes, leads, caixa e gastos somem para sempre, em todos os aparelhos. Não dá para desfazer.</span>
    <${Field} label='Para confirmar, digite APAGAR'><input autocapitalize="characters" value=${typed} onInput=${(e) => setTyped(e.target.value)} /></${Field}>
    ${err ? html`<p class="error" role="alert">${err}</p>` : null}
    <div class="row gap"><button type="button" class="btn small danger" disabled=${!ok || busy} onClick=${go}>${busy ? 'Apagando…' : 'Apagar para sempre'}</button><button type="button" class="btn small ghost" onClick=${() => { setAsk(false); setTyped(''); }}>Não</button></div>
  </div>`;
}

// ---------- Exportar para planilha ----------
function ExportSheet({ data, open, close, toast }) {
  const sheets = useMemo(() => buildSheets(data), [data]);
  const [busy, setBusy] = useState(false);
  const count = Object.fromEntries(sheets.map((x) => [x.name, x.rows.length]));
  const mobile = isIOS() || /android/i.test(navigator.userAgent);
  const save = async () => {
    setBusy(true);
    try {
      const r = await saveSheets(sheets, mobile);
      if (r !== 'cancelled') { toast(r === 'shared' ? 'Planilha pronta.' : 'Planilha baixada.'); close(); }
    } catch (e) { toast('Não deu para gerar a planilha. Tente de novo.'); }
    setBusy(false);
  };
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  return html`<${Sheet} title="Exportar para planilha" onClose=${() => open({ type: 'conta' })} footer=${html`<button class="btn primary" disabled=${busy} onClick=${save}><${Icon} d=${mobile ? P.share : P.download} /> ${busy ? 'Abrindo…' : 'Gerar planilha'}</button>`}>
    <p class="muted small">Um arquivo com tudo desde o começo, que abre no Excel, no Numbers e no Google Planilhas.</p>
    <div class="card">
      <h2>O que vai no arquivo</h2>
      <dl class="facts">
        <dt>Clientes</dt><dd>${plural(count.Clientes, 'cliente', 'clientes')}</dd>
        <dt>Recebido</dt><dd>${plural(count.Recebido, 'recebimento', 'recebimentos')}</dd>
        <dt>Gastos</dt><dd>${plural(count.Gastos, 'gasto', 'gastos')}</dd>
        <dt>Resumo por mês</dt><dd>${plural(count['Resumo por mês'], 'mês', 'meses')}</dd>
      </dl>
    </div>
    ${mobile ? html`<p class="small">${isIOS() ? html`Para guardar no iPhone, escolha <strong>Salvar em Arquivos</strong>. Também dá para mandar por WhatsApp ou e-mail.` : 'Se o celular não abrir as opções de envio, o arquivo vai para Downloads.'}</p>` : null}
    <p class="muted small">O arquivo tem nome e telefone das suas clientes: guarde em um lugar só seu.</p>
  </${Sheet}>`;
}

// ---------- Minhas mensagens ----------
const custom = (data, k) => !!(data.settings.msgs && data.settings.msgs[k] && data.settings.msgs[k].trim() && data.settings.msgs[k] !== MSGS[k].text);

function MsgsSheet({ data, open, close }) {
  const groups = [...new Set(Object.values(MSGS).map((m) => m.group))];
  return html`<${Sheet} title="Minhas mensagens" onClose=${() => open({ type: 'conta' })}>
    <p class="muted small">Estes são os textos que abrem prontos no WhatsApp. Mude uma vez e o app usa o seu jeito de falar sempre. Antes de enviar, você ainda pode mexer em cada mensagem.</p>
    ${groups.map((g) => html`<div class="section"><h3>${g}</h3>
      ${Object.keys(MSGS).filter((k) => MSGS[k].group === g).map((k) => html`<button class="card msg-row" key=${k} onClick=${() => open({ type: 'msgEdit', key: k, back: { type: 'msgs' } })}>
        <span class="row between gap6"><strong>${MSGS[k].title}</strong>${custom(data, k) ? html`<span class="badge" style=${{ background: 'var(--tint)', color: 'var(--accent)' }}>Do seu jeito</span>` : null}</span>
        <span class="muted small left clamp2">${fillMsg(msgTpl(data.settings, k), SAMPLE)}</span>
      </button>`)}
    </div>`)}
  </${Sheet}>`;
}

function MsgEditSheet({ data, s, update, open, close, toast }) {
  const m = MSGS[s.key];
  const [text, setText] = useState(() => msgTpl(data.settings, s.key));
  const ref = useRef(null);
  const back = () => (s.back ? open(s.back) : close());
  const put = (f) => {
    const el = ref.current; const tag = '[' + f + ']';
    const a = el ? el.selectionStart : text.length; const b = el ? el.selectionEnd : text.length;
    const sp = a > 0 && !/\s/.test(text[a - 1]) ? ' ' : '';
    const next = text.slice(0, a) + sp + tag + text.slice(b);
    setText(next);
    requestAnimationFrame(() => { if (el) { el.focus(); const pos = a + sp.length + tag.length; el.setSelectionRange(pos, pos); } });
  };
  const unknown = [...new Set((text.match(/\[[^\[\]]{1,20}\]/g) || []).filter((t) => fillMsg(t, SAMPLE) === t))];
  const isDefault = text.trim() === m.text;
  const save = () => {
    update((n) => {
      n.settings.msgs = n.settings.msgs || {};
      if (!text.trim() || text.trim() === m.text) delete n.settings.msgs[s.key]; else n.settings.msgs[s.key] = text.trim();
    });
    toast(!text.trim() ? 'Mensagem vazia: voltei para o texto padrão.' : 'Mensagem salva. O app vai usar esse texto daqui pra frente.');
    back();
  };
  return html`<${Sheet} title=${m.title} onClose=${back} footer=${html`
      <button class="btn primary" onClick=${save}>Salvar</button>
      ${!isDefault ? html`<button class="btn ghost" onClick=${() => setText(m.text)}>Voltar ao texto padrão</button>` : null}`}>
    ${m.note ? html`<p class="muted small">${m.note}</p>` : null}
    <textarea ref=${ref} class="msg" rows="6" aria-label="Texto da mensagem" value=${text} onInput=${(e) => setText(e.target.value)} />
    <div class="section"><h3>Toque para colocar no texto</h3>
      <div class="stack tight">${m.fields.map((f) => html`<div class="row gap start">
        <button type="button" class="pill small" onClick=${() => put(f)}>[${f}]</button><span class="muted small grow">${FIELDS[f]}</span>
      </div>`)}</div>
      ${unknown.length ? html`<p class="error small">${unknown.join(', ')} não ${unknown.length > 1 ? 'são campos' : 'é um campo'} do app e vai sair escrito assim. Use um dos campos acima.</p>` : null}
    </div>
    <div class="section"><h3>Exemplo de como fica</h3>
      <div class="preview">${fillMsg(text, SAMPLE)}</div>
    </div>
  </${Sheet}>`;
}

// =====================================================================
// IMPORTAR DO WHATSAPP
// =====================================================================
function ImportSheet({ data, close, update, toast, go }) {
  const [step, setStep] = useState('pick');
  const [read, setRead] = useState(null);
  const [owner, setOwner] = useState('');
  const [cands, setCands] = useState([]);
  const [q, setQ] = useState('');
  const [result, setResult] = useState(null);
  const [howTo, setHowTo] = useState(true);

  const pick = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setStep('busy');
    const r = await readFiles(files);
    const o = guessOwner(r.chats, data.settings.waOwner || '');
    setRead(r); setOwner(o); setCands(buildCandidates(r, data, o)); setStep('review');
  };
  const changeOwner = (o) => { setOwner(o); setCands(buildCandidates(read, data, o)); };
  const patch = (id, p) => setCands((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)));

  const doImport = () => {
    const batch = uid();
    let res = null;
    const touched = cands.filter((c) => c.on && c.exists === 'lead').map((c) => c.existingId);
    const before = structuredClone(data.leads.filter((l) => touched.includes(l.id)));
    update((n) => { res = applyImport(n, cands, batch); if (owner) n.settings.waOwner = owner; });
    setResult({ ...res, batch, before });
    setStep('done');
  };
  const undo = () => {
    update((n) => {
      n.leads = n.leads.filter((l) => l.imported !== result.batch);
      result.before.forEach((b) => { const i = n.leads.findIndex((l) => l.id === b.id); if (i >= 0) n.leads[i] = b; });
    });
    toast('Importação desfeita.');
    close();
  };

  if (step === 'busy') return html`<${Sheet} title="Importar do WhatsApp" onClose=${close}><p class="center-t muted">Lendo as conversas…</p></${Sheet}>`;

  if (step === 'done') {
    const { created, updated } = result;
    return html`<${Sheet} title="Pronto!" onClose=${close}>
      <p>${created === 0 && updated === 0 ? 'Nenhum lead novo.' : html`${created ? html`<strong>${created} ${created === 1 ? 'lead novo' : 'leads novos'}</strong>` : null}${created && updated ? ' e ' : ''}${updated ? html`<strong>${updated} ${updated === 1 ? 'lead atualizado' : 'leads atualizados'}</strong>` : null}.`}</p>
      <p class="muted small">Quem mandou a última mensagem e ficou sem resposta aparece em "Leads para retornar hoje" no Início.</p>
      <button class="btn primary" onClick=${() => go('leads')}>Ver leads</button>
      ${created || updated ? html`<button class="btn ghost" onClick=${undo}>Desfazer importação</button>` : null}
    </${Sheet}>`;
  }

  const input = html`<label class="btn primary file-pick">
    <input type="file" multiple class="file-in" onChange=${pick} />
    <${Icon} d=${P.plus} /> ${step === 'review' ? 'Escolher outros arquivos' : 'Escolher arquivos'}
  </label>`;

  if (step === 'pick') {
    return html`<${Sheet} title="Importar do WhatsApp" onClose=${close}>
      <p>Traga as conversas do WhatsApp e o app cria os leads sozinho, com nome, telefone, o serviço que a pessoa pediu e a data do contato.</p>
      <button class="link self-start" onClick=${() => setHowTo(!howTo)}>${howTo ? 'Esconder o passo a passo' : 'Como exportar no iPhone'}</button>
      ${howTo ? html`<div class="card"><h3>1. No WhatsApp, para cada conversa</h3>
        <ol class="steps">
          <li>Abra a conversa e toque no <strong>nome da pessoa</strong> lá em cima.</li>
          <li>Role até o fim e toque em <strong>Exportar conversa</strong>.</li>
          <li>Escolha <strong>Sem mídia</strong> (fica mais leve).</li>
          <li>Toque em <strong>Salvar em Arquivos</strong> e use sempre a mesma pasta, por exemplo "Leads".</li>
        </ol>
        <h3>2. Aqui no app</h3>
        <ol class="steps"><li>Toque em <strong>Escolher arquivos</strong>, depois em <strong>Escolher Arquivo</strong>, abra a pasta e toque em <strong>Selecionar</strong> para marcar várias de uma vez.</li></ol>
        <p class="muted small">Também dá para escolher um arquivo de contatos (.vcf), por exemplo exportado do app Contatos. O app usa ele para achar o telefone de quem está salvo na agenda.</p>
      </div>` : null}
      ${input}
      <p class="muted small">As conversas são lidas só no seu celular. O app guarda apenas o nome, o telefone, o interesse e um trecho da última mensagem.</p>
    </${Sheet}>`;
  }

  // revisão
  const senders = read ? [...new Set(read.chats.flatMap((c) => c.msgs.map((m) => m.from)))] : [];
  const fresh = cands.filter((c) => !c.skip && !c.exists && !c.fromVcf);
  const known = cands.filter((c) => c.exists === 'lead');
  const clients = cands.filter((c) => c.exists === 'client');
  const groups = cands.filter((c) => c.skip);
  const nq = norm(q.trim());
  const vcf = cands.filter((c) => c.fromVcf && !c.exists);
  const vcfShown = vcf.filter((c) => !nq || norm(c.name).includes(nq) || (c.phone || '').replace(/\D/g, '').includes(nq.replace(/\D/g, '') || '#'));
  const nOn = cands.filter((c) => c.on && !c.skip && c.exists !== 'client').length;

  const Row = (c) => html`<div class="imp-row" key=${c.id}>
    <button type="button" class=${'check' + (c.on ? ' on' : '')} role="checkbox" aria-checked=${c.on ? 'true' : 'false'} aria-label=${'Importar ' + c.name} onClick=${() => patch(c.id, { on: !c.on })}>${c.on ? '✓' : ''}</button>
    <div class="col grow">
      <strong>${c.name}</strong>
      <span class="muted small">${[c.phone || 'sem telefone', c.lastDay ? 'conversou em ' + ddmm(c.lastDay) : ''].filter(Boolean).join(' · ')}</span>
      ${c.snippet ? html`<span class="small imp-snip">"${c.snippet}"</span>` : null}
      ${c.waiting ? html`<span class="small amber">Mandou a última mensagem</span>` : null}
      ${c.exists === 'lead' && norm(c.existingName) !== norm(c.name) ? html`<span class="muted small">Já está nos leads como ${c.existingName}</span>` : null}
      ${!c.fromVcf || c.on ? html`<select class="imp-sel" aria-label="Interesse" value=${c.interest} onChange=${(e) => patch(c.id, { interest: e.target.value })}>
        <option value="">Interesse a definir</option>
        ${data.services.map((x) => html`<option value=${x.name}>${x.name}</option>`)}
      </select>` : null}
    </div>
  </div>`;

  return html`<${Sheet} title="Conferir antes de importar" onClose=${close}
    footer=${html`<button class="btn primary" disabled=${nOn === 0} onClick=${doImport}>${nOn === 0 ? 'Nada marcado' : 'Importar ' + nOn + (nOn === 1 ? ' lead' : ' leads')}</button>`}>
    ${read.errors.length ? html`<div class="card tint">${read.errors.map((e) => html`<span class="small">${e}</span>`)}</div>` : null}
    ${read.chats.length ? html`<p class="small muted">${read.chats.length} ${read.chats.length === 1 ? 'conversa lida' : 'conversas lidas'}${read.contacts.length ? ' e ' + read.contacts.length + ' contatos' : ''}. O que estiver marcado vira lead.</p>` : null}
    ${read.chats.length && senders.length > 1 ? html`<${Field} label="Qual desses nomes é você no WhatsApp?" hint=${owner ? 'O app descobriu sozinho. Troque só se estiver errado.' : 'Escolha para o app separar as suas mensagens das clientes.'}>
      <select class="imp-sel" value=${owner} onChange=${(e) => changeOwner(e.target.value)}>
        <option value="">Escolha…</option>
        ${senders.map((n) => html`<option value=${n}>${n}</option>`)}
      </select>
    </${Field}>` : null}
    ${fresh.length ? html`<div class="section"><h3>Novos leads (${fresh.length})</h3>${fresh.map(Row)}</div>` : null}
    ${known.length ? html`<div class="section"><h3>Já estão nos leads (${known.length})</h3><p class="muted small">Não duplica: só completa telefone, interesse e a última mensagem.</p>${known.map(Row)}</div>` : null}
    ${vcf.length ? html`<div class="section">
      <div class="row between baseline"><h3>Contatos do arquivo (${vcf.length})</h3>
        <button class="link" onClick=${() => { const ids = new Set(vcfShown.map((c) => c.id)); const all = vcfShown.every((c) => c.on); setCands((cs) => cs.map((c) => (ids.has(c.id) ? { ...c, on: !all } : c))); }}>${vcfShown.length && vcfShown.every((c) => c.on) ? 'Desmarcar' : 'Marcar'} ${nq ? 'esses' : 'todos'}</button></div>
      <p class="muted small">Contatos da agenda podem ser amigas e família, por isso vêm desmarcados. Marque só quem é lead.</p>
      ${vcf.length > 8 ? html`<div class="search"><${Icon} d=${P.search} size=${16} /><input type="search" placeholder="Buscar contato" value=${q} onInput=${(e) => setQ(e.target.value)} /></div>` : null}
      ${vcfShown.slice(0, 300).map(Row)}
    </div>` : null}
    ${clients.length ? html`<p class="muted small">${clients.length === 1 ? clients[0].name + ' já é cliente e' : clients.length + ' pessoas já são clientes e'} não ${clients.length === 1 ? 'entra' : 'entram'} como lead.</p>` : null}
    ${groups.length ? html`<p class="muted small">${groups.length === 1 ? '1 conversa de grupo foi ignorada' : groups.length + ' conversas de grupo foram ignoradas'}.</p>` : null}
    ${!fresh.length && !known.length && !vcf.length ? html`<p class="empty">Não achei ninguém novo nesses arquivos.</p>` : null}
    ${input}
  </${Sheet}>`;
}

function InstallSheet({ close, update, data }) {
  return html`<${Sheet} title="Instalar no iPhone" onClose=${close}>
    ${isIOS() ? null : html`<p class="muted small">No Android: abra o menu do Chrome (três pontinhos) e toque em "Instalar app" ou "Adicionar à tela inicial".</p>`}
    <ol class="steps">
      <li>Abra este endereço no <strong>Safari</strong>.</li>
      <li>Toque no botão <strong>Compartilhar</strong> <span class="inline-ic"><${Icon} d=${P.share} size=${16} /></span> na barra de baixo.</li>
      <li>Role e toque em <strong>Adicionar à Tela de Início</strong>.</li>
      <li>Toque em <strong>Adicionar</strong>. O ícone aparece junto com os outros apps.</li>
    </ol>
    <p class="muted small">Depois disso, abra sempre pelo ícone. Os dados ficam salvos na sua conta.</p>
    ${data && !data.settings.installHidden ? html`<button class="link small self-start" onClick=${() => { update((n) => { n.settings.installHidden = true; }); close(); }}>Não mostrar mais este atalho</button>` : null}
  </${Sheet}>`;
}

render(html`<${Root} />`, document.getElementById('app'));

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Versão nova publicada: recarrega sozinho quando ela assume, e procura atualização ao voltar para o app
  let hadSW = !!navigator.serviceWorker.controller;
  // espera fechar a janela aberta (formulário) para não perder o que ela está digitando
  const reloadWhenFree = () => { if (document.querySelector('.sheet')) setTimeout(reloadWhenFree, 2000); else location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW) reloadWhenFree(); hadSW = true; });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
