import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GamesApp } from './GamesApp.tsx';
import './games.css';

const contentElement = document.getElementById('content');
if (!contentElement) throw new Error('games/index.html is missing the #content element');

createRoot(contentElement).render(
  <StrictMode>
    <GamesApp />
  </StrictMode>,
);
