/**
 * @file Pagination.tsx
 * @description Barra de paginación reutilizable entre el catálogo y el panel de origen del mapa.
 * @module components/Pagination
 */

import './Pagination.css';

interface PaginationProps {
  page: number;
  totalPages: number;
  disabled?: boolean;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({ page, totalPages, disabled = false, onPageChange }: PaginationProps) {
  return (
    <nav className="pagination" aria-label="Navegación de páginas">
      <button
        type="button"
        className="pagination__button"
        disabled={page <= 1 || disabled}
        onClick={() => onPageChange(Math.max(page - 1, 1))}
      >
        ← Anterior
      </button>

      <span className="pagination__current">
        Página {page} de {totalPages.toLocaleString('es-ES')}
      </span>

      <button
        type="button"
        className="pagination__button"
        disabled={page >= totalPages || disabled}
        onClick={() => onPageChange(Math.min(page + 1, totalPages))}
      >
        Siguiente →
      </button>
    </nav>
  );
}
