/**
 * @file ArtworkCard.tsx
 * @description Componente atómico para representar individualmente cada obra de arte.
 */

import React, { useState } from 'react';
import type { Artwork } from '@/types/artwork';
import './ArtworkCard.css';

interface ArtworkCardProps {
  artwork: Artwork;
  onSelect?: (artwork: Artwork) => void;
}

export const ArtworkCard: React.FC<ArtworkCardProps> = ({ artwork, onSelect }) => {
  const [imgError, setImgError] = useState(false);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!onSelect) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(artwork);
    }
  };

  return (
    <article
      className={`art-card ${onSelect ? 'art-card--interactive' : ''}`}
      onClick={onSelect ? () => onSelect(artwork) : undefined}
      onKeyDown={handleKeyDown}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-label={onSelect ? `Ver detalles de ${artwork.title}` : undefined}
    >
      <div className="art-card__media">
        {artwork.imageUrl && !imgError ? (
          <img
            src={artwork.imageUrl}
            alt={artwork.title}
            className="art-card__image"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="art-card__placeholder">
            <span>Sin imagen digitalizada</span>
          </div>
        )}
      </div>

      <div className="art-card__body">
        <h3 className="art-card__title" title={artwork.title}>
          {artwork.title}
        </h3>
        <p className="art-card__artist">{artwork.artist}</p>

        <div className="art-card__footer">
          <span className="art-card__date">{artwork.date}</span>
          {onSelect && <span className="art-card__cta">Ver ficha →</span>}
        </div>
      </div>
    </article>
  );
};