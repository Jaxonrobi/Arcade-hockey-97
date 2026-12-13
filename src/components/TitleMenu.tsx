import React, { useState } from 'react';
import { Trophy, Shield, Play, Swords, Users, Award, Tv } from 'lucide-react';
import { NHL_TEAMS } from '../data/teams';
import {
  CameraMode,
  CareerRecords,
  ControlScheme,
  Difficulty,
  GameMode,
  MatchConfig,
  RinkFormat,
} from '../types/hockey';
import { TeamCrest } from './TeamCrest';

interface TitleMenuProps {
  records: CareerRecords;
  hasActivePlayoff: boolean;
  onStartMatch: (config: MatchConfig) => void;
  onOpenPlayoffs: (
    userTeamId: string,
    controlScheme: 'SKATER' | 'GOALIE',
    difficulty: Difficulty
  ) => void;
  onResetRecords: () => void;
}

const ARENA_COVER_SRC = '/src/assets/images/nhl27_arena_cover_1797138318372.jpg';

export const TitleMenu: React.FC<TitleMenuProps> = ({
  records,
  hasActivePlayoff,
  onStartMatch,
  onOpenPlayoffs,
  onResetRecords,
}) => {
  const [selectedMode, setSelectedMode] = useState<GameMode>('QUICK_PLAY');
  const [homeTeamId, setHomeTeamId] = useState<string>('edm');
  const [awayTeamId, setAwayTeamId] = useState<string>('fla');
  const [controlScheme, setControlScheme] = useState<ControlScheme>('SKATER');
  const [difficulty, setDifficulty] = useState<Difficulty>('PRO');
  const [format, setFormat] = useState<RinkFormat>('5v5');
  const [periodSeconds, setPeriodSeconds] = useState<number>(90);
  const [authenticRules, setAuthenticRules] = useState<boolean>(true);
  const [cameraMode, setCameraMode] = useState<CameraMode>('DYNAMIC');
  const [shootoutRole, setShootoutRole] = useState<'SKATER' | 'GOALIE'>('GOALIE');
  const [showRecords, setShowRecords] = useState<boolean>(false);

  const homeTeam = NHL_TEAMS.find((t) => t.id === homeTeamId) || NHL_TEAMS[0];
  const awayTeam = NHL_TEAMS.find((t) => t.id === awayTeamId) || NHL_TEAMS[3];

  const handleLaunch = () => {
    if (selectedMode === 'PLAYOFFS') {
      onOpenPlayoffs(
        homeTeamId,
        controlScheme === 'GOALIE' ? 'GOALIE' : 'SKATER',
        difficulty
      );
      return;
    }

    const effectiveScheme: ControlScheme =
      selectedMode === 'GOALIE_MODE'
        ? 'GOALIE'
        : selectedMode === 'BROADCAST'
        ? 'WATCH'
        : selectedMode === 'SHOOTOUT'
        ? shootoutRole
        : controlScheme;

    const effectiveCam: CameraMode =
      effectiveScheme === 'GOALIE' && cameraMode === 'DYNAMIC'
        ? 'GOALIE_CAM'
        : effectiveScheme === 'TWO_PLAYER'
        ? 'OVERHEAD'
        : selectedMode === 'BROADCAST' && cameraMode === 'DYNAMIC'
        ? 'TV_BROADCAST'
        : cameraMode;

    onStartMatch({
      mode: selectedMode,
      controlScheme: effectiveScheme,
      homeTeamId,
      awayTeamId: awayTeamId === homeTeamId ? NHL_TEAMS.find((t) => t.id !== homeTeamId)!.id : awayTeamId,
      difficulty,
      periodSeconds,
      format,
      goalieShootoutRounds: 5,
      authenticRules,
      cameraMode: effectiveCam,
    });
  };

  return (
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      {/* Top Bar Contract */}
      <header className="w-full border-b border-white/10 bg-[#0B111C]/90 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-2xl font-extrabold tracking-wider text-white whitespace-nowrap shrink-0">
            NHL 27
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <button
              onClick={() => {
                setShowRecords(false);
                setSelectedMode('QUICK_PLAY');
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                !showRecords && selectedMode === 'QUICK_PLAY'
                  ? 'text-white border-b-2 border-amber-400'
                  : ''
              }`}
            >
              Quick Match
            </button>
            <button
              onClick={() => {
                setShowRecords(false);
                setSelectedMode('GOALIE_MODE');
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                !showRecords && selectedMode === 'GOALIE_MODE'
                  ? 'text-white border-b-2 border-amber-400'
                  : ''
              }`}
            >
              Goalie Mode
            </button>
            <button
              onClick={() => {
                setShowRecords(false);
                setSelectedMode('BROADCAST');
                setCameraMode('TV_BROADCAST');
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                !showRecords && selectedMode === 'BROADCAST'
                  ? 'text-white border-b-2 border-amber-400'
                  : ''
              }`}
            >
              Broadcast
            </button>
            <button
              onClick={() => {
                setShowRecords(false);
                setSelectedMode('PLAYOFFS');
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                !showRecords && selectedMode === 'PLAYOFFS'
                  ? 'text-white border-b-2 border-amber-400'
                  : ''
              }`}
            >
              Playoff Cup
            </button>
            <button
              onClick={() => setShowRecords(true)}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                showRecords ? 'text-white border-b-2 border-amber-400' : ''
              }`}
            >
              Career Stats
            </button>
          </nav>

          <button
            onClick={handleLaunch}
            className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            Drop the Puck
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-8 flex flex-col gap-8">
        {/* Hero Broadcast Banner */}
        <section className="relative rounded-2xl overflow-hidden border border-white/10 min-h-[245px] flex items-end bg-[#111927]">
          <img
            src={ARENA_COVER_SRC}
            alt="NHL 27 ice hockey arena under bright overhead lights"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090E16] via-[#090E16]/70 to-transparent" />

          <div className="relative z-10 w-full p-6 md:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="text-xs font-medium text-amber-400 mb-2 flex flex-wrap items-center gap-2">
                <span>2026-27 Season</span>
                <span aria-hidden="true">·</span>
                <span>Skill Stick & Zone Pressure</span>
                <span aria-hidden="true">·</span>
                <span>X-Factor Abilities</span>
                <span aria-hidden="true">·</span>
                <span>Be A Goalie</span>
              </div>
              <h1 className="font-display text-4xl md:text-6xl font-extrabold tracking-tight text-white leading-[0.95] text-balance">
                Own the Crease. Command the Ice.
              </h1>
              <p className="mt-3 text-sm md:text-base text-slate-300 max-w-xl leading-relaxed">
                Attack north-south with dynamic broadcast cameras, mouse Skill Stick shooting,
                offensive zone pressure meters, interactive faceoffs, and full Goalie Mode.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'QUICK_PLAY', label: 'Quick Match', icon: Swords },
                  { id: 'GOALIE_MODE', label: 'Be A Goalie', icon: Shield },
                  { id: 'BROADCAST', label: 'Watch Broadcast', icon: Tv },
                  { id: 'PLAYOFFS', label: 'Playoff Cup', icon: Trophy },
                  { id: 'SHOOTOUT', label: 'Shootout', icon: Award },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => {
                    setShowRecords(false);
                    setSelectedMode(id);
                    if (id === 'BROADCAST') setCameraMode('TV_BROADCAST');
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 border ${
                    !showRecords && selectedMode === id
                      ? 'bg-white text-slate-950 border-white'
                      : 'bg-[#111927]/85 text-slate-200 border-white/15 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {showRecords ? (
          <section className="bg-[#111927] border border-white/10 rounded-2xl p-6 md:p-8 flex flex-col gap-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Career Records & Goalie Ledger
                </h2>
                <p className="text-sm text-slate-400">
                  Saved locally across Quick Matches, Goalie Mode, and Playoff Cup runs.
                </p>
              </div>
              <button
                onClick={onResetRecords}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-white/15 hover:bg-white/10 text-slate-300 transition-colors whitespace-nowrap"
              >
                Reset Stats
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <StatTile label="Games Played" value={String(records.gamesPlayed)} />
              <StatTile label="Total Wins" value={String(records.wins)} />
              <StatTile label="Goals Scored" value={String(records.goalsScored)} />
              <StatTile label="Fastest Slapshot" value={`${records.fastestSlapshotMph} MPH`} />
              <StatTile label="Cup Championships" value={String(records.cupChampionships)} />
              <StatTile label="Goalie Starts" value={String(records.goalieGames)} />
              <StatTile label="Goalie Saves" value={String(records.goalieSaves)} />
              <StatTile
                label="Best Goalie SV%"
                value={records.bestGoalieSavePct > 0 ? `${records.bestGoalieSavePct.toFixed(1)}%` : '—'}
              />
            </div>
          </section>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left 7 Cols: Matchup Selector */}
            <div className="lg:col-span-7 bg-[#111927] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-2xl font-bold text-white">
                    {selectedMode === 'PLAYOFFS' ? 'Select Your Franchise' : 'Matchup Selection'}
                  </h2>
                  <span className="text-xs text-slate-400">
                    {selectedMode === 'GOALIE_MODE'
                      ? `Controlling ${homeTeam.goalieName} (#${homeTeam.goalieNumber})`
                      : `${homeTeam.city} vs ${awayTeam.city}`}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  <div className="bg-[#0B111C] border border-white/10 rounded-xl p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>{selectedMode === 'GOALIE_MODE' ? 'Your Crease' : 'Home Team'}</span>
                      <span className="font-mono-tabular">
                        OVR {Math.round((homeTeam.offenseRating + homeTeam.defenseRating + homeTeam.goalieRating) / 3)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <TeamCrest team={homeTeam} size={48} />
                      <div>
                        <div className="font-display text-xl font-bold text-white leading-tight">
                          {homeTeam.city} {homeTeam.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {selectedMode === 'GOALIE_MODE'
                            ? `G: #${homeTeam.goalieNumber} ${homeTeam.goalieName} (${homeTeam.goalieRating})`
                            : `Star: ${homeTeam.starPlayer}`}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs font-mono-tabular">
                      <div>OFF {homeTeam.offenseRating}</div>
                      <div>DEF {homeTeam.defenseRating}</div>
                      <div>GOL {homeTeam.goalieRating}</div>
                    </div>
                    <div className="pt-2 border-t border-white/10 space-y-1">
                      <div className="text-[11px] font-medium text-slate-400">Starting Lineup</div>
                      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-slate-300">
                        {homeTeam.roster.map((p) => (
                          <div key={p.id} className="truncate font-mono-tabular">
                            <span className="text-slate-500">{p.position}</span> #{p.number} {p.name}
                          </div>
                        ))}
                        <div className="truncate font-mono-tabular">
                          <span className="text-slate-500">G</span> #{homeTeam.goalieNumber} {homeTeam.goalieName}
                        </div>
                      </div>
                    </div>
                  </div>

                  {selectedMode !== 'PLAYOFFS' ? (
                    <div className="bg-[#0B111C] border border-white/10 rounded-xl p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>Opponent</span>
                        <span className="font-mono-tabular">
                          OVR {Math.round((awayTeam.offenseRating + awayTeam.defenseRating + awayTeam.goalieRating) / 3)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <TeamCrest team={awayTeam} size={48} />
                        <div>
                          <div className="font-display text-xl font-bold text-white leading-tight">
                            {awayTeam.city} {awayTeam.name}
                          </div>
                          <div className="text-xs text-slate-400">
                            Star: {awayTeam.starPlayer}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs font-mono-tabular">
                        <div>OFF {awayTeam.offenseRating}</div>
                        <div>DEF {awayTeam.defenseRating}</div>
                        <div>GOL {awayTeam.goalieRating}</div>
                      </div>
                      <div className="pt-2 border-t border-white/10 space-y-1">
                        <div className="text-[11px] font-medium text-slate-400">Starting Lineup</div>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-slate-300">
                          {awayTeam.roster.map((p) => (
                            <div key={p.id} className="truncate font-mono-tabular">
                              <span className="text-slate-500">{p.position}</span> #{p.number} {p.name}
                            </div>
                          ))}
                          <div className="truncate font-mono-tabular">
                            <span className="text-slate-500">G</span> #{awayTeam.goalieNumber} {awayTeam.goalieName}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#0B111C] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-2">
                      <div className="text-xs text-amber-400 font-semibold">8-Team Knockout Cup</div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Battle through Quarterfinals, Conference Finals, and the Cup Final. Win 3
                        straight matchups to hoist the championship trophy.
                      </p>
                      <div className="text-xs text-slate-400">
                        {hasActivePlayoff ? 'Saved tournament in progress' : 'New bracket ready'}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="text-xs font-medium text-slate-400">Choose Home Team</div>
                  <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
                    {NHL_TEAMS.map((t) => (
                      <button
                        key={`home-${t.id}`}
                        onClick={() => setHomeTeamId(t.id)}
                        className={`p-2 rounded-lg border flex flex-col items-center gap-1 transition-colors ${
                          homeTeamId === t.id
                            ? 'bg-slate-800 border-amber-400'
                            : 'bg-[#0B111C] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <TeamCrest team={t} size={30} />
                        <span className="font-display text-xs font-bold text-white">
                          {t.tricode}
                        </span>
                      </button>
                    ))}
                  </div>

                  {selectedMode !== 'PLAYOFFS' && (
                    <>
                      <div className="text-xs font-medium text-slate-400 pt-2">
                        Choose Opponent
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
                        {NHL_TEAMS.map((t) => (
                          <button
                            key={`away-${t.id}`}
                            disabled={t.id === homeTeamId}
                            onClick={() => setAwayTeamId(t.id)}
                            className={`p-2 rounded-lg border flex flex-col items-center gap-1 transition-colors ${
                              awayTeamId === t.id
                                ? 'bg-slate-800 border-sky-400'
                                : t.id === homeTeamId
                                ? 'bg-[#0B111C]/40 border-white/5 opacity-35 cursor-not-allowed'
                                : 'bg-[#0B111C] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <TeamCrest team={t} size={30} />
                            <span className="font-display text-xs font-bold text-white">
                              {t.tricode}
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Right 5 Cols: NHL 27 Rules, Camera, Controls & Launch */}
            <div className="lg:col-span-5 bg-[#111927] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-4">
                <h2 className="font-display text-2xl font-bold text-white">
                  Gameplay & Broadcast Setup
                </h2>

                {(selectedMode === 'QUICK_PLAY' || selectedMode === 'PLAYOFFS') && (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-slate-400">Control Mode</label>
                    <div className="grid grid-cols-3 gap-1.5 bg-[#0B111C] p-1 rounded-lg border border-white/10">
                      <button
                        onClick={() => setControlScheme('SKATER')}
                        className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          controlScheme === 'SKATER' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        1P Skater
                      </button>
                      <button
                        onClick={() => setControlScheme('GOALIE')}
                        className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          controlScheme === 'GOALIE' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Goalie Mode
                      </button>
                      {selectedMode === 'QUICK_PLAY' && (
                        <button
                          onClick={() => setControlScheme('TWO_PLAYER')}
                          className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap flex items-center justify-center gap-1 ${
                            controlScheme === 'TWO_PLAYER' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5" />
                          2P Local
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {selectedMode === 'SHOOTOUT' && (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-slate-400">
                      Shootout Role (5 Rounds)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 bg-[#0B111C] p-1 rounded-lg border border-white/10">
                      <button
                        onClick={() => setShootoutRole('GOALIE')}
                        className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          shootoutRole === 'GOALIE' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Play as Goalie
                      </button>
                      <button
                        onClick={() => setShootoutRole('SKATER')}
                        className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          shootoutRole === 'SKATER' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Play as Shooter
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-slate-400">Difficulty</label>
                    <div className="grid grid-cols-3 gap-1 bg-[#0B111C] p-1 rounded-lg border border-white/10">
                      {(['ROOKIE', 'PRO', 'ALL_STAR'] as Difficulty[]).map((d) => (
                        <button
                          key={d}
                          onClick={() => setDifficulty(d)}
                          className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                            difficulty === d ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {d === 'ALL_STAR' ? 'All-Star' : d === 'PRO' ? 'Pro' : 'Rookie'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-slate-400">Broadcast Camera</label>
                    <div className="grid grid-cols-3 gap-1 bg-[#0B111C] p-1 rounded-lg border border-white/10">
                      {(['TV_BROADCAST', 'DYNAMIC', 'OVERHEAD'] as CameraMode[]).map((cam) => (
                        <button
                          key={cam}
                          onClick={() => setCameraMode(cam)}
                          className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                            cameraMode === cam ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {cam === 'TV_BROADCAST' ? 'TV Angle' : cam === 'DYNAMIC' ? 'Dynamic' : 'Full Ice'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {selectedMode !== 'SHOOTOUT' && (
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-slate-400">Format</label>
                      <div className="grid grid-cols-2 gap-1 bg-[#0B111C] p-1 rounded-lg border border-white/10">
                        {(['5v5', '3v3'] as RinkFormat[]).map((f) => (
                          <button
                            key={f}
                            onClick={() => setFormat(f)}
                            className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                              format === f ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-slate-400">Period</label>
                      <div className="grid grid-cols-3 gap-1 bg-[#0B111C] p-1 rounded-lg border border-white/10">
                        {[60, 90, 120].map((sec) => (
                          <button
                            key={sec}
                            onClick={() => setPeriodSeconds(sec)}
                            className={`py-1.5 text-[11px] font-semibold rounded-md font-mono-tabular transition-colors ${
                              periodSeconds === sec ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {sec === 60 ? '1m' : sec === 90 ? '1.5m' : '2m'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-slate-400">NHL Rules</label>
                      <button
                        onClick={() => setAuthenticRules((r) => !r)}
                        className={`py-1.5 px-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                          authenticRules
                            ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                            : 'bg-[#0B111C] border-white/10 text-slate-400'
                        }`}
                      >
                        {authenticRules ? 'Offside/Icing On' : 'Arcade Off'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Contextual Controls Reference */}
                <div className="bg-[#0B111C] border border-white/10 rounded-xl p-4 text-xs text-slate-300 space-y-2">
                  <div className="font-semibold text-white">
                    {selectedMode === 'BROADCAST'
                      ? 'TV Broadcast Mode (AI vs AI)'
                      : selectedMode === 'GOALIE_MODE' ||
                        (selectedMode !== 'SHOOTOUT' && controlScheme === 'GOALIE') ||
                        (selectedMode === 'SHOOTOUT' && shootoutRole === 'GOALIE')
                      ? 'Goalie Mode Controls'
                      : controlScheme === 'TWO_PLAYER' && selectedMode === 'QUICK_PLAY'
                      ? '2-Player Shared Keyboard'
                      : 'Skill Stick & Skater Controls'}
                  </div>

                  {selectedMode === 'BROADCAST' ? (
                    <p className="text-slate-400 leading-relaxed">
                      Sit back and watch a live CPU vs CPU NHL 27 matchup in front of a packed home
                      arena. Fans wave rally towels and the home goal horn blasts whenever {homeTeam.city} scores.
                    </p>
                  ) : selectedMode === 'GOALIE_MODE' ||
                  (selectedMode !== 'SHOOTOUT' && controlScheme === 'GOALIE') ||
                  (selectedMode === 'SHOOTOUT' && shootoutRole === 'GOALIE') ? (
                    <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-slate-400">
                      <span><strong className="text-slate-200">WASD / Arrows</strong> T-Push</span>
                      <span><strong className="text-slate-200">Hold Shift / R-Click</strong> Auto-Square</span>
                      <span><strong className="text-slate-200">Space / L-Click</strong> Butterfly</span>
                      <span><strong className="text-slate-200">Q / E · F</strong> Lunge / Outlet Pass</span>
                    </div>
                  ) : controlScheme === 'TWO_PLAYER' && selectedMode === 'QUICK_PLAY' ? (
                    <div className="space-y-1 text-slate-400">
                      <div><strong className="text-sky-400">P1 (Up):</strong> WASD Move · F Pass · G Shoot · H Hit/Deke</div>
                      <div><strong className="text-amber-400">P2 (Down):</strong> Arrows Move · J Pass · K Shoot · L Hit/Deke</div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-slate-400">
                      <span><strong className="text-slate-200">WASD + Mouse</strong> Skate & Aim</span>
                      <span><strong className="text-slate-200">L-Click / Space</strong> Slapshot</span>
                      <span><strong className="text-slate-200">R-Click / J</strong> Pass & Switch</span>
                      <span><strong className="text-slate-200">L / E</strong> Check / Deke</span>
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={handleLaunch}
                className="w-full py-3.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-extrabold tracking-wide transition-colors flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5 fill-current" />
                {selectedMode === 'PLAYOFFS'
                  ? hasActivePlayoff
                    ? 'Open Playoff Bracket'
                    : 'Start Playoff Cup'
                  : selectedMode === 'BROADCAST'
                  ? 'Watch Live Broadcast'
                  : selectedMode === 'GOALIE_MODE'
                  ? 'Enter Crease (Goalie Mode)'
                  : selectedMode === 'SHOOTOUT'
                  ? 'Start Shootout'
                  : 'Drop the Puck'}
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

const StatTile: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="bg-[#0B111C] border border-white/10 rounded-xl p-4">
    <div className="text-xs text-slate-400 mb-1">{label}</div>
    <div className="font-display text-3xl font-extrabold text-white font-mono-tabular">
      {value}
    </div>
  </div>
);
