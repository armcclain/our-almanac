import { useState } from 'react';
import { getConfig, getState, init, refresh, setConfig, useStore } from '../lib/store';
import { GardenScene, TitleLadybug } from './GardenScene';

/*
 * First screen on a new device, before the gardener picker: connect to the
 * seed bank sheet so the gnome illustrations (and everything else) are synced
 * before anyone picks a gnome. "Connected" means a sync with this token
 * succeeded, not just that a token was typed.
 */
const SKIP = 'connectSkipped';
export const connectSkipped = () => { try { return localStorage.getItem(SKIP) === '1'; } catch { return false; } };
export const needsConnect = () => !getConfig().token && !connectSkipped();

export function Connect({ onDone }: { onDone: () => void }) {
  const cfg = getConfig();
  const bakedUrl = !!import.meta.env.VITE_API_URL;
  const [apiUrl, setApiUrl] = useState(cfg.apiUrl);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useStore(); // re-render on sync state

  const connect = async () => {
    if (!token.trim() || !apiUrl.trim()) return;
    setBusy(true); setErr('');
    const previous = getConfig();
    setConfig({ apiUrl, token });
    await refresh();
    const { error, lastSync } = getState();
    if (error || !lastSync) {
      // wrong token or URL: put back what was there so the app doesn't keep failing
      setConfig({ apiUrl: previous.apiUrl, token: previous.token });
      setErr(/unauth|token/i.test(error) ? 'That token wasn’t accepted. Check it and try again.' : `Couldn’t connect: ${error || 'no response'}`);
      setBusy(false);
      return;
    }
    void init();
    onDone();
  };

  const skip = () => { try { localStorage.setItem(SKIP, '1'); } catch { /* ignore */ } onDone(); };

  return (
    <div className="landing">
      <div className="landing-title connect">
        <TitleLadybug />
        <h1>Mt. Pleasant Seed Co.</h1>
        <p className="landing-q">Connect this device to the garden.</p>
        <form className="connect-form" onSubmit={(e) => { e.preventDefault(); void connect(); }}>
          {!bakedUrl && (
            <input aria-label="Apps Script web app URL" placeholder="Apps Script URL" value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} />
          )}
          <input type="password" aria-label="Sync token" placeholder="Sync token" autoComplete="current-password"
            value={token} onChange={(e) => setToken(e.target.value)} autoFocus />
          <button className="btn" type="submit" disabled={busy || !token.trim()}>{busy ? 'Connecting…' : 'Connect'}</button>
        </form>
        {err && <p className="connect-err" role="alert">{err}</p>}
        <button className="textlink connect-skip" onClick={skip}>Continue without syncing</button>
      </div>
      <GardenScene />
    </div>
  );
}
