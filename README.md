# Mapa 3D Oficial — Unemat Sinop (Campus Imperial)

Mapa 3D interativo oficial da **Universidade do Estado de Mato Grosso (UNEMAT) — Campus Universitário de Sinop (Campus Imperial)**, desenvolvido em React, TypeScript e Three.js.

O sistema permite explorar todos os blocos, salas de aula, laboratórios, setores administrativos, auditórios, biblioteca, cantina, refeitório, banheiros, áreas esportivas e estacionamentos em 3D/2D, além de traçar rotas pelos corredores e gerar cartazes com QR Code para pontos do campus.

## Principais Recursos

- **Campus completo em 3D e 2D:**
  - Alternância suave entre **Vista 3D** e **Vista 2D** (planta superior).
  - Controle de **Telhados**: `Teto 50%` (translúcido), `Sem teto` (aberto) ou `Teto 100%` (sólido).
  - Controles otimizados para desktop (mouse/scroll) e dispositivos móveis (toque: mover/girar, pinça para zoom e D-Pad na tela).
- **Identificação visual por blocos:**
  - Cada bloco e setor do campus possui cor própria para facilitar a localização espacial.
  - Todas as salas exibem etiquetas 2D projetadas sobre o mapa com sistema automático anti-sobreposição para evitar poluição visual.
- **Busca, filtros e lista de locais:**
  - Busca por nome, código da sala (ex.: `F7`, `C1`, `L4`, `R1`), ala ou descrição.
  - Filtros por **Categoria** (Salas de Aula, Laboratórios, Administração, Auditórios, Banheiros, Cantina & Refeitório, Esportes, Estacionamento, Biblioteca & Apoio) e por **Bloco**.
- **Roteamento pelos corredores (Pathfinding):**
  - Escolha da origem e destino com cálculo de menor caminho via algoritmo de Dijkstra sobre o grafo de corredores e caminhos externos.
  - Exibição da distância estimada em metros e animação de fluxo ao longo da rota.
- **Gerador de QR Code (`/qr`):**
  - Rota dedicada `/qr` para gerar QR Codes e cartazes PNG prontos para impressão com marcação automática de origem (`?origem=<id>`).

## Como Executar Localmente

Pré-requisitos: **Node.js 18+** e **npm**.

```bash
# Instalar dependências
npm install

# Iniciar servidor de desenvolvimento
npm run dev

# Gerar build de produção (TypeScript + Vite)
npm run build

# Visualizar build de produção localmente
npm run preview
```

## Deploy com Docker / Nginx

O projeto já inclui `Dockerfile`, `docker-compose.yml` e `nginx.conf` configurados para servir a aplicação SPA (incluindo a rota `/qr`).

```bash
docker compose up -d --build
```

## Documentação Técnica para Manutenção

Para entender a arquitetura completa, o sistema de coordenadas 3D, a paleta de cores, como adicionar/editar salas, ajustar o grafo de rotas ou modificar o comportamento das etiquetas, consulte:

- **[DOCUMENTACAO.md](./DOCUMENTACAO.md)** — Guia técnico completo para desenvolvedores e agentes de IA.
