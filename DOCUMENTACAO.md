# Documentação Técnica — Mapa 3D Unemat Sinop (Campus Imperial)

Este documento descreve a arquitetura, as convenções, o sistema de coordenadas e os fluxos principais do **Mapa 3D da Unemat Sinop — Campus Imperial**, para que qualquer pessoa desenvolvedora ou agente de IA possa dar manutenção, adicionar novas salas/blocos ou evoluir o projeto com segurança.

---

## 1. Stack Tecnológica

| Tecnologia | Versão | Papel no projeto |
| :--- | :--- | :--- |
| **React** | `^19.1.0` | Interface 2D (barra de busca, filtros, gaveta de locais, painel de rotas, etiquetas) |
| **TypeScript** | `~5.8.3` | Tipagem estática de locais, corredores, telhados e grafo de navegação |
| **Three.js** | `^0.176.0` | Motor WebGL 3D, câmera perspectiva, iluminação, sombras e geometrias do campus |
| **OrbitControls** | (`three/examples/jsm`) | Controle de órbita, pan e zoom para mouse e toque |
| **Vite** | `^6.3.5` | Bundler e servidor de desenvolvimento |
| **Lucide React** | `^0.511.0` | Ícones vetoriais da interface |
| **qrcode** | `^1.5.4` | Geração de QR Codes e cartazes PNG na rota `/qr` |

---

## 2. Estrutura de Pastas e Arquivos

```text
mapa3d_UNEMAT_imperial_sinop/
├── index.html                      # Título, meta tags e ponto de montagem (#root)
├── package.json                    # Scripts (dev, build, preview) e dependências
├── vite.config.ts                  # Configuração do Vite
├── Dockerfile / docker-compose.yml # Empacotamento e execução em container Nginx
├── nginx.conf                      # Fallback SPA para suportar rotas como /qr
├── public/
│   └── _redirects                  # Regra de fallback SPA para hospedagens estáticas
├── README.md                       # Visão geral e comandos rápidos
├── DOCUMENTACAO.md                 # Esta documentação técnica
└── src/
    ├── main.tsx                    # Ponto de entrada React
    ├── index.css                   # Estilos globais, HUD, etiquetas 2D, gavetas e página /qr
    ├── App.tsx                     # Estado global da UI, filtros, busca, seleção e rota
    ├── types/
    │   └── map.ts                  # Interfaces e tipos do mapa (MapLocation, WalkwaySegment, etc.)
    ├── data/
    │   └── campusData.ts           # Fonte única de verdade: salas, blocos, cores, corredores, telhados e árvores
    ├── utils/
    │   └── pathfinding.ts          # Grafo de navegação e algoritmo de Dijkstra (computeRoutePoints)
    └── components/
        ├── CampusMap3D.tsx         # Cena Three.js, geometrias, luzes, câmera, rota 3D e projeção de etiquetas
        ├── GuidedTutorial.tsx      # Tour interativo de primeiro acesso
        └── QrGeneratorPage.tsx     # Página dedicada /qr para gerar QR Codes e cartazes PNG
```

---

## 3. Sistema de Coordenadas 3D

O mapa utiliza o sistema padrão do Three.js onde **1 unidade ≈ 1 metro** no plano horizontal:

- **Eixo X (`x`)**: Oeste (`-X`) para Leste (`+X`).
  - Ex.: Bloco E e Bloco B ficam na extrema esquerda (`x ≈ -34.5`); Pátio Central vai de `-21` (Bloco F) a `+21` (Bloco H); Blocos N, O, R e P se estendem para o Leste (`+X`).
- **Eixo Y (`y`)**: Altura vertical (chão em `y = 0`).
- **Eixo Z (`z`)**: Norte (`-Z`) para Sul (`+Z`).
  - Ex.: Bloco Norte / Bloco L ficam ao norte (`z ≈ -35` a `-27`); Pátio Central vai de `z = -17.5` a `z = +19.3`; Auditório Principal, Biblioteca e Estacionamento ficam ao sul (`z > +22`).

> **Dica importante:** Ao adicionar uma sala em `MAP_LOCATIONS`, verifique sempre `position` (centro do bloco) e `entrancePosition` (ponto no corredor em frente à porta da sala). O algoritmo de rotas usa `entrancePosition` para conectar a sala ao nó mais próximo do grafo.

---

## 4. Paleta de Cores por Bloco (`COLORS`)

As cores ficam centralizadas na constante `COLORS` em `src/data/campusData.ts` e são aplicadas diretamente na propriedade `color` de cada `MapLocation`:

- **Bloco F (Pátio Oeste):** Azul Royal (`#3b82f6`)
- **Bloco H (Pátio Leste):** Azul Céu (`#0ea5e9`)
- **Bloco E (Ala Externa Oeste):** Azul Cobalto (`#1d4ed8`)
- **Bloco B (Ala Sul Oeste):** Azul Petróleo (`#0369a1`)
- **Bloco I (Ala Externa Leste):** Ciano (`#06b6d4`)
- **Bloco C (Ala Sul Leste):** Verde-azulado / Teal (`#14b8a6`)
- **Bloco Norte:** Verde Menta (`#10b981`)
- **Bloco L (Administração):** Verde Esmeralda (`#22c55e`)
- **Bloco N:** Verde Lima (`#84cc16`)
- **Bloco O:** Verde Oliva (`#65a30d`)
- **Bloco P:** Âmbar (`#d97706`)
- **Pavilhão R (Laboratórios):** Marrom Terracota (`#9a3412`)
- **Pavilhão Central R/P:** Laranja Terracota (`#c2410c`)
- **Auditório Principal:** Laranja Queimado (`#ea580c`)
- **Mini Auditório:** Laranja (`#f97316`)
- **Biblioteca:** Azul Profundo (`#0284c7`)
- **Cantina / Refeitório:** Vermelho (`#dc2626`) / Laranja Suave (`#fb923c`)
- **Área de Convivência:** Teal Profundo (`#0d9488`)
- **Banheiros:** Amarelo Ouro (`#eab308`)
- **Esportes:** Verde Campo (`#16a34a`)
- **Estacionamento & Guarita:** Cinza Ardósia Escuro (`#475569`)

---

## 5. Como Adicionar, Editar ou Remover Salas e Blocos

### 5.1. Editar ou adicionar uma sala (`src/data/campusData.ts`)

Adicione ou altere um objeto no array `MAP_LOCATIONS` seguindo a interface `MapLocation` (`src/types/map.ts`):

```ts
{
  id: 'sala-exemplo',              // ID único (usado em rotas e ?origem=...)
  name: 'Sala Exemplo',            // Nome completo exibido nos detalhes e listas
  shortName: 'EX1',                // Texto curto exibido na etiqueta 2D sobre o mapa
  code: 'EX1',                     // Código oficial (opcional, ajuda na busca)
  category: 'sala',                // Categoria para filtro (ver LocationCategory em map.ts)
  sectorId: 'cantina-refeitorio',  // ID do setor (atualmente único: 'cantina-refeitorio')
  wing: 'Bloco E • Bloco Superior',// Subtítulo de localização
  zoneLabel: 'Bloco E & Bloco B',  // Grupo usado nos seletores de origem/destino
  isMajorLandmark: false,          // true = etiqueta aparece mesmo no zoom máximo afastado
  color: COLORS.salaE,             // Cor do bloco 3D e do marcador
  position: { x: -34.5, y: 0, z: -1.9 },
  size: { width: 5.4, depth: 4.7, height: 3.1 },
  entrancePosition: { x: -30.3, y: 0, z: -1.9 },
  description: 'Descrição da sala...',
  highlights: ['Bloco E'],
  propType: 'classroom',           // Mobília interna 3D (classroom, lab, admin, restroom, etc.)
}
```

### 5.2. Corredores, Telhados e Áreas Externas

Ainda em `src/data/campusData.ts`:
- **`WALKWAY_SEGMENTS`**: Define pisos de corredores internos (`surface: 'corridor'`) ou caminhos externos (`surface: 'outdoor'`), com opção de cobertura e pilares (`covered: true/false`, `pillarAxis: 'x' | 'z' | 'none'`).
- **`ROOF_WINGS`**: Define os telhados de duas águas dos pavilhões (controlados pelo botão de telhado na UI).
- **`CAMPUS_GROUND_ZONES`**: Pátios, quadras, campo e área de estacionamento.
- **`GRASS_PATCHES` e `TREE_SPOTS`**: Canteiros internos e árvores decorativas.

### 5.3. Filtros por Bloco (`src/App.tsx`)

Se criar um bloco completamente novo, adicione uma entrada correspondente em `BLOCK_FILTERS` em `src/App.tsx` para que ele apareça no filtro por bloco da gaveta "Locais".

---

## 6. Sistema de Etiquetas 2D e Controle de Poluição Visual

Em `src/components/CampusMap3D.tsx` (dentro do loop `animate`), cada `MapLocation` é projetado de 3D para coordenadas 2D de tela:

1. **Zoom muito afastado (`camDist > 98`)**: Sem busca/filtro ativo, apenas locais com `isMajorLandmark: true` (além da origem, destino e sala selecionada) são candidatos à exibição, evitando um aglomerado ilegível na visão aérea total.
2. **Zoom médio/próximo (`camDist <= 98`) ou com filtro/busca**: Todas as salas entram na lista de candidatos.
3. **Priorização (`priority`)**:
   - `3`: Sala selecionada, origem ou destino da rota (sempre visíveis).
   - `2`: Marcos principais ou itens compatíveis com o filtro/busca atual.
   - `1`: Itens esmaecidos pelo filtro atual.
4. **Anti-sobreposição (`placedBoxes`)**: As etiquetas são ordenadas por prioridade decrescente e cada nova etiqueta só é exibida se sua caixa estimada (`estW × estH` com margem de respiro) não colidir com nenhuma etiqueta já posicionada.

> **Boa prática:** Sempre defina `shortName` curto (ex.: `F7`, `L4`, `WC Fem.`) para salas próximas, garantindo que mais etiquetas caibam na tela simultaneamente sem colisão.

---

## 7. Sistema de Rotas (`src/utils/pathfinding.ts`)

O roteamento funciona com um grafo não-direcionado ponderado pela distância Euclidiana:

- **`RAW_NODES`**: Pontos navegáveis (`id` e `position` no chão `y = 0.14`) ao longo dos corredores e calçadas.
- **`EDGES`**: Pares `[nodeIdA, nodeIdB]` que indicam trechos caminháveis entre nós.
- **`computeRoutePoints(originLocationId, targetLocationId)`**:
  1. Obtém `entrancePosition` da origem (ou `{ x: 0, y: 0.14, z: 2.65 }` se `originLocationId === 'centro-patio'`) e do destino.
  2. Encontra os nós mais próximos no grafo (`findNearestNodeId`).
  3. Executa **Dijkstra** para achar o menor caminho.
  4. Retorna os pontos da polilinha (incluindo entrada de origem e entrada de destino) e a distância total estimada em metros.

> **Importante:** Se adicionar uma sala em uma área nova que ainda não tem corredor no grafo, adicione os nós em `RAW_NODES` e conecte-os em `EDGES` para evitar que a rota corte por cima de paredes.

---

## 8. QR Codes e Parâmetros de URL

- **Parâmetros suportados na URL do mapa:**
  - `?origem=<id>` (ou `?aqui=<id>`, `?local=<id>`): define o ponto de partida (`VOCÊ`) e centraliza a câmera nele.
  - `?destino=<id>`: já inicia o mapa traçando a rota da origem até o destino.
- **Página `/qr` (`src/components/QrGeneratorPage.tsx`)**:
  - Permite selecionar qualquer local do campus, ajustar a URL base e baixar apenas o QR Code ou um cartaz PNG completo pronto para impressão (`900×1180`).
