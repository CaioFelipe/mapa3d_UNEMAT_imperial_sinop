import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';

export interface TutorialStep {
  id: string;
  title: string;
  description: string;
  /** Valor do atributo data-tour do elemento destacado (null = card centralizado) */
  target: string | null;
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    title: 'Bem-vindo ao Mapa 3D!',
    description:
      'Explore os blocos, salas de aula, laboratórios e serviços da Unemat Sinop (Campus Imperial). Preparamos um tour rápido para você se localizar com facilidade.',
    target: null,
  },
  {
    id: 'dpad',
    title: 'Navegue pelo mapa',
    description:
      'Arraste com o dedo ou mouse para mover o mapa, faça pinça (ou use o scroll) para dar zoom, ou utilize estes botões.',
    target: 'dpad',
  },
  {
    id: 'search',
    title: 'Busque salas e blocos',
    description:
      'Procure pelo nome ou código da sala (ex.: F7, C1, L4) e use "Filtros" para destacar salas de aula, laboratórios, banheiros ou estacionamento.',
    target: 'search',
  },
  {
    id: 'route',
    title: 'Trace sua rota',
    description:
      'Toque em "Rota" para escolher sua origem e destino. O mapa desenha o caminho completo pelos corredores até o local.',
    target: 'route',
  },
  {
    id: 'locations',
    title: 'Lista de locais do campus',
    description:
      'Abra "Locais" para ver todas as salas, blocos, auditórios e serviços do campus, ou toque direto em qualquer etiqueta no mapa.',
    target: 'locations',
  },
  {
    id: 'controls',
    title: 'Modos de câmera e telhado',
    description:
      'Alterne o gesto de 1 dedo (Mover/Girar), mude entre visão 3D e 2D ou oculte os telhados para ver dentro das salas.',
    target: 'controls',
  },
];

interface GuidedTutorialProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function GuidedTutorial({ isOpen, onClose }: GuidedTutorialProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  });

  const currentStep = TUTORIAL_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;

  // Reinicia no primeiro passo sempre que o tutorial é aberto
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  // Mede o elemento alvo na tela para posicionar o destaque e o card
  useEffect(() => {
    if (!isOpen) return;

    const updateMeasure = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });

      if (!currentStep.target) {
        setSpotlightRect(null);
        return;
      }

      const el = document.querySelector(`[data-tour="${currentStep.target}"]`);
      if (!el) {
        setSpotlightRect(null);
        return;
      }

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        setSpotlightRect(null);
        return;
      }

      const pad = 8;
      setSpotlightRect({
        top: Math.max(4, rect.top - pad),
        left: Math.max(4, rect.left - pad),
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      });
    };

    updateMeasure();
    window.addEventListener('resize', updateMeasure);
    return () => window.removeEventListener('resize', updateMeasure);
  }, [isOpen, currentStep.target]);

  // Atalhos de teclado (Esc fecha, setas navegam)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (isLast) {
          onClose();
        } else {
          setStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1));
        }
      } else if (e.key === 'ArrowLeft') {
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLast, onClose]);

  if (!isOpen) return null;

  // Calcula posição do card evitando sair da viewport em telas pequenas ou grandes
  const cardWidth = Math.min(350, viewport.width - 24);
  const estimatedCardHeight = 200;
  let cardStyle: React.CSSProperties;

  if (!spotlightRect) {
    cardStyle = {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: cardWidth,
    };
  } else {
    const spaceBelow = viewport.height - (spotlightRect.top + spotlightRect.height);
    const placeBelow = spaceBelow >= estimatedCardHeight + 16 || spotlightRect.top < estimatedCardHeight + 16;

    const rawTop = placeBelow
      ? spotlightRect.top + spotlightRect.height + 14
      : spotlightRect.top - estimatedCardHeight - 14;
    const clampedTop = Math.max(12, Math.min(viewport.height - estimatedCardHeight - 12, rawTop));

    const targetCenterX = spotlightRect.left + spotlightRect.width / 2;
    const rawLeft = targetCenterX - cardWidth / 2;
    const clampedLeft = Math.max(12, Math.min(viewport.width - cardWidth - 12, rawLeft));

    cardStyle = {
      top: clampedTop,
      left: clampedLeft,
      width: cardWidth,
    };
  }

  return (
    <div className="tutorial-overlay" role="dialog" aria-modal="true" aria-label="Tutorial guiado">
      {/* Fundo escuro com recorte luminoso quando há elemento alvo */}
      {spotlightRect ? (
        <div
          className="tutorial-spotlight"
          style={{
            top: spotlightRect.top,
            left: spotlightRect.left,
            width: spotlightRect.width,
            height: spotlightRect.height,
          }}
        />
      ) : (
        <div className="tutorial-backdrop" />
      )}

      {/* Card flutuante do passo atual */}
      <div className="tutorial-card" style={cardStyle}>
        <div className="tutorial-card-header">
          <span className="tutorial-badge">
            <Sparkles size={13} />
            Guia rápido • {stepIndex + 1}/{TUTORIAL_STEPS.length}
          </span>
          <button
            type="button"
            className="tutorial-close-btn"
            onClick={onClose}
            aria-label="Fechar tutorial"
            title="Fechar tutorial"
          >
            <X size={15} />
          </button>
        </div>

        <h3 className="tutorial-title">{currentStep.title}</h3>
        <p className="tutorial-desc">{currentStep.description}</p>

        <div className="tutorial-dots" aria-hidden="true">
          {TUTORIAL_STEPS.map((step, idx) => (
            <span
              key={step.id}
              className={`tutorial-dot ${idx === stepIndex ? 'is-active' : ''}`}
            />
          ))}
        </div>

        <div className="tutorial-actions">
          <button type="button" className="tutorial-skip-btn" onClick={onClose}>
            Pular
          </button>

          <div className="tutorial-nav-btns">
            {!isFirst && (
              <button
                type="button"
                className="tutorial-prev-btn"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft size={15} />
                Voltar
              </button>
            )}
            <button
              type="button"
              className="tutorial-next-btn"
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  setStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1));
                }
              }}
            >
              <span>{isLast ? 'Começar!' : 'Próximo'}</span>
              {!isLast && <ChevronRight size={15} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
