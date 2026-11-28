// Verificador "Meu inventário pode ser feito em cartório?" (FER-017, 28/11/2026).
//
// Regras conferidas nos textos oficiais em 28/11/2026:
// - CPC, art. 610, caput e §§ 1º e 2º (planalto.gov.br, Lei 13.105/2015): regra
//   geral (testamento ou incapaz -> judicial; todos capazes e concordes ->
//   escritura; advogado ou defensor obrigatório) e art. 611 (abertura em 2 meses).
// - Resolução CNJ 35/2007, texto compilado (atos.cnj.jus.br/atos/detalhar/179),
//   com a redação da Res. CNJ 571/2024 (DJe/CNJ 206/2024, 30/08/2024) e da
//   Res. CNJ 695/2026 (DJe/CNJ 206/2026, 28/08/2026, vigência na publicação):
//   art. 12-A (menor ou incapaz), art. 12-B (testamento), art. 15 (ITCMD não
//   precisa ser recolhido antes da escritura), art. 18 (companheiro),
//   art. 26 (herdeiro único), art. 29 (bens no exterior), art. 31 (multa).
// As mensagens não contêm dado digitado pelo usuário (só opções fixas), por
// isso podem ser inseridas como HTML.

export const VIAS = {
  cartorio: { tag: 'Via extrajudicial', classe: 'ok', titulo: 'Pelas suas respostas, o inventário pode ser feito em cartório' },
  condicoes: { tag: 'Cartório possível, com condições', classe: 'warn', titulo: 'O cartório é possível, mas há condições a cumprir' },
  etapa: { tag: 'Etapa judicial antes', classe: 'warn', titulo: 'Primeiro, uma etapa na Justiça; depois, o cartório pode ser possível' },
  judicial: { tag: 'Via judicial', classe: 'alert', titulo: 'Pelas suas respostas, o caminho é o inventário judicial' },
};
const ORDEM = ['cartorio', 'condicoes', 'etapa', 'judicial'];

const VALORES = {
  consenso: ['sim', 'nao'],
  incapaz: ['nao', 'sim', 'nascituro'],
  testamento: ['nao', 'sim', 'ineficaz', 'naosei'],
  sentenca: ['sim', 'nao'],
  irrevogavel: ['nao', 'sim', 'naosei'],
  uniao: ['nao', 'reconhecida', 'unico-registrada', 'unico-sem-registro', 'controversa'],
  exterior: ['nao', 'sim'],
};

/**
 * @param {object} r respostas (valores de VALORES). `sentenca` e `irrevogavel`
 *   só contam quando `testamento` é 'sim' ou 'ineficaz'.
 * @returns {{ok:true, via:string, tag:string, classe:string, titulo:string, motivos:{id:string, via:string, html:string}[], itcmd:string, proximos:string[]} | {ok:false, erros:string[]}}
 */
export function avaliarInventario(r = {}) {
  const comTestamento = r.testamento === 'sim' || r.testamento === 'ineficaz';
  const obrig = ['consenso', 'incapaz', 'testamento', 'uniao', 'exterior', ...(comTestamento ? ['sentenca', 'irrevogavel'] : [])];
  const erros = obrig.filter((k) => !VALORES[k].includes(r[k])).map((k) => `Responda à pergunta sobre ${ROTULO[k]}.`);
  if (erros.length) return { ok: false, erros };

  const motivos = [];
  const add = (id, via, html) => motivos.push({ id, via, html });

  // 1) Consenso e advogado (CPC 610, §§ 1º e 2º).
  if (r.consenso === 'nao') {
    add('sem-consenso', 'judicial', '<strong>Sem acordo entre os herdeiros:</strong> a escritura exige que todos estejam de acordo (CPC, art. 610, § 1º). Havendo divergência, a partilha é decidida na Justiça. Um herdeiro sozinho pode pedir a abertura do inventário; não é preciso esperar que todos concordem. Veja <a href="/blog/herdeiros-em-conflito-inventario-travado/">o que fazer quando o inventário trava</a>.');
  }

  // 2) Companheiro (Res. 35, art. 18, red. Res. 571).
  if (r.uniao === 'reconhecida') {
    add('uniao-reconhecida', 'cartorio', '<strong>União estável reconhecida pelos demais herdeiros:</strong> nesse caso o companheiro participa da escritura como herdeiro (Res. CNJ 35/2007, art. 18).');
  } else if (r.uniao === 'unico-registrada') {
    add('uniao-unico', 'cartorio', '<strong>Companheiro como único herdeiro:</strong> a escritura é possível se a união estável já estiver reconhecida por sentença, escritura pública ou termo declaratório, devidamente registrados (Res. CNJ 35/2007, art. 18). Com um só herdeiro não há partilha: a escritura é de inventário e adjudicação (art. 26).');
  } else if (r.uniao === 'unico-sem-registro') {
    add('uniao-sem-registro', 'judicial', '<strong>Companheiro como único herdeiro, sem reconhecimento registrado:</strong> a Res. CNJ 35/2007 (art. 18) só admite a escritura nesse caso se a união estável já estiver reconhecida por sentença, escritura pública ou termo declaratório registrados. Sem isso, o reconhecimento passa pela Justiça.');
  } else if (r.uniao === 'controversa') {
    add('uniao-controversa', 'judicial', '<strong>União estável não reconhecida por todos:</strong> no cartório, o companheiro é herdeiro quando os demais sucessores reconhecem a união (Res. CNJ 35/2007, art. 18). Se há discordância sobre a união, falta o consenso que a escritura exige.');
  }

  // 3) Menor, incapaz ou nascituro (Res. 35, art. 12-A, incl. Res. 571).
  if (r.incapaz === 'sim') {
    add('incapaz', 'condicoes', '<strong>Herdeiro ou meeiro menor ou incapaz:</strong> desde a Res. CNJ 571/2024, o inventário pode ser feito por escritura se a parte dele for paga em <em>parte ideal de cada um dos bens</em> (sem bens escolhidos só para ele) e se o Ministério Público se manifestar favoravelmente. A escritura só produz efeitos depois dessa manifestação, e o tabelião envia o pedido ao promotor. Não podem ser praticados atos de disposição sobre os bens ou direitos do menor ou incapaz, como renúncia ou cessão. Se o Ministério Público ou outro interessado impugnar, o caso vai ao juiz (Res. CNJ 35/2007, art. 12-A).');
  } else if (r.incapaz === 'nascituro') {
    add('nascituro', 'condicoes', '<strong>Filho do falecido ainda por nascer:</strong> para a escritura, é preciso aguardar o registro do nascimento com a indicação da filiação, ou a comprovação de que não nasceu com vida (Res. CNJ 35/2007, art. 12-A, § 2º). Depois do nascimento, valem as condições para herdeiro menor: parte ideal em cada bem e manifestação favorável do Ministério Público.');
  }

  // 4) Testamento (Res. 35, art. 12-B, incl. Res. 571).
  if (comTestamento) {
    if (r.irrevogavel === 'sim') {
      add('testamento-irrevogavel', 'judicial', '<strong>Testamento que reconhece filho ou traz outra declaração irrevogável:</strong> nesse caso a escritura é vedada e o inventário deve ser judicial (Res. CNJ 35/2007, art. 12-B, § 1º).');
    } else {
      if (r.sentenca === 'nao') {
        const qual = r.testamento === 'ineficaz'
          ? 'a invalidade ou ineficácia do testamento (revogado, anulado, rompido ou caduco) precisa ser reconhecida por sentença transitada em julgado na ação de abertura e cumprimento do testamento (art. 12-B, V)'
          : 'é preciso que o juiz da ação de abertura e cumprimento do testamento autorize expressamente a via extrajudicial, em sentença transitada em julgado (art. 12-B, II)';
        add('testamento-etapa', 'etapa', `<strong>Testamento:</strong> antes da escritura, ${qual}. Feito isso, o inventário pode seguir em cartório se todos estiverem de acordo e com advogado (art. 12-B, I e III), observadas as regras do art. 12-A se houver menor ou incapaz.`);
      } else {
        add('testamento-ok', 'condicoes', `<strong>Testamento já resolvido na Justiça:</strong> com a sentença transitada em julgado ${r.testamento === 'ineficaz' ? 'que reconheceu a invalidade ou ineficácia do testamento' : 'que autorizou expressamente a via extrajudicial'}, a escritura é admitida se todos os interessados estiverem de acordo e representados por advogado (Res. CNJ 35/2007, art. 12-B).`);
      }
      add(r.irrevogavel === 'naosei' ? 'testamento-certidao' : 'testamento-certidao-ok', 'condicoes', `<strong>Certidão do testamento:</strong> ela é apresentada junto com o pedido de escritura. Se o testamento reconhecer filho ou contiver outra declaração irrevogável, a escritura fica vedada e o inventário será judicial (art. 12-B, § 1º).${r.irrevogavel === 'naosei' ? ' Como você não sabe, confira isso antes de escolher o caminho.' : ''} Se o tabelião tiver dúvida sobre o cabimento, ele a submete ao juiz de registros públicos (art. 12-B, § 2º).`);
    }
  } else if (r.testamento === 'naosei') {
    add('testamento-naosei', 'condicoes', '<strong>Não sabe se há testamento?</strong> Essa é a primeira providência. A escritura registra a declaração dos herdeiros de que o falecido não deixou testamento (Res. CNJ 35/2007, art. 21). Para declarar com segurança, peça a busca de testamentos na Central Notarial de Serviços Compartilhados (CENSEC), mantida pelos tabelionatos de notas.');
  }

  // 5) Bens no exterior (Res. 35, art. 29).
  if (r.exterior === 'sim') {
    add('exterior', 'condicoes', '<strong>Bens no exterior:</strong> a escritura de inventário não pode incluir bens localizados fora do Brasil (Res. CNJ 35/2007, art. 29). Os bens situados no Brasil podem seguir em cartório; os de fora precisam de tratamento à parte, a avaliar com advogado.');
  }

  const via = motivos.reduce((v, m) => (ORDEM.indexOf(m.via) > ORDEM.indexOf(v) ? m.via : v), 'cartorio');

  const proximos = via === 'judicial'
    ? ['O inventário judicial também deve ser aberto em até 2 meses do óbito (CPC, art. 611).', 'Se o obstáculo deixar de existir (por exemplo, se os herdeiros chegarem a um acordo), é possível pedir, a qualquer momento, a suspensão do processo por 30 dias ou a desistência da via judicial para fazer a escritura (Res. CNJ 35/2007, art. 2º).']
    : ['Escolha o tabelionato de notas: a escolha é livre, sem as regras de competência do CPC (Res. CNJ 35/2007, art. 1º).', 'Reúna os documentos. Use o <a href="/ferramentas/checklist-documentos-inventario/">checklist de documentos</a>.', 'Todos os herdeiros precisam estar assistidos por advogado ou defensor público, que assina a escritura (CPC, art. 610, § 2º). Quem não puder comparecer pode ser representado por procuração pública com poderes especiais (Res. CNJ 35/2007, art. 12).', 'Prazo: o art. 611 do CPC prevê a abertura em até 2 meses do óbito. A escritura pode ser lavrada depois, mas o tabelião fiscaliza a multa prevista na lei estadual (Res. CNJ 35/2007, art. 31). Em SP, a multa é de 10% do ITCMD se o inventário for requerido mais de 60 dias depois do óbito e de 20% se passar de 180 dias (Lei 10.705/2000, art. 21, I).'];

  const itcmd = via === 'judicial' ? '' : '<strong>ITCMD (Res. CNJ 695/2026):</strong> desde 28/08/2026, a escritura não depende da prova de que o ITCMD foi pago antes (Res. CNJ 35/2007, art. 15). Os herdeiros declaram na escritura, orientados pelo advogado, que conhecem a obrigação e como o imposto é apurado e pago pela lei do estado; se o imposto não foi pago antes, o tabelião informa o fisco em até 5 dias. O imposto continua devido. Confirme com o tabelionato e com o registro de imóveis como estão aplicando a regra; veja <a href="/blog/inventario-cartorio-sem-itcmd-previo-resolucao-cnj-695/">o que mudou com a Resolução CNJ 695/2026</a>.';

  return { ok: true, via, ...VIAS[via], motivos, itcmd, proximos };
}

const ROTULO = {
  consenso: 'acordo entre os herdeiros',
  incapaz: 'herdeiro menor ou incapaz',
  testamento: 'testamento',
  sentenca: 'a sentença na ação do testamento',
  irrevogavel: 'reconhecimento de filho no testamento',
  uniao: 'união estável',
  exterior: 'bens no exterior',
};
