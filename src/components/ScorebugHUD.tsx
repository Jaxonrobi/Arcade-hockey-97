import React from 'react';
import { Volume2, VolumeX, Pause, Play, ShieldAlert, Video } from 'lucide-react';
import { CameraMode, ControlScheme, LiveHudSnapshot, Team } from '../types/hockey';
import { TeamCrest } from './TeamCrest';

interface ScorebugHUDProps {
  hud: LiveHudSnapshot;
  homeTeam: Team;
  awayTeam: Team;
  controlScheme: ControlScheme;
  cameraMode: CameraMode;
  muted: boolean;
  paused: boolean;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onToggleGoaliePull: () => void;
  onQuitToMenu: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function formatXFactor(trait: string | null): string | null {
  if (!trait) return null;
  switch (trait) {
    case 'WHEELS':
      return 'Wheels';
    case 'QUICK_RELEASE':
      return 'Quick Release';
    case 'ANKLE_BREAKER':
      return 'Ankle Breaker';
    case 'THUNDERCLAP':
      return 'Thunderclap';
    case 'TRUCULENCE':
      return 'Truculence';
    case 'POST_TO_POST':
      return 'Post-to-Post';
    default:
      return null;
  }
}

export const ScorebugHUD: React.FC<ScorebugHUDProps> = ({
  hud,
  homeTeam,
  awayTeam,
  controlScheme,
  cameraMode,
  muted,
  paused,
  onCycleCamera,
  onToggleMute,
  onTogglePause,
  onToggleGoaliePull,
  onQuitToMenu,
}) => {
  const periodLabel = hud.isShootout
    ? `SO RD ${hud.shootoutRound}`
    : hud.isOvertime
    ? 'OT'
    : hud.period === 1
    ? '1ST'
    : hud.period === 2
    ? '2ND'
    : '3RD';

  const homeShotsAgainst = hud.awayShots;
  const homeSavePct =
    homeShotsAgainst > 0
      ? ((hud.homeSaves / Math.max(1, hud.homeSaves + hud.awayScore)) * 100).toFixed(1)
      : '100.0';

  const xFactorLabel = formatXFactor(hud.controlledPlayerXFactor);

  const cameraLabel =
    cameraMode === 'TV_BROADCAST'
      ? 'TV Broadcast'
      : cameraMode === 'DYNAMIC'
      ? 'Dynamic Cam'
      : cameraMode === 'OVERHEAD'
      ? 'Full Ice'
      : 'Goalie Cam';

  return (
    <div className="w-full max-w-[1160px] mx-auto flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Authentic NHL TV Broadcast Scorebug */}
        <div className="flex items-stretch bg-[#0A101B] border border-white/20 rounded-lg overflow-hidden shadow-xl">
          {/* Away Team Block */}
          <div
            className="flex items-center gap-2.5 px-3 py-1.5 border-r border-white/15"
            style={{
              background: `linear-gradient(135deg, ${awayTeam.primaryColor} 0%, #0D1524 100%)`,
            }}
          >
            <div
              className="w-1 h-7 rounded-xs shrink-0"
              style={{ backgroundColor: awayTeam.secondaryColor }}
            />
            <TeamCrest team={awayTeam} size={28} />
            <div className="flex flex-col leading-none">
              <span className="font-display text-lg font-extrabold tracking-wider text-white">
                {awayTeam.tricode}
              </span>
              <span className="text-[10px] text-slate-300/90 font-mono-tabular">
                SOG {hud.awayShots}
              </span>
            </div>
            <span className="font-display text-3xl font-extrabold text-white font-mono-tabular ml-2 min-w-[24px] text-center">
              {hud.isShootout ? hud.awayShootoutScore : hud.awayScore}
            </span>
          </div>

          {/* Home Team Block */}
          <div
            className="flex items-center gap-2.5 px-3 py-1.5 border-r border-white/15"
            style={{
              background: `linear-gradient(135deg, ${homeTeam.primaryColor} 0%, #0D1524 100%)`,
            }}
          >
            <div
              className="w-1 h-7 rounded-xs shrink-0"
              style={{ backgroundColor: homeTeam.secondaryColor }}
            />
            <TeamCrest team={homeTeam} size={28} />
            <div className="flex flex-col leading-none">
              <span className="font-display text-lg font-extrabold tracking-wider text-white">
                {homeTeam.tricode}
              </span>
              <span className="text-[10px] text-slate-300/90 font-mono-tabular">
                SOG {hud.homeShots}
              </span>
            </div>
            <span className="font-display text-3xl font-extrabold text-white font-mono-tabular ml-2 min-w-[24px] text-center">
              {hud.isShootout ? hud.homeShootoutScore : hud.homeScore}
            </span>
          </div>

          {/* Period & Game Clock Block */}
          <div className="flex items-center gap-2.5 px-3.5 py-1.5 bg-[#060A12]">
            <span className="font-display text-sm font-extrabold tracking-wider text-amber-400 whitespace-nowrap">
              {periodLabel}
            </span>
            {!hud.isShootout && (
              <span className="font-mono-tabular text-lg font-extrabold text-white tracking-tight">
                {formatClock(hud.clockSeconds)}
              </span>
            )}
          </div>

          {/* Attached Broadcast Situation Flags */}
          {hud.homePowerPlaySeconds > 0 && (
            <div className="flex items-center px-3 bg-amber-500 text-slate-950 font-display text-xs font-extrabold tracking-wider whitespace-nowrap">
              {homeTeam.tricode} PP {formatClock(hud.homePowerPlaySeconds)}
            </div>
          )}
          {hud.awayPowerPlaySeconds > 0 && (
            <div className="flex items-center px-3 bg-red-600 text-white font-display text-xs font-extrabold tracking-wider whitespace-nowrap">
              {awayTeam.tricode} PP {formatClock(hud.awayPowerPlaySeconds)}
            </div>
          )}
          {hud.homeGoaliePulled && (
            <div className="flex items-center px-2.5 bg-sky-500 text-slate-950 font-display text-xs font-extrabold tracking-wider whitespace-nowrap">
              EMPTY NET
            </div>
          )}
          {hud.fullPressureSeconds > 0 && hud.pressureTeam && (
            <div className="flex items-center px-2.5 bg-amber-400/20 border-l border-amber-400/40 text-amber-300 font-display text-xs font-extrabold tracking-wider whitespace-nowrap">
              FULL PRESSURE {hud.fullPressureSeconds}s
            </div>
          )}
          {hud.delayedOffsideTeam && (
            <div className="flex items-center px-2.5 bg-amber-500/20 border-l border-amber-400/40 text-amber-300 font-display text-xs font-extrabold tracking-wider whitespace-nowrap">
              DELAYED OFFSIDE
            </div>
          )}
          {hud.lastShotMph !== null && (
            <div className="hidden md:flex items-center px-2.5 bg-emerald-500/15 border-l border-white/10 text-emerald-300 font-mono-tabular text-xs font-bold whitespace-nowrap">
              {hud.lastShotMph} MPH
            </div>
          )}
        </div>

        {/* Right: Active Player / Goalie Telemetry & Broadcast Controls */}
        <div className="flex items-center gap-2 bg-[#0D1422] border border-white/10 rounded-lg px-3 py-1.5 shadow-lg">
          {controlScheme === 'WATCH' ? (
            <div className="hidden lg:flex items-center gap-2 text-xs text-slate-300 border-r border-white/10 pr-3">
              <span className="font-semibold text-amber-400 whitespace-nowrap">TV BROADCAST</span>
              <span className="text-slate-600">·</span>
              <span className="whitespace-nowrap">{homeTeam.city} Arena</span>
            </div>
          ) : controlScheme === 'GOALIE' ? (
            <div className="hidden lg:flex items-center gap-2.5 text-xs text-slate-300 font-mono-tabular border-r border-white/10 pr-3">
              <span className="whitespace-nowrap">
                G #{hud.controlledPlayerNumber} {hud.controlledPlayerName}
              </span>
              {xFactorLabel && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-amber-400 font-sans font-semibold whitespace-nowrap">{xFactorLabel}</span>
                </>
              )}
              <span className="text-slate-600">·</span>
              <span className="whitespace-nowrap">SV {homeSavePct}%</span>
              <span className="text-slate-600">·</span>
              <span className={hud.goalieButterflyActive ? 'text-amber-400 font-semibold whitespace-nowrap' : 'text-sky-400 whitespace-nowrap'}>
                {hud.goalieButterflyActive ? 'BUTTERFLY' : 'STAND-UP'}
              </span>
            </div>
          ) : (
            <div className="hidden lg:flex items-center gap-2.5 text-xs text-slate-300 border-r border-white/10 pr-3">
              <span className="font-mono-tabular whitespace-nowrap">
                #{hud.controlledPlayerNumber} {hud.controlledPlayerName}
              </span>
              {xFactorLabel && (
                <span className="text-amber-400 font-semibold whitespace-nowrap">
                  · {xFactorLabel}
                </span>
              )}
              <div className="w-14 h-1.5 bg-slate-800 rounded-full overflow-hidden shrink-0">
                <div
                  className="h-full bg-sky-400 transition-all duration-100"
                  style={{ width: `${Math.round(hud.controlledPlayerStamina)}%` }}
                />
              </div>
            </div>
          )}

          <button
            onClick={onCycleCamera}
            className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-white/15 bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            title="Switch Camera Angle"
          >
            <Video className="w-3.5 h-3.5" />
            {cameraLabel}
          </button>

          {controlScheme === 'SKATER' && !hud.isShootout && (
            <button
              onClick={onToggleGoaliePull}
              className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-white/15 bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
              title="Pull or return goalie (G)"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              {hud.homeGoaliePulled ? 'Return G' : 'Pull G'}
            </button>
          )}

          <button
            onClick={onToggleMute}
            className="p-1.5 rounded-md border border-white/10 bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors shrink-0"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onTogglePause}
            className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-white/15 bg-slate-800/80 hover:bg-slate-700 text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </button>

          <button
            onClick={onQuitToMenu}
            className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-white/10 hover:bg-white/10 text-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            Exit
          </button>
        </div>
      </div>

      {/* Live Broadcast Save Callout when Goalie makes big save */}
      {hud.goalieSaveMessage && (
        <div className="flex items-center justify-between bg-[#0B111C]/95 border border-sky-400/25 rounded-lg px-4 py-1 text-xs">
          <span className="font-display text-sm font-extrabold tracking-wide text-sky-400">
            {hud.goalieSaveMessage}
          </span>
          <span className="text-slate-400 font-mono-tabular">
            {homeTeam.tricode} SV {homeSavePct}%
          </span>
        </div>
      )}
    </div>
  );
};
