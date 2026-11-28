// Piso mínimo de frete do transporte rodoviário de carga lotação (Lei 13.703/2018; Resolução ANTT
// 5.867/2020, art. 5º, na redação da Resolução ANTT 6.076/2026). Os coeficientes ficam em
// src/data/piso-frete-antt.json (Portaria SUROC 22/2026), conferidos no ANTTlegis em 28/11/2026.
// Função pura: recebe os dados da tabela como parâmetro. Testada em tests/piso-frete.test.mjs.
import { r2 } from './comex.js';

/** Retorno vazio: 92% do CCD × distância de retorno (Res. 5.867/2020, art. 5º, § 6º). */
export const FATOR_RETORNO = 0.92;

/**
 * Escolhe a coluna de eixos. Res. 5.867/2020, art. 5º, § 5º: número de eixos não previsto usa a
 * quantidade imediatamente inferior, ou a superior se não houver inferior.
 * @returns {{ eixos: number, ajustado: boolean } | null}
 */
export function colunaEixos(eixosPrevistos, linha, eixos) {
  if (linha[eixos]) return { eixos, ajustado: false };
  if (eixosPrevistos.includes(eixos)) return null; // coluna prevista, mas sem valor para esse tipo de carga
  const comValor = eixosPrevistos.filter((e) => linha[e]);
  const inferior = comValor.filter((e) => e < eixos).pop();
  if (inferior !== undefined) return { eixos: inferior, ajustado: true };
  const superior = comValor.find((e) => e > eixos);
  return superior !== undefined ? { eixos: superior, ajustado: true } : null;
}

/** Qual tabela do Anexo II: A/B (operação comum) ou C/D (alto desempenho); A/C composição, B/D só tração. */
export const tabelaDe = (contratacao, altoDesempenho) =>
  (altoDesempenho ? (contratacao === 'tracao' ? 'D' : 'C') : (contratacao === 'tracao' ? 'B' : 'A'));

/**
 * @param {object} dados  Conteúdo de src/data/piso-frete-antt.json
 * @param {object} p
 * @param {string} p.tipo  id do tipo de carga
 * @param {number} p.eixos  eixos carregados da composição
 * @param {number} p.distancia  km entre origem e destino
 * @param {'composicao'|'tracao'} [p.contratacao='composicao']
 * @param {boolean} [p.altoDesempenho=false]
 * @param {number} [p.retornoKm=0]  distância do retorno vazio, quando obrigatório (art. 3º, § 4º)
 * @param {number} [p.pedagio=0]  valor do pedágio, que se soma ao piso (art. 3º, § 3º)
 * @param {number} [p.valorContratado]  para comparar com o piso
 */
export function pisoFrete(dados, { tipo, eixos, distancia, contratacao = 'composicao', altoDesempenho = false, retornoKm = 0, pedagio = 0, valorContratado }) {
  const erros = [];
  const tipoInfo = dados.tipos.find((t) => t.id === tipo);
  if (!tipoInfo) erros.push('Escolha o tipo de carga.');
  if (!Number.isInteger(eixos) || eixos < 1 || eixos > 20) erros.push('Eixos carregados: número inteiro de 1 a 20.');
  if (!(distancia > 0) || distancia > 10000) erros.push('Distância: quilômetros, maior que zero (até 10.000).');
  if (!(retornoKm >= 0) || retornoKm > 10000) erros.push('Retorno vazio: quilômetros, de 0 a 10.000.');
  if (!(pedagio >= 0) || pedagio > 1e6) erros.push('Pedágio: valor em reais, zero ou mais.');
  if (valorContratado !== undefined && !(valorContratado >= 0)) erros.push('Valor contratado inválido.');
  if (contratacao !== 'composicao' && contratacao !== 'tracao') erros.push('Escolha o tipo de contratação.');
  if (erros.length) return { ok: false, erros };

  const letra = tabelaDe(contratacao, altoDesempenho);
  const tabela = dados.tabelas[letra];
  const linha = tabela.coef[tipo];
  const col = colunaEixos(dados.eixos, linha, eixos);
  if (!col) {
    return { ok: false, erros: [`A ${tabela.titulo.split(' — ')[0]} não traz coeficiente para ${tipoInfo.rotulo.toLowerCase()} com ${eixos} eixos: a norma deixa essa célula em branco (configuração não usada para esse tipo de carga).`] };
  }
  const { ccd, cc } = linha[col.eixos];
  const deslocamento = r2(distancia * ccd);
  const piso = r2(deslocamento + cc);
  const retorno = r2(retornoKm * ccd * FATOR_RETORNO);
  const totalComAcrescimos = r2(piso + retorno + pedagio);
  const r = {
    ok: true, tabela: letra, tituloTabela: tabela.titulo, tipo: tipoInfo.rotulo,
    eixosInformados: eixos, eixosUsados: col.eixos, eixosAjustados: col.ajustado,
    ccd, cc, distancia, deslocamento, piso, retornoKm, retorno, pedagio: r2(pedagio), totalComAcrescimos,
  };
  if (valorContratado !== undefined) {
    r.valorContratado = r2(valorContratado);
    r.diferenca = r2(totalComAcrescimos - valorContratado);
    r.abaixoDoPiso = r.diferenca > 0;
  }
  return r;
}
