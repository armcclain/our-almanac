import { useEffect, useState } from 'react';
import { useStore } from './lib/store';
import { Catalog } from './components/Catalog';
import { PacketDetail } from './components/PacketDetail';
import { HarvestTracker } from './components/HarvestTracker';
import { SettingsView } from './components/SettingsView';

/** Hash routes keep the app working at any GitHub Pages sub-path with no server rewrites. */
function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '').split('/');
  const [r, setR] = useState(read);
  useEffect(() => {
    const on = () => { setR(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}

export function App() {
  const [view, id, tab] = useRoute();
  const { mode, syncing, pending, error } = useStore();
  const section = view === 'harvest' ? 'harvest' : view === 'settings' ? 'settings' : 'packets';
  const status = mode === 'demo' ? 'demo · local only'
    : error ? error : syncing ? 'syncing…' : pending ? `${pending} to upload` : 'synced';

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a href="#/" className="wordmark">Gardener’s Almanac<small>Abby &amp; Kyle’s garden</small></a>
          <span className={`sync ${error ? 'err' : ''}`}>{status}</span>
          <nav className="nav">
            <a href="#/" className={section === 'packets' ? 'on' : ''}>Packets</a>
            <a href="#/harvest" className={section === 'harvest' ? 'on' : ''}>Harvest</a>
            <a href="#/settings" className={section === 'settings' ? 'on' : ''}>Settings</a>
          </nav>
        </div>
      </header>
      <main className="shell">
        {mode === 'demo' && view !== 'settings' && (
          <div className="banner"><b>Demo mode.</b> Packet data is a snapshot of the seed bank sheet; logs save on this device only until the Apps Script URL is connected in Settings.</div>
        )}
        {view === 'packet' && id ? <PacketDetail key={`${id}/${tab ?? ""}`} id={id} tab={tab} />
          : view === 'harvest' ? <HarvestTracker />
          : view === 'settings' ? <SettingsView />
          : <Catalog />}
      </main>
    </>
  );
}
