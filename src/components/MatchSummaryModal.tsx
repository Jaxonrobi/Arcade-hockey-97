import React from 'react';
import { RotateCcw, ArrowRight, Home, Trophy } from 'lucide-react';
import { ControlScheme, MatchStats, Team } from '../types/hockey';
import { TeamCrest } from './TeamCrest';

interface MatchSummaryModalProps {
  mode: 'INTERMISSION' | 'FINAL';
  endedPeriod: number;
  homeTeam: Team;
  awayTeam: Team;
  stats: MatchStats;
  controlScheme: ControlScheme;
  isPlayoffMatch: boolean;
  onContinuePeriod?: () => void;
  onPlayAgain: () => void;
  onReturnToMenu: () => void;
  onReturnToBracket?: () => void;
}

export const MatchSummaryModal: React.FC<MatchSummaryModalProps> = ({
  mode,
  endedPeriod,
  homeTeam,
  awayTeam,
  stats,
  controlScheme,
  isPlayoffMatch,
  onContinuePeriod,
  onPlayAgain,
  onReturnToMenu,
  onReturnToBracket,
}) => {
  const userWon = stats.homeScore > stats.awayScore;
  const homeSavePct =
    stats.homeSaves + stats.awayScore > 0
      ? ((stats.homeSaves / (stats.homeSaves + stats.awayScore)) * 100).toFixed(1)
      : '100.0';
  const awaySavePct =
    stats.awaySaves + stats.homeScore > 0
      ? ((stats.awaySaves / (stats.awaySaves + stats.homeScore)) * 100).toFixed(1)
      : '100.0';

  const totalFaceoffs = Math.max(1, stats.homeFaceoffsWon + stats.awayFaceoffsWon);
  const homeFoPct = Math.round((stats.homeFaceoffsWon / totalFaceoffs) * 100);

  return (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-[680px] bg-[#111927] border border-white/15 rounded-2xl p-6 md:p-8 flex flex-col gap-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <div className="text-xs font-medium text-amber-400">
              {mode === 'INTERMISSION'
                ? endedPeriod === 3
                  ? 'Regulation Complete · Overtime Next'
                  : `End of Period ${endedPeriod}`
                : userWon
                ? `${homeTeam.city} Victory`
                : `${awayTeam.city} Victory`}
            </div>
            <h2 className="font-display text-3xl font-extrabold text-white">
              {mode === 'INTERMISSION'
                ? endedPeriod === 3
                  ? '3v3 Sudden-Death Overtime'
                  : 'Intermission Report'
                : 'Final Box Score'}
            </h2>
          </div>
          {mode === 'FINAL' && userWon && (
            <Trophy className="w-7 h-7 text-amber-400 shrink-0" />
          )}
        </div>

        {/* Score Banner */}
        <div className="grid grid-cols-3 items-center bg-[#0B111C] border border-white/10 rounded-xl p-5">
          <div className="flex items-center gap-3">
            <TeamCrest team={homeTeam} size={44} />
            <div>
              <div className="font-display text-xl font-extrabold text-white">
                {homeTeam.tricode}
              </div>
              <div className="text-xs text-slate-400">{homeTeam.name}</div>
            </div>
          </div>

          <div className="text-center font-display text-4xl font-extrabold text-white font-mono-tabular">
            {stats.homeScore} — {stats.awayScore}
          </div>

          <div className="flex items-center justify-end gap-3 text-right">
            <div>
              <div className="font-display text-xl font-extrabold text-white">
                {awayTeam.tricode}
              </div>
              <div className="text-xs text-slate-400">{awayTeam.name}</div>
            </div>
            <TeamCrest team={awayTeam} size={44} />
          </div>
        </div>

        {/* Box Score Stats */}
        <div className="space-y-2.5 text-sm">
          <StatComparisonRow
            label="Shots on Goal"
            left={String(stats.homeShots)}
            right={String(stats.awayShots)}
          />
          <StatComparisonRow
            label="Goalie Saves"
            left={`${stats.homeSaves} (${homeSavePct}%)`}
            right={`${stats.awaySaves} (${awaySavePct}%)`}
          />
          {controlScheme === 'GOALIE' && (
            <StatComparisonRow
              label="High-Danger Stops"
              left={String(stats.homeHighDangerSaves)}
              right={String(stats.awayHighDangerSaves)}
            />
          )}
          <StatComparisonRow
            label="Body Checks"
            left={String(stats.homeHits)}
            right={String(stats.awayHits)}
          />
          <StatComparisonRow
            label="Faceoff Win %"
            left={`${homeFoPct}%`}
            right={`${100 - homeFoPct}%`}
          />
          <StatComparisonRow
            label="Fastest Shot"
            left={`${stats.fastestShotMph} MPH`}
            right="—"
          />
        </div>

        {/* Recent Goal Scorers */}
        {stats.goals.length > 0 && (
          <div className="bg-[#0B111C] border border-white/10 rounded-xl p-4 max-h-36 overflow-y-auto space-y-1.5">
            <div className="text-xs font-semibold text-slate-400 mb-1">Scoring Summary</div>
            {stats.goals.map((g, i) => {
              const t = g.teamSide === 'home' ? homeTeam : awayTeam;
              return (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs text-slate-300"
                >
                  <span>
                    <strong className="text-white">{t.tricode}</strong> · #{g.scorerNumber}{' '}
                    {g.scorerName}
                    {g.assistName ? ` (${g.assistName})` : ''}
                  </span>
                  <span className="font-mono-tabular text-slate-400">
                    P{g.period} · {g.shotMph} MPH
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-white/10">
          {mode === 'INTERMISSION' && onContinuePeriod ? (
            <button
              onClick={onContinuePeriod}
              className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-lg font-extrabold tracking-wide transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              {endedPeriod === 3 ? 'Start Overtime' : `Start Period ${endedPeriod + 1}`}
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <>
              <button
                onClick={onReturnToMenu}
                className="px-4 py-2.5 rounded-xl border border-white/15 hover:bg-white/10 text-slate-200 text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <Home className="w-4 h-4" />
                Main Menu
              </button>

              {isPlayoffMatch && onReturnToBracket ? (
                <button
                  onClick={onReturnToBracket}
                  className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-lg font-extrabold tracking-wide transition-colors flex items-center gap-2 whitespace-nowrap"
                >
                  <Trophy className="w-4 h-4" />
                  Continue Playoff Bracket
                </button>
              ) : (
                <button
                  onClick={onPlayAgain}
                  className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-lg font-extrabold tracking-wide transition-colors flex items-center gap-2 whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  Play Again
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const StatComparisonRow: React.FC<{ label: string; left: string; right: string }> = ({
  label,
  left,
  right,
}) => (
  <div className="grid grid-cols-3 items-center py-1.5 border-b border-white/5 text-xs">
    <span className="font-mono-tabular font-semibold text-white">{left}</span>
    <span className="text-center text-slate-400">{label}</span>
    <span className="font-mono-tabular font-semibold text-white text-right">{right}</span>
  </div>
);
