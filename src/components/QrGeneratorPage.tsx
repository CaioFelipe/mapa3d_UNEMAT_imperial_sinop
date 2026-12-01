import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  QrCode,
  Search,
} from 'lucide-react';
import { MapLocation } from '../types/map';

interface QrGeneratorPageProps {
  locations: MapLocation[];
  onNavigateToMap: (originId?: string) => void;
}

const DEFAULT_BASE_URL = 'https://mapa3d.unemat-sinop.edu.br/';

// Agrupa locais por zona para facilitar a seleção no dropdown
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

// Página dedicada (/qr) exclusivamente para gerar QR Codes e cartazes de cada local do campus
export function QrGeneratorPage({ locations, onNavigateToMap }: QrGeneratorPageProps) {
  const initialDefaultBase = useMemo(() => {
    if (typeof window === 'undefined') return DEFAULT_BASE_URL;
    const isLocal = /^localhost$|^127\.0\.0\.1$/i.test(window.location.hostname);
    return isLocal ? DEFAULT_BASE_URL : `${window.location.origin}/`;
  }, []);

  const initialSelected = useMemo(() => {
    if (typeof window === 'undefined') return 'salao-entrada';
    const params = new URLSearchParams(window.location.search);
    const paramId = params.get('local') || params.get('origem') || params.get('aqui');
    if (
      paramId &&
      (paramId === 'centro-patio' || locations.some((loc) => loc.id === paramId))
    ) {
      return paramId;
    }
    return 'salao-entrada';
  }, [locations]);

  const [filterText, setFilterText] = useState('');
  const [selectedId, setSelectedId] = useState<string>(initialSelected);
  const [baseUrl, setBaseUrl] = useState<string>(initialDefaultBase);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const filteredLocations = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        (loc.code && loc.code.toLowerCase().includes(q)) ||
        loc.wing.toLowerCase().includes(q) ||
        loc.id.toLowerCase().includes(q)
    );
  }, [locations, filterText]);

  const groupedLocations = useMemo(
    () => groupLocationsByZone(filteredLocations),
    [filteredLocations]
  );

  // Caso o filtro deixe de incluir o ID selecionado, seleciona o primeiro resultado visível
  useEffect(() => {
    if (
      filterText.trim() &&
      filteredLocations.length > 0 &&
      !filteredLocations.some((l) => l.id === selectedId)
    ) {
      setSelectedId(filteredLocations[0].id);
    }
  }, [filterText, filteredLocations, selectedId]);

  const targetUrl = useMemo(() => {
    const cleanBase = (baseUrl.trim() || DEFAULT_BASE_URL).split('?')[0].split('#')[0];
    const normalizedBase = cleanBase.endsWith('/') ? cleanBase : `${cleanBase}/`;
    return `${normalizedBase}?origem=${encodeURIComponent(selectedId)}`;
  }, [baseUrl, selectedId]);

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === selectedId) ?? null,
    [locations, selectedId]
  );

  const locationTitle = useMemo(() => {
    if (selectedId === 'centro-patio') return 'Centro do Pátio';
    if (!selectedLocation) return selectedId;
    return selectedLocation.code
      ? `${selectedLocation.name} (${selectedLocation.code})`
      : selectedLocation.name;
  }, [selectedId, selectedLocation]);

  const locationSubtitle =
    selectedId === 'centro-patio'
      ? 'Unemat Sinop • Campus Imperial'
      : selectedLocation?.wing || 'Unemat Sinop • Campus Imperial';

  // Gera o QR Code em alta resolução sempre que o endereço mudar
  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(targetUrl, {
      width: 560,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [targetUrl]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copie o link do QR Code:', targetUrl);
    }
  };

  const handleDownloadQrOnly = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `qrcode-${selectedId}.png`;
    link.click();
  };

  // Monta e baixa um cartaz PNG completo pronto para impressão e fixação no local
  const handleDownloadPoster = async () => {
    if (!qrDataUrl) return;
    const canvas = document.createElement('canvas');
    const width = 900;
    const height = 1180;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, 250);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 26px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('UNEMAT SINOP • MAPA INTERATIVO 3D', width / 2, 74);

    ctx.fillStyle = '#0284c7';
    const badgeW = 300;
    const badgeH = 44;
    ctx.beginPath();
    ctx.roundRect((width - badgeW) / 2, 102, badgeW, badgeH, 22);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px Inter, system-ui, sans-serif';
    ctx.fillText('VOCÊ ESTÁ AQUI', width / 2, 131);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 36px Inter, system-ui, sans-serif';
    ctx.fillText(locationTitle.slice(0, 38), width / 2, 198);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 21px Inter, system-ui, sans-serif';
    ctx.fillText(locationSubtitle.slice(0, 56), width / 2, 232);

    const qrImg = new Image();
    qrImg.src = qrDataUrl;
    await new Promise<void>((resolve) => {
      qrImg.onload = () => resolve();
      qrImg.onerror = () => resolve();
    });

    const cardSize = 620;
    const cardX = (width - cardSize) / 2;
    const cardY = 300;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardSize, cardSize, 28);
    ctx.stroke();

    ctx.drawImage(qrImg, cardX + 24, cardY + 24, cardSize - 48, cardSize - 48);

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 30px Inter, system-ui, sans-serif';
    ctx.fillText('Aponte a câmera do celular para o QR Code', width / 2, 995);

    ctx.fillStyle = '#475569';
    ctx.font = '500 22px Inter, system-ui, sans-serif';
    ctx.fillText(
      'O mapa abrirá mostrando este ponto e traçará sua rota até qualquer sala.',
      width / 2,
      1038
    );

    ctx.fillStyle = '#64748b';
    ctx.font = '500 17px monospace';
    ctx.fillText(targetUrl.slice(0, 68), width / 2, 1118);

    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `cartaz-qr-${selectedId}.png`;
    link.click();
  };

  return (
    <div className="qr-page">
      <div className="qr-page-container">
        <header className="qr-page-header">
          <div className="qr-modal-title-wrap">
            <span className="qr-modal-badge">
              <QrCode size={20} />
            </span>
            <div>
              <h1>Gerador de QR Code • Mapa Unemat</h1>
              <p>Escolha o local onde o cartaz será fixado para abrir o mapa já marcando a origem.</p>
            </div>
          </div>

          <button
            type="button"
            className="qr-back-btn"
            onClick={() => onNavigateToMap()}
          >
            <ArrowLeft size={15} />
            <span>Abrir Mapa Público</span>
          </button>
        </header>

        <main className="qr-page-grid">
          <section className="qr-config-card">
            <label className="qr-field">
              <span>Buscar local rapidamente</span>
              <div className="qr-search-wrap">
                <Search size={15} className="qr-search-icon" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Ex.: Salão Entrada, Auditório, C1, L4, Guarita..."
                />
              </div>
            </label>

            <label className="qr-field">
              <span>Local de origem (Você está aqui)</span>
              <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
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
            </label>

            <label className="qr-field">
              <span>Endereço base do mapa</span>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder={DEFAULT_BASE_URL}
                />
            </label>

            <div className="qr-info-box">
              <strong>Como funciona:</strong>
              <p>
                Cada QR Code abre <code>?origem={selectedId}</code>, centraliza automaticamente a
                câmera em <strong>{locationTitle}</strong> e destaca a etiqueta{' '}
                <strong>VOCÊ</strong> para o visitante escolher para onde quer ir.
              </p>
            </div>
          </section>

          <section className="qr-output-card">
            <div className="qr-preview-card">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR Code para ${locationTitle}`} className="qr-image" />
              ) : (
                <div className="qr-placeholder">Gerando QR Code...</div>
              )}

              <div className="qr-preview-meta">
                <span className="qr-here-pill">
                  <MapPin size={12} /> Você está aqui: {locationTitle}
                </span>
                <small className="qr-subtitle-meta">{locationSubtitle}</small>
                <code className="qr-url-code">{targetUrl}</code>
              </div>
            </div>

            <div className="qr-actions-grid">
              <button type="button" className="qr-btn-primary" onClick={handleDownloadPoster}>
                <Download size={16} />
                <span>Baixar Cartaz PNG (Pronto p/ Imprimir)</span>
              </button>

              <button type="button" className="qr-btn-secondary" onClick={handleDownloadQrOnly}>
                <Download size={15} />
                <span>Baixar só o QR (PNG)</span>
              </button>

              <button type="button" className="qr-btn-secondary" onClick={handleCopyLink}>
                {copied ? <Check size={15} /> : <Copy size={15} />}
                <span>{copied ? 'Link copiado!' : 'Copiar link'}</span>
              </button>

              <button
                type="button"
                className="qr-btn-secondary qr-btn-full"
                onClick={() => onNavigateToMap(selectedId)}
              >
                <ExternalLink size={15} />
                <span>Testar abertura no mapa agora</span>
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
