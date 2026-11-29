import { useEffect, useMemo, useRef, useState } from 'react';
import { TABLE } from './table';
import { usePinball } from './usePinball';

function formatScore(value: number) {
  return value.toString().padStart(8, '0');
}

export default function App() {
  const pinball = usePinball();
  const {
    canvasRef,
    score,
    highScore,
    ballsLeft,
    ballInPlay,
    multiplier,
    multiball,
    multiballTime,
    jackpotCount,
    gameOver,
    started,
    lastMessage,
    tiltWarnings,
    tilted,
    searchCount,
    lanes,
    bumpers,
    startGame,
    nudge,
    setFlipper,
    setPlunger,
  } = pinball;

  const [immersive, setImmersive] = useState(false);
  const fullscreenButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasImmersiveRef = useRef(false);

  useEffect(() => {
    if (gameOver) setImmersive(false);
    else if (started) setImmersive(true);
  }, [started, gameOver]);

  useEffect(() => {
    document.body.style.overflow = immersive ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [immersive]);

  useEffect(() => {
    if (immersive) {
      wasImmersiveRef.current = true;
      canvasRef.current?.focus({ preventScroll: true });
    } else if (wasImmersiveRef.current) {
      wasImmersiveRef.current = false;
      if (!gameOver) fullscreenButtonRef.current?.focus({ preventScroll: true });
    }
  }, [immersive, gameOver, canvasRef]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key.toLowerCase() === 'f' && started) {
        event.preventDefault();
        setImmersive((value) => !value);
      } else if (event.key === 'Escape' && immersive) {
        event.preventDefault();
        setImmersive(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [started, immersive]);

  const jackpotPct = Math.min(100, Math.round((jackpotCount / 22) * 100));
  const multiplierDots = useMemo(() => Array.from({ length: 6 }, (_, index) => index + 1), []);

  return (
    <div
      className="min-h-screen bg-[#06070e] text-zinc-100 relative overflow-hidden pb-40 xl:pb-0"
      style={{ fontFamily: '"Space Grotesk", system-ui, -apple-system, Segoe UI, Roboto, sans-serif' }}
    >
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute inset-0 opacity-[0.17]"
          style={{
            backgroundImage: 'radial-gradient(1200px 720px at 50% -12%, rgba(255,104,196,0.17), transparent 60%), radial-gradient(900px 560px at 84% 15%, rgba(45,205,255,0.11), transparent 60%), radial-gradient(1000px 680px at 10% 88%, rgba(255,186,67,0.1), transparent 60%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{ backgroundImage: 'repeating-linear-gradient(to bottom, rgba(255,255,255,0.9) 0px, transparent 2px, transparent 3px)' }}
        />
        <div
          className="absolute inset-0 opacity-[.20]"
          style={{ backgroundImage: 'radial-gradient(1200px 700px at 50% 52%, transparent 30%, rgba(0,0,0,0.85) 82%)' }}
        />
      </div>

      <div className="relative w-full max-w-[1560px] mx-auto px-3 lg:px-5 py-4 lg:py-5">
        <div className={`flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-7 ${immersive ? 'hidden' : 'flex'}`}>
          <div>
            <div className="text-[11px] tracking-widest text-[#ff99d7]/90 font-[600]" style={{ fontFamily: '"Fragment Mono", monospace' }}>
              CRÉÉ PAR GEOFFROY STREIT • AVEC IA • 2026
            </div>
            <h1
              className="mt-1 text-[40px] sm:text-[61px] leading-[0.9] tracking-[-0.024em]"
              style={{ fontFamily: '"Syne", "Space Grotesk", sans-serif', fontWeight: 800 }}
            >
              <span className="block sm:inline text-[#ffe9f6]" style={{ textShadow: '0 0 18px rgba(255,85,185,0.42), 0 0 44px rgba(255,90,186,0.19)' }}>FLIPPER</span>
              <span className="block sm:inline sm:ml-3 text-[#a6f3ff]" style={{ textShadow: '0 0 18px rgba(82,226,255,0.31)' }}>STARDUST</span>
            </h1>
            <div className="text-[12.5px] text-zinc-400 mt-2" style={{ fontFamily: '"Fragment Mono", monospace' }}>
              FLIPPER RÉTRO • FLIPPERS 100 PX • TILT ACTIF • JACKPOT MULTIBOULE
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-[11px]" style={{ fontFamily: '"Fragment Mono", monospace' }}>
            <div className="px-3.5 py-2 rounded-full bg-white/[0.059] border border-white/[0.12] text-zinc-300">60 HZ • PHYSIQUE MATTER.JS</div>
            <div className="px-3.5 py-2 rounded-full bg-white/[0.059] border border-white/[0.12] text-zinc-300">TILT X / C / V</div>
            <div className="px-3.5 py-2 rounded-full bg-white/[0.059] border border-white/[0.12] text-zinc-300">RECHERCHE DE BILLE</div>
            <button
              ref={fullscreenButtonRef}
              type="button"
              onClick={() => setImmersive(true)}
              className="px-3.5 py-2 rounded-full bg-cyan-300 text-zinc-900 font-[700] border border-cyan-200 hover:brightness-[1.04] transition"
            >
              ⛶ PLEIN ÉCRAN (F)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[290px_minmax(0,1fr)_290px] gap-5 items-start">
          <div className={`order-2 xl:order-1 ${immersive ? 'hidden' : ''}`}>
            <div className="rounded-[26px] border border-white/[0.115] bg-zinc-950/55 backdrop-blur-xl shadow-[0_30px_90px_rgba(0,0,0,0.72)] p-5 sm:p-6">
              <div className="text-[11px] text-zinc-400 tracking-widest" style={{ fontFamily: '"Fragment Mono", monospace' }}>TABLEAU DE BORD DMD</div>

              <div className="mt-4 rounded-[18px] bg-[#0b121e] border border-cyan-400/15 shadow-inner shadow-black/60 px-4 py-4">
                <div className="text-[11px] text-cyan-200/80 tracking-widest" style={{ fontFamily: '"Fragment Mono", monospace' }}>SCORE ACTUEL</div>
                <div className="text-[34px] sm:text-[41px] tracking-widest text-[#fff0c7]" style={{ fontFamily: '"Fragment Mono", monospace', textShadow: '0 0 14px rgba(255,197,85,0.18)' }}>
                  {formatScore(score)}
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400" style={{ fontFamily: '"Fragment Mono", monospace' }}>
                  <span>RECORD {formatScore(highScore)}</span>
                  <span className={multiball ? 'text-[#ff8ad8] animate-pulse' : 'text-zinc-500'}>
                    {multiball ? `MULTIBOULE ${multiballTime}s` : 'BILLE SIMPLE'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="rounded-2xl bg-zinc-950 border border-white/[0.09] px-3.5 py-3">
                  <div className="text-[10px] text-zinc-500 tracking-widest" style={{ fontFamily: '"Fragment Mono", monospace' }}>BILLES</div>
                  <div className="flex gap-1.5 mt-2">
                    {[1, 2, 3].map((value) => (
                      <div
                        key={value}
                        className={`w-[22px] h-[22px] rounded-full border ${value <= ballsLeft ? 'bg-[#ffe082] border-amber-200 shadow-[0_0_14px_rgba(255,196,82,0.29)]' : 'bg-zinc-800 border-zinc-700'}`}
                      />
                    ))}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-2" style={{ fontFamily: '"Fragment Mono", monospace' }}>EN JEU : {ballInPlay}</div>
                </div>
                <div className="rounded-2xl bg-zinc-950 border border-white/[0.09] px-3.5 py-3">
                  <div className="text-[10px] text-zinc-500 tracking-widest" style={{ fontFamily: '"Fragment Mono", monospace' }}>MULTIPLICATEUR</div>
                  <div className="text-[28px] text-[#8efaff] leading-tight" style={{ fontFamily: '"Fragment Mono", monospace' }}>{multiplier}×</div>
                  <div className="flex gap-1 mt-1">
                    {multiplierDots.map((dot) => (
                      <span key={dot} className={`h-[6px] flex-1 rounded-full ${dot <= multiplier ? 'bg-[#4deaff]' : 'bg-zinc-800'}`} />
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-[#0f1324] border border-[#ff8ad8]/25 px-4 py-4">
                <div className="flex items-center justify-between text-[11px] text-[#ffc5ec]" style={{ fontFamily: '"Fragment Mono", monospace' }}>
                  <span>COMPTEUR JACKPOT</span>
                  <span>{jackpotCount}/22</span>
                </div>
                <div className="h-[10px] rounded-full bg-zinc-900 mt-2 overflow-hidden border border-white/[0.08]">
                  <div className="h-full bg-gradient-to-r from-fuchsia-400 via-amber-300 to-cyan-300 transition-all" style={{ width: `${jackpotPct}%` }} />
                </div>
                <div className="text-[11px] text-zinc-400 mt-2" style={{ fontFamily: '"Fragment Mono", monospace' }}>
                  Tapez les bumpers. À 22 → MULTIBOULE
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-zinc-950/80 border border-white/[0.08] px-4 py-3 text-[12px] text-zinc-300 leading-relaxed">
                <div className="text-[10px] uppercase tracking-widest text-zinc-500 mb-2" style={{ fontFamily: '"Fragment Mono", monospace' }}>GUIDE DU PLATEAU</div>
                <ul className="space-y-1.5 text-zinc-300/90">
                  <li><b className="text-amber-200">Bumpers</b> 500 hors multiboule, 1 850 pendant</li>
                  <li><b className="text-cyan-200">Voies hautes</b> 950, les trois pour +1 multiplicateur</li>
                  <li><b className="text-emerald-200">Cibles tombantes</b> 780, banque complète pour +1</li>
                  <li><b className="text-[#ff9dce]">Slingshots</b> 160, <b className="text-[#ffd48d]">orbites</b> 1 280</li>
                  <li><b className="text-amber-100">Inlanes</b> ramènent la bille sur les flippers</li>
                </ul>
              </div>

              <div className="mt-4 text-[12px] text-zinc-400 leading-relaxed" style={{ fontFamily: '"Fragment Mono", monospace' }}>
                MULTIBOULE : 3 billes, 22 s, points ×1,85. TILT : trois secousses donnent un avertissement, la quatrième coûte la bille.
              </div>
            </div>

            <div className="mt-4 rounded-[22px] border border-white/[0.09] bg-zinc-950/40 px-5 py-4 text-[12.5px] text-zinc-300">
              <b className="text-zinc-200">Contrôles</b>
              <div className="mt-2 space-y-1.5" style={{ fontFamily: '"Fragment Mono", monospace' }}>
                <div>Flipper gauche : <span className="text-zinc-100">← / A / Z / Q</span></div>
                <div>Flipper droit : <span className="text-zinc-100">→ / D</span></div>
                <div>Plongeur / Lancer : <span className="text-zinc-100">Maintenir Espace / ↓</span></div>
                <div>Secousse : <span className="text-zinc-100">X à gauche, C à droite, V en haut</span></div>
                <div>Nouvelle partie : <span className="text-zinc-100">N</span></div>
              </div>
              <div className="mt-3 text-[11px] text-zinc-400" style={{ fontFamily: '"Fragment Mono", monospace' }}>
                ASTUCE : maintenez Espace pour charger le ressort, relâchez pour lancer. La recherche de bille prend le relais après 8 s d'immobilité.
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  aria-label="Flipper gauche à la souris"
                  className="select-none rounded-xl bg-gradient-to-b from-[#ff6fbb] to-[#ff398c] px-3 py-3 text-[12px] font-bold text-white shadow-[0_4px_14px_rgba(255,57,140,0.3)]"
                  onPointerDown={(event) => { event.preventDefault(); setFlipper('left', true); }}
                  onPointerUp={() => setFlipper('left', false)}
                  onPointerLeave={() => setFlipper('left', false)}
                  onPointerCancel={() => setFlipper('left', false)}
                >◂ FLIPPER GAUCHE</button>
                <button
                  aria-label="Flipper droit à la souris"
                  className="select-none rounded-xl bg-gradient-to-b from-[#66ddff] to-[#1aa9dd] px-3 py-3 text-[12px] font-bold text-white shadow-[0_4px_14px_rgba(26,169,221,0.3)]"
                  onPointerDown={(event) => { event.preventDefault(); setFlipper('right', true); }}
                  onPointerUp={() => setFlipper('right', false)}
                  onPointerLeave={() => setFlipper('right', false)}
                  onPointerCancel={() => setFlipper('right', false)}
                >FLIPPER DROIT ▸</button>
                <button
                  aria-label="Tirer et lancer la bille"
                  className="col-span-2 select-none rounded-xl bg-gradient-to-b from-amber-200 to-amber-400 px-3 py-3 text-[12px] font-bold text-zinc-900 shadow-[0_4px_14px_rgba(251,191,36,0.3)]"
                  onPointerDown={(event) => { event.preventDefault(); if (!started) startGame(); setPlunger(true); }}
                  onPointerUp={(event) => { event.preventDefault(); setPlunger(false); }}
                  onPointerLeave={() => setPlunger(false)}
                  onPointerCancel={() => setPlunger(false)}
                >TIREZ / LANCEZ</button>
                <button
                  aria-label="Secouer à gauche"
                  className="select-none rounded-xl border border-amber-300/30 bg-[#21180b] px-3 py-2.5 text-[12px] font-bold text-amber-100"
                  onClick={() => nudge('left')}
                >SECOUER ◂</button>
                <button
                  aria-label="Secouer à droite"
                  className="select-none rounded-xl border border-amber-300/30 bg-[#21180b] px-3 py-2.5 text-[12px] font-bold text-amber-100"
                  onClick={() => nudge('right')}
                >SECOUER ▸</button>
              </div>
            </div>
          </div>

          <div className="order-1 xl:order-2 flex justify-center">
            <div
              className={immersive
                ? 'flipper-cabinet--immersive select-none'
                : 'relative rounded-[34px] border border-zinc-700 bg-[#1a1619] shadow-[0_40px_130px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.05)] p-[20px] sm:p-[28px] select-none'}
              style={immersive ? undefined : { background: 'linear-gradient(165deg, #353036 0%, #19151a 32%, #100d12 100%)' }}
            >
              {!immersive && (
                <>
                  <div className="absolute -left-[16px] top-8 bottom-8 hidden w-[16px] rounded-l-[20px] opacity-[.88] sm:block" style={{ background: 'linear-gradient(90deg, #3a231a, #7d4d2e 55%, #a86a3d)' }} />
                  <div className="absolute -right-[16px] top-8 bottom-8 hidden w-[16px] rounded-r-[20px] opacity-[.88] sm:block" style={{ background: 'linear-gradient(270deg, #3a231a, #7d4d2e 55%, #a86a3d)' }} />
                </>
              )}

              <div className="flipper-width rounded-[18px] bg-[#0c1020] border border-cyan-300/15 mb-[16px] px-4 py-3 flex items-center justify-between shadow-inner" style={{ boxShadow: 'inset 0 0 32px rgba(73,224,255,0.07)' }}>
                <div className="min-w-0 flex-1 truncate text-[11px] text-cyan-200/90 tracking-wide" role="status" aria-live="polite" style={{ fontFamily: '"Fragment Mono", monospace' }}>
                  {lastMessage}
                </div>
                <div className="ml-2 flex shrink-0 items-center gap-2 text-[11px] text-zinc-300" style={{ fontFamily: '"Fragment Mono", monospace' }}>
                  <span className={`px-2 py-1 rounded-full border ${tilted ? 'border-rose-400/60 text-rose-200 bg-rose-400/10' : multiball ? 'border-fuchsia-400/60 text-fuchsia-200 bg-fuchsia-400/10' : 'border-zinc-700 text-zinc-400'}`}>
                    {tilted ? 'TILT' : multiball ? 'MULTIBOULE' : 'SIMPLE'}
                  </span>
                  <span className="text-zinc-400">×{multiplier}</span>
                  {immersive && (
                    <button
                      type="button"
                      onClick={() => setImmersive(false)}
                      aria-label="Quitter le plein écran"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-cyan-300/30 bg-slate-950/80 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-100 transition hover:border-cyan-200/60 sm:px-3"
                    >
                      ✕<span className="ml-1 hidden sm:inline">Quitter</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="relative rounded-[22px] overflow-hidden bg-[#04060d] shadow-[inset_0_0_54px_rgba(0,0,0,0.98)] ring-1 ring-white/[0.11]">
                <canvas
                  ref={canvasRef}
                  tabIndex={-1}
                  width={TABLE.width}
                  height={TABLE.height}
                  aria-label="Plateau de flipper Stardust. Utilisez les boutons ou le clavier pour les flippers, le plongeur et le tilt."
                  className="flipper-width block h-auto touch-none focus:outline-none"
                  style={{ aspectRatio: `${TABLE.width}/${TABLE.height}` }}
                />
                {!started && (
                  <div className="absolute inset-0 bg-[#070a18]/78 backdrop-blur-[2.5px] flex items-center justify-center">
                    <div className="text-center px-6">
                      <div className="text-[13px] text-cyan-200 tracking-widest" style={{ fontFamily: '"Fragment Mono", monospace' }}>INSÉREZ UNE PIÈCE</div>
                      <div className="mt-2 text-[34px] font-[800] tracking-tight text-white" style={{ fontFamily: '"Syne", sans-serif' }}>Appuyez pour jouer</div>
                      <button onClick={startGame} className="mt-4 rounded-full bg-[#ffe182] text-zinc-900 font-[700] px-5 py-2.5 shadow-[0_8px_30px_rgba(255,215,100,0.23)] hover:brightness-[1.04] transition">
                        COMMENCER • ESPACE
                      </button>
                      <div className="mt-3 text-[11px] text-zinc-400" style={{ fontFamily: '"Fragment Mono", monospace' }}>3 BILLES • TILT • JACKPOT MULTIBOULE</div>
                    </div>
                  </div>
                )}
                {gameOver && (
                  <div className="absolute inset-0 bg-[#060713]/80 flex items-center justify-center">
                    <div className="text-center px-6">
                      <div className="text-amber-200 text-[12px] tracking-widest" style={{ fontFamily: '"Fragment Mono", monospace' }}>PARTIE TERMINÉE</div>
                      <div className="text-white text-[40px] font-[800]" style={{ fontFamily: '"Syne", sans-serif' }}>{formatScore(score)}</div>
                      <div className="text-zinc-400 text-[12px]" style={{ fontFamily: '"Fragment Mono", monospace' }}>Record : {formatScore(highScore)}</div>
                      <button onClick={startGame} className="mt-4 rounded-full bg-white text-zinc-900 px-4 py-2 font-[700]">Rejouer • N</button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flipper-width mt-[14px] rounded-[16px] border border-white/[0.09] bg-[#12141e]/90 px-4 py-[11px] flex items-center justify-between text-[11px] text-zinc-300" style={{ fontFamily: '"Fragment Mono", monospace' }}>
                <span>FLIPPER STARDUST • G.STREIT 2026</span>
                <span className="text-zinc-400">CRÉDITS 0 • JEU LIBRE</span>
                <span className={tilted ? 'text-rose-300' : 'text-zinc-400'}>{tilted ? 'TILT' : 'TILT ACTIF'}</span>
              </div>
            </div>
          </div>

          <div className={`order-3 ${immersive ? 'hidden' : ''}`}>
            <div className="rounded-[26px] border border-white/[0.10] bg-zinc-950/55 backdrop-blur-xl shadow-[0_30px_90px_rgba(0,0,0,0.7)] p-5 sm:p-6">
              <div className="text-[11px] text-zinc-400 tracking-widest" style={{ fontFamily: '"Fragment Mono", monospace' }}>ÉTAT DES VOIES</div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {lanes.map((lane) => (
                  <div key={lane.id} className={`rounded-xl border px-3 py-[13px] transition ${lane.lit ? 'bg-cyan-400/12 border-cyan-300/40 text-cyan-100 shadow-[0_0_24px_rgba(64,230,255,0.10)]' : 'bg-zinc-950 border-zinc-800 text-zinc-500'}`}>
                    <div className="text-[10px]" style={{ fontFamily: '"Fragment Mono", monospace' }}>VOIE</div>
                    <div className="text-[20px] font-[700]">{lane.id.toUpperCase()}</div>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-[11.5px] text-zinc-400">Allumez les 3 voies pour +1 multiplicateur et 7 400 bonus.</div>

              <div className="h-px bg-white/[0.08] my-5" />

              <div className="text-[11px] text-zinc-400 tracking-widest" style={{ fontFamily: '"Fragment Mono", monospace' }}>BUMPERS JACKPOT</div>
              <div className="mt-3 space-y-2">
                {bumpers.map((bumper) => (
                  <div key={bumper.id} className="flex items-center justify-between rounded-xl bg-zinc-950 border border-white/[0.07] px-3 py-[11px] text-[12.5px]">
                    <span className="text-zinc-300" style={{ fontFamily: '"Fragment Mono", monospace' }}>{bumper.id.toUpperCase()}</span>
                    <span className="text-amber-200" style={{ fontFamily: '"Fragment Mono", monospace' }}>{bumper.hits} coups</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 text-[11.5px] text-zinc-400">22 coups cumulés activent le Multiboule. Les scores sont boostés pendant le Multiboule.</div>

              <div className="h-px bg-white/[0.08] my-5" />

              <div className="rounded-2xl bg-gradient-to-br from-[#1a1631] to-[#10182c] border border-amber-300/20 p-4">
                <div className="flex items-center justify-between text-[11px] tracking-widest text-amber-200/90" style={{ fontFamily: '"Fragment Mono", monospace' }}>
                  <span>PENDULE DE TILT</span>
                  <span>{tilted ? 'TILT' : tiltWarnings >= 3 ? 'ATTENTION' : 'PRÊT'}</span>
                </div>
                <div className="mt-3 flex gap-2">
                  {[1, 2, 3].map((step) => (
                    <span key={step} className={`h-2 flex-1 rounded-full ${tilted ? 'bg-rose-400' : step <= tiltWarnings ? 'bg-amber-300' : 'bg-zinc-800'}`} />
                  ))}
                </div>
                <div className="text-[12px] text-zinc-300 mt-2">Secouez avec X, C ou V. Trois secousses rapides donnent le dernier avertissement, la quatrième tilte la bille.</div>
              </div>

              <div className="mt-5 rounded-2xl bg-zinc-950 border border-white/[0.09] px-4 py-3 text-[12.5px] text-zinc-300">
                <div className="font-[600] text-zinc-100 mb-1">Astuces Flipper</div>
                <ul className="list-disc pl-4 space-y-1 text-zinc-400">
                  <li>Piéger la bille : maintenez le flipper en haut.</li>
                  <li>Les inlanes ramènent la bille sur le flipper.</li>
                  <li>Les outlanes drainent à l'extérieur : visez le centre.</li>
                  <li>Secouer sauve une bille lente, mais prépare le tilt.</li>
                </ul>
              </div>

              <div className="mt-4 rounded-2xl bg-zinc-950 border border-white/[0.07] px-4 py-3 text-[11.5px] text-zinc-400" style={{ fontFamily: '"Fragment Mono", monospace' }}>
                RECHERCHES DE BILLE : {searchCount}. Une bille immobile est secouée à 8 s et replacée à 16 s.
              </div>
            </div>

            <div className="mt-4 rounded-[22px] border border-amber-300/18 bg-amber-300/[0.065] text-amber-100 px-4 py-4 text-[12.5px]">
              <b>Notes du créateur :</b> Flipper Stardust est un hommage aux flippers widebody de la fin des années 80. Le plateau a été redessiné avec de vrais inlanes et outlanes, des slingshots séparés, un tilt et une recherche de bille. Course au score, gardez le multiplicateur en vie !
              <div className="mt-2 text-[11px] text-amber-200/80" style={{ fontFamily: '"Fragment Mono", monospace' }}>Geoffroy Streit, avec IA</div>
            </div>
          </div>
        </div>

        <div className="flipper-mobile-bar">
          <button
            aria-label="Flipper gauche"
            onPointerDown={(event) => { event.preventDefault(); setFlipper('left', true); }}
            onPointerUp={() => setFlipper('left', false)}
            onPointerLeave={() => setFlipper('left', false)}
            onPointerCancel={() => setFlipper('left', false)}
          >◂ GAUCHE</button>
          <button
            aria-label="Lancer la bille"
            onPointerDown={(event) => { event.preventDefault(); if (!started) startGame(); setPlunger(true); }}
            onPointerUp={(event) => { event.preventDefault(); setPlunger(false); }}
            onPointerLeave={() => setPlunger(false)}
            onPointerCancel={() => setPlunger(false)}
          >⤴ LANCER</button>
          <button
            aria-label="Flipper droit"
            onPointerDown={(event) => { event.preventDefault(); setFlipper('right', true); }}
            onPointerUp={() => setFlipper('right', false)}
            onPointerLeave={() => setFlipper('right', false)}
            onPointerCancel={() => setFlipper('right', false)}
          >DROITE ▸</button>
          <button
            className="nudge"
            aria-label="Secouer à gauche"
            onPointerDown={(event) => { event.preventDefault(); nudge('left'); }}
          >SECOUER ◂</button>
          <button
            className="nudge"
            aria-label="Secouer à droite"
            onPointerDown={(event) => { event.preventDefault(); nudge('right'); }}
          >SECOUER ▸</button>
        </div>

        <div className={`mt-10 text-center text-[11px] text-zinc-500 ${immersive ? 'hidden' : ''}`} style={{ fontFamily: '"Fragment Mono", monospace' }}>
          Construit avec Matter.js • Canvas 2D • 2026 • Casque audio pour les SFX 8-bit
        </div>
      </div>
    </div>
  );
}
