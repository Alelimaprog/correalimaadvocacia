/**
 * Páginas en español (28/11/2026). Páginas informativas para el público
 * hispanohablante con intereses en Brasil. Contenido basado en las páginas
 * equivalentes ya publicadas en portugués e inglés (src/lib/en-pages.ts), sin
 * afirmaciones jurídicas nuevas. El abogado está inscrito solo en Brasil
 * (OAB/SP); las páginas no asesoran sobre derecho extranjero. Cada página se
 * empareja con la portuguesa (y la inglesa) en src/lib/hreflang.ts.
 */
import type { EnPage } from './en-pages';

export type EsPage = EnPage;

export const esPages: EsPage[] = [
  {
    slug: 'herencia-en-brasil-herederos-en-el-exterior',
    title: 'Herencia en Brasil con herederos en el exterior, sin viajar',
    description: 'Cómo reclamar una herencia en Brasil viviendo en el exterior: sucesión judicial o ante notario, poder, apostilla, impuesto ITCMD y envío de fondos.',
    h1: 'Herencia en Brasil para herederos que viven en el exterior',
    lead: 'Los bienes situados en Brasil se heredan mediante un procedimiento sucesorio brasileño (inventário), aunque el fallecido o los herederos vivieran en el exterior. Por regla general, los herederos no necesitan viajar: el proceso puede tramitarse mediante un poder.',
    sections: [
      {
        h2: 'Vía judicial o ante notario',
        paras: [
          'Solo las autoridades brasileñas pueden tramitar la sucesión de bienes situados en Brasil (Código de Proceso Civil, art. 23, II). Cuando todos los herederos están de acuerdo y son mayores de edad, el inventario puede hacerse por escritura pública en una notaría, lo que suele ser más rápido (CPC, art. 610). Desde la Resolución 571/2024 del CNJ, la vía notarial también puede estar disponible cuando hay un heredero menor de edad o un testamento, en condiciones específicas.',
        ],
      },
      {
        h2: 'Documentos desde el exterior',
        paras: ['Los herederos que están en el exterior firman un poder en un consulado de Brasil o ante un notario local, con apostilla. Los documentos extranjeros (certificados de defunción, matrimonio y nacimiento) necesitan apostilla y traducción jurada al portugués.'],
      },
      {
        h2: 'Impuesto sobre la herencia y plazos',
        paras: ['Los estados brasileños cobran un impuesto sobre la herencia (ITCMD). En São Paulo se rige por la Ley Estadual 10.705/2000, y la apertura tardía del inventario genera multas. La Enmienda Constitucional 132/2023 modificó las reglas sobre qué estado cobra el impuesto en herencias con bienes o causantes en el exterior.'],
      },
    ],
    faq: [
      { q: '¿Tengo que viajar a Brasil para recibir la herencia?', a: 'Por regla general, no. Los herederos pueden actuar mediante un poder firmado en un consulado de Brasil o ante un notario local con apostilla, y el procedimiento lo tramita un abogado en Brasil.' },
      { q: '¿Se puede enviar al exterior el dinero de una cuenta bancaria en Brasil después del inventario?', a: 'Sí. Una vez transferidos los bienes a los herederos, los fondos pueden remitirse al exterior por el sistema bancario, con sujeción a las normas tributarias y cambiarias.' },
    ],
    ptHref: '/areas-de-atuacao/inventario-com-herdeiro-no-exterior/',
    ptLabel: 'Inventário com herdeiro no exterior (en portugués)',
  },
  {
    slug: 'homologacion-de-sentencia-extranjera-en-brasil',
    title: 'Homologación de sentencia extranjera en Brasil (STJ)',
    description: 'Cómo hacer valer en Brasil una sentencia, un divorcio o un laudo arbitral extranjero: homologación ante el STJ, documentos, apostilla y traducción.',
    h1: 'Homologación de sentencias y divorcios extranjeros en Brasil',
    lead: 'Una sentencia, un divorcio o un laudo arbitral dictado en el exterior, por regla general, debe ser homologado en Brasil para producir efectos aquí. La homologación la concede el Superior Tribunal de Justicia (STJ), en Brasilia.',
    sections: [
      {
        h2: 'Cuándo se exige la homologación',
        paras: [
          'Las sentencias extranjeras deben ser homologadas por el STJ para ejecutarse en Brasil (Constitución Federal, art. 105, I, i; Código de Proceso Civil, arts. 960 a 965). Esto incluye sentencias comerciales, decisiones sobre custodia y alimentos, y laudos arbitrales extranjeros.',
          'Un divorcio extranjero puramente consensual (sin decisión sobre custodia, alimentos o división de bienes) puede inscribirse directamente en el registro civil brasileño, sin pasar por el STJ (CPC, art. 961, § 5).',
        ],
      },
      {
        h2: 'Qué verifica el STJ',
        paras: ['El STJ no vuelve a juzgar el caso. Verifica que la decisión haya sido dictada por autoridad competente, que el demandado haya sido debidamente citado o haya comparecido, que la decisión sea firme y eficaz en el país de origen y que no ofenda el orden público brasileño.'],
        list: [
          'Copia íntegra de la decisión, con prueba de que es firme',
          'Apostilla (Convenio de La Haya, vigente para Brasil desde 2016) o legalización consular',
          'Traducción jurada al portugués, hecha por traductor jurado brasileño',
          'Poder a favor de un abogado inscrito en Brasil',
        ],
      },
    ],
    faq: [
      { q: '¿Necesito viajar a Brasil?', a: 'Por regla general, no. El procedimiento lo tramita un abogado brasileño, y los documentos pueden firmarse y apostillarse en el exterior.' },
      { q: 'Después de la homologación, ¿cómo se ejecuta la sentencia?', a: 'La sentencia homologada se ejecuta ante el juzgado federal competente en Brasil, como una sentencia nacional, incluido el embargo de bienes.' },
    ],
    ptHref: '/areas-de-atuacao/homologacao-de-sentenca-estrangeira/',
    ptLabel: 'Homologação de sentença estrangeira (en portugués)',
  },
  {
    slug: 'mercancia-retenida-en-la-aduana-de-brasil',
    title: 'Mercancía retenida en la aduana de Brasil',
    description: '¿Mercancía retenida por la Receita Federal? Cómo funcionan la retención, el canal rojo y la pena de perdimiento, los plazos y la liberación de importaciones.',
    h1: 'Mercancía retenida en la aduana brasileña',
    lead: 'Cuando la aduana brasileña (Receita Federal) retiene una importación, los costos de almacenaje y de contenedor siguen corriendo, y los plazos para responder son cortos. Esta página explica cómo funciona el procedimiento y qué se puede hacer.',
    sections: [
      {
        h2: 'Por qué se retiene la mercancía',
        paras: [
          'A cada declaración de importación se le asigna un canal de control. El verde se libera automáticamente; el amarillo exige revisión documental; el rojo exige inspección física; el gris activa un procedimiento especial de control de valor y de fraude. Durante la inspección, la aduana puede formular requerimientos (exigências) que deben responderse en el Portal Único Siscomex.',
          'Los motivos más comunes son la sospecha de subvaloración, la clasificación arancelaria (NCM) incorrecta, dudas sobre el comprador real de la operación (interposición fraudulenta), la falta de licencias de organismos como ANVISA o MAPA y las inconsistencias entre la factura, la lista de empaque y el conocimiento de embarque.',
        ],
      },
      {
        h2: 'Pena de perdimiento',
        paras: [
          'En los casos graves, la aduana emite una notificación que puede llevar al perdimiento (pérdida) de la mercancía. El importador tiene 20 días desde la notificación para presentar una impugnación administrativa (Decreto-Ley 1.455/1976, art. 27-A, incluido por la Ley 14.651/2023). Si la mercancía no puede ser localizada, el perdimiento puede convertirse en una multa equivalente a su valor aduanero.',
        ],
      },
      {
        h2: 'Cómo se libera la mercancía',
        paras: ['Según el caso, la liberación puede venir del cumplimiento de los requerimientos, de una defensa administrativa, de la liberación mediante garantía mientras sigue la discusión o de un mandado de segurança (acción de amparo) ante la justicia federal cuando la retención es ilegal o excesivamente larga.'],
        list: [
          'Lea el requerimiento o la notificación exacta en el Portal Único y anote el plazo.',
          'Pida a la terminal el extracto de almacenaje y al transportista las condiciones de demurrage.',
          'Evalúe desconsolidar el contenedor para detener el demurrage mientras la mercancía sigue retenida.',
          'Conserve la factura comercial, el comprobante de pago, el contrato y la correspondencia con el proveedor.',
        ],
      },
    ],
    faq: [
      { q: '¿Puede actuar directamente un exportador extranjero?', a: 'El procedimiento aduanero lo conduce el importador brasileño. El exportador extranjero puede apoyar la defensa con documentos y, cuando el importador es una empresa vinculada, coordinar la estrategia con el abogado en Brasil.' },
      { q: '¿Cuánto tarda una inspección en canal rojo?', a: 'No hay un plazo único fijo para concluir la inspección; las demoras más allá de lo razonable pueden cuestionarse. Los costos de contenedor y de almacenaje son un factor clave para decidir con qué rapidez actuar.' },
    ],
    ptHref: '/areas-de-atuacao/direito-aduaneiro-tributario/retencao-de-mercadorias/',
    ptLabel: 'Retenção de mercadorias (en portugués)',
  },
  {
    slug: 'demurrage-de-contenedores-en-brasil',
    title: 'Demurrage y detention de contenedores en Brasil',
    description: 'Cómo discutir cobros de demurrage o detention de contenedores en Brasil: free time, tarifas diarias progresivas, depósitos, retención aduanera y cobro judicial.',
    h1: 'Disputas de demurrage y detention de contenedores en Brasil',
    lead: 'El demurrage suele ser el costo que más crece cuando la carga se demora en un puerto brasileño. Antes de pagar o firmar un acuerdo, conviene revisar cada día cobrado frente al contrato.',
    sections: [
      {
        h2: 'Cómo se calcula el cobro',
        paras: [
          'Los armadores y los NVOCC cobran tarifas diarias por el uso del contenedor más allá del free time (tiempo libre), según su tarifa y el término de responsabilidad del contenedor firmado por el importador. Las tarifas suelen ser progresivas por tramos de días y estar expresadas en dólares estadounidenses, convertidos al tipo de cambio que define el contrato.',
          'Nuestra calculadora gratuita (en portugués) reconstruye el cobro con el free time, los tramos progresivos y la tasa PTAX del Banco Central de Brasil.',
        ],
      },
      {
        h2: 'Errores frecuentes',
        paras: ['Fecha de inicio equivocada, free time menor que el negociado, tarifa desactualizada, fecha de cambio incorrecta, días en que el depósito no podía recibir contenedores vacíos y demoras causadas por la propia terminal o por el transportista.'],
      },
      {
        h2: 'Regulación y tribunales',
        paras: ['La agencia brasileña de transporte acuático, ANTAQ, regula los derechos y deberes de los usuarios y de los transportistas marítimos (Resolución ANTAQ 62/2021) y recibe reclamaciones. El cobro de demurrage es una acción civil ante la justicia estadual, sujeta a un plazo de prescripción sobre el cual se ha pronunciado el Superior Tribunal de Justicia (STJ).'],
      },
    ],
    faq: [
      { q: '¿Quién paga el demurrage mientras la aduana retiene la carga?', a: 'Por regla general, el contrato atribuye al consignatario el uso del contenedor más allá del free time, incluso durante la inspección aduanera. El análisis cambia cuando la demora fue causada por el transportista, la terminal o el depósito.' },
      { q: '¿Puede verse involucrado un embarcador extranjero?', a: 'Según el Incoterm y el conocimiento de embarque, el embarcador puede figurar en el reclamo. Cada caso depende de la cadena de contratos.' },
    ],
    ptHref: '/areas-de-atuacao/direito-maritimo-portuario/demurrage-e-detention-de-conteiner/',
    ptLabel: 'Demurrage e detention (en portugués)',
  },
  {
    slug: 'derecho-maritimo-y-portuario-en-brasil',
    title: 'Derecho marítimo, portuario y del transporte en Brasil',
    description: 'Daños y pérdidas de carga, demurrage de contenedores, cobros de terminal y almacenaje, liberación de carga y contratos de transporte en Brasil.',
    h1: 'Derecho marítimo, portuario y del transporte en Brasil',
    lead: 'Apoyo jurídico en Brasil para importadores, exportadores y empresas de logística en disputas con armadores, NVOCC, agentes de carga, terminales portuarias y transportistas por carretera.',
    sections: [
      {
        h2: 'Asuntos habituales',
        paras: [],
        list: [
          'Cobros de demurrage y detention de contenedores',
          'Reclamos por avería, faltante y pérdida de carga, incluidas las acciones de subrogación de las aseguradoras',
          'Liberación de carga o de conocimientos de embarque retenidos por cobros en discusión',
          'Almacenaje en terminal, THC y otros cobros portuarios; reclamaciones ante ANTAQ',
          'Transporte de carga por carretera: contratos, pisos mínimos de flete y vale-peaje (ANTT)',
        ],
      },
      {
        h2: 'Normas principales',
        paras: [
          'El Código Civil brasileño regula el contrato de transporte: el transportista responde por la carga desde que la recibe hasta que la entrega (arts. 749 y 750), y el daño no aparente debe comunicarse dentro de los 10 días siguientes a la entrega (art. 754, párrafo único). La aseguradora que paga el siniestro se subroga en los derechos del asegurado contra el responsable (Supremo Tribunal Federal, Súmula 188).',
          'Los puertos se organizan según la Ley de Puertos (Ley 12.815/2013) y están regulados, junto con el transporte acuático, por ANTAQ (Ley 10.233/2001). El transporte de carga por carretera se rige por la Ley 11.442/2007 y lo regula ANTT.',
        ],
      },
    ],
    faq: [
      { q: '¿Asesoran sobre derecho extranjero?', a: 'No. El despacho asesora solo sobre derecho brasileño. Cuando un conocimiento de embarque elige una ley o un tribunal extranjero, trabajamos con abogados extranjeros en la parte brasileña del asunto.' },
    ],
    ptHref: '/areas-de-atuacao/direito-maritimo-portuario/',
    ptLabel: 'Direito marítimo, portuário e transportes (en portugués)',
  },
];
