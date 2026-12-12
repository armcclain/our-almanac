import { useEffect, useState } from 'react';
import { GNOMES } from '../lib/gardeners';
import { GnomeAvatar } from './GnomeAvatar';
import { prepareCover } from '../lib/images';
import { PRESETS, customFontName, getFontPrefs, removeCustomFont, setCustomTarget, setPreset, uploadCustomFont, type Target } from '../lib/fonts';
import { clearAvatar, flush, getConfig, init, mutate, refresh, setAvatar, setConfig, useStore } from '../lib/store';

export function SettingsView() {
  const { snap, avatars, mode, pending, error, lastSync, syncing } = useStore();
  const cfg = getConfig();
  const [apiUrl, setApiUrl] = useState(cfg.apiUrl);
  const [token, setToken] = useState(cfg.token);
  const [lf, setLf] = useState(snap.settings.last_frost);
  const [ff, setFf] = useState(snap.settings.first_frost);
  const md = /^\d{2}-\d{2}$/;
  const [preset, setPresetState] = useState(getFontPrefs().preset);
  const [target, setTarget] = useState<Target>((getFontPrefs().customTarget || 'display') as Target);
  const [custom, setCustom] = useState<string | null>(null);
  const [fontErr, setFontErr] = useState('');
  useEffect(() => { void customFontName().then(setCustom); }, []);

  return (
    <div style={{ maxWidth: 640 }}>
      <div className="catalog-head"><h1>Settings</h1></div>

      <div className="panel">
        <div className="panel-head"><h2>Frost dates</h2><span className="muted">shared with everyone (saved to the sheet)</span></div>
        <div className="form" style={{ background: 'transparent', padding: 0 }}>
          <label>Average last spring frost<input value={lf} onChange={(e) => setLf(e.target.value)} placeholder="04-10" /></label>
          <label>Average first fall frost<input value={ff} onChange={(e) => setFf(e.target.value)} placeholder="11-08" /></label>
          <div className="actions">
            <button className="btn" disabled={!md.test(lf) || !md.test(ff)} onClick={() => {
              void mutate({ action: 'set_setting', key: 'last_frost', value: lf });
              void mutate({ action: 'set_setting', key: 'first_frost', value: ff });
            }}>Save frost dates</button>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Typeface</h2><span className="muted">this device only</span></div>
        <div className="form" style={{ background: 'transparent', padding: 0 }}>
          <label className="full">Font pairing
            <select value={preset} onChange={(e) => { setPresetState(e.target.value); void setPreset(e.target.value); }}>
              {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </label>
          <div className="full font-sample">
            <div className="fs-display">Early Scarlet Globe Radish</div>
            <div className="fs-body">Sow 1/2″ deep, 2″ apart. Ready in about 25 days.</div>
          </div>
          <label className="full">Custom font (.woff2, .woff, .ttf, .otf)
            <span className="row">
              <span className="btn ghost small file-btn">{custom ? 'Replace font file' : 'Upload font file'}
                <input type="file" accept=".woff2,.woff,.ttf,.otf,font/*" onChange={async (e) => {
                  const f = e.target.files?.[0]; e.target.value = '';
                  if (!f) return;
                  try { setFontErr(''); await uploadCustomFont(f, target); setCustom(f.name); }
                  catch { setFontErr('That file could not be read as a font.'); }
                }} />
              </span>
              {custom && <span className="small">{custom}</span>}
            </span>
          </label>
          {custom && (
            <label>Use it for
              <select value={target} onChange={(e) => { const t = e.target.value as Target; setTarget(t); void setCustomTarget(t); }}>
                <option value="display">Headings</option>
                <option value="body">Body text</option>
                <option value="both">Everything</option>
              </select>
            </label>
          )}
          {custom && <div className="actions"><button className="btn ghost" onClick={() => { void removeCustomFont(); setCustom(null); }}>Remove custom font</button></div>}
          {fontErr && <p className="full small warn">{fontErr}</p>}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Gnomes</h2><span className="muted">shared with everyone</span></div>
        <div className="gnome-settings">
          {GNOMES.map((g) => (
            <div key={g.id} className="gnome-slot">
              <GnomeAvatar who={g.id} size={96} name />
              <label className="textlink file-btn">{(avatars[g.id] || snap.settings[`avatar_${g.id}`]) ? 'Replace' : 'Upload'}
                <input type="file" accept="image/png,image/webp,image/svg+xml,image/*" onChange={async (e) => {
                  const f = e.target.files?.[0]; e.target.value = '';
                  if (!f) return;
                  try { const c = await prepareCover(f, 800); await setAvatar(g.id, c.dataUrl, c.mime); } catch { /* unreadable */ }
                }} />
              </label>
              {(avatars[g.id] || snap.settings[`avatar_${g.id}`]) && <button className="textlink" onClick={() => void clearAvatar(g.id)}>Remove</button>}
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Sync</h2>
          <span className="muted">{mode === 'live' ? (syncing ? 'syncing…' : lastSync ? `last synced ${new Date(lastSync).toLocaleString()}` : 'not synced yet') : 'demo mode — saved on this device only'}</span>
        </div>
        {pending > 0 && <p className="small">{pending} change{pending > 1 ? 's' : ''} waiting to upload.</p>}
        {error && <p className="small" style={{ color: 'var(--warn)' }}>{error}</p>}
        <div className="form" style={{ background: 'transparent', padding: 0 }}>
          <label className="full">Apps Script web app URL<input value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" /></label>
          <label className="full">API token<input value={token} onChange={(e) => setToken(e.target.value)} type="password" /></label>
          <div className="actions">
            <button className="btn ghost" onClick={() => { void flush().then(refresh); }}>Sync now</button>
            <button className="btn" onClick={() => { setConfig({ apiUrl, token }); void init(); }}>Connect</button>
          </div>
        </div>
      </div>
    </div>
  );
}
