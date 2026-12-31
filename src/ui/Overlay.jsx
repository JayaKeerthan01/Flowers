import { useValley, moveInput } from '../store'
import { setAmbience } from '../audio/ambience'
import { GARDEN_LIST } from '../world/terrain'

const Icon = {
  soundOn: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" /></svg>,
  soundOff: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9.5l5 5M22 9.5l-5 5" fill="none" /></svg>,
  full: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" /></svg>,
}

const NAV_ITEMS = [
  { id: 'top', short: 'Top View', color: '#ffffff' },
  { id: 'heart', short: 'Sky Heart', color: '#ff6ba3' },
  ...GARDEN_LIST.map((g) => ({ id: g.id, short: g.short, color: g.color })),
]

function bindMove(axis, val) {
  const start = (e) => { e.preventDefault(); moveInput[axis] = val }
  const stop = () => { if (moveInput[axis] === val) moveInput[axis] = 0 }
  return { onPointerDown: start, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop }
}

export default function Overlay() {
  const { started, focus, garden, sound, set } = useValley()
  const toggleSound = () => { setAmbience(!sound); set({ sound: !sound }) }
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())
  const pickGarden = (id) => set({ garden: id, focus: null })

  return (
    <div className="ui">
      <header className="bar">
        <span className="brand">Where flowers dream<small>Twelve pure flower gardens filled with life</small></span>
        <nav>
          <button className="pill" onClick={toggleSound} aria-pressed={sound} title="Nature sounds">
            {sound ? Icon.soundOn : Icon.soundOff}<span>{sound ? 'Sound on' : 'Sound off'}</span>
          </button>
          <button className="pill icon" onClick={toggleFull} aria-label="Fullscreen" title="Fullscreen">{Icon.full}</button>
        </nav>
      </header>

      {/* Compact on-screen navigation pad (move left/right/forward/back + up/down anywhere) */}
      <div className={`move-pad ${started && !focus ? 'on' : ''}`} aria-label="Move camera">
        <div className="pad-row"><button className="pad-btn" title="Move Forward (W / ↑)" {...bindMove('z', 1)}>↑</button></div>
        <div className="pad-row">
          <button className="pad-btn" title="Move Left (A / ←)" {...bindMove('x', -1)}>←</button>
          <button className="pad-btn center" title="Top View (T)" onClick={() => pickGarden('top')}>⬡</button>
          <button className="pad-btn" title="Move Right (D / →)" {...bindMove('x', 1)}>→</button>
        </div>
        <div className="pad-row"><button className="pad-btn" title="Move Back (S / ↓)" {...bindMove('z', -1)}>↓</button></div>
        <div className="pad-vert">
          <button className="pad-btn" title="Move Up (E / Space)" {...bindMove('y', 1)}>▲</button>
          <button className="pad-btn" title="Move Down (Q)" {...bindMove('y', -1)}>▼</button>
        </div>
      </div>

      {/* Bottom pill bar for instant silky flights to Top View, Sky Heart, or any of the 6 pure slices */}
      <div className={`garden-nav ${started && !focus ? 'on' : ''}`} role="tablist" aria-label="Explore gardens">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={garden === item.id}
            className={`garden-pill ${garden === item.id ? 'active' : ''}`}
            onClick={() => pickGarden(item.id)}
          >
            <i style={{ background: item.color }} />
            <span>{item.short}</span>
          </button>
        ))}
      </div>

      <div className={`nav-hint ${started && !focus ? 'on' : ''}`}>
        Drag to orbit · Right-drag or WASD/Arrows to move · Q/E up/down · Scroll to zoom · T top view
      </div>

      <div className={`focus-card ${focus ? 'on' : ''}`}>
        {focus && (
          <>
            <strong>{focus.name}</strong>
            <em>{focus.latin}</em>
            <button className="pill" onClick={() => set({ focus: null })}>Return to the garden</button>
          </>
        )}
      </div>
    </div>
  )
}
