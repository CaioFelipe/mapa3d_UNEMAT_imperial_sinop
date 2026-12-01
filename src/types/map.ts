// Tipos base do sistema modular de mapa 3D da Unemat Sinop • Campus Imperial

export type LocationCategory =
  | 'alimentacao'
  | 'sala'
  | 'laboratorio'
  | 'administrativo'
  | 'auditorio'
  | 'banheiro'
  | 'esporte'
  | 'estacionamento'
  | 'apoio';

export type RoofMode = 'open' | 'translucent' | 'solid';

export interface Vector3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface MapLocation {
  id: string;
  name: string;
  shortName?: string;
  /** Código oficial da sala/bloco na planta (ex.: F7, E4, L, O6) */
  code?: string;
  category: LocationCategory;
  sectorId: string;
  wing: string;
  /** Agrupamento lógico exibido nos seletores de origem/destino */
  zoneLabel?: string;
  /** Mantém o pin visível mesmo com a câmera bem afastada no mapa completo */
  isMajorLandmark?: boolean;
  color: string;
  position: Vector3Tuple;
  size: {
    width: number;
    depth: number;
    height: number;
  };
  /** Ponto de entrada da sala/área para traçar a rota pelos caminhos */
  entrancePosition: Vector3Tuple;
  description: string;
  schedule?: string;
  highlights?: string[];
  /** Tipo visual especial para renderização de mobília/estrutura 3D */
  propType?:
    | 'canteen'
    | 'chill'
    | 'restroom'
    | 'support'
    | 'standard'
    | 'auditorium'
    | 'library'
    | 'lab'
    | 'admin'
    | 'parking'
    | 'field'
    | 'court'
    | 'classroom'
    | 'stairs';
}

export interface WalkwaySegment {
  id: string;
  sectorId: string;
  position: Vector3Tuple;
  size: {
    width: number;
    depth: number;
  };
  /** Define se o corredor possui cobertura (telhado estilo campus) */
  covered: boolean;
  /** Direção principal dos pilares ao longo do corredor */
  pillarAxis?: 'x' | 'z' | 'none';
  /** Estilo do piso: corredor interno claro ou caminho externo (verde escuro) */
  surface?: 'corridor' | 'outdoor';
  /** Rotação no eixo Y (radianos) para trechos diagonais */
  rotationY?: number;
}

export interface CampusGroundZone {
  id: string;
  kind: 'parking' | 'field' | 'court' | 'plaza' | 'road-median';
  position: Vector3Tuple;
  size: {
    width: number;
    depth: number;
  };
}

export interface RoofWing {
  id: string;
  sectorId: string;
  position: Vector3Tuple;
  size: {
    width: number;
    depth: number;
    elevation: number;
  };
  ridgeAxis: 'x' | 'z';
  rotationY?: number;
}

export interface TreeSpot {
  id: string;
  position: Vector3Tuple;
  scale: number;
}

export interface GrassPatch {
  id: string;
  position: Vector3Tuple;
  size: {
    width: number;
    depth: number;
  };
}

export interface CampusSector {
  id: string;
  name: string;
  subtitle: string;
  cameraTarget: Vector3Tuple;
  cameraPosition: Vector3Tuple;
}
