// Checklists trabalhistas do empregador: auditoria de documentação (FER-036, 29/11/2026).
// Dados puros, testados em tests/ferramentas-7.test.mjs. A norma ao lado do item foi lida
// no texto oficial em 29/11/2026:
// - CLT (Decreto-Lei 5.452/1943, planalto.gov.br/ccivil_03/decreto-lei/del5452.htm):
//   art. 14 (CTPS preferencialmente eletrônica), 29 (anotação em 5 dias úteis), 41 (registro
//   obrigatório), 74, §§ 2º a 4º (registro de entrada e saída acima de 20 trabalhadores;
//   pré-assinalação do intervalo; trabalho externo; ponto por exceção), 134 (concessão em 12
//   meses; fracionamento; início vedado nos 2 dias antes de feriado ou DSR), 135 (aviso com
//   30 dias), 137 (dobra), 145 (pagamento até 2 dias antes), 157 (deveres de SST), 168
//   (exames admissional, demissional e periódico), 200 (NRs), 459, § 1º (salário até o 5º dia
//   útil), 464 (recibo), 477, caput e § 6º (rescisão: 10 dias).
// - Lei 8.036/1990 (FGTS), art. 15 (depósito de 8% até o dia 20) e art. 18 (rescisão).
// - Lei 8.213/1991, art. 22 (CAT até o 1º dia útil seguinte; morte, de imediato) e art. 58,
//   §§ 1º, 3º e 4º (LTCAT e PPP).
// - Decreto 8.373/2014, arts. 1º e 2º (eSocial).
// - Lista oficial de NRs do Ministério do Trabalho e Emprego (gov.br/trabalho-e-emprego):
//   NR-1, NR-5, NR-6, NR-7 e NR-9, só pelo título.
// Decisão (FER-036): não há simulador de passivo. Estimar passivo exigiria supor valores,
// prazos e resultados de processos, o que pode induzir a erro.

export const CHECKLISTS_TRABALHISTAS = [
  {
    id: 'registro', titulo: '1. Registro, CTPS digital e eSocial',
    intro: 'Documentos e informações da admissão de cada empregado.',
    itens: [
      ['reg-registro', 'Todo empregado registrado (livro, ficha ou sistema eletrônico), com qualificação, admissão, jornada, férias e acidentes anotados', 'CLT, art. 41'],
      ['reg-ctps', 'Admissão, remuneração e condições especiais anotadas na CTPS em até 5 dias úteis', 'CLT, art. 29'],
      ['reg-ctps-digital', 'Conferir que a CTPS digital do empregado mostra os dados certos (a CTPS é emitida preferencialmente em meio eletrônico)', 'CLT, art. 14'],
      ['reg-esocial', 'Eventos de admissão, remuneração e desligamento enviados ao eSocial, que unifica as informações fiscais, previdenciárias e trabalhistas', 'Decreto 8.373/2014, arts. 1º e 2º'],
      ['reg-contrato', 'Contrato de trabalho assinado, com função, salário, jornada e local; aditivos para cada mudança'],
      ['reg-aso', 'Exame médico admissional feito antes do início das atividades, com o atestado guardado', 'CLT, art. 168, I'],
    ],
  },
  {
    id: 'jornada', titulo: '2. Controle de jornada',
    intro: 'O registro de ponto é obrigatório a partir de certo número de trabalhadores por estabelecimento.',
    itens: [
      ['jor-20', 'Estabelecimento com mais de 20 trabalhadores: registro da hora de entrada e de saída (manual, mecânico ou eletrônico)', 'CLT, art. 74, § 2º'],
      ['jor-intervalo', 'Intervalo de repouso pré-assinalado ou registrado', 'CLT, art. 74, § 2º'],
      ['jor-externo', 'Trabalho fora do estabelecimento: registro de horário em poder do empregado', 'CLT, art. 74, § 3º'],
      ['jor-excecao', 'Ponto por exceção só com acordo individual escrito, convenção ou acordo coletivo', 'CLT, art. 74, § 4º'],
      ['jor-he', 'Horas extras, banco de horas e compensação com acordo e controle por escrito, conferidos com a folha'],
      ['jor-guarda', 'Espelhos de ponto assinados ou disponíveis ao empregado e guardados'],
    ],
  },
  {
    id: 'ferias', titulo: '3. Férias',
    intro: 'Prazos de concessão, aviso e pagamento.',
    itens: [
      ['fer-prazo', 'Férias concedidas nos 12 meses seguintes ao período aquisitivo (controle de vencimento por empregado)', 'CLT, art. 134'],
      ['fer-dobra', 'Nenhuma férias concedida fora do prazo; se houver, pagamento em dobro', 'CLT, art. 137'],
      ['fer-aviso', 'Aviso de férias por escrito com pelo menos 30 dias de antecedência e recibo do empregado', 'CLT, art. 135'],
      ['fer-fracao', 'Fracionamento só com concordância do empregado: até 3 períodos, um com 14 dias corridos ou mais e os outros com 5 dias ou mais', 'CLT, art. 134, § 1º'],
      ['fer-inicio', 'Início das férias fora dos 2 dias que antecedem feriado ou repouso semanal remunerado', 'CLT, art. 134, § 3º'],
      ['fer-pagamento', 'Remuneração das férias (e abono, se houver) paga até 2 dias antes do início, com recibo', 'CLT, art. 145'],
    ],
  },
  {
    id: 'salario', titulo: '4. Salário e FGTS',
    intro: 'Pagamentos mensais e depósitos.',
    itens: [
      ['sal-prazo', 'Salário mensal pago até o 5º dia útil do mês seguinte', 'CLT, art. 459, § 1º'],
      ['sal-recibo', 'Recibo de pagamento assinado ou comprovante de depósito em conta do empregado', 'CLT, art. 464'],
      ['sal-fgts', 'FGTS de 8% da remuneração (incluído o 13º) depositado até o dia 20 de cada mês', 'Lei 8.036/1990, art. 15'],
      ['sal-fgts-confere', 'Conferir mensalmente que os depósitos de FGTS batem com a folha, empregado por empregado'],
    ],
  },
  {
    id: 'sst', titulo: '5. Saúde e segurança do trabalho (CAT, PPP e NRs)',
    intro: 'Programas e documentos de segurança e saúde. Quais NRs se aplicam depende da atividade e do grau de risco.',
    itens: [
      ['sst-nr', 'Cumprir e fazer cumprir as normas de segurança e medicina do trabalho e instruir os empregados por ordens de serviço', 'CLT, art. 157, I e II'],
      ['sst-nr1', 'Gerenciamento de riscos ocupacionais documentado', 'NR-1 (Disposições gerais e gerenciamento de riscos ocupacionais)'],
      ['sst-nr7', 'Programa de controle médico de saúde ocupacional, com exames admissional, periódicos e demissional', 'NR-7; CLT, art. 168'],
      ['sst-nr6', 'Entrega de EPI registrada, com orientação de uso', 'NR-6 (Equipamento de proteção individual)'],
      ['sst-nr5', 'CIPA constituída, quando a NR-5 exigir para o estabelecimento (conferir o enquadramento na própria norma)', 'NR-5 (Comissão interna de prevenção de acidentes)'],
      ['sst-nr9', 'Avaliação e controle das exposições a agentes físicos, químicos e biológicos, se houver', 'NR-9'],
      ['sst-setor', 'Conferir na lista oficial do Ministério do Trabalho e Emprego as NRs específicas da atividade (eletricidade, máquinas, construção, altura etc.)', 'CLT, art. 200'],
      ['sst-cat', 'Acidente de trabalho comunicado (CAT) até o 1º dia útil seguinte; em caso de morte, de imediato; cópia ao acidentado e ao sindicato', 'Lei 8.213/1991, art. 22'],
      ['sst-ltcat', 'Laudo técnico de condições ambientais (LTCAT) atualizado, quando houver agentes nocivos', 'Lei 8.213/1991, art. 58, §§ 1º e 3º'],
      ['sst-ppp', 'Perfil profissiográfico previdenciário (PPP) atualizado e entregue ao empregado na rescisão', 'Lei 8.213/1991, art. 58, § 4º'],
    ],
  },
  {
    id: 'rescisao', titulo: '6. Rescisão',
    intro: 'Documentos e prazos do desligamento.',
    itens: [
      ['res-anota', 'Baixa na CTPS e comunicação da dispensa aos órgãos competentes', 'CLT, art. 477, caput'],
      ['res-prazo', 'Pagamento das verbas e entrega dos documentos em até 10 dias do término do contrato', 'CLT, art. 477, § 6º'],
      ['res-fgts', 'FGTS do mês da rescisão e do mês anterior depositado e, na dispensa sem justa causa, a indenização de 40% sobre o montante dos depósitos do contrato (20% no acordo do art. 484-A da CLT)', 'Lei 8.036/1990, art. 18, caput e § 1º; CLT, art. 484-A, I, "b"'],
      ['res-exame', 'Exame médico demissional feito', 'CLT, art. 168, II'],
      ['res-termo', 'Termo de rescisão assinado e comprovantes de pagamento guardados'],
    ],
  },
];
