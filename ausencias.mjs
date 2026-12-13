const red = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
export const color = n => Number(n) === 0 ? 'green' : red.has(Number(n)) ? 'red' : 'black';
export const pockets=mode=>['0',...(mode==='US'?['00']:[]),...Array.from({length:36},(_,i)=>String(i+1))];
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>String(a+i));
export const wheelOrder={
US:['0','28','9','26','30','11','7','20','32','17','5','22','34','15','3','24','36','13','1','00','27','10','25','29','12','8','19','31','18','6','21','33','16','4','23','35','14','2'],
EU:['0','32','15','19','4','21','2','25','17','34','6','27','13','36','11','30','8','23','10','5','24','16','33','1','20','14','31','9','22','18','29','7','28','12','35','3','26']
};
export const limits = Object.freeze({Docenas: 12, 'Docenas armadas': 12});
const dozenScale = Object.freeze([1, 1, 2, 3, 4, 6, 9, 14, 21, 31, 47]);

export function validateLimits(values) {
  return Object.fromEntries(Object.entries(limits).map(([family, fallback]) => {
    const value = values?.[family] ?? fallback;
    if (!Number.isSafeInteger(value) || value < 1) throw Error('Umbral inválido: ' + family);
    return [family, value];
  }));
}

export function replayDozens(hist, mode, settings = limits) {
  const wheel = wheelOrder[mode];
  if (!Object.hasOwn(wheelOrder, mode) || !Array.isArray(hist) || hist.some(number => !wheel.includes(number))) {
    throw Error('Giros inválidos para la rueda seleccionada');
  }
  const thresholds = validateLimits(settings);
  const fixed = Array.from({length: 3}, (_, index) => ({
    family: 'Docenas',
    id: 'D' + (index + 1),
    nums: range(index * 12 + 1, (index + 1) * 12),
    k: 12,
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
