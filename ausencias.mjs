const red = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
export const color = n => Number(n) === 0 ? 'green' : red.has(Number(n)) ? 'red' : 'black';
export const pockets=mode=>['0',...(mode==='US'?['00']:[]),...Array.from({length:36},(_,i)=>String(i+1))];
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>String(a+i));
export const wheelOrder={
US:['0','28','9','26','30','11','7','20','32','17','5','22','34','15','3','24','36','13','1','00','27','10','25','29','12','8','19','31','18','6','21','33','16','4','23','35','14','2'],
EU:['0','32','15','19','4','21','2','25','17','34','6','27','13','36','11','30','8','23','10','5','24','16','33','1','20','14','31','9','22','18','29','7','28','12','35','3','26']
};
const sectorWindow=(order,size=6)=>order.map((_,i)=>Array.from({length:size},(_,j)=>order[(i+j)%order.length]));
export function catalog(mode, includeStreets = true){if(!['US','EU'].includes(mode))throw Error('Rueda inválida');const out=[];const add=(family,id,nums)=>out.push({family,id,nums:nums.map(String),k:nums.length});
add('Color','Rojo',range(1,36).filter(n=>red.has(+n)));add('Color','Negro',range(1,36).filter(n=>!red.has(+n)));add('Par/impar','Par',range(1,36).filter(n=>+n%2===0));add('Par/impar','Impar',range(1,36).filter(n=>+n%2));add('Pasa/falta','Falta',range(1,18));add('Pasa/falta','Pasa',range(19,36));
for(let i=0;i<3;i++){add('Docenas','D'+(i+1),range(12*i+1,12*i+12));add('Columnas','C'+(i+1),range(1,36).filter(n=>(+n-1)%3===i));}
for(let r=0;r<11;r++){const a=3*r+1;
for(let c=0;c<2;c++){const n=a+c;add('Cuadros','Q'+n,[n,n+1,n+3,n+4]);}}
sectorWindow(wheelOrder[mode],6).forEach((nums,i)=>add('Sectores','R'+(i+1),nums));
if (includeStreets) for (let i=0;i<12;i++) add('Calles','T'+(i+1),range(3*i+1,3*i+3));
if (includeStreets) sectorWindow(wheelOrder[mode],5).forEach((nums,i)=>add('Sectores de 5','R5-'+(i+1),nums));
return out;}

export const legacyLimits = Object.freeze({
  Color: 7, 'Par/impar': 7, 'Pasa/falta': 7, Docenas: 9, Columnas: 9,
  Sectores: 37, Cuadros: 58,
});
export const limits = Object.freeze({
  ...legacyLimits, Color: 8, 'Par/impar': 8, 'Pasa/falta': 8,
  Sectores: 37, Cuadros: 57, Calles: 71, 'Sectores de 5': 44,
});
export const scales = Object.freeze({
  18: Object.freeze([1, 2, 4, 8, 16, 32]),
  12: Object.freeze([1, 1, 2, 3, 4, 6, 9, 14, 21, 31, 47]),
  5: Object.freeze([1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 9, 11, 12, 14, 16, 19, 22, 26, 30, 35, 40, 47, 54]),
  6: Object.freeze([1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 5, 6, 7, 8, 10, 12, 14, 17, 21, 25, 30, 36, 43, 52]),
  4: Object.freeze([1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 25, 28, 32, 36, 40, 45, 51, 57]),
  3: Object.freeze([1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 21, 23, 25, 28, 30, 33, 36, 39, 43, 47, 51, 56]),
});
const LEGACY_MAX_SPINS = 10;
const MAX_UNIT = 59;

export function validateLimits(values, legacy = false) {
  return Object.fromEntries(Object.entries(legacy ? legacyLimits : limits).map(([key, defaultValue]) => {
    const value = values?.[key] ?? defaultValue;
    if (!Number.isSafeInteger(value) || value < 1) throw Error('Umbral inválido: ' + key);
    return [key, value];
  }));
}

export function replay(hist, mode, settings = limits, legacy = false) {
  const valid = new Set(pockets(mode));
  if (!Array.isArray(hist) || hist.some(n => !valid.has(n))) throw Error('Giros inválidos para la rueda seleccionada');
  const groups = catalog(mode, !legacy);
  const wheelSectors = groups.map(group => group.family === 'Sectores' || group.family.startsWith('Sectores de '));
  const states = groups.map(() => ({age: 0, losses: 0, step: 0}));
  const rows = [];
  let net = 0;
  for (let i = 0; i <= hist.length; i++) {
    const bets = [], closed = [];
    const occupied = new Set();
    for (const [index, group] of groups.entries()) {
      if (wheelSectors[index] && states[index].step) {
        for (const number of group.nums) occupied.add(number);
      }
    }
    for (const [index, group] of groups.entries()) {
      const state = states[index];
      if (state.age === settings[group.family]) {
        if (!wheelSectors[index]) state.step = 1;
        else if (group.nums.every(number => !occupied.has(number))) {
          state.step = 1;
          for (const number of group.nums) occupied.add(number);
        }
      }
      if (!state.step) continue;
      const unit = legacy
        ? Math.floor((state.losses + 10) / (36 - group.k)) + 1
        : scales[group.k][state.step - 1];
      if (legacy && unit > MAX_UNIT) {
        closed.push({id: group.id, family: group.family, outcome: 'Tope de escala'});
        state.step = 0;
        continue;
      }
      bets.push({...group, unit, exposure: unit * group.k, step: state.step, index});
    }
    if (i === hist.length) return {bets, closed, net, rows};
    let delta = 0;
    for (const bet of bets) {
      const state = states[bet.index];
      const hit = bet.nums.includes(hist[i]);
      delta += hit ? (36 - bet.k) * bet.unit : -bet.exposure;
      if (hit || bet.step === (legacy ? LEGACY_MAX_SPINS : scales[bet.k].length)) {
        closed.push({id: bet.id, family: bet.family, outcome: hit ? 'Acierto' : 'Venció'});
        state.step = 0;
      } else {
        state.losses += bet.exposure;
        state.step++;
      }
    }
    for (const [index, group] of groups.entries()) {
      const state = states[index];
      if (group.nums.includes(hist[i])) {
        state.age = 0;
        state.losses = 0;
      } else state.age++;
    }
    net += delta;
    rows.push({spin: i + 1, actual: hist[i], bets, closed, delta, net});
  }
}

export const limits103 = Object.freeze({...limits, 'Docenas armadas': 50});

export function validateLimits103(values) {
  const armed = values?.['Docenas armadas'] ?? limits103['Docenas armadas'];
  if (!Number.isSafeInteger(armed) || armed < 1) throw Error('Umbral inválido: Docenas armadas');
  return {...validateLimits(values), 'Docenas armadas': armed};
}

export function replayDozens(hist, mode, settings = limits103) {
  const wheel = wheelOrder[mode];
  if (!wheel || !Array.isArray(hist) || hist.some(number => !wheel.includes(number))) {
    throw Error('Giros inválidos para la rueda seleccionada');
  }
  const thresholds = validateLimits103(settings);
  const groups = catalog(mode);
  const fixed = ['Docenas', 'Columnas'].flatMap(family => groups.filter(group => group.family === family));
  const lastSeen = new Map(wheel.map(number => [number, -1]));
  const rows = [];
  const scale = scales[12];
  let group = null;
  let step = 0;
  let net = 0;

  for (let i = 0; i <= hist.length; i++) {
    const age = number => i - 1 - lastSeen.get(number);
    if (!group) {
      let oldestFixed = -1;
      for (const candidate of fixed) {
        const absence = Math.min(...candidate.nums.map(age));
        if (absence >= thresholds[candidate.family] && absence > oldestFixed) {
          group = candidate;
          oldestFixed = absence;
        }
      }
      if (!group && i >= thresholds['Docenas armadas']) {
        const nums = [...wheel].sort((a, b) => age(b) - age(a)).slice(0, 12);
        if (age(nums.at(-1)) >= thresholds['Docenas armadas']) {
          group = {family: 'Docenas armadas', id: 'DA', nums, k: 12};
        }
      }
      step = 0;
    }

    const unit = scale[step];
    const bets = group ? [{...group, unit, exposure: 12 * unit, step: step + 1}] : [];
    const closed = [];
    if (i === hist.length) return {bets, closed, net, rows};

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
    rows.push({spin: i + 1, actual, bets, closed, delta, net});
  }
}

export const initialCash104 = 500;
const scales104 = {
  EU: [1, 1, 2, 2, 3, 4, 5, 7, 9, 12, 16, 22, 29, 39, 52],
  US: [1, 1, 2, 2, 3, 4, 6, 8, 11, 16, 22, 30, 42, 58],
};
const armed104 = 'Armadas 9/10';
const sectors104 = 'Sectores 9/10';
export const limits104 = Object.freeze({...limits103, [armed104]: 55, [sectors104]: 16});

export function validateLimits104(values) {
  const thresholds = validateLimits103(values);
  for (const family of [armed104, sectors104]) {
    const value = values?.[family] ?? limits104[family];
    if (!Number.isSafeInteger(value) || value < 1) throw Error('Umbral inválido: ' + family);
    thresholds[family] = value;
  }
  return thresholds;
}

export function replayLightBankroll(hist, mode, settings = limits104) {
  const wheel = wheelOrder[mode];
  if (!Object.hasOwn(scales104, mode) || !Array.isArray(hist) || hist.some(number => !wheel.includes(number))) {
    throw Error('Giros inválidos para la rueda seleccionada');
  }
  const thresholds = validateLimits104(settings);
  const scale = scales104[mode];
  const k = mode === 'EU' ? 9 : 10;
  const sectors = sectorWindow(wheel, k);
  const lastSeen = new Map(wheel.map(number => [number, -1]));
  const rows = [];
  let group = null;
  let step = 0;
  let net = 0;
  let stopped = null;

  for (let i = 0; i <= hist.length; i++) {
    const closed = [];
    if (!group && !stopped) {
      const last = number => lastSeen.get(number);
      if (i >= thresholds[armed104]) {
        const nums = [...wheel].sort((a, b) => last(a) - last(b)).slice(0, k);
        if (i - 1 - last(nums.at(-1)) >= thresholds[armed104]) {
          group = {family: armed104, id: 'A' + k, nums, k};
        }
      }
      if (!group && i >= thresholds[sectors104]) {
        let oldest = thresholds[sectors104] - 1;
        for (const [index, nums] of sectors.entries()) {
          const absence = i - 1 - Math.max(...nums.map(last));
          if (absence > oldest) {
            oldest = absence;
            group = {family: sectors104, id: 'R' + k + '-' + (index + 1), nums, k};
          }
        }
      }
      step = 0;
    }

    const unit = scale[step];
    const exposure = group ? k * unit : 0;
    const cash = initialCash104 + net;
    if (!stopped && exposure > cash) {
      stopped = {spin: i + 1, id: group.id, step: step + 1, exposure, cash};
      closed.push({id: group.id, family: group.family, outcome: 'Caja insuficiente'});
      group = null;
    }
    const bets = group ? [{...group, unit, exposure, step: step + 1}] : [];
    if (i === hist.length) return {bets, closed, net, rows, stopped};

    const actual = hist[i];
    let delta = 0;
    if (group) {
      const hit = group.nums.includes(actual);
      delta = hit ? (36 - k) * unit : -exposure;
      step++;
      if (hit || step === scale.length) {
        closed.push({id: group.id, family: group.family, outcome: hit ? 'Acierto' : 'Venció'});
        group = null;
      }
    }
    net += delta;
    lastSeen.set(actual, i);
    rows.push({spin: i + 1, actual, bets, closed, delta, net});
  }
}
