/**
 * @file ArtworkDetailModal.tsx
 * @description Modal de ficha detallada de una obra de arte con consulta bajo demanda a la API.
 * @module components/ArtworkDetailModal
 */

import { useEffect, useState } from 'react';
import type { Artwork, ArtworkDetail } from '@/types/artwork';
import { fetchArtworkDetail } from '@/services/artService';
import './ArtworkDetailModal.css';

interface ArtworkDetailModalProps {
  artwork: Artwork;
  onClose: () => void;
}

interface DetailState {
  artworkId: string | number;
  detail?: ArtworkDetail;
  error?: string;
}

export function ArtworkDetailModal({ artwork, onClose }: ArtworkDetailModalProps) {
  const [state, setState] = useState<DetailState | null>(null);
  const [imgError, setImgError] = useState(false);

  const loading = state?.artworkId !== artwork.id;
  const detail = !loading ? state?.detail : undefined;
  const error = !loading ? state?.error : undefined;

  useEffect(() => {
    const controller = new AbortController();

    fetchArtworkDetail(artwork.id, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ artworkId: artwork.id, detail: data });
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            artworkId: artwork.id,
            error: err instanceof Error ? err.message : 'Error al cargar la ficha',
          });
        }
      });

    return () => controller.abort();
  }, [artwork.id]);

  // Cierre con tecla Escape y bloqueo de scroll del fondo
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const title = detail?.title ?? artwork.title;
  const artist = detail?.artistDisplay ?? detail?.artist ?? artwork.artist;
  const date = detail?.date ?? artwork.date;
  const medium = detail?.medium ?? artwork.medium;
  const origin = detail?.origin ?? artwork.origin;
  const imageUrl = detail?.imageUrl ?? artwork.imageUrl;
  const museumUrl = detail?.museumUrl ?? `https://www.artic.edu/artworks/${artwork.id}`;

  const metadataRows: { label: string; value?: string | null }[] = [
    { label: 'Fecha', value: date },
    { label: 'Origen', value: origin },
    { label: 'Técnica / Material', value: medium },
    { label: 'Dimensiones', value: detail?.dimensions },
    { label: 'Clasificación', value: detail?.classification },
    { label: 'Estilo', value: detail?.style },
    { label: 'Departamento', value: detail?.department },
    {
      label: 'Ubicación en museo',
      value: detail
        ? detail.galleryTitle
          ? `Sala ${detail.galleryTitle}`
          : 'No expuesta actualmente'
        : undefined,
    },
    { label: 'Nº de inventario', value: detail?.referenceNumber },
    { label: 'Colección / Crédito', value: detail?.creditLine },
  ];

  return (
    <div
      className="art-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="art-modal-title"
    >
      <div className="art-modal">
        <button
          type="button"
          className="art-modal__close"
          onClick={onClose}
          aria-label="Cerrar ficha de obra"
        >
          ✕
        </button>

        <div className="art-modal__layout">
          <div className="art-modal__media">
            {imageUrl && !imgError ? (
              <img
                src={imageUrl}
                alt={title}
                className="art-modal__image"
                onError={() => setImgError(true)}
              />
            ) : (
              <div className="art-modal__placeholder">Sin imagen digitalizada</div>
            )}
          </div>

          <div className="art-modal__content">
            <div className="art-modal__badges">
              {detail?.classification && (
                <span className="art-modal__badge">{detail.classification}</span>
              )}
              {detail?.isPublicDomain && (
                <span className="art-modal__badge art-modal__badge--accent">Dominio público</span>
              )}
            </div>

            <h2 id="art-modal-title" className="art-modal__title">
              {title}
            </h2>
            <p className="art-modal__artist">{artist}</p>

            {loading && (
              <p className="art-modal__status">Cargando información completa del museo…</p>
            )}
            {error && <p className="art-modal__error">{error}</p>}

            {detail?.description && <p className="art-modal__description">{detail.description}</p>}

            <dl className="art-modal__meta">
              {metadataRows
                .filter((row) => Boolean(row.value))
                .map((row) => (
                  <div key={row.label} className="art-modal__meta-row">
                    <dt className="art-modal__meta-label">{row.label}</dt>
                    <dd className="art-modal__meta-value">{row.value}</dd>
                  </div>
                ))}
            </dl>

            <div className="art-modal__actions">
              <a
                href={museumUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="art-modal__external-link"
              >
                Ver en Art Institute of Chicago ↗
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}