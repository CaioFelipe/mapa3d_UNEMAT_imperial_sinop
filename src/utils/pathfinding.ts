import { MAP_LOCATIONS } from '../data/campusData';
import { Vector3Tuple } from '../types/map';

// Nó do grafo de navegação pelos corredores internos e caminhos externos (verde escuro)
interface RawNavNode {
  id: string;
  position: Vector3Tuple;
}

interface NavNode extends RawNavNode {
  neighbors: string[];
}

const RAW_NODES: RawNavNode[] = [
  // ===== Núcleo Pátio Central =====
  { id: 'esq-norte', position: { x: -16.8, y: 0.14, z: -17.5 } },
  { id: 'esq-1', position: { x: -16.8, y: 0.14, z: -12.3 } },
  { id: 'esq-2', position: { x: -16.8, y: 0.14, z: -7.1 } },
  { id: 'esq-3', position: { x: -16.8, y: 0.14, z: -1.9 } },
  { id: 'esq-cruz', position: { x: -16.8, y: 0.14, z: 2.65 } },
  { id: 'esq-4', position: { x: -16.8, y: 0.14, z: 7.2 } },
  { id: 'esq-5', position: { x: -16.8, y: 0.14, z: 12.4 } },
  { id: 'esq-sul', position: { x: -16.8, y: 0.14, z: 17.6 } },

  { id: 'dir-norte', position: { x: 16.8, y: 0.14, z: -17.5 } },
  { id: 'dir-1', position: { x: 16.8, y: 0.14, z: -12.3 } },
  { id: 'dir-2', position: { x: 16.8, y: 0.14, z: -7.1 } },
  { id: 'dir-3', position: { x: 16.8, y: 0.14, z: -1.9 } },
  { id: 'dir-cruz', position: { x: 16.8, y: 0.14, z: 2.65 } },
  { id: 'dir-4', position: { x: 16.8, y: 0.14, z: 7.2 } },
  { id: 'dir-5', position: { x: 16.8, y: 0.14, z: 12.4 } },
  { id: 'dir-sul', position: { x: 16.8, y: 0.14, z: 17.6 } },

  { id: 'wc-fem', position: { x: -4.7, y: 0.14, z: -13.6 } },
  { id: 'chill-centro', position: { x: 0, y: 0.14, z: -13.6 } },
  { id: 'wc-masc', position: { x: 4.7, y: 0.14, z: -13.6 } },
  { id: 'chill-saida-leste', position: { x: 6.6, y: 0.14, z: -13.6 } },
  { id: 'chill-curva-norte', position: { x: 14.0, y: 0.14, z: -21.5 } },
  { id: 'centro-cantina', position: { x: 0, y: 0.14, z: -5.7 } },
  { id: 'cantina-frente', position: { x: 2.8, y: 0.14, z: -5.7 } },
  { id: 'centro-cruz', position: { x: 0, y: 0.14, z: 2.65 } },
  { id: 'cantina-lateral', position: { x: 7.8, y: 0.14, z: 2.65 } },
  { id: 'cantina-porta-sul', position: { x: 7.8, y: 0.14, z: 0.6 } },

  // ===== Corredor Ala E & Ala B =====
  { id: 'ef-norte', position: { x: -33.0, y: 0.14, z: -31.5 } },
  { id: 'mini-aud-interno', position: { x: -35.5, y: 0.14, z: -26.0 } },
  { id: 'ef-mini-aud', position: { x: -30.3, y: 0.14, z: -24.5 } },
  { id: 'ef-e7', position: { x: -30.3, y: 0.14, z: -17.5 } },
  { id: 'ef-e6', position: { x: -30.3, y: 0.14, z: -12.3 } },
  { id: 'ef-e5', position: { x: -30.3, y: 0.14, z: -7.1 } },
  { id: 'ef-e4', position: { x: -30.3, y: 0.14, z: -1.9 } },
  { id: 'ef-cruz', position: { x: -30.3, y: 0.14, z: 2.65 } },
  { id: 'ef-e3', position: { x: -30.3, y: 0.14, z: 7.2 } },
  { id: 'ef-e2', position: { x: -30.3, y: 0.14, z: 12.4 } },
  { id: 'ef-e1', position: { x: -30.3, y: 0.14, z: 17.6 } },
  { id: 'ef-bib', position: { x: -30.3, y: 0.14, z: 22.8 } },
  { id: 'ef-b5', position: { x: -30.3, y: 0.14, z: 32.5 } },
  { id: 'ef-b4', position: { x: -30.3, y: 0.14, z: 38.2 } },
  { id: 'ef-wc-b', position: { x: -30.3, y: 0.14, z: 43.0 } },
  { id: 'ef-sul', position: { x: -30.3, y: 0.14, z: 46.5 } },

  // ===== Corredor Ala i & Bloco C =====
  { id: 'hi-norte', position: { x: 30.3, y: 0.14, z: -31.5 } },
  { id: 'hi-215', position: { x: 30.3, y: 0.14, z: -21.5 } },
  { id: 'hi-i7', position: { x: 30.3, y: 0.14, z: -17.5 } },
  { id: 'hi-i6', position: { x: 30.3, y: 0.14, z: -12.3 } },
  { id: 'hi-i5', position: { x: 30.3, y: 0.14, z: -7.1 } },
  { id: 'hi-i4', position: { x: 30.3, y: 0.14, z: -1.9 } },
  { id: 'hi-cruz', position: { x: 30.3, y: 0.14, z: 2.65 } },
  { id: 'hi-i3', position: { x: 30.3, y: 0.14, z: 7.2 } },
  { id: 'hi-i2', position: { x: 30.3, y: 0.14, z: 12.4 } },
  { id: 'hi-i1', position: { x: 30.3, y: 0.14, z: 17.6 } },
  { id: 'hi-bib', position: { x: 30.3, y: 0.14, z: 22.8 } },
  { id: 'hi-saida-i', position: { x: 30.3, y: 0.14, z: 21.8 } },
  { id: 'hi-c9', position: { x: 30.3, y: 0.14, z: 25.4 } },
  { id: 'hi-c8', position: { x: 30.3, y: 0.14, z: 29.3 } },
  { id: 'hi-c7', position: { x: 30.3, y: 0.14, z: 33.2 } },
  { id: 'hi-c67', position: { x: 30.3, y: 0.14, z: 36.5 } },
  { id: 'hi-c6', position: { x: 30.3, y: 0.14, z: 39.8 } },
  { id: 'hi-c5', position: { x: 30.3, y: 0.14, z: 43.5 } },
  { id: 'hi-sul', position: { x: 30.3, y: 0.14, z: 46.5 } },

  // ===== Corredor Norte (Mini Auditório -> Banheiros -> Bloco L -> Leste) =====
  { id: 'norte-oeste', position: { x: -26.4, y: 0.14, z: -31.5 } },
  { id: 'norte-wc-ef-fem', position: { x: -18.5, y: 0.14, z: -31.5 } },
  { id: 'norte-f', position: { x: -16.8, y: 0.14, z: -31.5 } },
  { id: 'norte-wc-ef-masc', position: { x: -15.1, y: 0.14, z: -31.5 } },
  { id: 'norte-centro-1', position: { x: -8.65, y: 0.14, z: -31.5 } },
  { id: 'norte-docentes', position: { x: -1.65, y: 0.14, z: -31.5 } },
  { id: 'norte-centro-2', position: { x: 8.85, y: 0.14, z: -31.5 } },
  { id: 'norte-wc-l-fem', position: { x: 15.1, y: 0.14, z: -31.5 } },
  { id: 'norte-h', position: { x: 16.3, y: 0.14, z: -31.5 } },
  { id: 'norte-wc-l-masc', position: { x: 17.3, y: 0.14, z: -31.5 } },
  { id: 'norte-bloco-l-esq', position: { x: 20.7, y: 0.14, z: -31.5 } },
  { id: 'norte-bloco-l', position: { x: 27.5, y: 0.14, z: -31.5 } },
  { id: 'norte-bloco-l-dir', position: { x: 33.5, y: 0.14, z: -31.5 } },
  { id: 'norte-saida-leste', position: { x: 40.5, y: 0.14, z: -31.5 } },
  { id: 'chill-l', position: { x: 16.8, y: 0.14, z: -21.5 } },

  // ===== Corredor Sul / Biblioteca / Entrada / Escadaria =====
  { id: 'bib-f', position: { x: -16.8, y: 0.14, z: 22.8 } },
  { id: 'patio-sul-esq', position: { x: -4.4, y: 0.14, z: 22.8 } },
  { id: 'patio-sul-centro', position: { x: 0, y: 0.14, z: 22.8 } },
  { id: 'bib-centro', position: { x: 1.0, y: 0.14, z: 22.8 } },
  { id: 'patio-sul-dir', position: { x: 4.4, y: 0.14, z: 22.8 } },
  { id: 'bib-estudo-1', position: { x: 7.45, y: 0.14, z: 22.8 } },
  { id: 'bib-estudo-2', position: { x: 9.7, y: 0.14, z: 22.8 } },
  { id: 'bib-h', position: { x: 16.8, y: 0.14, z: 22.8 } },
  { id: 'bib-anexo', position: { x: 25.7, y: 0.14, z: 22.8 } },

  { id: 'ent-b3', position: { x: -34.5, y: 0.14, z: 46.5 } },
  { id: 'ent-b2', position: { x: -28.8, y: 0.14, z: 46.5 } },
  { id: 'ent-b1', position: { x: -23.1, y: 0.14, z: 46.5 } },
  { id: 'ent-oeste-apoio', position: { x: -14.5, y: 0.14, z: 46.5 } },
  { id: 'ent-wc-fem', position: { x: -7.2, y: 0.14, z: 46.5 } },
  { id: 'ent-centro', position: { x: 1.0, y: 0.14, z: 46.5 } },
  { id: 'ent-wc-masc', position: { x: 9.2, y: 0.14, z: 46.5 } },
  { id: 'ent-c1', position: { x: 14.0, y: 0.14, z: 46.5 } },
  { id: 'ent-c2', position: { x: 20.6, y: 0.14, z: 46.5 } },
  { id: 'ent-c3', position: { x: 27.2, y: 0.14, z: 46.5 } },
  { id: 'ent-c4', position: { x: 33.8, y: 0.14, z: 46.5 } },
  { id: 'escadaria-topo', position: { x: 1.0, y: 0.14, z: 54.0 } },

  // ===== Estacionamento & Área Leste =====
  { id: 'estac-cruz-norte', position: { x: 42.0, y: 0.14, z: -21.5 } },
  { id: 'estac-saida-i', position: { x: 42.0, y: 0.14, z: 21.8 } },
  { id: 'estac-saida-c7', position: { x: 43.0, y: 0.14, z: 36.5 } },
  { id: 'estac-entrada-sul', position: { x: 43.0, y: 0.14, z: 46.0 } },
  { id: 'guarita-ent', position: { x: 50.0, y: 0.14, z: 55.0 } },

  { id: 'estac-norte-ent', position: { x: 64.0, y: 0.14, z: -21.5 } },
  { id: 'n6-ent', position: { x: 106.5, y: 0.14, z: -21.5 } },
  { id: 'n-saida-sul', position: { x: 106.5, y: 0.14, z: -25.0 } },
  { id: 'n-hall-leste', position: { x: 106.5, y: 0.14, z: -28.6 } },
  { id: 'n-hall-centro', position: { x: 102.0, y: 0.14, z: -28.6 } },
  { id: 'n-hall-oeste', position: { x: 99.5, y: 0.14, z: -28.6 } },
  { id: 'n-ent-noroeste', position: { x: 94.5, y: 0.14, z: -31.8 } },
  { id: 'campo-norte-dir', position: { x: 114.5, y: 0.14, z: -21.5 } },
  { id: 'campo-ent', position: { x: 114.5, y: 0.14, z: -18.0 } },

  { id: 'o-ent', position: { x: 127.0, y: 0.14, z: -21.5 } },
  { id: 'o-top', position: { x: 132.5, y: 0.14, z: -25.2 } },
  { id: 'o-cruz', position: { x: 132.5, y: 0.14, z: -21.5 } },
  { id: 'o-wc-masc', position: { x: 132.5, y: 0.14, z: -19.1 } },
  { id: 'o-wc-fem', position: { x: 132.5, y: 0.14, z: -16.4 } },
  { id: 'o-56', position: { x: 132.5, y: 0.14, z: -12.4 } },
  { id: 'o-78', position: { x: 132.5, y: 0.14, z: -7.4 } },

  { id: 'estac-meio-moto', position: { x: 58.0, y: 0.14, z: 33.0 } },
  { id: 'moto-ent', position: { x: 59.5, y: 0.14, z: 33.0 } },
  { id: 'quadras-ent', position: { x: 114.5, y: 0.14, z: 34.0 } },

  { id: 'estac-sul-rp', position: { x: 58.0, y: 0.14, z: 56.0 } },
  { id: 'rp-r-esq', position: { x: 62.1, y: 0.14, z: 56.0 } },
  { id: 'rp-r-mid', position: { x: 68.2, y: 0.14, z: 56.0 } },
  { id: 'rp-r-67', position: { x: 77.5, y: 0.14, z: 56.0 } },
  { id: 'rp-c-esq', position: { x: 86.0, y: 0.14, z: 56.0 } },
  { id: 'rp-wc-fem', position: { x: 92.7, y: 0.14, z: 56.0 } },
  { id: 'rp-passagem-centro', position: { x: 96.0, y: 0.14, z: 56.0 } },
  { id: 'rp-passagem-norte', position: { x: 96.0, y: 0.14, z: 47.0 } },
  { id: 'rp-cruz-leste', position: { x: 114.5, y: 0.14, z: 47.0 } },
  { id: 'rp-wc-masc', position: { x: 99.3, y: 0.14, z: 56.0 } },
  { id: 'rp-c-dir', position: { x: 105.5, y: 0.14, z: 56.0 } },
  { id: 'rp-p12', position: { x: 112.4, y: 0.14, z: 56.0 } },
  { id: 'rp-p34', position: { x: 116.9, y: 0.14, z: 56.0 } },
  { id: 'rp-p-fim', position: { x: 118.5, y: 0.14, z: 56.0 } },
];

// Arestas bidirecionais representando todos os caminhos caminháveis
const UNDIRECTED_EDGES: [string, string][] = [
  // Pátio central
  ['esq-norte', 'esq-1'],
  ['esq-1', 'esq-2'],
  ['esq-2', 'esq-3'],
  ['esq-3', 'esq-cruz'],
  ['esq-cruz', 'esq-4'],
  ['esq-4', 'esq-5'],
  ['esq-5', 'esq-sul'],

  ['dir-norte', 'dir-1'],
  ['dir-1', 'dir-2'],
  ['dir-2', 'dir-3'],
  ['dir-3', 'dir-cruz'],
  ['dir-cruz', 'dir-4'],
  ['dir-4', 'dir-5'],
  ['dir-5', 'dir-sul'],

  ['wc-fem', 'chill-centro'],
  ['chill-centro', 'wc-masc'],
  ['chill-centro', 'centro-cantina'],
  ['centro-cantina', 'cantina-frente'],
  ['centro-cantina', 'centro-cruz'],
  ['esq-cruz', 'centro-cruz'],
  ['centro-cruz', 'cantina-lateral'],
  ['cantina-lateral', 'dir-cruz'],
  ['cantina-lateral', 'cantina-porta-sul'],

  // Ligações do pátio central com norte e sul
  ['esq-norte', 'norte-f'],
  ['dir-norte', 'chill-l'],
  ['chill-l', 'norte-h'],
  ['wc-masc', 'chill-saida-leste'],
  ['chill-saida-leste', 'chill-curva-norte'],
  ['chill-curva-norte', 'chill-l'],
  ['esq-sul', 'bib-f'],
  ['dir-sul', 'bib-h'],

  // Ala E & Ala B
  ['ef-norte', 'mini-aud-interno'],
  ['mini-aud-interno', 'ef-mini-aud'],
  ['ef-mini-aud', 'ef-e7'],
  ['ef-e7', 'ef-e6'],
  ['ef-e6', 'ef-e5'],
  ['ef-e5', 'ef-e4'],
  ['ef-e4', 'ef-cruz'],
  ['ef-cruz', 'ef-e3'],
  ['ef-e3', 'ef-e2'],
  ['ef-e2', 'ef-e1'],
  ['ef-e1', 'ef-bib'],
  ['ef-bib', 'ef-b5'],
  ['ef-b5', 'ef-b4'],
  ['ef-b4', 'ef-wc-b'],
  ['ef-wc-b', 'ef-sul'],
  ['ef-cruz', 'esq-cruz'],

  // Ala i & Bloco C
  ['hi-norte', 'hi-215'],
  ['hi-215', 'hi-i7'],
  ['chill-l', 'hi-215'],
  ['hi-215', 'estac-cruz-norte'],
  ['hi-i7', 'hi-i6'],
  ['hi-i6', 'hi-i5'],
  ['hi-i5', 'hi-i4'],
  ['hi-i4', 'hi-cruz'],
  ['hi-cruz', 'hi-i3'],
  ['hi-i3', 'hi-i2'],
  ['hi-i2', 'hi-i1'],
  ['hi-i1', 'hi-saida-i'],
  ['hi-saida-i', 'hi-bib'],
  ['hi-bib', 'hi-c9'],
  ['hi-c9', 'hi-c8'],
  ['hi-c8', 'hi-c7'],
  ['hi-c7', 'hi-c67'],
  ['hi-c67', 'hi-c6'],
  ['hi-c6', 'hi-c5'],
  ['hi-c5', 'hi-sul'],
  ['dir-cruz', 'hi-cruz'],

  // Corredor Norte completo
  ['ef-norte', 'norte-oeste'],
  ['norte-oeste', 'norte-wc-ef-fem'],
  ['norte-wc-ef-fem', 'norte-f'],
  ['norte-f', 'norte-wc-ef-masc'],
  ['norte-wc-ef-masc', 'norte-centro-1'],
  ['norte-centro-1', 'norte-docentes'],
  ['norte-docentes', 'norte-centro-2'],
  ['norte-centro-2', 'norte-wc-l-fem'],
  ['norte-wc-l-fem', 'norte-h'],
  ['norte-h', 'norte-wc-l-masc'],
  ['norte-wc-l-masc', 'norte-bloco-l-esq'],
  ['norte-bloco-l-esq', 'norte-bloco-l'],
  ['norte-bloco-l', 'hi-norte'],
  ['hi-norte', 'norte-bloco-l-dir'],
  ['norte-bloco-l-dir', 'norte-saida-leste'],
  ['norte-saida-leste', 'estac-cruz-norte'],

  // Corredor Sul Biblioteca e Corredor Entrada / Auditório
  ['ef-bib', 'bib-f'],
  ['bib-f', 'patio-sul-esq'],
  ['patio-sul-esq', 'patio-sul-centro'],
  ['patio-sul-centro', 'bib-centro'],
  ['bib-centro', 'patio-sul-dir'],
  ['patio-sul-dir', 'bib-estudo-1'],
  ['bib-estudo-1', 'bib-estudo-2'],
  ['bib-estudo-2', 'bib-h'],
  ['bib-h', 'bib-anexo'],
  ['bib-anexo', 'hi-bib'],

  ['ent-b3', 'ef-sul'],
  ['ef-sul', 'ent-b2'],
  ['ent-b2', 'ent-b1'],
  ['ent-b1', 'ent-oeste-apoio'],
  ['ent-oeste-apoio', 'ent-wc-fem'],
  ['ent-wc-fem', 'ent-centro'],
  ['ent-centro', 'ent-wc-masc'],
  ['ent-wc-masc', 'ent-c1'],
  ['ent-c1', 'ent-c2'],
  ['ent-c2', 'ent-c3'],
  ['ent-c3', 'hi-sul'],
  ['hi-sul', 'ent-c4'],
  ['ent-centro', 'escadaria-topo'],

  // Estacionamento e conexões leste
  ['hi-saida-i', 'estac-saida-i'],
  ['hi-c67', 'estac-saida-c7'],
  ['estac-cruz-norte', 'estac-saida-i'],
  ['estac-saida-i', 'estac-saida-c7'],
  ['estac-saida-c7', 'estac-entrada-sul'],
  ['estac-entrada-sul', 'guarita-ent'],

  // Caminho norte leste (Campo, Bloco N detalhado, Bloco O)
  ['estac-cruz-norte', 'estac-norte-ent'],
  ['estac-norte-ent', 'n6-ent'],
  ['n6-ent', 'n-saida-sul'],
  ['n-saida-sul', 'n-hall-leste'],
  ['n-hall-leste', 'n-hall-centro'],
  ['n-hall-centro', 'n-hall-oeste'],
  ['n-hall-oeste', 'n-ent-noroeste'],
  ['n6-ent', 'campo-norte-dir'],
  ['campo-norte-dir', 'campo-ent'],
  ['campo-norte-dir', 'o-ent'],
  ['o-ent', 'o-cruz'],
  ['o-top', 'o-cruz'],
  ['o-cruz', 'o-wc-masc'],
  ['o-wc-masc', 'o-wc-fem'],
  ['o-wc-fem', 'o-56'],
  ['o-56', 'o-78'],

  // Estacionamento de Moto, Quadras e Pavilhão R / Central / P (passagem entre banheiros)
  ['estac-saida-c7', 'estac-meio-moto'],
  ['estac-meio-moto', 'moto-ent'],
  ['estac-entrada-sul', 'estac-sul-rp'],
  ['estac-sul-rp', 'rp-r-esq'],
  ['rp-r-esq', 'rp-r-mid'],
  ['rp-r-mid', 'rp-r-67'],
  ['rp-r-67', 'rp-c-esq'],
  ['rp-c-esq', 'rp-wc-fem'],
  ['rp-wc-fem', 'rp-passagem-centro'],
  ['rp-passagem-centro', 'rp-wc-masc'],
  ['rp-wc-masc', 'rp-c-dir'],
  ['rp-c-dir', 'rp-p12'],
  ['rp-p12', 'rp-p34'],
  ['rp-p34', 'rp-p-fim'],

  // Passagem central que sobe entre os dois banheiros em direção às Quadras, Campo e Bloco N
  ['rp-passagem-centro', 'rp-passagem-norte'],
  ['rp-passagem-norte', 'rp-cruz-leste'],
  ['rp-cruz-leste', 'quadras-ent'],
  ['quadras-ent', 'campo-ent'],
];

const NAV_NODES: NavNode[] = RAW_NODES.map((n) => ({ ...n, neighbors: [] }));
const NODE_MAP = new Map<string, NavNode>(NAV_NODES.map((n) => [n.id, n]));

for (const [a, b] of UNDIRECTED_EDGES) {
  const nodeA = NODE_MAP.get(a);
  const nodeB = NODE_MAP.get(b);
  if (nodeA && nodeB) {
    if (!nodeA.neighbors.includes(b)) nodeA.neighbors.push(b);
    if (!nodeB.neighbors.includes(a)) nodeB.neighbors.push(a);
  }
}

function distanceXZ(a: Vector3Tuple, b: Vector3Tuple): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

// Encontra o nó de caminho mais próximo de um ponto qualquer no mapa
function findNearestNodeId(point: Vector3Tuple): string {
  let bestId = NAV_NODES[0].id;
  let bestDist = Infinity;
  for (const node of NAV_NODES) {
    const d = distanceXZ(point, node.position);
    if (d < bestDist) {
      bestDist = d;
      bestId = node.id;
    }
  }
  return bestId;
}

// Calcula a menor rota pelos caminhos do campus usando Dijkstra entre dois IDs de localização
export function computeRoutePoints(
  originLocationId: string,
  targetLocationId: string
): { points: Vector3Tuple[]; totalMeters: number } {
  const targetLoc = MAP_LOCATIONS.find((l) => l.id === targetLocationId);
  if (!targetLoc) {
    return { points: [], totalMeters: 0 };
  }

  // Origem padrão: ponto central do Pátio Central
  const originPoint: Vector3Tuple =
    originLocationId === 'centro-patio'
      ? { x: 0, y: 0.14, z: 2.65 }
      : MAP_LOCATIONS.find((l) => l.id === originLocationId)?.entrancePosition ?? {
          x: 0,
          y: 0.14,
          z: 2.65,
        };

  const startNodeId = findNearestNodeId(originPoint);
  const endNodeId = findNearestNodeId(targetLoc.entrancePosition);

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set<string>(NAV_NODES.map((n) => n.id));

  for (const node of NAV_NODES) {
    dist.set(node.id, Infinity);
    prev.set(node.id, null);
  }
  dist.set(startNodeId, 0);

  while (unvisited.size > 0) {
    let currentId: string | null = null;
    let minD = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < minD) {
        minD = d;
        currentId = id;
      }
    }

    if (!currentId || currentId === endNodeId || minD === Infinity) break;
    unvisited.delete(currentId);

    const currentNode = NODE_MAP.get(currentId);
    if (!currentNode) continue;

    for (const neighborId of currentNode.neighbors) {
      if (!unvisited.has(neighborId)) continue;
      const neighborNode = NODE_MAP.get(neighborId);
      if (!neighborNode) continue;
      const alt = minD + distanceXZ(currentNode.position, neighborNode.position);
      if (alt < (dist.get(neighborId) ?? Infinity)) {
        dist.set(neighborId, alt);
        prev.set(neighborId, currentId);
      }
    }
  }

  // Reconstrói a lista de vértices da rota
  const pathNodes: Vector3Tuple[] = [];
  let cursor: string | null = endNodeId;
  while (cursor) {
    const node = NODE_MAP.get(cursor);
    if (node) pathNodes.unshift({ ...node.position, y: 0.16 });
    cursor = prev.get(cursor) ?? null;
  }

  const fullPoints: Vector3Tuple[] = [
    { ...originPoint, y: 0.16 },
    ...pathNodes,
    { ...targetLoc.entrancePosition, y: 0.16 },
  ];

  // Remove pontos duplicados consecutivos muito próximos
  const cleaned: Vector3Tuple[] = [];
  for (const pt of fullPoints) {
    const last = cleaned[cleaned.length - 1];
    if (!last || distanceXZ(last, pt) > 0.25) {
      cleaned.push(pt);
    }
  }

  // Estima distância em metros (1 unidade 3D ≈ 1.4 metros na escala real)
  let rawDist = 0;
  for (let i = 1; i < cleaned.length; i++) {
    rawDist += distanceXZ(cleaned[i - 1], cleaned[i]);
  }

  return {
    points: cleaned,
    totalMeters: Math.round(rawDist * 1.4),
  };
}
