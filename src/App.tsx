import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Compass,
  Hand,
  HelpCircle,
  Layers,
  List,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  RotateCw,
  Route,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { CampusMap3D, CampusMap3DHandle, TouchMode } from './components/CampusMap3D';
import { GuidedTutorial } from './components/GuidedTutorial';
import { QrGeneratorPage } from './components/QrGeneratorPage';
import {
  CAMPUS_INFO,
  CAMPUS_SECTORS,
  CATEGORY_LABELS,
  MAP_LOCATIONS,
} from './data/campusData';
import { MapLocation, RoofMode } from './types/map';
import { computeRoutePoints } from './utils/pathfinding';

const TUTORIAL_STORAGE_KEY = 'mapa3d_unemat_imperial_tutorial_v1';

// Ordem dos botões de filtro por categoria do campus
const FILTER_KEYS = [
  'todos',
  'sala',
  'banheiro',
  'laboratorio',
  'administrativo',
  'auditorio',
  'estacionamento',
  'esporte',
  'alimentacao',
  'apoio',
] as const;

const ROOF_MODE_SHORT_LABEL: Record<RoofMode, string> = {
  translucent: 'Teto 50%',
  open: 'Sem teto',
  solid: 'Teto 100%',
};

// Opções de filtro por bloco para facilitar a navegação na gaveta de locais
const BLOCK_FILTERS: { id: string; label: string; matches: (loc: MapLocation) => boolean }[] = [
  { id: 'todos', label: 'Todos os blocos', matches: () => true },
  {
    id: 'patio-central',
    label: 'Pátio Central',
    matches: (loc) => loc.zoneLabel === 'Pátio Central',
  },
  { id: 'bloco-f', label: 'Bloco F (Pátio Oeste)', matches: (loc) => loc.wing.startsWith('Sala F') },
  { id: 'bloco-h', label: 'Bloco H (Pátio Leste)', matches: (loc) => loc.wing.startsWith('Sala H') },
  { id: 'bloco-e', label: 'Bloco E', matches: (loc) => loc.wing.startsWith('Bloco E •') },
  {
    id: 'bloco-b',
    label: 'Bloco B',
    matches: (loc) =>
      loc.wing.startsWith('Bloco B •') ||
      loc.id === 'banheiro-ala-b' ||
      loc.id === 'salas-entrada-oeste',
  },
  { id: 'bloco-i', label: 'Bloco I', matches: (loc) => loc.wing.startsWith('Bloco I •') },
  { id: 'bloco-c', label: 'Bloco C', matches: (loc) => loc.wing.startsWith('Bloco C •') },
  {
    id: 'bloco-norte',
    label: 'Bloco Norte & Mini Auditório',
    matches: (loc) =>
      loc.wing.startsWith('Bloco Norte') || loc.wing.startsWith('Corredor Norte'),
  },
  {
    id: 'bloco-l',
    label: 'Bloco L (Administração)',
    matches: (loc) => loc.wing.startsWith('Bloco L •'),
  },
  { id: 'bloco-n', label: 'Bloco N', matches: (loc) => loc.wing.startsWith('Bloco N') },
  { id: 'bloco-o', label: 'Bloco O', matches: (loc) => loc.wing.startsWith('Bloco O') },
  { id: 'bloco-r', label: 'Bloco R (Laboratórios)', matches: (loc) => loc.wing.startsWith('Pavilhão R') },
  {
    id: 'bloco-central-rp',
    label: 'Bloco Central R/P',
    matches: (loc) => loc.wing.startsWith('Pavilhão Central R/P'),
  },
  { id: 'bloco-p', label: 'Bloco P', matches: (loc) => loc.wing.startsWith('Bloco P') },
  {
    id: 'auditorio-bib',
    label: 'Auditório, Biblioteca & Entrada',
    matches: (loc) => loc.zoneLabel === 'Auditório & Biblioteca',
  },
  {
    id: 'esportes-estac',
    label: 'Estacionamento & Esportes',
    matches: (loc) => loc.zoneLabel === 'Estacionamento & Esportes',
  },
];

// Hook auxiliar para permitir toque único ou segurar pressionado nos botões de câmera
function useHoldAction(callback: () => void, intervalMs = 80) {
  const timerRef = useRef<number | null>(null);
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    stop();
    callbackRef.current();
    timerRef.current = window.setInterval(() => {
      callbackRef.current();
    }, intervalMs);
  }, [intervalMs, stop]);

  useEffect(() => stop, [stop]);

  return {
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      start();
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
  };
}

// Agrupa locais por zona para facilitar a seleção nos dropdowns de rota
function groupLocationsByZone(locations: MapLocation[]): { label: string; items: MapLocation[] }[] {
  const map = new Map<string, MapLocation[]>();
  for (const loc of locations) {
    const groupName = loc.zoneLabel || 'Outros';
    const existing = map.get(groupName);
    if (existing) {
      existing.push(loc);
    } else {
      map.set(groupName, [loc]);
    }
  }
  return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
}

// Lê parâmetros iniciais da URL (?origem=salao-entrada) gerados por QR Codes espalhados pelo campus
function parseInitialUrlState(): {
  originId: string;
  selectedId: string | null;
  destinationId: string | null;
} {
  if (typeof window === 'undefined') {
    return { originId: 'centro-patio', selectedId: null, destinationId: null };
  }
  const params = new URLSearchParams(window.location.search);
  const rawOrigin = params.get('origem') || params.get('aqui') || params.get('local');
  const rawDest = params.get('destino');

  const isValidLoc = (id: string | null): id is string =>
    Boolean(id && (id === 'centro-patio' || MAP_LOCATIONS.some((l) => l.id === id)));

  const originId = isValidLoc(rawOrigin) ? rawOrigin : 'centro-patio';
  const destinationId =
    isValidLoc(rawDest) && rawDest !== originId && rawDest !== 'centro-patio' ? rawDest : null;
  const selectedId =
    originId !== 'centro-patio' && !destinationId ? originId : null;

  return { originId, selectedId, destinationId };
}

// Verifica se a URL atual é a rota exclusiva do gerador de QR Code (/qr)
function checkIsQrRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const normalized = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return normalized === '/qr' || normalized.endsWith('/qr');
}

export function App() {
  const mapRef = useRef<CampusMap3DHandle | null>(null);
  const initialUrlState = useMemo(() => parseInitialUrlState(), []);
  const [isQrRoute, setIsQrRoute] = useState<boolean>(() => checkIsQrRoute());

  const [activeSectorId] = useState<string>(CAMPUS_SECTORS[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [selectedBlock, setSelectedBlock] = useState<string>('todos');
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(
    initialUrlState.selectedId
  );
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);

  // Estado explícito de rota: Origem ("De") e Destino ("Para") separados da inspeção simples
  const [originLocationId, setOriginLocationId] = useState<string>(initialUrlState.originId);
  const [destinationLocationId, setDestinationLocationId] = useState<string | null>(
    initialUrlState.destinationId
  );
  const [isRoutePanelOpen, setIsRoutePanelOpen] = useState(false);

  // Mantém sincronia ao usar os botões Voltar/Avançar do navegador entre / e /qr
  useEffect(() => {
    const handlePopState = () => {
      setIsQrRoute(checkIsQrRoute());
      const parsed = parseInitialUrlState();
      setOriginLocationId(parsed.originId);
      setSelectedLocationId(parsed.selectedId);
      setDestinationLocationId(parsed.destinationId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const [roofMode, setRoofMode] = useState<RoofMode>('translucent');
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [touchMode, setTouchMode] = useState<TouchMode>('pan');
  const [cameraResetTrigger, setCameraResetTrigger] = useState(0);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Exibe o tutorial guiado automaticamente na primeira visita do usuário
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) !== '1';
    } catch {
      return false;
    }
  });

  const handleCloseTutorial = useCallback(() => {
    setIsTutorialOpen(false);
    try {
      window.localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
    } catch {
      // Ignora erro caso o navegador bloqueie localStorage
    }
  }, []);

  const handleOpenTutorial = useCallback(() => {
    setIsDrawerOpen(false);
    setIsRoutePanelOpen(false);
    setIsFiltersOpen(false);
    setIsTutorialOpen(true);
  }, []);

  // Filtra os locais do campus pelo texto digitado (incluindo código da sala) e categoria
  const sectorLocations = useMemo(
    () => MAP_LOCATIONS.filter((loc) => loc.sectorId === activeSectorId),
    [activeSectorId]
  );

  // Todos os locais do campus são visíveis no mapa e na lista
  const visibleLocations = sectorLocations;

  const groupedLocations = useMemo(
    () => groupLocationsByZone(visibleLocations),
    [visibleLocations]
  );

  const blockOptionsWithCount = useMemo(
    () =>
      BLOCK_FILTERS.map((opt) => ({
        ...opt,
        count:
          opt.id === 'todos'
            ? visibleLocations.length
            : visibleLocations.filter(opt.matches).length,
      })).filter((opt) => opt.id === 'todos' || opt.count > 0),
    [visibleLocations]
  );

  const availableFilterKeys = useMemo(() => {
    const presentCategories = new Set<string>(visibleLocations.map((loc) => loc.category));
    return FILTER_KEYS.filter((key) => key === 'todos' || presentCategories.has(key));
  }, [visibleLocations]);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const blockFilter = BLOCK_FILTERS.find((b) => b.id === selectedBlock);
    return visibleLocations.filter((loc) => {
      const matchesCategory =
        selectedCategory === 'todos' || loc.category === selectedCategory;
      const matchesBlock = !blockFilter || blockFilter.matches(loc);
      const matchesQuery =
        !q ||
        loc.name.toLowerCase().includes(q) ||
        (loc.code && loc.code.toLowerCase().includes(q)) ||
        loc.wing.toLowerCase().includes(q) ||
        loc.description.toLowerCase().includes(q);
      return matchesCategory && matchesBlock && matchesQuery;
    });
  }, [visibleLocations, searchQuery, selectedCategory, selectedBlock]);

  const filteredIds = useMemo(
    () => new Set(filteredLocations.map((l) => l.id)),
    [filteredLocations]
  );

  const hasActiveFilterOrSearch =
    selectedCategory !== 'todos' ||
    selectedBlock !== 'todos' ||
    searchQuery.trim().length > 0;

  const selectedLocation = useMemo(
    () => sectorLocations.find((l) => l.id === selectedLocationId) ?? null,
    [sectorLocations, selectedLocationId]
  );

  const originLabel = useMemo(() => {
    if (originLocationId === 'centro-patio') return 'Centro do Pátio';
    const loc = sectorLocations.find((l) => l.id === originLocationId);
    return loc?.shortName || loc?.name || 'Origem';
  }, [originLocationId, sectorLocations]);

  const destinationLabel = useMemo(() => {
    if (!destinationLocationId) return '';
    const loc = sectorLocations.find((l) => l.id === destinationLocationId);
    return loc?.shortName || loc?.name || 'Destino';
  }, [destinationLocationId, sectorLocations]);

  // Calcula a rota apenas quando há um destino definido e diferente da origem
  const routeResult = useMemo(() => {
    if (!destinationLocationId || destinationLocationId === originLocationId) {
      return { points: [], totalMeters: 0 };
    }
    return computeRoutePoints(originLocationId, destinationLocationId);
  }, [originLocationId, destinationLocationId]);

  const hasActiveRoute = Boolean(
    destinationLocationId &&
      destinationLocationId !== originLocationId &&
      routeResult.points.length >= 2
  );

  // Seleciona um espaço para inspeção rápida no mapa
  const handleSelectLocation = (id: string | null) => {
    setSelectedLocationId(id);
    setIsDetailsExpanded(false);
    if (id) {
      setIsDrawerOpen(false);
    }
  };

  // Inicia a rota até um destino específico e garante que o telhado não esconda o caminho
  const handleStartRouteTo = (targetId: string) => {
    if (targetId === originLocationId) {
      setDestinationLocationId(null);
      setIsRoutePanelOpen(true);
      setSelectedLocationId(null);
      return;
    }
    setDestinationLocationId(targetId);
    setSelectedLocationId(null);
    setIsDrawerOpen(false);
    setIsRoutePanelOpen(false);
    if (roofMode === 'solid') {
      setRoofMode('translucent');
    }
  };

  const handleSetOrigin = (id: string) => {
    setOriginLocationId(id);
    if (destinationLocationId === id) {
      setDestinationLocationId(null);
    }
    setSelectedLocationId(null);
  };

  // Sai da rota /qr para o mapa público (opcionalmente já focado no ponto escolhido)
  const handleNavigateFromQr = (originId?: string) => {
    const targetPath = originId ? `/?origem=${encodeURIComponent(originId)}` : '/';
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', targetPath);
    }
    setIsQrRoute(false);
    if (originId) {
      setOriginLocationId(originId);
      setSelectedLocationId(originId === 'centro-patio' ? null : originId);
      if (destinationLocationId === originId) {
        setDestinationLocationId(null);
      }
    }
    setIsDetailsExpanded(false);
    setIsDrawerOpen(false);
    setIsRoutePanelOpen(false);
  };

  const handleSwapRoute = () => {
    if (!destinationLocationId || originLocationId === 'centro-patio') return;
    const prevOrigin = originLocationId;
    setOriginLocationId(destinationLocationId);
    setDestinationLocationId(prevOrigin);
  };

  const handleClearRoute = () => {
    setDestinationLocationId(null);
    setIsRoutePanelOpen(false);
  };

  const handleCycleRoofMode = () => {
    setRoofMode((prev) =>
      prev === 'translucent' ? 'open' : prev === 'open' ? 'solid' : 'translucent'
    );
  };

  const handleResetView = () => {
    setSelectedLocationId(null);
    setCameraResetTrigger((n) => n + 1);
  };

  // Ações dos botões de movimentação na tela (suportam toque único ou segurar)
  const panUpHandlers = useHoldAction(() => mapRef.current?.panBy(0, 2.4));
  const panDownHandlers = useHoldAction(() => mapRef.current?.panBy(0, -2.4));
  const panLeftHandlers = useHoldAction(() => mapRef.current?.panBy(-2.4, 0));
  const panRightHandlers = useHoldAction(() => mapRef.current?.panBy(2.4, 0));
  const zoomInHandlers = useHoldAction(() => mapRef.current?.zoomBy(0.86), 110);
  const zoomOutHandlers = useHoldAction(() => mapRef.current?.zoomBy(1.16), 110);

  if (isQrRoute) {
    return (
      <QrGeneratorPage locations={sectorLocations} onNavigateToMap={handleNavigateFromQr} />
    );
  }

  return (
    <div className="app-shell">
      {/* Cena 3D principal em tela cheia */}
      <CampusMap3D
        ref={mapRef}
        locations={sectorLocations}
        filteredIds={filteredIds}
        hasActiveFilterOrSearch={hasActiveFilterOrSearch}
        selectedLocationId={selectedLocationId}
        originLocationId={originLocationId}
        destinationLocationId={destinationLocationId}
        routePoints={routeResult.points}
        roofMode={roofMode}
        viewMode={viewMode}
        touchMode={touchMode}
        cameraResetTrigger={cameraResetTrigger}
        onSelectLocation={handleSelectLocation}
      />

      {/* Topo minimalista: Título compacto + botões Rota e Locais + busca */}
      <header className="top-hud">
        <div className="brand-bar">
          <div className="brand-title-wrap">
            <h1 className="brand-title">{CAMPUS_INFO.title}</h1>
            <span className="brand-subtitle-inline">{CAMPUS_INFO.campus}</span>
          </div>

          <div className="top-actions">
            <button
              type="button"
              data-tour="route"
              className={`top-action-btn ${isRoutePanelOpen || hasActiveRoute ? 'is-active' : ''}`}
              onClick={() => {
                setIsRoutePanelOpen((v) => !v);
                setIsDrawerOpen(false);
              }}
              aria-label="Traçar rota"
            >
              <Route size={16} />
              <span>Rota</span>
              {hasActiveRoute && <span className="active-dot" />}
            </button>

            <button
              type="button"
              data-tour="locations"
              className={`top-action-btn ${isDrawerOpen ? 'is-active' : ''}`}
              onClick={() => {
                setIsDrawerOpen((v) => !v);
                setIsRoutePanelOpen(false);
              }}
              aria-label="Abrir lista de locais"
            >
              <List size={16} />
              <span>Locais ({filteredLocations.length})</span>
            </button>

            <button
              type="button"
              className="top-action-btn"
              onClick={handleOpenTutorial}
              aria-label="Abrir tutorial guiado"
              title="Ver tutorial do mapa"
            >
              <HelpCircle size={16} />
            </button>
          </div>
        </div>

        {/* Linha de busca compacta + botão para expandir filtros */}
        <div className="search-filter-row" data-tour="search">
          <div className="search-box">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar sala (E4, L, O6), lab, WC..."
              aria-label="Buscar local no mapa"
            />
            {searchQuery && (
              <button
                type="button"
                className="clear-search-btn"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <button
            type="button"
            className={`filter-toggle-btn ${
              isFiltersOpen || selectedCategory !== 'todos' ? 'is-active' : ''
            }`}
            onClick={() => setIsFiltersOpen((v) => !v)}
            aria-label="Filtrar por categoria"
          >
            <SlidersHorizontal size={15} />
            <span className="filter-toggle-label">
              {selectedCategory === 'todos' ? 'Filtros' : CATEGORY_LABELS[selectedCategory]}
            </span>
          </button>
        </div>

        {/* Chips de categoria (exibidos somente quando usuário abre filtros) */}
        {isFiltersOpen && (
          <div className="filter-chips" role="tablist" aria-label="Filtrar por categoria">
            {availableFilterKeys.map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selectedCategory === key}
                className={`filter-chip ${selectedCategory === key ? 'is-active' : ''}`}
                onClick={() => {
                  setSelectedCategory(key);
                  if (window.innerWidth < 768) {
                    setIsFiltersOpen(false);
                  }
                }}
              >
                {CATEGORY_LABELS[key]}
              </button>
            ))}
          </div>
        )}

        {/* Painel explícito de Rota (De -> Para) */}
        {isRoutePanelOpen && (
          <section className="route-panel" aria-label="Configurar rota">
            <div className="route-panel-header">
              <span className="route-panel-title">
                <Navigation size={14} /> Como chegar
              </span>
              <button
                type="button"
                className="icon-btn-sm"
                onClick={() => setIsRoutePanelOpen(false)}
                aria-label="Fechar painel de rota"
              >
                <X size={15} />
              </button>
            </div>

            <div className="route-fields">
              <div className="route-field">
                <span className="route-badge is-origin">De</span>
                <select
                  aria-label="Onde você está"
                  value={originLocationId}
                  onChange={(e) => {
                    const nextOrigin = e.target.value;
                    setOriginLocationId(nextOrigin);
                    if (destinationLocationId === nextOrigin) {
                      setDestinationLocationId(null);
                    }
                  }}
                >
                  <option value="centro-patio">Centro do Pátio</option>
                  {groupedLocations.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.items.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.code ? `[${loc.code}] ${loc.name}` : loc.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div className="route-field">
                <span className="route-badge is-dest">Para</span>
                <select
                  aria-label="Onde você quer ir"
                  value={destinationLocationId ?? ''}
                  onChange={(e) => {
                    const nextDest = e.target.value || null;
                    if (nextDest) {
                      handleStartRouteTo(nextDest);
                    } else {
                      setDestinationLocationId(null);
                    }
                  }}
                >
                  <option value="">Escolha o destino...</option>
                  {groupedLocations.map((group) => {
                    const items = group.items.filter((l) => l.id !== originLocationId);
                    if (items.length === 0) return null;
                    return (
                      <optgroup key={group.label} label={group.label}>
                        {items.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {loc.code ? `[${loc.code}] ${loc.name}` : loc.name}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>

                {destinationLocationId && originLocationId !== 'centro-patio' && (
                  <button
                    type="button"
                    className="swap-route-btn"
                    onClick={handleSwapRoute}
                    title="Inverter origem e destino"
                    aria-label="Inverter origem e destino"
                  >
                    <ArrowUpDown size={15} />
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Indicação rápida quando a origem veio de um QR Code ou foi marcada */}
        {originLocationId !== 'centro-patio' && !hasActiveRoute && !isRoutePanelOpen && (
          <div className="route-active-pill" role="status">
            <button
              type="button"
              className="route-active-info"
              onClick={() => setIsRoutePanelOpen(true)}
            >
              <MapPin size={14} className="route-active-icon" />
              <span className="route-active-text">
                Você está em: <strong>{originLabel}</strong>
              </span>
              <span className="route-meters">Escolher destino</span>
            </button>

            <button
              type="button"
              className="route-clear-btn"
              onClick={() => setOriginLocationId('centro-patio')}
              aria-label="Resetar minha posição"
              title="Voltar ao Centro do Pátio"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Resumo enxuto quando a rota está ativa no mapa */}
        {hasActiveRoute && !isRoutePanelOpen && (
          <div className="route-active-pill" role="status">
            <button
              type="button"
              className="route-active-info"
              onClick={() => setIsRoutePanelOpen(true)}
            >
              <Navigation size={14} className="route-active-icon" />
              <span className="route-active-text">
                <strong>{originLabel}</strong> → <strong>{destinationLabel}</strong>
              </span>
              <span className="route-meters">~{routeResult.totalMeters} m</span>
            </button>

            <button
              type="button"
              className="route-clear-btn"
              onClick={handleClearRoute}
              aria-label="Limpar rota"
              title="Limpar rota"
            >
              <X size={14} />
            </button>
          </div>
        )}
      </header>

      {/* Gaveta / Bottom Sheet com a lista de espaços */}
      <aside className={`locations-drawer ${isDrawerOpen ? 'is-open' : ''}`}>
        <div className="drawer-header">
          <div>
            <h2>Locais do Campus ({filteredLocations.length})</h2>
            <p>Toque para focar no mapa ou clique em Ir</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setIsDrawerOpen(false)}
            aria-label="Fechar lista"
          >
            <X size={18} />
          </button>
        </div>

        {/* Filtro por bloco dentro da lista de locais */}
        <div className="drawer-block-filter">
          <select
            aria-label="Filtrar locais por bloco"
            value={selectedBlock}
            onChange={(e) => setSelectedBlock(e.target.value)}
          >
            {blockOptionsWithCount.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label} ({opt.count})
              </option>
            ))}
          </select>

          {selectedBlock !== 'todos' && (
            <button
              type="button"
              className="drawer-filter-clear"
              onClick={() => setSelectedBlock('todos')}
              title="Mostrar todos os blocos"
            >
              Limpar
            </button>
          )}
        </div>

        <div className="locations-list">
          {filteredLocations.length === 0 ? (
            <div className="empty-state">
              {searchQuery.trim()
                ? `Nenhum local encontrado para “${searchQuery}”.`
                : 'Nenhum local encontrado neste bloco com os filtros atuais.'}
            </div>
          ) : (
            filteredLocations.map((loc) => (
              <div
                key={loc.id}
                className={`location-item-row ${
                  selectedLocationId === loc.id || destinationLocationId === loc.id
                    ? 'is-selected'
                    : ''
                }`}
              >
                <button
                  type="button"
                  className="location-item-main"
                  onClick={() => handleSelectLocation(loc.id)}
                >
                  <span
                    className="location-swatch"
                    style={{ backgroundColor: loc.color }}
                  />
                  <span className="location-meta">
                    <strong>
                      {loc.name}
                      {loc.code ? ` (${loc.code})` : ''}
                    </strong>
                    <small>{loc.wing}</small>
                  </span>
                </button>
                <button
                  type="button"
                  className="location-go-btn"
                  onClick={() => handleStartRouteTo(loc.id)}
                  title={`Traçar rota até ${loc.name}`}
                >
                  Ir
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Card compacto da sala selecionada (com detalhes expansíveis sob demanda) */}
      {selectedLocation && !isDrawerOpen && (
        <section className="detail-card" aria-live="polite">
          <div className="detail-card-header">
            <div className="detail-title-group">
              <span
                className="detail-color-pill"
                style={{ backgroundColor: selectedLocation.color }}
              />
              <div className="detail-title-text">
                <h2>
                  {selectedLocation.name}
                  {selectedLocation.code ? ` • ${selectedLocation.code}` : ''}
                </h2>
                <p className="detail-wing">
                  <MapPin size={12} /> {selectedLocation.wing}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="icon-btn-sm"
              onClick={() => setSelectedLocationId(null)}
              aria-label="Fechar"
            >
              <X size={16} />
            </button>
          </div>

          {isDetailsExpanded && (
            <div className="detail-expanded-body">
              <p className="detail-description">{selectedLocation.description}</p>
              {selectedLocation.highlights && selectedLocation.highlights.length > 0 && (
                <div className="detail-tags">
                  {selectedLocation.highlights.map((tag) => (
                    <span key={tag} className="detail-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="detail-quick-actions">
            <button
              type="button"
              className="btn-primary-route"
              onClick={() => handleStartRouteTo(selectedLocation.id)}
            >
              <Navigation size={15} />
              <span>
                {originLocationId === selectedLocation.id
                  ? 'Escolher destino'
                  : 'Ir até aqui'}
              </span>
            </button>

            <button
              type="button"
              className={`btn-secondary-origin ${
                originLocationId === selectedLocation.id ? 'is-current' : ''
              }`}
              onClick={() => handleSetOrigin(selectedLocation.id)}
            >
              <MapPin size={15} />
              <span>
                {originLocationId === selectedLocation.id ? 'Sua origem' : 'Estou aqui'}
              </span>
            </button>

            <button
              type="button"
              className="btn-expand-details"
              onClick={() => setIsDetailsExpanded((v) => !v)}
              aria-expanded={isDetailsExpanded}
              aria-label={isDetailsExpanded ? 'Ocultar detalhes' : 'Ver detalhes'}
            >
              {isDetailsExpanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
            </button>
          </div>
        </section>
      )}

      {/* Botões de movimentação e zoom para facilitar uso com uma mão */}
      {!isDrawerOpen && (
        <div
          data-tour="dpad"
          className={`camera-move-pad ${selectedLocation ? 'has-detail-above' : ''} ${
            selectedLocation && isDetailsExpanded ? 'has-expanded-detail' : ''
          }`}
          aria-label="Controles de movimentação da câmera"
        >
          <div className="dpad-grid">
            <span />
            <button
              type="button"
              className="pad-btn"
              aria-label="Mover mapa para cima"
              {...panUpHandlers}
            >
              <ArrowUp size={16} />
            </button>
            <span />

            <button
              type="button"
              className="pad-btn"
              aria-label="Mover mapa para esquerda"
              {...panLeftHandlers}
            >
              <ArrowLeft size={16} />
            </button>
            <button
              type="button"
              className="pad-btn is-center"
              onClick={handleResetView}
              aria-label="Centralizar mapa"
              title="Centralizar mapa"
            >
              <RotateCcw size={14} />
            </button>
            <button
              type="button"
              className="pad-btn"
              aria-label="Mover mapa para direita"
              {...panRightHandlers}
            >
              <ArrowRight size={16} />
            </button>

            <span />
            <button
              type="button"
              className="pad-btn"
              aria-label="Mover mapa para baixo"
              {...panDownHandlers}
            >
              <ArrowDown size={16} />
            </button>
            <span />
          </div>

          <div className="zoom-col">
            <button
              type="button"
              className="pad-btn"
              aria-label="Aproximar zoom"
              {...zoomInHandlers}
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              className="pad-btn"
              aria-label="Afastar zoom"
              {...zoomOutHandlers}
            >
              <Minus size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Barra inferior enxuta de modos da câmera */}
      <div className="floating-controls" data-tour="controls">
        <button
          type="button"
          className={`ctrl-btn ${touchMode === 'rotate' ? 'is-highlighted' : ''}`}
          onClick={() => setTouchMode((m) => (m === 'pan' ? 'rotate' : 'pan'))}
          title="Alternar gesto de 1 dedo entre Mover e Girar"
        >
          {touchMode === 'pan' ? <Hand size={16} /> : <RotateCw size={16} />}
          <span>{touchMode === 'pan' ? '1 dedo: Mover' : '1 dedo: Girar'}</span>
        </button>

        <button
          type="button"
          className="ctrl-btn"
          onClick={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
          title="Alternar entre vista 3D e planta de cima"
        >
          <Compass size={16} />
          <span>{viewMode === '3d' ? '2D' : '3D'}</span>
        </button>

        <button
          type="button"
          className="ctrl-btn"
          onClick={handleCycleRoofMode}
          title="Alternar visibilidade dos telhados"
        >
          <Layers size={16} />
          <span>{ROOF_MODE_SHORT_LABEL[roofMode]}</span>
        </button>
      </div>

      {/* Tutorial guiado exibido na primeira visita ou ao clicar no botão de ajuda */}
      <GuidedTutorial isOpen={isTutorialOpen} onClose={handleCloseTutorial} />
    </div>
  );
}

export default App;
