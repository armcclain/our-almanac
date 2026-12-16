import { useEffect, useState } from 'react';
import { useStore } from './lib/store';
import { Catalog } from './components/Catalog';
import { PacketDetail } from './components/PacketDetail';
import { HarvestTracker } from './components/HarvestTracker';
import { SettingsView } from './components/SettingsView';
import { GardenLog } from './components/GardenLog';
import { Landing } from './components/Landing';
import { Connect, needsConnect } from './components/Connect';
import { GnomeAvatar } from './components/GnomeAvatar';
import { GardenScene } from './components/GardenScene';
import { setGardener, useGardener } from './lib/gardeners';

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
  const me = useGardener();
  const [connecting, setConnecting] = useState(needsConnect);
  const section = view === 'harvest' ? 'harvest' : view === 'settings' ? 'settings' : view === 'log' ? 'log' : 'packets';
  const status = mode === 'demo' ? 'demo · local only'
    : error ? error : syncing ? 'syncing…' : pending ? `${pending} to upload` : 'synced';

  if (connecting) return <Connect onDone={() => setConnecting(false)} />;
  if (!me) return <Landing />;

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar-inner">
          <a href="#/" className="brand" aria-label="Mt. Pleasant Seed Co. home">
            <span className="wordmark">Mt. Pleasant Seed Co.<small>Abby &amp; Kyle’s garden</small></span>
          </a>
          <nav className="nav">
            <a href="#/" className={section === 'packets' ? 'on' : ''}>Packets</a>
            <a href="#/log" className={section === 'log' ? 'on' : ''}>Garden Log</a>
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
          : view === 'log' ? <GardenLog />
          : view === 'settings' ? <SettingsView />
          : <Catalog />}
      </main>
      <div className="garden-floor">
        <GardenScene>
          {/* today's gardener, standing in the grass as large as the painting allows */}
          <div className="floor-gnome" title={`Gardening as ${me.name}`}><GnomeAvatar who={me.id} size={200} /></div>
        </GardenScene>
      </div>
      <div className="soil">
      <footer className="footer">
        <span className="footer-me">
          Gardening as {me.name}
          <button className="textlink" onClick={() => setGardener('')}>Switch gardener</button>
        </span>
        <span className={`sync ${error ? 'err' : ''}`}>{status}</span>
      </footer>
      </div>
    </div>
  );
}
