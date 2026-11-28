/**
 * ui.ts — textos do "chrome" do site (cabeçalho, menu, rodapé, aviso de
 * cookies, WhatsApp, trilha, link de pular) por idioma (AUDX-019, 28/11/2026).
 *
 * O idioma vem do prop `lang` da página (BaseLayout) ou, na falta dele, do
 * prefixo da URL (/en/, /es/). Em português os objetos de navegação são os
 * mesmos de navigation.ts, para o HTML em pt-BR sair igual ao de antes.
 *
 * Nas versões en/es, os links apontam para as páginas em inglês/espanhol
 * quando existem; o restante aponta para as páginas em português e leva
 * hreflang="pt-BR" (o rótulo já diz que o destino está em português quando é
 * conteúdo, como artigos e guias).
 */
import {
  mainNav,
  areasMenu,
  conteudosMenu,
  contatoLink,
  footerInstitucional,
  footerNucleos,
  legalNav,
} from '@/lib/navigation';
import { site, whatsappHrefForPath, pageRef } from '@/lib/site.config';

export type Lang = 'pt' | 'en' | 'es';

export interface UiLink {
  label: string;
  href: string;
  /** Só nas versões en/es, quando o destino está em português. */
  hreflang?: string;
}
export interface UiArea extends UiLink {
  short: string;
  icon: string;
}

/** Idioma a partir do caminho da URL. */
export function langFromPath(pathname: string): Lang {
  if (pathname === '/en' || pathname.startsWith('/en/')) return 'en';
  if (pathname === '/es' || pathname.startsWith('/es/')) return 'es';
  return 'pt';
}

/** Idioma a partir do prop `lang` (ex.: "en", "es", "pt-BR"); cai para a URL. */
export function resolveLang(lang: string | undefined, pathname: string): Lang {
  if (lang) {
    const l = lang.toLowerCase();
    if (l.startsWith('en')) return 'en';
    if (l.startsWith('es')) return 'es';
    if (l.startsWith('pt')) return 'pt';
  }
  return langFromPath(pathname);
}

const PT = 'pt-BR';

const strings = {
  pt: {
    skip: 'Pular para o conteúdo',
    waAside: 'WhatsApp do escritório',
    homeHref: '/',
    logoHome: ' — página inicial',
    search: 'Buscar no site',
    cta: 'Enviar meu caso',
    ctaHref: '/contato/',
    navMain: 'Navegação principal',
    navMobile: 'Navegação móvel',
    menuOpen: 'Abrir menu',
    menuClose: 'Fechar menu',
    whatsapp: 'Falar no WhatsApp',
    waFab: 'Falar no WhatsApp com a Corrêa Lima Advocacia',
    quickContact: 'Contato rápido',
    breadcrumb: 'Você está em',
    footerCta: 'Apresente a demanda e entenda o caminho jurídico possível',
    footerNav: 'Navegação do rodapé',
    footerNavTitle: 'Navegação',
    footerAreas: 'Áreas de atuação',
    footerContact: 'Contato',
    footerNational: 'Atendimento nacional e online',
    footerWorker: 'Atendimento trabalhista ao trabalhador: correalimaadv.com.br',
    rights: 'Todos os direitos reservados.',
    cookiePrefs: 'Preferências de cookies',
    disclaimer:
      'As informações deste site têm caráter exclusivamente informativo e não substituem a análise individual do caso por advogado.',
    cookie: {
      desc: 'Cookies de estatística (Google Analytics e Clarity) só com o seu consentimento.',
      policy: 'Política de Privacidade',
      prefs: 'Preferências',
      deny: 'Recusar',
      accept: 'Aceitar',
      prefsTitle: 'Preferências de cookies',
      essential: 'Essenciais',
      essentialDesc: 'Necessários para o funcionamento do site. Sempre ativos.',
      always: 'Sempre ativo',
      stats: 'Estatísticas',
      statsDesc: 'Google Analytics e Microsoft Clarity — medição de uso, anônima e agregada.',
      statsToggle: 'Ativar cookies de estatísticas',
      cancel: 'Cancelar',
      save: 'Salvar preferências',
    },
    waMessage: '',
  },
  en: {
    skip: 'Skip to main content',
    waAside: 'WhatsApp contact',
    homeHref: '/en/',
    logoHome: ' — home page in English',
    search: 'Search the site (in Portuguese)',
    cta: 'Contact the firm',
    ctaHref: '#contact',
    navMain: 'Main navigation',
    navMobile: 'Mobile navigation',
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
    whatsapp: 'Message us on WhatsApp',
    waFab: 'Message Corrêa Lima Advocacia on WhatsApp',
    quickContact: 'Quick contact',
    breadcrumb: 'You are here',
    footerCta: 'Tell us about your matter and understand the possible legal path in Brazil',
    footerNav: 'Footer navigation',
    footerNavTitle: 'Navigation',
    footerAreas: 'Practice areas',
    footerContact: 'Contact',
    footerNational: 'Service throughout Brazil and online',
    footerWorker: 'Employment matters for workers (in Portuguese): correalimaadv.com.br',
    rights: 'All rights reserved.',
    cookiePrefs: 'Cookie preferences',
    disclaimer:
      'The information on this website is for general information only and does not replace an individual analysis of your case by a lawyer.',
    cookie: {
      desc: 'Statistics cookies (Google Analytics and Clarity) are used only with your consent.',
      policy: 'Privacy Policy (in Portuguese)',
      prefs: 'Preferences',
      deny: 'Decline',
      accept: 'Accept',
      prefsTitle: 'Cookie preferences',
      essential: 'Essential',
      essentialDesc: 'Required for the website to work. Always on.',
      always: 'Always on',
      stats: 'Statistics',
      statsDesc: 'Google Analytics and Microsoft Clarity — anonymous, aggregated usage measurement.',
      statsToggle: 'Turn on statistics cookies',
      cancel: 'Cancel',
      save: 'Save preferences',
    },
    waMessage: 'Hello, I found the Corrêa Lima Advocacia website and would like to discuss a matter in Brazil.',
  },
  es: {
    skip: 'Saltar al contenido principal',
    waAside: 'Contacto por WhatsApp',
    homeHref: '/es/',
    logoHome: ' — página de inicio en español',
    search: 'Buscar en el sitio (en portugués)',
    cta: 'Contactar al despacho',
    ctaHref: '#contacto',
    navMain: 'Navegación principal',
    navMobile: 'Navegación móvil',
    menuOpen: 'Abrir menú',
    menuClose: 'Cerrar menú',
    whatsapp: 'Escribir por WhatsApp',
    waFab: 'Escribir a Corrêa Lima Advocacia por WhatsApp',
    quickContact: 'Contacto rápido',
    breadcrumb: 'Usted está aquí',
    footerCta: 'Cuéntenos su caso y conozca el camino jurídico posible en Brasil',
    footerNav: 'Navegación del pie de página',
    footerNavTitle: 'Navegación',
    footerAreas: 'Áreas de práctica',
    footerContact: 'Contacto',
    footerNational: 'Atención en todo Brasil y en línea',
    footerWorker: 'Asuntos laborales de trabajadores (en portugués): correalimaadv.com.br',
    rights: 'Todos los derechos reservados.',
    cookiePrefs: 'Preferencias de cookies',
    disclaimer:
      'La información de este sitio es solo informativa y no sustituye el análisis individual del caso por un abogado.',
    cookie: {
      desc: 'Las cookies de estadística (Google Analytics y Clarity) solo se usan con su consentimiento.',
      policy: 'Política de privacidad (en portugués)',
      prefs: 'Preferencias',
      deny: 'Rechazar',
      accept: 'Aceptar',
      prefsTitle: 'Preferencias de cookies',
      essential: 'Esenciales',
      essentialDesc: 'Necesarias para el funcionamiento del sitio. Siempre activas.',
      always: 'Siempre activas',
      stats: 'Estadísticas',
      statsDesc: 'Google Analytics y Microsoft Clarity — medición de uso anónima y agregada.',
      statsToggle: 'Activar cookies de estadísticas',
      cancel: 'Cancelar',
      save: 'Guardar preferencias',
    },
    waMessage: 'Hola, encontré el sitio de Corrêa Lima Advocacia y me gustaría consultar sobre un asunto en Brasil.',
  },
} as const;

export function ui(lang: Lang) {
  return strings[lang];
}

/* ------------------------------------------------------------------ */
/* Navegação por idioma                                                */
/* ------------------------------------------------------------------ */

const enAreas: UiArea[] = [
  { label: 'Customs seizure and detained imports', href: '/en/customs-seizure-brazil/', icon: 'package', short: 'Goods held by Brazilian Customs: red channel, forfeiture, deadlines and release.' },
  { label: 'Container demurrage and detention', href: '/en/container-demurrage-brazil/', icon: 'clock', short: 'Free time, daily rates and disputes over container charges.' },
  { label: 'Maritime, port and transport law', href: '/en/brazilian-maritime-and-port-law/', icon: 'route', short: 'Cargo damage and loss, terminal and storage charges, transport contracts.' },
  { label: 'Recognition of foreign judgments', href: '/en/recognition-of-foreign-judgments-brazil/', icon: 'globe', short: 'Foreign judgments, divorces and arbitral awards before the STJ.' },
  { label: 'Probate for heirs abroad', href: '/en/probate-in-brazil-heirs-abroad/', icon: 'file', short: 'Inheriting assets in Brazil while living abroad.' },
];

const esAreas: UiArea[] = [
  { label: 'Mercancía retenida en la aduana', href: '/es/mercancia-retenida-en-la-aduana-de-brasil/', icon: 'package', short: 'Retención por la Receita Federal: canal rojo, perdimiento, plazos y liberación.' },
  { label: 'Demurrage de contenedores', href: '/es/demurrage-de-contenedores-en-brasil/', icon: 'clock', short: 'Free time, tarifas diarias y disputas por cobros de contenedores.' },
  { label: 'Derecho marítimo y portuario', href: '/es/derecho-maritimo-y-portuario-en-brasil/', icon: 'route', short: 'Daños y pérdidas de carga, cobros de terminal y almacenaje, contratos de transporte.' },
  { label: 'Homologación de sentencias extranjeras', href: '/es/homologacion-de-sentencia-extranjera-en-brasil/', icon: 'globe', short: 'Sentencias, divorcios y laudos extranjeros ante el STJ.' },
  { label: 'Herencia con herederos en el exterior', href: '/es/herencia-en-brasil-herederos-en-el-exterior/', icon: 'file', short: 'Recibir bienes en Brasil viviendo en el exterior.' },
];

const navLocal = {
  en: {
    mainNav: [
      { label: 'Home', href: '/en/' },
      { label: 'The Firm (PT)', href: '/o-escritorio/', hreflang: PT },
    ],
    areasMenu: {
      label: 'Practice Areas',
      items: enAreas,
      viewAll: { label: 'All practice areas (in Portuguese)', href: '/areas-de-atuacao/', hreflang: PT },
    },
    conteudosMenu: {
      label: 'Resources (PT)',
      items: [
        { label: 'Articles (in Portuguese)', href: '/blog/', hreflang: PT },
        { label: 'Guides (in Portuguese)', href: '/guias/', hreflang: PT },
        { label: 'Calculators (in Portuguese)', href: '/ferramentas/', hreflang: PT },
        { label: 'Versão em português', href: '/', hreflang: PT },
        { label: 'Versión en español', href: '/es/', hreflang: 'es' },
      ],
    },
    contatoLink: { label: 'Contact', href: '#contact' },
    footerInstitucional: [
      { label: 'Home', href: '/en/' },
      { label: 'The Firm (in Portuguese)', href: '/o-escritorio/', hreflang: PT },
      { label: 'Practice areas (in Portuguese)', href: '/areas-de-atuacao/', hreflang: PT },
      { label: 'Articles (in Portuguese)', href: '/blog/', hreflang: PT },
      { label: 'Guides (in Portuguese)', href: '/guias/', hreflang: PT },
      { label: 'Calculators (in Portuguese)', href: '/ferramentas/', hreflang: PT },
      { label: 'Português', href: '/', hreflang: PT },
      { label: 'Español', href: '/es/', hreflang: 'es' },
    ],
    footerNucleos: enAreas as UiLink[],
    legalNav: [
      { label: 'Privacy Policy (PT)', href: '/politica-de-privacidade/', hreflang: PT },
      { label: 'Terms of Use (PT)', href: '/termos-de-uso/', hreflang: PT },
      { label: 'Data Protection / LGPD (PT)', href: '/lgpd/', hreflang: PT },
    ],
  },
  es: {
    mainNav: [
      { label: 'Inicio', href: '/es/' },
      { label: 'El despacho (PT)', href: '/o-escritorio/', hreflang: PT },
    ],
    areasMenu: {
      label: 'Áreas de práctica',
      items: esAreas,
      viewAll: { label: 'Todas las áreas (en portugués)', href: '/areas-de-atuacao/', hreflang: PT },
    },
    conteudosMenu: {
      label: 'Recursos (PT)',
      items: [
        { label: 'Artículos (en portugués)', href: '/blog/', hreflang: PT },
        { label: 'Guías (en portugués)', href: '/guias/', hreflang: PT },
        { label: 'Calculadoras (en portugués)', href: '/ferramentas/', hreflang: PT },
        { label: 'Versão em português', href: '/', hreflang: PT },
        { label: 'English version', href: '/en/', hreflang: 'en' },
      ],
    },
    contatoLink: { label: 'Contacto', href: '#contacto' },
    footerInstitucional: [
      { label: 'Inicio', href: '/es/' },
      { label: 'El despacho (en portugués)', href: '/o-escritorio/', hreflang: PT },
      { label: 'Áreas de práctica (en portugués)', href: '/areas-de-atuacao/', hreflang: PT },
      { label: 'Artículos (en portugués)', href: '/blog/', hreflang: PT },
      { label: 'Guías (en portugués)', href: '/guias/', hreflang: PT },
      { label: 'Calculadoras (en portugués)', href: '/ferramentas/', hreflang: PT },
      { label: 'Português', href: '/', hreflang: PT },
      { label: 'English', href: '/en/', hreflang: 'en' },
    ],
    footerNucleos: esAreas as UiLink[],
    legalNav: [
      { label: 'Política de privacidad (PT)', href: '/politica-de-privacidade/', hreflang: PT },
      { label: 'Términos de uso (PT)', href: '/termos-de-uso/', hreflang: PT },
      { label: 'Protección de datos / LGPD (PT)', href: '/lgpd/', hreflang: PT },
    ],
  },
};

export interface UiNav {
  mainNav: UiLink[];
  areasMenu: { label: string; items: UiArea[]; viewAll: UiLink };
  conteudosMenu: { label: string; items: UiLink[] };
  contatoLink: UiLink;
  footerInstitucional: UiLink[];
  footerNucleos: UiLink[];
  legalNav: UiLink[];
}

/** Navegação do idioma. Em português, exatamente a de navigation.ts. */
export function navFor(lang: Lang): UiNav {
  if (lang === 'pt') {
    return { mainNav, areasMenu, conteudosMenu, contatoLink, footerInstitucional, footerNucleos, legalNav };
  }
  return navLocal[lang];
}

/** Link wa.me do idioma: em português, o contextual de sempre; em en/es, mensagem no idioma com a referência da página. */
export function whatsappHrefFor(lang: Lang, pathname: string): string {
  if (lang === 'pt') return whatsappHrefForPath(pathname);
  const msg = `${strings[lang].waMessage} (ref.: ${pageRef(pathname)})`;
  return `https://wa.me/${site.contact.whatsapp.number}?text=${encodeURIComponent(msg)}`;
}
