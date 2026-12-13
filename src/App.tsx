import React, { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { MatchSummaryModal } from './components/MatchSummaryModal';
import { PlayoffBracketModal } from './components/PlayoffBracketModal';
import { RinkCanvas } from './components/RinkCanvas';
import { ScorebugHUD } from './components/ScorebugHUD';
import { TitleMenu } from './components/TitleMenu';
import { getTeamById, NHL_TEAMS } from './data/teams';
import { HockeyEngine } from './engine/hockeyEngine';
import {
  CameraMode,
  CareerRecords,
  Difficulty,
  GameState,
  LiveHudSnapshot,
  MatchConfig,
  MatchStats,
  PlayoffBracket,
  PlayoffSeries,
} from './types/hockey';

const RECORDS_STORAGE_KEY = 'nhl27_career_records_v1';
const PLAYOFF_STORAGE_KEY = 'nhl27_playoff_bracket_v1';

const DEFAULT_RECORDS: CareerRecords = {
  gamesPlayed: 0,
  wins: 0,
  goalsScored: 0,
  fastestSlapshotMph: 0,
  cupChampionships: 0,
  goalieGames: 0,
  goalieSaves: 0,
  goalieShutouts: 0,
  bestGoalieSavePct: 0,
};

function loadRecords(): CareerRecords {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return DEFAULT_RECORDS;
    return { ...DEFAULT_RECORDS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_RECORDS;
  }
}

function loadPlayoffBracket(): PlayoffBracket | null {
  try {
    const raw = localStorage.getItem(PLAYOFF_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function createBracket(
  userTeamId: string,
  controlScheme: 'SKATER' | 'GOALIE',
  difficulty: Difficulty
): PlayoffBracket {
  const others = NHL_TEAMS.filter((t) => t.id !== userTeamId).map((t) => t.id);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const seeded = [userTeamId, ...others];
  const qf: PlayoffSeries[] = [
    { id: 'qf-1', round: 1, topTeamId: seeded[0], bottomTeamId: seeded[7], winnerId: null, topScore: 0, bottomScore: 0 },
    { id: 'qf-2', round: 1, topTeamId: seeded[3], bottomTeamId: seeded[4], winnerId: null, topScore: 0, bottomScore: 0 },
    { id: 'qf-3', round: 1, topTeamId: seeded[1], bottomTeamId: seeded[6], winnerId: null, topScore: 0, bottomScore: 0 },
    { id: 'qf-4', round: 1, topTeamId: seeded[2], bottomTeamId: seeded[5], winnerId: null, topScore: 0, bottomScore: 0 },
  ];
  return {
    userTeamId,
    controlScheme,
    difficulty,
    currentRound: 1,
    series: qf,
    championId: null,
  };
}

function simCpuSeries(series: PlayoffSeries): PlayoffSeries {
  const top = getTeamById(series.topTeamId);
  const bot = getTeamById(series.bottomTeamId);
  const topOvr = top.offenseRating + top.defenseRating + top.goalieRating;
  const botOvr = bot.offenseRating + bot.defenseRating + bot.goalieRating;
  const topWinProb = 0.5 + (topOvr - botOvr) * 0.012;
  const topWins = Math.random() < topWinProb;
  const loserGoals = Math.floor(Math.random() * 3) + 1;
  const winnerGoals = loserGoals + Math.floor(Math.random() * 2) + 1;
  return {
    ...series,
    winnerId: topWins ? series.topTeamId : series.bottomTeamId,
    topScore: topWins ? winnerGoals : loserGoals,
    bottomScore: topWins ? loserGoals : winnerGoals,
  };
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [records, setRecords] = useState<CareerRecords>(loadRecords);
  const [playoffBracket, setPlayoffBracket] = useState<PlayoffBracket | null>(loadPlayoffBracket);
  const [showBracketModal, setShowBracketModal] = useState<boolean>(false);

  const [matchConfig, setMatchConfig] = useState<MatchConfig | null>(null);
  const [hud, setHud] = useState<LiveHudSnapshot | null>(null);
  const [summaryStats, setSummaryStats] = useState<MatchStats | null>(null);
  const [endedPeriod, setEndedPeriod] = useState<number>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('DYNAMIC');

  const engineRef = useRef<HockeyEngine | null>(null);
  const [engineInstanceId, setEngineInstanceId] = useState<number>(0);

  useEffect(() => {
    try {
      localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // ignore
    }
  }, [records]);

  useEffect(() => {
    try {
      if (playoffBracket) {
        localStorage.setItem(PLAYOFF_STORAGE_KEY, JSON.stringify(playoffBracket));
      } else {
        localStorage.removeItem(PLAYOFF_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [playoffBracket]);

  const advancePlayoffWithResult = useCallback(
    (winnerSide: 'home' | 'away', stats: MatchStats, cfg: MatchConfig) => {
      if (!playoffBracket) return;
      const userWon = winnerSide === 'home';
      const round = playoffBracket.currentRound;
      if (round > 3) return;

      const updatedSeries = playoffBracket.series.map((s) => {
        if (
          s.round === round &&
          s.winnerId === null &&
          (s.topTeamId === cfg.homeTeamId || s.bottomTeamId === cfg.homeTeamId)
        ) {
          const userIsTop = s.topTeamId === cfg.homeTeamId;
          return {
            ...s,
            topScore: userIsTop ? stats.homeScore : stats.awayScore,
            bottomScore: userIsTop ? stats.awayScore : stats.homeScore,
            winnerId: userWon ? cfg.homeTeamId : cfg.awayTeamId,
          };
        }
        if (s.round === round && s.winnerId === null) {
          return simCpuSeries(s);
        }
        return s;
      });

      const currentRoundSeries = updatedSeries.filter((s) => s.round === round);
      let nextRound = round;
      let championId = playoffBracket.championId;

      if (round === 1 && currentRoundSeries.length === 4) {
        updatedSeries.push(
          {
            id: 'sf-1',
            round: 2,
            topTeamId: currentRoundSeries[0].winnerId!,
            bottomTeamId: currentRoundSeries[1].winnerId!,
            winnerId: null,
            topScore: 0,
            bottomScore: 0,
          },
          {
            id: 'sf-2',
            round: 2,
            topTeamId: currentRoundSeries[2].winnerId!,
            bottomTeamId: currentRoundSeries[3].winnerId!,
            winnerId: null,
            topScore: 0,
            bottomScore: 0,
          }
        );
        nextRound = 2;
      } else if (round === 2 && currentRoundSeries.length === 2) {
        updatedSeries.push({
          id: 'final-1',
          round: 3,
          topTeamId: currentRoundSeries[0].winnerId!,
          bottomTeamId: currentRoundSeries[1].winnerId!,
          winnerId: null,
          topScore: 0,
          bottomScore: 0,
        });
        nextRound = 3;
      } else if (round === 3 && currentRoundSeries.length === 1) {
        championId = currentRoundSeries[0].winnerId;
        nextRound = 4;
        if (championId === playoffBracket.userTeamId) {
          setRecords((prev) => ({
            ...prev,
            cupChampionships: prev.cupChampionships + 1,
          }));
        }
      }

      setPlayoffBracket({
        ...playoffBracket,
        currentRound: nextRound,
        series: updatedSeries,
        championId,
      });
    },
    [playoffBracket]
  );

  const launchEngine = useCallback(
    (config: MatchConfig) => {
      setMatchConfig(config);
      setCameraMode(config.cameraMode);
      setSummaryStats(null);

      const engine = new HockeyEngine(config, {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onPeriodEnd: (period, stats) => {
          setEndedPeriod(period);
          setSummaryStats(stats);
          setGameState('ROUND_SUMMARY');
        },
        onMatchEnd: (stats, winner) => {
          setSummaryStats(stats);
          setGameState('GAME_OVER');

          setRecords((prev) => {
            const isGoalie = config.controlScheme === 'GOALIE';
            const totalShotsFaced = stats.homeSaves + stats.awayScore;
            const savePct =
              totalShotsFaced > 0 ? (stats.homeSaves / totalShotsFaced) * 100 : 100;
            return {
              ...prev,
              gamesPlayed: prev.gamesPlayed + 1,
              wins: prev.wins + (winner === 'home' ? 1 : 0),
              goalsScored: prev.goalsScored + stats.homeScore,
              fastestSlapshotMph: Math.max(prev.fastestSlapshotMph, stats.fastestShotMph),
              goalieGames: prev.goalieGames + (isGoalie ? 1 : 0),
              goalieSaves: prev.goalieSaves + (isGoalie ? stats.homeSaves : 0),
              goalieShutouts:
                prev.goalieShutouts + (isGoalie && stats.awayScore === 0 ? 1 : 0),
              bestGoalieSavePct: isGoalie
                ? Math.max(prev.bestGoalieSavePct, savePct)
                : prev.bestGoalieSavePct,
            };
          });

          if (config.mode === 'PLAYOFFS') {
            advancePlayoffWithResult(winner, stats, config);
          }
        },
      });

      engineRef.current = engine;
      setEngineInstanceId((n) => n + 1);
      setGameState('PLAYING');
    },
    [advancePlayoffWithResult]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState]);

  const handleOpenPlayoffs = (
    userTeamId: string,
    controlScheme: 'SKATER' | 'GOALIE',
    difficulty: Difficulty
  ) => {
    if (!playoffBracket || playoffBracket.userTeamId !== userTeamId) {
      setPlayoffBracket(createBracket(userTeamId, controlScheme, difficulty));
    }
    setShowBracketModal(true);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleCycleCamera = () => {
    const order: CameraMode[] = ['TV_BROADCAST', 'DYNAMIC', 'OVERHEAD', 'GOALIE_CAM'];
    const next = order[(order.indexOf(cameraMode) + 1) % order.length];
    setCameraMode(next);
    if (engineRef.current) {
      engineRef.current.config.cameraMode = next;
    }
  };

  const handleContinuePeriod = () => {
    if (!engineRef.current) return;
    engineRef.current.startNextPeriod();
    setSummaryStats(null);
    setGameState('PLAYING');
  };

  const handlePlayAgain = () => {
    if (!matchConfig) return;
    launchEngine({ ...matchConfig, cameraMode });
  };

  const handleQuitToMenu = () => {
    engineRef.current = null;
    setGameState('TITLE_MENU');
  };

  if (gameState === 'TITLE_MENU' || !matchConfig || !engineRef.current || !hud) {
    return (
      <>
        <TitleMenu
          records={records}
          hasActivePlayoff={Boolean(playoffBracket && playoffBracket.currentRound <= 3)}
          onStartMatch={launchEngine}
          onOpenPlayoffs={handleOpenPlayoffs}
          onResetRecords={() => setRecords(DEFAULT_RECORDS)}
        />
        {showBracketModal && playoffBracket && (
          <PlayoffBracketModal
            bracket={playoffBracket}
            onPlayNextSeries={(opponentId) => {
              setShowBracketModal(false);
              launchEngine({
                mode: 'PLAYOFFS',
                controlScheme: playoffBracket.controlScheme,
                homeTeamId: playoffBracket.userTeamId,
                awayTeamId: opponentId,
                difficulty: playoffBracket.difficulty,
                periodSeconds: 90,
                format: '5v5',
                goalieShootoutRounds: 5,
                authenticRules: true,
                cameraMode:
                  playoffBracket.controlScheme === 'GOALIE' ? 'GOALIE_CAM' : 'DYNAMIC',
              });
            }}
            onResetBracket={() => {
              const fresh = createBracket(
                playoffBracket.userTeamId,
                playoffBracket.controlScheme,
                playoffBracket.difficulty
              );
              setPlayoffBracket(fresh);
            }}
            onClose={() => setShowBracketModal(false)}
          />
        )}
      </>
    );
  }

  const homeTeam = getTeamById(matchConfig.homeTeamId);
  const awayTeam = getTeamById(matchConfig.awayTeamId);

  return (
    <div className="min-h-screen bg-[#080D15] text-slate-100 flex flex-col justify-between p-3 md:p-5 gap-3">
      {/* Top Broadcast HUD */}
      <ScorebugHUD
        hud={hud}
        homeTeam={homeTeam}
        awayTeam={awayTeam}
        controlScheme={matchConfig.controlScheme}
        cameraMode={cameraMode}
        muted={muted}
        paused={gameState === 'PAUSED'}
        onCycleCamera={handleCycleCamera}
        onToggleMute={handleToggleMute}
        onTogglePause={() =>
          setGameState((prev) => (prev === 'PAUSED' ? 'PLAYING' : 'PAUSED'))
        }
        onToggleGoaliePull={() => engineRef.current?.toggleGoaliePull()}
        onQuitToMenu={handleQuitToMenu}
      />

      {/* Active Rink Viewport */}
      <div className="relative flex-1 flex items-center justify-center">
        <RinkCanvas
          key={engineInstanceId}
          engine={engineRef.current}
          paused={gameState !== 'PLAYING'}
        />

        {/* Interactive Faceoff Prompt Overlay */}
        {gameState === 'PLAYING' &&
          hud.faceoffActive &&
          hud.faceoffPrompt &&
          matchConfig.controlScheme !== 'WATCH' && (
            <div className="pointer-events-none absolute inset-x-0 top-6 flex justify-center">
              <div className="bg-[#090E16]/85 border border-amber-400/40 px-4 py-1.5 rounded-lg text-center shadow-lg">
                <span className="font-display text-base font-extrabold text-amber-400 tracking-wide">
                  {hud.faceoffPrompt}
                </span>
              </div>
            </div>
          )}

        {/* Pause Modal */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 z-30 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 rounded-2xl">
            <div className="w-full max-w-sm bg-[#111927] border border-white/15 rounded-2xl p-6 flex flex-col gap-4 text-center shadow-2xl">
              <h2 className="font-display text-3xl font-extrabold text-white">Game Paused</h2>
              <p className="text-xs text-slate-400">
                {matchConfig.controlScheme === 'WATCH'
                  ? 'TV Broadcast Mode · Watching CPU vs CPU action with live arena fans and home goal horn.'
                  : matchConfig.controlScheme === 'GOALIE'
                  ? 'Goalie Mode · Move with WASD, Hold Shift/R-Click for Auto-Square, Space/L-Click for Butterfly, Q/E to Lunge, F for Poke/Outlet Pass.'
                  : 'Skill Stick · Move with WASD, aim & stickhandle with Mouse, L-Click/Space to Slapshot, R-Click/J to Pass/Switch, L/E to Check/Deke.'}
              </p>
              <div className="flex flex-col gap-2 pt-2">
                <button
                  onClick={() => setGameState('PLAYING')}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors"
                >
                  Resume Match
                </button>
                <button
                  onClick={handlePlayAgain}
                  className="w-full py-2.5 rounded-xl border border-white/15 hover:bg-white/10 text-white font-semibold text-sm transition-colors"
                >
                  Restart Match
                </button>
                <button
                  onClick={handleQuitToMenu}
                  className="w-full py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 font-medium text-sm transition-colors"
                >
                  Exit to Main Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Interactive Controls Legend */}
      <footer className="w-full max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 px-1">
        {matchConfig.controlScheme === 'GOALIE' ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <span><strong className="text-slate-200">WASD / Arrows</strong> T-Push</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-slate-200">Hold Shift / R-Click</strong> Auto-Square</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-slate-200">Space / L-Click</strong> Butterfly</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-slate-200">Q / E</strong> Lunge Left / Right</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-slate-200">F</strong> Poke / Outlet Pass</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onMouseDown={() => engineRef.current?.handleKeyDown('KeyQ')}
                onMouseUp={() => engineRef.current?.handleKeyUp('KeyQ')}
                className="px-3 py-1.5 rounded-lg bg-[#111927] border border-white/15 hover:bg-slate-800 text-slate-200 font-medium whitespace-nowrap"
              >
                Lunge Left (Q)
              </button>
              <button
                onMouseDown={() => engineRef.current?.handleKeyDown('Space')}
                onMouseUp={() => engineRef.current?.handleKeyUp('Space')}
                onMouseLeave={() => engineRef.current?.handleKeyUp('Space')}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 text-amber-300 font-semibold whitespace-nowrap"
              >
                Hold Butterfly (Space)
              </button>
              <button
                onMouseDown={() => engineRef.current?.handleKeyDown('KeyE')}
                onMouseUp={() => engineRef.current?.handleKeyUp('KeyE')}
                className="px-3 py-1.5 rounded-lg bg-[#111927] border border-white/15 hover:bg-slate-800 text-slate-200 font-medium whitespace-nowrap"
              >
                Lunge Right (E)
              </button>
              <button
                onClick={() => {
                  engineRef.current?.handleKeyDown('KeyF');
                  engineRef.current?.handleKeyUp('KeyF');
                }}
                className="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 hover:bg-sky-500/30 text-sky-300 font-semibold whitespace-nowrap"
              >
                Poke / Pass (F)
              </button>
            </div>
          </>
        ) : matchConfig.controlScheme === 'TWO_PLAYER' ? (
          <div className="flex flex-wrap items-center justify-between w-full gap-3">
            <span>
              <strong className="text-sky-400">P1 ({homeTeam.tricode} Up):</strong> WASD Move · F Pass/Switch · Hold G Slapshot · H Hit/Deke
            </span>
            <span>
              <strong className="text-amber-400">P2 ({awayTeam.tricode} Down):</strong> Arrows Move · J Pass/Switch · Hold K Slapshot · L Hit/Deke
            </span>
          </div>
        ) : matchConfig.controlScheme === 'WATCH' ? (
          <div className="flex flex-wrap items-center justify-between w-full gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-amber-400 font-semibold">Live TV Broadcast</span>
              <span aria-hidden="true">·</span>
              <span>
                Home Crowd & Goal Horn active for <strong className="text-white">{homeTeam.city} {homeTeam.name}</strong>
              </span>
            </div>
            <button
              onClick={() => {
                if (engineRef.current) {
                  engineRef.current.config.controlScheme = 'SKATER';
                }
                setMatchConfig((prev) => (prev ? { ...prev, controlScheme: 'SKATER' } : prev));
              }}
              className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap"
            >
              Jump In & Play ({homeTeam.tricode})
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <span><strong className="text-slate-200">WASD</strong> Skate</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-slate-200">Shift</strong> Hustle</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-slate-200">Mouse / L-Click</strong> Aim & Slapshot</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-slate-200">R-Click / J</strong> Pass & One-Timer</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-slate-200">L / E</strong> Check / Deke</span>
            </div>
            <span className="text-slate-500">Esc to Pause</span>
          </>
        )}
      </footer>

      {(gameState === 'ROUND_SUMMARY' || gameState === 'GAME_OVER') && summaryStats && (
        <MatchSummaryModal
          mode={gameState === 'ROUND_SUMMARY' ? 'INTERMISSION' : 'FINAL'}
          endedPeriod={endedPeriod}
          homeTeam={homeTeam}
          awayTeam={awayTeam}
          stats={summaryStats}
          controlScheme={matchConfig.controlScheme}
          isPlayoffMatch={matchConfig.mode === 'PLAYOFFS'}
          onContinuePeriod={handleContinuePeriod}
          onPlayAgain={handlePlayAgain}
          onReturnToMenu={handleQuitToMenu}
          onReturnToBracket={() => {
            engineRef.current = null;
            setGameState('TITLE_MENU');
            setShowBracketModal(true);
          }}
        />
      )}
    </div>
  );
}
