// Conversores logísticos (FER-028): peso, volume, comprimento e temperatura de contêiner refrigerado.
// Matemática pura, sem conteúdo jurídico; testado em tests/ferramentas-6.test.mjs.
// Fatores exatos da definição internacional de 1959 (1 lb = 0,45359237 kg; 1 ft = 0,3048 m; 1 in = 0,0254 m).

const LB = 0.45359237;
const FT = 0.3048;

/** Fator de cada unidade para a unidade-base da grandeza (kg, m³, m). */
export const GRANDEZAS = {
  peso: {
    rotulo: 'Peso',
    base: 'kg',
    unidades: {
      kg: { nome: 'quilograma (kg)', fator: 1 },
      t: { nome: 'tonelada métrica (t)', fator: 1000 },
      lb: { nome: 'libra (lb)', fator: LB },
      st: { nome: 'tonelada curta (short ton, 2.000 lb)', fator: 2000 * LB },
      lt: { nome: 'tonelada longa (long ton, 2.240 lb)', fator: 2240 * LB },
    },
  },
  volume: {
    rotulo: 'Volume',
    base: 'm3',
    unidades: {
      m3: { nome: 'metro cúbico (m³)', fator: 1 },
      ft3: { nome: 'pé cúbico (ft³)', fator: FT ** 3 },
      L: { nome: 'litro (L)', fator: 0.001 },
    },
  },
  comprimento: {
    rotulo: 'Comprimento',
    base: 'm',
    unidades: {
      m: { nome: 'metro (m)', fator: 1 },
      ft: { nome: 'pé (ft)', fator: FT },
      in: { nome: 'polegada (in)', fator: 0.0254 },
    },
  },
  temperatura: {
    rotulo: 'Temperatura (contêiner reefer)',
    base: 'C',
    unidades: {
      C: { nome: 'grau Celsius (°C)' },
      F: { nome: 'grau Fahrenheit (°F)' },
    },
  },
};

/** Lê número no formato brasileiro ou internacional; aceita sinal negativo (temperatura). */
export function lerNumero(txt) {
  let s = String(txt ?? '').trim().replace(/\s/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^-?\d*\.?\d+$/.test(s) ? Number(s) : NaN;
}

export const cParaF = (c) => (c * 9) / 5 + 32;
export const fParaC = (f) => ((f - 32) * 5) / 9;

/**
 * Converte `valor` da unidade `de` para todas as unidades da grandeza.
 * @returns {{ ok: true, resultados: { unidade: string, nome: string, valor: number }[] } | { ok: false, erros: string[] }}
 */
export function converter({ grandeza, valor, de }) {
  const g = GRANDEZAS[grandeza];
  if (!g) return { ok: false, erros: ['Escolha o que quer converter.'] };
  if (!g.unidades[de]) return { ok: false, erros: ['Escolha a unidade de origem.'] };
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return { ok: false, erros: ['Informe um número.'] };
  if (grandeza === 'temperatura') {
    if (de === 'C' && valor < -273.15) return { ok: false, erros: ['Abaixo do zero absoluto (−273,15 °C).'] };
    if (de === 'F' && valor < -459.67) return { ok: false, erros: ['Abaixo do zero absoluto (−459,67 °F).'] };
    const c = de === 'C' ? valor : fParaC(valor);
    return { ok: true, resultados: [
      { unidade: 'C', nome: g.unidades.C.nome, valor: c },
      { unidade: 'F', nome: g.unidades.F.nome, valor: de === 'F' ? valor : cParaF(c) },
    ] };
  }
  if (valor < 0) return { ok: false, erros: ['Informe um valor igual ou maior que zero.'] };
  const naBase = valor * g.unidades[de].fator;
  return { ok: true, resultados: Object.entries(g.unidades).map(([u, d]) => ({ unidade: u, nome: d.nome, valor: u === de ? valor : naBase / d.fator })) };
}
