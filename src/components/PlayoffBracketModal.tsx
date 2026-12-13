import React from 'react';
import { Trophy, Play, RotateCcw, X } from 'lucide-react';
import { getTeamById } from '../data/teams';
import { PlayoffBracket, PlayoffSeries } from '../types/hockey';
import { TeamCrest } from './TeamCrest';

interface PlayoffBracketModalProps {
  bracket: PlayoffBracket;
  onPlayNextSeries: (opponentId: string) => void;
  onResetBracket: () => void;
  onClose: () => void;
}

export const PlayoffBracketModal: React.FC<PlayoffBracketModalProps> = ({
  bracket,
  onPlayNextSeries,
  onResetBracket,
  onClose,
}) => {
  const userTeam = getTeamById(bracket.userTeamId);
  const qf = bracket.series.filter((s) => s.round === 1);
  const sf = bracket.series.filter((s) => s.round === 2);
  const finals = bracket.series.filter((s) => s.round === 3);

  const activeUserSeries = bracket.series.find(
    (s) =>
      s.round === bracket.currentRound &&
      s.winnerId === null &&
      (s.topTeamId === bracket.userTeamId || s.bottomTeamId === bracket.userTeamId)
  );

  const opponentId = activeUserSeries
    ? activeUserSeries.topTeamId === bracket.userTeamId
      ? activeUserSeries.bottomTeamId
      : activeUserSeries.topTeamId
    : null;

  const isEliminated =
    !bracket.championId &&
    !activeUserSeries &&
    bracket.series.some(
      (s) =>
        s.winnerId !== null &&
        s.winnerId !== bracket.userTeamId &&
        (s.topTeamId === bracket.userTeamId || s.bottomTeamId === bracket.userTeamId)
    );

  const userWonCup = bracket.championId === bracket.userTeamId;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-[1040px] bg-[#111927] border border-white/15 rounded-2xl p-6 md:p-8 flex flex-col gap-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-amber-400" />
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-extrabold text-white">
                NHL 27 Stanley Playoff Bracket
              </h2>
              <p className="text-xs text-slate-400">
                Controlling {userTeam.city} {userTeam.name} ·{' '}
                {bracket.controlScheme === 'GOALIE' ? 'Goalie Mode' : 'Skater Mode'} ·{' '}
                {bracket.difficulty}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onResetBracket}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-white/15 hover:bg-white/10 text-slate-300 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Bracket
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg border border-white/10 hover:bg-white/10 text-slate-300 transition-colors"
              aria-label="Close bracket"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status Callout */}
        {userWonCup && (
          <div className="bg-amber-500/15 border border-amber-400/40 rounded-xl p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-display text-2xl font-extrabold text-amber-400">
                CHAMPIONS! {userTeam.city.toUpperCase()} {userTeam.name.toUpperCase()} HOIST THE CUP!
              </div>
              <p className="text-xs text-slate-200 mt-0.5">
                You swept through all three playoff rounds to claim the NHL 27 Championship.
              </p>
            </div>
            <button
              onClick={onResetBracket}
              className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap"
            >
              Defend the Cup
            </button>
          </div>
        )}

        {isEliminated && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-display text-xl font-bold text-red-400">
                Eliminated from Playoff Contention
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Start a fresh 8-team bracket to make another run at the Championship.
              </p>
            </div>
            <button
              onClick={onResetBracket}
              className="px-4 py-2.5 rounded-lg bg-white text-slate-950 text-xs font-bold whitespace-nowrap"
            >
              Restart Playoffs
            </button>
          </div>
        )}

        {/* Bracket Columns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <RoundColumn title="Quarterfinals" series={qf} userTeamId={bracket.userTeamId} />
          <RoundColumn title="Semifinals" series={sf} userTeamId={bracket.userTeamId} />
          <RoundColumn title="Cup Final" series={finals} userTeamId={bracket.userTeamId} />
        </div>

        {opponentId && (
          <div className="flex items-center justify-end pt-2 border-t border-white/10">
            <button
              onClick={() => onPlayNextSeries(opponentId)}
              className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-lg font-extrabold tracking-wide transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Play {getTeamById(opponentId).tricode} (Round {bracket.currentRound})
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const RoundColumn: React.FC<{
  title: string;
  series: PlayoffSeries[];
  userTeamId: string;
}> = ({ title, series, userTeamId }) => (
  <div className="flex flex-col gap-3">
    <h3 className="font-display text-lg font-bold text-slate-300 tracking-wide">{title}</h3>
    <div className="flex flex-col gap-3">
      {series.length === 0 ? (
        <div className="bg-[#0B111C] border border-white/10 rounded-xl p-4 text-xs text-slate-500">
          Awaiting previous round results
        </div>
      ) : (
        series.map((s) => {
          const top = s.topTeamId ? getTeamById(s.topTeamId) : null;
          const bot = s.bottomTeamId ? getTeamById(s.bottomTeamId) : null;
          const isUserMatch =
            s.topTeamId === userTeamId || s.bottomTeamId === userTeamId;

          return (
            <div
              key={s.id}
              className={`bg-[#0B111C] rounded-xl p-3 border flex flex-col gap-2 ${
                isUserMatch ? 'border-amber-400/60' : 'border-white/10'
              }`}
            >
              {[
                { team: top, score: s.topScore },
                { team: bot, score: s.bottomScore },
              ].map((row, idx) => (
                <div
                  key={idx}
                  className={`flex items-center justify-between text-xs py-1 px-2 rounded ${
                    s.winnerId && row.team && s.winnerId === row.team.id
                      ? 'bg-white/10 text-white font-semibold'
                      : 'text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {row.team ? (
                      <>
                        <TeamCrest team={row.team} size={22} />
                        <span className="font-display text-sm font-bold">{row.team.tricode}</span>
                        <span className="text-slate-400 hidden sm:inline">{row.team.name}</span>
                      </>
                    ) : (
                      <span className="text-slate-500">TBD</span>
                    )}
                  </div>
                  <span className="font-mono-tabular font-bold">
                    {s.winnerId ? row.score : '-'}
                  </span>
                </div>
              ))}
            </div>
          );
        })
      )}
    </div>
  </div>
);
