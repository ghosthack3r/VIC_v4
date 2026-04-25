import { useCallback, useEffect, useRef, useState } from 'react';
import { useVicMockData } from './data';
import { HudThemeProvider } from './hudTheme';
import { Icon } from './icons';
import { useTacBins, useTacClock } from './hooks';
import { getPalette, hudCssVars } from './palettes';
import { cut } from './primitives';
import { AmbientScreen, DiagnosticsScreen, DrivingScreen, ParkedScreen } from './screens';
import { TweaksPanel, useTweaks } from './TweaksPanel';
import type { CoreState, ModeId } from './types';

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tagName = target.tagName.toLowerCase();
  return tagName === 'input' || tagName === 'textarea' || target.isContentEditable;
}

export function HudShell() {
  const data = useVicMockData();
  const now = useTacClock();
  const { tweaks, setTweak } = useTweaks();
  const palette = getPalette(tweaks.palette);
  const [mode, setMode] = useState<ModeId>('driving');
  const [armed, setArmed] = useState(true);
  const [holding, setHolding] = useState(false);
  const [reply, setReply] = useState('Standing by.');
  const [lastInput, setLastInput] = useState('AWAITING INPUT');
  const [toast, setToast] = useState('');
  const [coreState, setCoreState] = useState<CoreState>('idle');
  const [showTweaks, setShowTweaks] = useState(false);
  const timersRef = useRef<number[]>([]);
  const bins = useTacBins(holding || coreState === 'speaking', 96);

  const time = now.toLocaleTimeString([], { hour12: false });
  const date = now.toLocaleDateString([], { year: 'numeric', month: '2-digit', day: '2-digit' });

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    const timer = window.setTimeout(fn, ms);
    timersRef.current.push(timer);
  }, []);

  const flashToast = useCallback((message: string, duration = 1600) => {
    setToast(message);
    window.setTimeout(() => setToast(''), duration);
  }, []);

  const press = useCallback(() => {
    if (!armed) {
      flashToast('MIC / DISARMED');
      return;
    }

    clearTimers();
    setHolding(true);
    setCoreState('listening');
    setLastInput('// CAPTURING...');
  }, [armed, clearTimers, flashToast]);

  const release = useCallback(() => {
    if (!holding) {
      return;
    }

    setHolding(false);
    const samples: Record<ModeId, [string, string]> = {
      driving: ['reroute around the 205 closure', 'Two alternates found. Tap nav to preview.'],
      parked: ['log issue dome light flickers on bumps', 'Logged. Linked to dome-light switch ticket.'],
      diagnostics: ['reconnect the OBD adapter', 'Retrying handshake on COM3. Third attempt.'],
      ambient: ['wake and show next task', 'Order dome light LEDs / due tomorrow.'],
    };
    const [input, output] = samples[mode];

    setLastInput(input);
    setCoreState('thinking');
    later(() => {
      setReply(output);
      setCoreState('speaking');
      later(() => setCoreState('idle'), Math.min(5500, 900 + output.length * 45));
    }, 1200 + Math.random() * 600);
  }, [holding, later, mode]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.altKey && event.code === 'KeyT') {
        event.preventDefault();
        setShowTweaks((visible) => !visible);
        return;
      }

      if (event.code === 'Space' && !event.repeat && !isEditableTarget(event.target)) {
        event.preventDefault();
        press();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space' && !isEditableTarget(event.target)) {
        event.preventDefault();
        release();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [press, release]);

  const setModeWithToast = (nextMode: ModeId) => {
    setMode(nextMode);
    flashToast(`MODE / ${nextMode.toUpperCase()}`);
  };

  const screenProps = {
    data,
    armed,
    holding,
    coreState,
    reply,
    lastInput,
  };

  return (
    <HudThemeProvider paletteId={tweaks.palette}>
      <main
        className={`hud-shell${tweaks.chrome ? '' : ' hud-shell-no-chrome'}`}
        style={hudCssVars(palette)}
      >
        {tweaks.grid ? <div className="hud-grid-overlay" aria-hidden="true" /> : null}
        {tweaks.scanlines ? <div className="hud-scanlines" aria-hidden="true" /> : null}

        {(['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const).map((corner) => (
          <div key={corner} className={`corner-tick ${corner}`} aria-hidden="true" />
        ))}

        {tweaks.chrome ? (
          <header className="top-bar">
            <div className="brand-mark" aria-hidden="true" />
            <div className="brand-copy">
              <strong>V.I.C / TAC-01</strong>
              <span>CROWN.VIC.P71 / {data.vehicle.plate} / {data.vehicle.mileage.toLocaleString()}MI</span>
            </div>
            <div className="top-spacer" />
            <div className="status-cluster">
              <span>[SYS.ONLINE]</span>
              <span>[MIC.RDY]</span>
              <span className="warn-text">[OBD.OFFLINE]</span>
            </div>
            <div className="top-spacer" />
            <time>{date} / {time}</time>
            <button className="dev-lab-button" onClick={() => setShowTweaks((visible) => !visible)} title="Open tweaks panel" aria-label="Open tweaks panel">
              <Icon name="sparkles" width={12} height={12} />
              DEV LAB
            </button>
            <button className="icon-button" aria-label="Minimize shell" title="Minimize shell">
              <Icon name="min" width={13} height={13} />
            </button>
            <button className="icon-button" aria-label="Maximize shell" title="Maximize shell">
              <Icon name="max" width={13} height={13} />
            </button>
            <button className="icon-button icon-button-warn" aria-label="Close shell" title="Close shell">
              <Icon name="close" width={13} height={13} />
            </button>
          </header>
        ) : null}

        <section className="mode-bar" aria-label="VIC mode selector">
          {data.modes.map((option) => (
            <button
              key={option.id}
              className={mode === option.id ? 'active' : ''}
              onClick={() => setModeWithToast(option.id)}
              style={{ clipPath: cut(8) }}
            >
              <span>{option.glyph}</span>
              {option.label}
            </button>
          ))}
          <div className="mode-spacer" />
          <div className="issue-chip" style={{ clipPath: cut(6) }}>
            <span />
            {data.counts.openIssues} OPEN / {data.counts.pendingTasks} TASKS
          </div>
          <button
            className={`arm-button${armed ? ' active' : ''}`}
            onClick={() => setArmed((current) => !current)}
            style={{ clipPath: cut(6) }}
          >
            <Icon name="power" width={12} height={12} />
            {armed ? 'ARMED' : 'DISARMED'}
          </button>
        </section>

        <section className="hud-body" aria-live="polite">
          {mode === 'driving' ? <DrivingScreen {...screenProps} /> : null}
          {mode === 'parked' ? <ParkedScreen {...screenProps} /> : null}
          {mode === 'diagnostics' ? <DiagnosticsScreen {...screenProps} /> : null}
          {mode === 'ambient' ? <AmbientScreen {...screenProps} /> : null}
        </section>

        <footer className="bottom-dock">
          <button
            className={`ptt-button${holding ? ' active' : ''}`}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              press();
            }}
            onPointerUp={(event) => {
              event.currentTarget.releasePointerCapture(event.pointerId);
              release();
            }}
            onPointerCancel={release}
            onPointerLeave={() => holding && release()}
            style={{ clipPath: cut(8) }}
          >
            <Icon name="mic" width={16} height={16} sw={1.8} />
            {holding ? 'LIVE' : 'PTT'}
          </button>

          <div className="audio-bars" aria-hidden="true">
            {bins.slice(0, 48).map((value, index) => (
              <span key={index} style={{ height: `${value * 100}%`, opacity: 0.3 + value * 0.7 }} />
            ))}
          </div>

          <div className="input-status">{holding ? 'CAPTURING...' : lastInput}</div>
          <div className="dock-spacer" />
          <div className="quick-actions">
            {data.quickActions.map((action) => (
              <button key={action.id} onClick={() => flashToast(`${action.label} / READY`)} style={{ clipPath: cut(6) }}>
                <Icon name={action.icon} width={14} height={14} />
                <span>{action.label}</span>
                <em>{action.hotkey}</em>
              </button>
            ))}
          </div>
        </footer>

        {toast ? (
          <div className="hud-toast" style={{ clipPath: cut(6) }}>
            {toast}
          </div>
        ) : null}

        <TweaksPanel visible={showTweaks} tweaks={tweaks} onChange={setTweak} onClose={() => setShowTweaks(false)} />
      </main>
    </HudThemeProvider>
  );
}
