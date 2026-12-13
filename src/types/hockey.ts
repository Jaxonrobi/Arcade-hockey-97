export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';

export type GameMode =
  | 'QUICK_PLAY'
  | 'GOALIE_MODE'
  | 'PLAYOFFS'
  | 'SHOOTOUT'
  | 'BROADCAST';

export type ControlScheme = 'SKATER' | 'GOALIE' | 'TWO_PLAYER' | 'WATCH';

export type Difficulty = 'ROOKIE' | 'PRO' | 'ALL_STAR';

export type RinkFormat = '3v3' | '5v5';

export type CameraMode = 'TV_BROADCAST' | 'DYNAMIC' | 'OVERHEAD' | 'GOALIE_CAM';

export type XFactorTrait =
  | 'WHEELS'
  | 'QUICK_RELEASE'
  | 'ANKLE_BREAKER'
  | 'THUNDERCLAP'
  | 'TRUCULENCE'
  | 'POST_TO_POST';

export type PlayerPosition = 'C' | 'LW' | 'RW' | 'LD' | 'RD' | 'G';

export interface RosterPlayer {
  id: string;
  name: string;
  number: number;
  position: PlayerPosition;
  speed: number; // 70-99
  shot: number; // 70-99
  checking: number; // 70-99
  xFactor?: XFactorTrait;
}

export interface Team {
  id: string;
  tricode: string;
  city: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  offenseRating: number;
  defenseRating: number;
  goalieRating: number;
  starPlayer: string;
  crestStyle: 'shield' | 'diamond' | 'wing' | 'crest' | 'star' | 'crown' | 'bolt' | 'claw';
  roster: RosterPlayer[];
  goalieName: string;
  goalieNumber: number;
  goalieXFactor?: XFactorTrait;
}

export interface MatchConfig {
  mode: GameMode;
  controlScheme: ControlScheme;
  homeTeamId: string;
  awayTeamId: string;
  difficulty: Difficulty;
  periodSeconds: number;
  format: RinkFormat;
  goalieShootoutRounds: number;
  authenticRules: boolean;
  cameraMode: CameraMode;
}

export interface GoalEvent {
  period: number;
  timeRemaining: number;
  teamSide: 'home' | 'away';
  scorerName: string;
  scorerNumber: number;
  assistName?: string;
  assistNumber?: number;
  shotMph: number;
  isPowerPlay?: boolean;
  isEmptyNet?: boolean;
}

export interface MatchStats {
  homeScore: number;
  awayScore: number;
  homeShots: number;
  awayShots: number;
  homeHits: number;
  awayHits: number;
  homeFaceoffsWon: number;
  awayFaceoffsWon: number;
  homePowerPlayGoals: number;
  awayPowerPlayGoals: number;
  homePeriodScores: number[];
  awayPeriodScores: number[];
  homeSaves: number;
  awaySaves: number;
  homeHighDangerSaves: number;
  awayHighDangerSaves: number;
  fastestShotMph: number;
  goals: GoalEvent[];
}

export interface LiveHudSnapshot {
  period: number; // 1, 2, 3, 4 (OT)
  clockSeconds: number;
  isOvertime: boolean;
  isShootout: boolean;
  shootoutRound: number;
  homeShootoutScore: number;
  awayShootoutScore: number;
  homeScore: number;
  awayScore: number;
  homeShots: number;
  awayShots: number;
  homeHits: number;
  awayHits: number;
  homeSaves: number;
  awaySaves: number;
  homeHighDangerSaves: number;
  awayHighDangerSaves: number;
  homePowerPlaySeconds: number;
  awayPowerPlaySeconds: number;
  homeGoaliePulled: boolean;
  awayGoaliePulled: boolean;
  lastBannerText: string | null;
  lastBannerSubtext: string | null;
  lastBannerTeamSide: 'home' | 'away' | 'neutral' | null;
  lastShotMph: number | null;
  controlledPlayerName: string;
  controlledPlayerNumber: number;
  controlledPlayerStamina: number;
  controlledPlayerXFactor: XFactorTrait | null;
  goalieButterflyActive: boolean;
  goalieSaveMessage: string | null;
  faceoffActive: boolean;
  faceoffPrompt: string | null;
  pressureTeam: 'home' | 'away' | null;
  pressureLevel: number; // 0-100
  fullPressureSeconds: number;
  delayedOffsideTeam: 'home' | 'away' | null;
}

export interface CareerRecords {
  gamesPlayed: number;
  wins: number;
  goalsScored: number;
  fastestSlapshotMph: number;
  cupChampionships: number;
  goalieGames: number;
  goalieSaves: number;
  goalieShutouts: number;
  bestGoalieSavePct: number;
}

export interface PlayoffSeries {
  id: string;
  round: 1 | 2 | 3;
  topTeamId: string;
  bottomTeamId: string;
  winnerId: string | null;
  topScore: number;
  bottomScore: number;
}

export interface PlayoffBracket {
  userTeamId: string;
  controlScheme: 'SKATER' | 'GOALIE';
  difficulty: Difficulty;
  currentRound: 1 | 2 | 3 | 4;
  series: PlayoffSeries[];
  championId: string | null;
}
