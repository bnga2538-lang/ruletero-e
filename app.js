const red = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
export const color = n => Number(n) === 0 ? 'green' : red.has(Number(n)) ? 'red' : 'black';
export const pockets=mode=>['0',...(mode==='US'?['00']:[]),...Array.from({length:36},(_,i)=>String(i+1))];
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>String(a+i));
export const wheelOrder={
US:['0','28','9','26','30','11','7','20','32','17','5','22','34','15','3','24','36','13','1','00','27','10','25','29','12','8','19','31','18','6','21','33','16','4','23','35','14','2'],
EU:['0','32','15','19','4','21','2','25','17','34','6','27','13','36','11','30','8','23','10','5','24','16','33','1','20','14','31','9','22','18','29','7','28','12','35','3','26']
};
export const limits = Object.freeze({'Sectores físicos de 12': 11});
const dozenScale = Object.freeze([1, 1, 2, 3, 4, 6, 9, 14, 21, 31, 47]);

export function validateLimits(values) {
  return Object.fromEntries(Object.entries(limits).map(([family, fallback]) => {
    const value = values?.[family] ?? fallback;
    if (!Number.isSafeInteger(value) || value < 1) throw Error('Umbral inválido: ' + family);
    return [family, value];
  }));
}

export function replayDozens(hist, mode, settings = limits, decidePhoto) {
  const wheel = wheelOrder[mode];
  if (!Object.hasOwn(wheelOrder, mode) || !Array.isArray(hist) || hist.some(number => !wheel.includes(number))) {
    throw Error('Giros inválidos para la rueda seleccionada');
  }
  const thresholds = validateLimits(settings);
  const sectors = wheel.map((_, start) => ({
    family: 'Sectores físicos de 12',
    id: 'Sector ' + (start + 1),
    k: 12,
    nums: Array.from({length: 12}, (_, offset) => wheel[(start + offset) % wheel.length]),
  }));
  const lastSeen = new Map(wheel.map(number => [number, -1]));
  const rows = [];
  const scale = dozenScale;
  let group = null;
  let step = 0;
  let net = 0;

  for (let i = 0; i <= hist.length; i++) {
    const age = number => i - 1 - lastSeen.get(number);
    if (!group) {
      let oldestSector = -1;
      for (const candidate of sectors) {
        const absence = Math.min(...candidate.nums.map(age));
        if (absence >= thresholds[candidate.family] && absence > oldestSector) {
          group = candidate;
          oldestSector = absence;
        }
      }
      step = 0;
    }

    let photo = null;
    if (group && step === 4) {
      const recent = hist.slice(i - 10, i);
      let candidate = null;
      let hits = 0;
      for (const sector of sectors) {
        const count = recent.filter(number => sector.nums.includes(number)).length;
        if (count > hits) {
          candidate = sector;
          hits = count;
        }
      }
      if (hits >= 7) {
        photo = {hits, previous: group.id, selected: candidate.id};
        if (decidePhoto) {
          const features = [
            hits,
            hist.slice(i - 4, i).filter(n => candidate.nums.includes(n)).length,
            candidate.nums.filter(n => group.nums.includes(n)).length,
            Math.min(...group.nums.map(age)),
            hist.slice(Math.max(0, i - 20), i - 10).filter(n => candidate.nums.includes(n)).length
          ];
          photo.applied = decidePhoto(features, i, group, candidate);
        }
        if (!decidePhoto || photo.applied) group = candidate;
      }
    }

    const unit = scale[step];
    const bets = group ? [{...group, unit, exposure: 12 * unit, step: step + 1}] : [];
    const closed = [];
    if (i === hist.length) return {bets, closed, net, rows, ...(photo && {photo})};

    const actual = hist[i];
    let delta = 0;
    if (group) {
      const hit = group.nums.includes(actual);
      delta = hit ? 24 * unit : -12 * unit;
      step++;
      if (hit || step === scale.length) {
        closed.push({id: group.id, family: group.family, outcome: hit ? 'Acierto' : 'Venció'});
        group = null;
      }
    }
    lastSeen.set(actual, i);
    net += delta;
    rows.push({spin: i + 1, actual, bets, closed, delta, net, ...(photo && {photo})});
  }
}

// R1/R2: siete decisiones completas, objetivo neto menos retroceso.
const [mean, deviation, weights, bias, outputWeights, outputBias] = [[7.571428571428571, 3.0, 0.0, 16.142857142857142, 3.857142857142857], [0.4948716593053935, 0.7559289460184544, 1.0, 2.415933503612538, 2.2946254863155726], [[-1.0456134133732131, -1.0465335187862914, 1.0452274790635567, 1.04501447051214], [0.4768991583155071, 0.4768561747692328, -0.47628554683722846, -0.47684626631567206], [-0.00029560840913522856, 0.0003034071761132573, 4.381159170835902e-05, -0.0002903333322278546], [-0.10476061334193336, -0.10509132905931237, 0.10413245580369455, 0.10477942195710978], [1.07395858422989, 1.0746640300793275, -1.0734139977550583, -1.0734098630039661]], [-0.027383923752894477, -0.02724216445148179, 0.026822314421949336, 0.0272776310134123], [-1.8253557367412843, -1.8266670186067189, 1.825314007676314, 1.825303313784156], 3.120943028537453];
export function shadowDecision(features) {
  const standardized = features.map((value, i) => (value - mean[i]) / deviation[i]);
  const hidden = bias.map((offset, j) => Math.tanh(standardized.reduce(
    (sum, value, i) => sum + value * weights[i][j], offset)));
  return hidden.reduce((sum, value, j) => sum + value * outputWeights[j], outputBias) > 0;
}

const cls = color;
const $=id=>document.getElementById(id),KEY='ruletero-e-v1.0.0-session';let session=null,result=null;const text=(id,v)=>$(id).textContent=v;const node=(tag,value,cl)=>{let e=document.createElement(tag);e.textContent=value;if(cl)e.className=cl;return e};const put=(id,items)=>$(id).replaceChildren(...items);function save(){try{localStorage.setItem(KEY,JSON.stringify(session));$('status').hidden=true}catch(e){$('status').hidden=false;text('status','Error de guardado: exporte respaldo.')}}
function validate(s){if(!s||!['US','EU'].includes(s.mode)||typeof s.machine!=='string'||!s.machine.trim()||!Array.isArray(s.hist)||s.hist.some(n=>!pockets(s.mode).includes(n)))throw Error('Respaldo inválido');return {mode:s.mode,machine:s.machine,hist:s.hist.slice(), settings:validateLimits(s.settings), rules:1061, shadow:s.shadow===true, neuralActive:s.neuralActive===true, id:s.id ?? (crypto.randomUUID?.() ?? String(Date.now()))}}
function init(){ $('setup').hidden=!!session;$('work').hidden=!session;if(!session){$('neuralActive').checked=false;return;}let ns=pockets(session.mode),keys=[];let zeros=ns.filter(n=>n==='0'||n==='00');for(let n of [...zeros,...Array.from({length:12},(_,i)=>[String(i*3+1),String(i*3+2),String(i*3+3)]).flat()]){let b=node('button',n,cls(n));if(n==='0'&&session.mode==='EU')b.style.gridColumn='span 3';if(n==='0'&&session.mode==='US')b.style.gridColumn='span 1';if(n==='00')b.style.gridColumn='span 2';b.dataset.number=n;b.onclick=()=>{session.hist.push(n);render()};keys.push(b)}put('keys',keys);render()}
const initialBank = 500;
const exposure = bets => bets.reduce((sum, bet) => sum + bet.exposure, 0);

function render() {
  const activePolicy = session.neuralActive ? shadowDecision : undefined;
  result = replayDozens(session.hist, session.mode, session.settings, activePolicy);
  $('activePolicy').hidden = !session.neuralActive;
  $('shadowMode').checked = session.shadow;
  $('shadowStats').hidden = !session.shadow;
  if (session.shadow) {
    const comparisonPolicy = session.neuralActive ? undefined : shadowDecision;
    const label = session.neuralActive ? 'Caja regla 7/10' : 'Caja sombra';
    const shadow = replayDozens(session.hist, session.mode, session.settings, comparisonPolicy);
    let peak = 0, drawdown = 0, volume = 0;
    for (const row of shadow.rows) {
      peak = Math.max(peak, row.net);
      drawdown = Math.max(drawdown, peak - row.net);
      volume += exposure(row.bets);
    }
    const comparisonKey = session.neuralActive ? 'standardComparison' : 'neuralShadow';
    result[comparisonKey] = {model:session.neuralActive ? 'foto-7-de-10' : 'r1-r2-4-v1',net:shadow.net,drawdown,volume,
      decisions:shadow.rows.filter(row => row.photo).map(({spin,photo}) => ({spin,...photo})),
      nextDecision:shadow.photo ?? null};
    const nextDecision = shadow.photo ? (` · ${shadow.photo.applied !== false ? 'Cambiaría de sector' : 'Mantendría el sector'}`) : '';
    text('shadowStats', `${label} ${initialBank + shadow.net} · Neto ${shadow.net} · Valle ${drawdown} · Apostado ${volume}${nextDecision}`);
  }
  renderHistory();
  renderChips();
  $('undo').disabled = !session.hist.length;
  const {rows, bets, net} = result;
  const next = exposure(bets);
  const change = result.photo ? ` · Foto ${result.photo.hits}/10 · Paso 5 · ${result.photo.applied === false ? 'Mantiene ' + result.photo.previous : result.photo.selected}` : '';
  text('pendingList', next ? `Próximo giro · Total: ${next} fichas${change}` : 'Próximo giro · Pasar');
  const metrics = [
    ['Caja simulada', initialBank + net], ['Neto', net],
    ['Giros', rows.length], ['Exposición', next]
  ];
  put('ledger', metrics.map(([label, value]) => {
    const item = node('div', '');
    item.append(node('b', value), node('small', label));
    return item;
  }));
  text('engines', `${session.machine} · ${session.mode} · ${rows.filter(row => row.bets.length).length} giros apostados`);
  const last = rows.at(-1);
  const outcomes = [...(last?.closed ?? []), ...result.closed];
  text('ops', last ? [
    `Giro ${last.spin} · salió ${last.actual} · Δ ${last.delta} fichas`,
    ...outcomes.map(item => `${item.id} · ${item.outcome}`)
  ].join(' · ') : '');
  save();
}

function renderHistory() {
  const history = $('history');
  const chips = session.hist.slice().reverse().map((number, index) => {
    const chip = node('span', number, cls(number));
    if (index === 0) chip.classList.add('latest');
    return chip;
  });
  put('history', chips);
  history.scrollLeft = 0;
}

function renderChips() {
  if (!session || !result) return;
  const board = $('tableboard').getBoundingClientRect();
  if (!board.width) return;
  const keys = new Map([...$('keys').children].map(key => [key.dataset.number, key]));
  const chips = new Map();
  for (const bet of result.bets) {
    for (const number of bet.nums) {
      if (!chips.has(number)) chips.set(number, {unit: 0, sources: []});
      const chip = chips.get(number);
      chip.unit += bet.unit;
      chip.sources.push(`${bet.family} ${bet.id} · Paso ${bet.step} · ${bet.unit} fichas`);
    }
  }
  put('overlay', [...chips].map(([number, {unit, sources}]) => {
    const rect = keys.get(number).getBoundingClientRect();
    const chip = node('span', String(unit), 'simchip');
    chip.style.left = (rect.left + rect.width / 2 - board.left) + 'px';
    chip.style.top = (rect.top + rect.height / 2 - board.top) + 'px';
    chip.title = `Pleno ${number} · ${sources.join(' / ')}`;
    return chip;
  }));
}

window.addEventListener('resize', renderChips);
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(renderChips).observe($('tableboard'));
}
$('shadowMode').onchange = () => {
  session.shadow = $('shadowMode').checked;
  render();
};
$('start').onclick=()=>{try{session=validate({mode:$('mode').value,machine:$('machine').value,hist:[],settings:preferences,rules:1061,neuralActive:$('neuralActive').checked});init()}catch(e){alert(e.message)}};$('undo').onclick=()=>{session.hist.pop();render()};$('reset').onclick=()=>{if(confirm('¿Nueva sesión? La actual quedará en Respaldos automáticos.')){try{archive(session);localStorage.setItem(KEY,'null');session=null;init()}catch(e){alert('No se pudo guardar el respaldo. '+e.message)}}};
function download(name,data,mime){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type:mime}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}const csv=rows=>rows.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n');const name='RULETERO_E_';$('csv').onclick=()=>download(name+'numeros.csv',csv([['giro','numero'],...session.hist.map((n,i)=>[i+1,n])]),'text/csv');$('json').onclick=()=>download(name+'respaldo.json',JSON.stringify({version:'E V1.0.6',...session,result},null,2),'application/json');$('tech').onclick = () => download(name + 'tecnico.csv', csv([
  ['giro','resultado','propuestas','exposicion','delta','caja_simulada','cierres','foto'],
  ...result.rows.map(row => [row.spin, row.actual, JSON.stringify(row.bets),
    exposure(row.bets), row.delta, initialBank + row.net, JSON.stringify(row.closed), row.photo ? JSON.stringify(row.photo) : ''])
]), 'text/csv');
$('import').onclick=()=>$('file').click();$('file').onchange=async()=>{try{const file=$('file').files[0];if(!file)return;let raw=await file.text();let next;if(file.name.toLowerCase().endsWith('.json')){const imported=JSON.parse(raw);next=(imported.rules===1061||imported.rules===106)?validate(imported):validate({...imported,settings:preferences,id:undefined});}else{let lines=raw.trim().split(/\r?\n/);if(lines[0].replaceAll('"','')!=='giro,numero')throw Error('CSV no reconocido');let hist=lines.slice(1).map((l,i)=>{let [g,n]=l.replaceAll('"','').split(',');if(+g!==i+1)throw Error('Cronología inválida');return n});next=validate({...session,hist})}if(confirm('¿Reemplazar la sesión actual y calcular los giros importados con las reglas de V1.0.6?')){archive(session);session=next;init()}}catch(e){alert(e.message)}finally{$('file').value=''}};const PREF_KEY = KEY + '-settings';
const ARCHIVE_KEY = KEY + '-archive';
let preferences = limits;
try {
  const saved = localStorage.getItem(PREF_KEY);
  if (saved) preferences = validateLimits(JSON.parse(saved).e106);
} catch (error) {
  text('settingsStatus', error.message);
}

function renderSettings() {
  put('limits', Object.entries(preferences).map(([family, value]) => {
    const label = node('label', family + ' ');
    const input = node('input', '');
    Object.assign(input, {type:'number', min:'1', step:'1', required:true, name:family, value});
    label.append(input);
    return label;
  }));
}
function saveSettings(values) {
  const next = validateLimits(values);
  const saved = JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}');
  localStorage.setItem(PREF_KEY, JSON.stringify({...saved, e106:next}));
  preferences = next;
  renderSettings();
  text('settingsStatus', 'Guardado para la próxima sesión.');
}
$('settings').onsubmit = event => {
  event.preventDefault();
  try {
    const data = new FormData(event.currentTarget);
    saveSettings(Object.fromEntries([...data].map(([key, value]) => [key, Number(value)])));
  } catch (error) { text('settingsStatus', error.message); }
};
$('defaults').onclick = () => {
  try { saveSettings(limits); } catch (error) { text('settingsStatus', error.message); }
};

function readArchives() {
  return JSON.parse(localStorage.getItem(ARCHIVE_KEY) ?? '[]');
}
function archive(current) {
  if (!current?.hist.length) return;
  const entries = readArchives().filter(item => item.session.id !== current.id);
  entries.unshift({savedAt:new Date().toISOString(), session:current});
  localStorage.setItem(ARCHIVE_KEY, JSON.stringify(entries));
  renderArchives();
}
function renderArchives() {
  try {
    const entries = readArchives();
    text('archiveStatus', entries.length ? '' : 'Todavía no hay sesiones archivadas.');
    put('archives', entries.map(({session: saved, savedAt}) => {
      const row = node('section', saved.machine + ' · ' + saved.hist.length + ' giros · ' + new Date(savedAt).toLocaleString('es-CL'));
      const button = node('button', 'Descargar JSON');
      button.onclick = () => download(name + 'respaldo_' + saved.id + '.json',
        JSON.stringify({...saved, version:saved.version ?? (saved.rules === 1061 ? 'E V1.0.6 con foto' : saved.protection ? 'E V1.0.5.1' : 'E V1.0.' + (saved.rules === 106 ? 6 : saved.rules === 105 ? 5 : saved.rules === 104 ? 4 : saved.rules === 103 ? 3 : 2))},null,2),'application/json');
      row.append(document.createElement('br'), button);
      return row;
    }));
  } catch (error) { text('archiveStatus', error.message); }
}
renderSettings();
renderArchives();
try {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  if (saved?.rules === 1061) session = validate(saved);
  else if (saved) {
    archive(saved);
    localStorage.setItem(KEY, 'null');
    text('settingsStatus', 'La sesión anterior quedó en Respaldos automáticos.');
  }
} catch (error) {
  text('settingsStatus', 'Error al recuperar la sesión anterior: ' + error.message);
  $('start').disabled = true;
}
init();if('serviceWorker'in navigator && (location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('./sw.js').catch(console.warn);
