/**
 * @file App.tsx
 * @description Componente raíz de Art Discovery: coordina la barra de navegación y la vista activa.
 */

import { useState } from 'react';
import { Navbar, type ViewMode } from '@/components/Navbar';
import { MapView } from '@/views/MapView';
import { CatalogView } from '@/views/CatalogView';
import './App.css';

export default function App() {
  const [activeView, setActiveView] = useState<ViewMode>('map');

  return (
    <>
      <Navbar activeView={activeView} onSelectView={setActiveView} />

      <main className="app-container">{activeView === 'map' ? <MapView /> : <CatalogView />}</main>
    </>
  );
}
