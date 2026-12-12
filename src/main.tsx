import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { init } from './lib/store';
import { applyFonts } from './lib/fonts';
import './styles.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
void init().then(() => applyFonts());
void applyFonts(); // preset immediately; re-run after IndexedDB is ready for a custom font
