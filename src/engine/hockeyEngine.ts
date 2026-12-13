import { soundEngine } from '../audio/soundEngine';
import { getTeamById } from '../data/teams';
import {
  GoalEvent,
  LiveHudSnapshot,
  MatchConfig,
  MatchStats,
  Team,
  XFactorTrait,
} from '../types/hockey';

// Vertical North-South NHL Rink Proportions (Home attacks UP, Away attacks DOWN)
export const RINK_W = 680;
export const RINK_H = 1320;
export const BOARD_MARGIN = 26;
export const CORNER_RADIUS = 104;
export const TOP_GOAL_Y = 108;
export const BOT_GOAL_Y = RINK_H - 108; // 1212
export const GOAL_HALF_W = 44;
export const GOAL_LEFT_X = RINK_W / 2 - GOAL_HALF_W; // 296
export const GOAL_RIGHT_X = RINK_W / 2 + GOAL_HALF_W; // 384
export const GOAL_DEPTH = 30;
export const CENTER_X = RINK_W / 2; // 340
export const CENTER_Y = RINK_H / 2; // 660
export const TOP_BLUE_Y = 448;
export const BOT_BLUE_Y = RINK_H - 448; // 872

export interface SkaterEntity {
  id: string;
  teamSide: 'home' | 'away';
  name: string;
  number: number;
  role: 'C' | 'LW' | 'RW' | 'LD' | 'RD';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  stickSweep: number; // -1 to 1 forehand/backhand deke offset
  radius: number;
  speedRating: number;
  shotRating: number;
  checkingRating: number;
  xFactor?: XFactorTrait;
  xFactorActiveTimer: number;
  stamina: number;
  stunTimer: number;
  checkCooldown: number;
  dekeTimer: number;
  aiActionCooldown: number;
}

export interface GoalieEntity {
  teamSide: 'home' | 'away';
  name: string;
  number: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  rating: number;
  xFactor?: XFactorTrait;
  butterflyActive: boolean;
  diveTimer: number;
  pokeTimer: number;
  stamina: number;
  holdingPuckTimer: number;
}

export interface PuckEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  ownerId: string | null;
  lastTouchTeam: 'home' | 'away' | null;
  lastTouchName: string | null;
  lastTouchNumber: number | null;
  prevTouchName: string | null;
  prevTouchNumber: number | null;
  prevTouchTeam: 'home' | 'away' | null;
  pickupLockTimer: number;
  oneTimerWindow: number;
  isOneTimerShot: boolean;
  shotMph: number;
  firedFromOwnHalf: 'home' | 'away' | null;
  trail: Array<{ x: number; y: number; alpha: number; gold: boolean }>;
}

export interface IceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface SkateMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

export interface InputState {
  keys: Set<string>;
  p1ShotCharging: boolean;
  p1ShotChargeTime: number;
  p2ShotCharging: boolean;
  p2ShotChargeTime: number;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseActive: boolean;
  mouseLeftDown: boolean;
  mouseRightDown: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: LiveHudSnapshot) => void;
  onPeriodEnd: (period: number, stats: MatchStats) => void;
  onMatchEnd: (stats: MatchStats, winner: 'home' | 'away') => void;
}

export class HockeyEngine {
  public config: MatchConfig;
  public homeTeam: Team;
  public awayTeam: Team;
  public skaters: SkaterEntity[] = [];
  public goalies: { home: GoalieEntity; away: GoalieEntity };
  public puck: PuckEntity;
  public particles: IceParticle[] = [];
  public skateMarks: SkateMark[] = [];

  public homeControlledId: string = '';
  public awayControlledId: string = '';

  public period = 1;
  public clockSeconds: number;
  public isOvertime = false;
  public isShootout = false;
  public shootoutRound = 1;
  public shootoutTurn: 'home' | 'away' = 'home';
  public shootoutAttemptsTaken = { home: 0, away: 0 };
  public homeShootoutScore = 0;
  public awayShootoutScore = 0;
  public shootoutShotTimer = 0;

  public stats: MatchStats;
  public homePowerPlaySeconds = 0;
  public awayPowerPlaySeconds = 0;
  public homeGoaliePulled = false;
  public awayGoaliePulled = false;

  // NHL 27 Faceoff, Pressure, Offside & Slow-Mo State
  public faceoffTimer = 1.25;
  public faceoffMaxTimer = 1.25;
  public faceoffLockedEarly = false;
  public faceoffUserWon = false;

  public pressureTeam: 'home' | 'away' | null = null;
  public pressureLevel = 0; // 0..100
  public fullPressureSeconds = 0;

  public delayedOffsideTeam: 'home' | 'away' | null = null;
  private prevPuckZone: 'top' | 'neutral' | 'bot' = 'neutral';

  public goalSlowMoTimer = 0;
  public goalCelebrationTimer = 0;
  public screenShake = 0;
  public netRippleTop = 0;
  public netRippleBot = 0;
  public goalLightTimer = 0;
  public goalLightSide: 'home' | 'away' | null = null;
  public crowdExcitement = 0.15;
  public homeGoalHornTimer = 0;
  public waterBottlePopTop = 0;
  public waterBottlePopBot = 0;

  public lastBannerText: string | null = null;
  public lastBannerSubtext: string | null = null;
  public lastBannerTeamSide: 'home' | 'away' | 'neutral' | null = null;
  public bannerTimer = 0;
  public lastShotMph: number | null = null;
  public shotSpeedTimer = 0;
  public goalieSaveMessage: string | null = null;
  public goalieSaveMsgTimer = 0;

  // Dynamic Camera state
  public camY = CENTER_Y;
  public camZoom = 1.16;

  public input: InputState = {
    keys: new Set(),
    p1ShotCharging: false,
    p1ShotChargeTime: 0,
    p2ShotCharging: false,
    p2ShotChargeTime: 0,
    mouseWorldX: CENTER_X,
    mouseWorldY: TOP_GOAL_Y,
    mouseActive: false,
    mouseLeftDown: false,
    mouseRightDown: false,
  };

  private callbacks: EngineCallbacks;
  private hudSyncAccumulator = 0;
  private matchEnded = false;
  private periodEnded = false;

  constructor(config: MatchConfig, callbacks: EngineCallbacks) {
    this.config = config;
    this.callbacks = callbacks;
    this.homeTeam = getTeamById(config.homeTeamId);
    this.awayTeam = getTeamById(config.awayTeamId);
    this.clockSeconds = config.periodSeconds;

    this.stats = {
      homeScore: 0,
      awayScore: 0,
      homeShots: 0,
      awayShots: 0,
      homeHits: 0,
      awayHits: 0,
      homeFaceoffsWon: 0,
      awayFaceoffsWon: 0,
      homePowerPlayGoals: 0,
      awayPowerPlayGoals: 0,
      homePeriodScores: [0, 0, 0],
      awayPeriodScores: [0, 0, 0],
      homeSaves: 0,
      awaySaves: 0,
      homeHighDangerSaves: 0,
      awayHighDangerSaves: 0,
      fastestShotMph: 0,
      goals: [],
    };

    this.goalies = {
      home: this.createGoalie('home', this.homeTeam),
      away: this.createGoalie('away', this.awayTeam),
    };

    this.puck = this.createPuck();

    if (config.mode === 'SHOOTOUT') {
      this.setupShootoutMatch();
    } else {
      this.spawnLineup();
      this.resetToFaceoff(CENTER_X, CENTER_Y, 'OPENING FACEOFF');
    }

    this.emitHud();
  }

  private createGoalie(side: 'home' | 'away', team: Team): GoalieEntity {
    return {
      teamSide: side,
      name: team.goalieName,
      number: team.goalieNumber,
      x: CENTER_X,
      y: side === 'home' ? BOT_GOAL_Y - 20 : TOP_GOAL_Y + 20,
      vx: 0,
      vy: 0,
      angle: side === 'home' ? -Math.PI / 2 : Math.PI / 2,
      radius: 17,
      rating: team.goalieRating,
      xFactor: team.goalieXFactor,
      butterflyActive: false,
      diveTimer: 0,
      pokeTimer: 0,
      stamina: 100,
      holdingPuckTimer: 0,
    };
  }

  private createPuck(): PuckEntity {
    return {
      x: CENTER_X,
      y: CENTER_Y,
      vx: 0,
      vy: 0,
      radius: 6,
      ownerId: null,
      lastTouchTeam: null,
      lastTouchName: null,
      lastTouchNumber: null,
      prevTouchName: null,
      prevTouchNumber: null,
      prevTouchTeam: null,
      pickupLockTimer: 0,
      oneTimerWindow: 0,
      isOneTimerShot: false,
      shotMph: 0,
      firedFromOwnHalf: null,
      trail: [],
    };
  }

  private setupShootoutMatch() {
    this.isShootout = true;
    this.clockSeconds = 0;
    this.shootoutRound = 1;
    this.shootoutTurn = this.config.controlScheme === 'GOALIE' ? 'away' : 'home';
    this.setupShootoutAttempt();
  }

  private setupShootoutAttempt() {
    this.skaters = [];
    this.puck = this.createPuck();
    this.goalies.home = this.createGoalie('home', this.homeTeam);
    this.goalies.away = this.createGoalie('away', this.awayTeam);
    this.faceoffTimer = 0.75;
    this.faceoffMaxTimer = 0.75;
    this.shootoutShotTimer = 11.0;

    const attackingSide = this.shootoutTurn;
    const team = attackingSide === 'home' ? this.homeTeam : this.awayTeam;
    const rosterIdx = (this.shootoutRound - 1) % 3;
    const player = team.roster[rosterIdx];

    const skater: SkaterEntity = {
      id: `${attackingSide}-${player.id}`,
      teamSide: attackingSide,
      name: player.name,
      number: player.number,
      role: player.position as SkaterEntity['role'],
      x: CENTER_X,
      y: CENTER_Y + (attackingSide === 'home' ? 24 : -24),
      vx: 0,
      vy: 0,
      angle: attackingSide === 'home' ? -Math.PI / 2 : Math.PI / 2,
      stickSweep: 0,
      radius: 15,
      speedRating: player.speed,
      shotRating: player.shot,
      checkingRating: player.checking,
      xFactor: player.xFactor,
      xFactorActiveTimer: 0,
      stamina: 100,
      stunTimer: 0,
      checkCooldown: 0,
      dekeTimer: 0,
      aiActionCooldown: 0,
    };

    this.skaters.push(skater);
    if (attackingSide === 'home') {
      this.homeControlledId = skater.id;
    } else {
      this.awayControlledId = skater.id;
    }

    this.puck.x = CENTER_X;
    this.puck.y = skater.y + (attackingSide === 'home' ? -18 : 18);
    this.puck.ownerId = skater.id;
    this.puck.lastTouchTeam = attackingSide;
    this.puck.lastTouchName = skater.name;
    this.puck.lastTouchNumber = skater.number;

    this.showBanner(
      `SHOOTOUT ROUND ${this.shootoutRound}`,
      `${team.tricode} #${skater.number} ${skater.name}`,
      attackingSide,
      1.6
    );
  }

  private spawnLineup() {
    this.skaters = [];
    const roles: Array<'C' | 'LW' | 'RW' | 'LD' | 'RD'> =
      this.config.format === '3v3' || this.isOvertime
        ? ['C', 'LW', 'LD']
        : ['C', 'LW', 'RW', 'LD', 'RD'];

    const createTeamSkaters = (side: 'home' | 'away', team: Team) => {
      roles.forEach((role) => {
        const rp = team.roster.find((r) => r.position === role) || team.roster[0];
        const pos = this.getFormationPosition(side, role, CENTER_X, CENTER_Y);
        this.skaters.push({
          id: `${side}-${rp.id}`,
          teamSide: side,
          name: rp.name,
          number: rp.number,
          role,
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          angle: side === 'home' ? -Math.PI / 2 : Math.PI / 2,
          stickSweep: 0,
          radius: 15,
          speedRating: rp.speed,
          shotRating: rp.shot,
          checkingRating: rp.checking,
          xFactor: rp.xFactor,
          xFactorActiveTimer: 0,
          stamina: 100,
          stunTimer: 0,
          checkCooldown: 0,
          dekeTimer: 0,
          aiActionCooldown: 0.25 + Math.random() * 0.3,
        });
      });
    };

    createTeamSkaters('home', this.homeTeam);
    createTeamSkaters('away', this.awayTeam);

    this.homeControlledId = this.skaters.find((s) => s.teamSide === 'home' && s.role === 'C')?.id || '';
    this.awayControlledId = this.skaters.find((s) => s.teamSide === 'away' && s.role === 'C')?.id || '';
  }

  private getFormationPosition(
    side: 'home' | 'away',
    role: SkaterEntity['role'],
    dotX: number,
    dotY: number
  ): { x: number; y: number } {
    // Home defends bottom & attacks UP (+y offset puts home below dot)
    const dir = side === 'home' ? 1 : -1;
    switch (role) {
      case 'C':
        return { x: dotX, y: dotY + dir * 24 };
      case 'LW':
        return { x: Math.max(76, dotX - 108), y: dotY + dir * 48 };
      case 'RW':
        return { x: Math.min(RINK_W - 76, dotX + 108), y: dotY + dir * 48 };
      case 'LD':
        return { x: Math.max(104, dotX - 74), y: dotY + dir * 135 };
      case 'RD':
        return { x: Math.min(RINK_W - 104, dotX + 74), y: dotY + dir * 135 };
    }
  }

  public resetToFaceoff(dotX: number, dotY: number, banner?: string) {
    this.puck.x = dotX;
    this.puck.y = dotY;
    this.puck.vx = 0;
    this.puck.vy = 0;
    this.puck.ownerId = null;
    this.puck.trail = [];
    this.puck.pickupLockTimer = 0.22;
    this.puck.oneTimerWindow = 0;
    this.puck.firedFromOwnHalf = null;

    this.delayedOffsideTeam = null;
    this.pressureTeam = null;
    this.pressureLevel = 0;
    this.fullPressureSeconds = 0;

    this.skaters.forEach((s) => {
      const pos = this.getFormationPosition(s.teamSide, s.role, dotX, dotY);
      s.x = Math.max(BOARD_MARGIN + 32, Math.min(RINK_W - BOARD_MARGIN - 32, pos.x));
      s.y = Math.max(BOARD_MARGIN + 36, Math.min(RINK_H - BOARD_MARGIN - 36, pos.y));
      s.vx = 0;
      s.vy = 0;
      s.angle = s.teamSide === 'home' ? -Math.PI / 2 : Math.PI / 2;
      s.stunTimer = 0;
      s.dekeTimer = 0;
      s.stamina = Math.min(100, s.stamina + 28);
    });

    this.goalies.home.x = CENTER_X;
    this.goalies.home.y = BOT_GOAL_Y - 20;
    this.goalies.home.vx = 0;
    this.goalies.home.vy = 0;
    this.goalies.home.butterflyActive = false;
    this.goalies.home.holdingPuckTimer = 0;

    this.goalies.away.x = CENTER_X;
    this.goalies.away.y = TOP_GOAL_Y + 20;
    this.goalies.away.vx = 0;
    this.goalies.away.vy = 0;
    this.goalies.away.butterflyActive = false;
    this.goalies.away.holdingPuckTimer = 0;

    this.faceoffTimer = 1.25;
    this.faceoffMaxTimer = 1.25;
    this.faceoffLockedEarly = false;
    this.faceoffUserWon = false;

    soundEngine.playWhistle();
    if (banner) {
      this.showBanner(banner, 'TIME YOUR DRAW', 'neutral', 1.35);
    }
  }

  public startNextPeriod() {
    this.periodEnded = false;
    this.period += 1;
    this.skateMarks = this.skateMarks.slice(-90);

    if (this.period === 4) {
      this.isOvertime = true;
      this.clockSeconds = Math.min(180, this.config.periodSeconds);
      this.spawnLineup();
      this.resetToFaceoff(CENTER_X, CENTER_Y, '3v3 SUDDEN-DEATH OVERTIME');
    } else {
      this.clockSeconds = this.config.periodSeconds;
      this.resetToFaceoff(CENTER_X, CENTER_Y, `PERIOD ${this.period}`);
    }
    this.emitHud();
  }

  public toggleGoaliePull() {
    if (this.config.controlScheme === 'GOALIE' || this.isShootout) return;
    this.homeGoaliePulled = !this.homeGoaliePulled;
    this.showBanner(
      this.homeGoaliePulled ? 'EXTRA ATTACKER ON ICE' : 'GOALIE BACK IN NET',
      this.homeTeam.tricode,
      'home',
      1.5
    );
    this.emitHud();
  }

  public handleMouseMove(worldX: number, worldY: number) {
    this.input.mouseWorldX = worldX;
    this.input.mouseWorldY = worldY;
    this.input.mouseActive = true;
  }

  public handleMouseDown(button: number) {
    if (this.matchEnded || this.periodEnded) return;
    this.input.mouseActive = true;

    if (this.faceoffTimer > 0 && !this.isShootout) {
      if (button === 0 || button === 2) {
        this.attemptUserFaceoffDraw();
      }
      return;
    }

    if (this.config.controlScheme === 'GOALIE') {
      if (button === 0) {
        this.input.mouseLeftDown = true;
        if (this.puck.ownerId === 'goalie-home') {
          this.freezePuckByGoalie('home');
        }
      } else if (button === 2) {
        this.input.mouseRightDown = true;
        if (this.puck.ownerId === 'goalie-home') {
          this.goalieOutletPass('home');
        }
      }
      return;
    }

    if (this.config.controlScheme === 'SKATER') {
      if (button === 0) {
        this.input.mouseLeftDown = true;
        this.startShotCharge('home');
      } else if (button === 2) {
        this.input.mouseRightDown = true;
        this.handlePassOrSwitch('home');
      } else if (button === 1) {
        this.handleCheckOrDeke('home');
      }
    }
  }

  public handleMouseUp(button: number) {
    if (button === 0) {
      this.input.mouseLeftDown = false;
      if (this.config.controlScheme === 'SKATER' && this.input.p1ShotCharging) {
        this.releaseShotCharge('home');
      }
    } else if (button === 2) {
      this.input.mouseRightDown = false;
    }
  }

  public handleKeyDown(code: string) {
    if (this.input.keys.has(code)) return;
    this.input.keys.add(code);

    if (this.matchEnded || this.periodEnded) return;

    if (this.faceoffTimer > 0 && !this.isShootout && this.config.controlScheme === 'SKATER') {
      if (['Space', 'KeyJ', 'KeyK', 'KeyX', 'Enter', 'KeyF', 'KeyG'].includes(code)) {
        this.attemptUserFaceoffDraw();
        return;
      }
    }

    if (this.config.controlScheme === 'WATCH') return;

    // Goalie Mode controls
    if (this.config.controlScheme === 'GOALIE') {
      if (code === 'KeyQ' || code === 'KeyJ') {
        this.triggerGoalieDive('home', -1);
      } else if (code === 'KeyE' || code === 'KeyL') {
        this.triggerGoalieDive('home', 1);
      } else if (code === 'KeyF') {
        if (this.puck.ownerId === 'goalie-home') {
          this.goalieOutletPass('home');
        } else {
          this.triggerGoaliePoke('home');
        }
      } else if (code === 'Space' || code === 'KeyK') {
        if (this.puck.ownerId === 'goalie-home') {
          this.freezePuckByGoalie('home');
        }
      }
      return;
    }

    // Skater P1 Actions
    const p1ShootCodes = this.config.controlScheme === 'TWO_PLAYER' ? ['KeyG'] : ['Space', 'KeyK', 'KeyZ'];
    const p1PassCodes = this.config.controlScheme === 'TWO_PLAYER' ? ['KeyF'] : ['KeyJ', 'KeyX', 'Enter'];
    const p1HitCodes = this.config.controlScheme === 'TWO_PLAYER' ? ['KeyH'] : ['KeyL', 'KeyC', 'KeyE'];

    if (p1ShootCodes.includes(code)) {
      this.startShotCharge('home');
    } else if (p1PassCodes.includes(code)) {
      this.handlePassOrSwitch('home');
    } else if (p1HitCodes.includes(code)) {
      this.handleCheckOrDeke('home');
    } else if (code === 'KeyG' && this.config.controlScheme === 'SKATER') {
      this.toggleGoaliePull();
    }

    // Skater P2 Actions (TWO_PLAYER)
    if (this.config.controlScheme === 'TWO_PLAYER') {
      if (code === 'KeyK' || code === 'Period') {
        this.startShotCharge('away');
      } else if (code === 'KeyJ' || code === 'Comma') {
        this.handlePassOrSwitch('away');
      } else if (code === 'KeyL' || code === 'Slash') {
        this.handleCheckOrDeke('away');
      }
    }
  }

  public handleKeyUp(code: string) {
    this.input.keys.delete(code);
    if (this.config.controlScheme === 'GOALIE') return;

    const p1ShootCodes = this.config.controlScheme === 'TWO_PLAYER' ? ['KeyG'] : ['Space', 'KeyK', 'KeyZ'];
    if (p1ShootCodes.includes(code) && this.input.p1ShotCharging) {
      this.releaseShotCharge('home');
    }

    if (this.config.controlScheme === 'TWO_PLAYER' && (code === 'KeyK' || code === 'Period') && this.input.p2ShotCharging) {
      this.releaseShotCharge('away');
    }
  }

  private attemptUserFaceoffDraw() {
    if (this.faceoffLockedEarly || this.faceoffUserWon) return;
    if (this.faceoffTimer > 0.52) {
      // Too early!
      this.faceoffLockedEarly = true;
      this.showBanner('TOO EARLY!', 'FACEOFF LOSS', 'away', 0.9);
      soundEngine.playStickTap();
    } else {
      // Clean draw win!
      this.faceoffUserWon = true;
      this.faceoffTimer = 0.02;
      this.showBanner('CLEAN DRAW WIN!', 'BACK TO THE POINT', 'home', 1.0);
    }
  }

  private startShotCharge(side: 'home' | 'away') {
    const controlledId = side === 'home' ? this.homeControlledId : this.awayControlledId;
    const skater = this.skaters.find((s) => s.id === controlledId);
    if (!skater) return;

    // Instant ONE-TIMER when pass arrives!
    if (!this.puck.ownerId && this.puck.oneTimerWindow > 0 && this.puck.lastTouchTeam === side) {
      const dist = Math.hypot(this.puck.x - skater.x, this.puck.y - skater.y);
      if (dist < 48) {
        this.executeShot(skater, 1.2, true);
        return;
      }
    }

    if (side === 'home') {
      this.input.p1ShotCharging = true;
      this.input.p1ShotChargeTime = 0;
    } else {
      this.input.p2ShotCharging = true;
      this.input.p2ShotChargeTime = 0;
    }
  }

  private releaseShotCharge(side: 'home' | 'away') {
    const charge = side === 'home' ? this.input.p1ShotChargeTime : this.input.p2ShotChargeTime;
    if (side === 'home') {
      this.input.p1ShotCharging = false;
      this.input.p1ShotChargeTime = 0;
    } else {
      this.input.p2ShotCharging = false;
      this.input.p2ShotChargeTime = 0;
    }

    const controlledId = side === 'home' ? this.homeControlledId : this.awayControlledId;
    const skater = this.skaters.find((s) => s.id === controlledId);
    if (!skater) return;

    if (this.puck.ownerId === skater.id) {
      const power = Math.min(1.16, 0.6 + (charge / 0.65) * 0.56);
      this.executeShot(skater, power, false);
    } else if (!this.puck.ownerId && Math.hypot(this.puck.x - skater.x, this.puck.y - skater.y) < 44) {
      this.executeShot(skater, 0.94, this.puck.oneTimerWindow > 0);
    }
  }

  private executeShot(skater: SkaterEntity, power: number, isOneTimer: boolean) {
    const targetGoalY = skater.teamSide === 'home' ? TOP_GOAL_Y : BOT_GOAL_Y;
    let aimX = CENTER_X;

    const isHumanP1 =
      skater.id === this.homeControlledId && this.config.controlScheme === 'SKATER';
    const isHumanP2 =
      skater.id === this.awayControlledId && this.config.controlScheme === 'TWO_PLAYER';

    if (isHumanP1 && this.input.mouseActive) {
      // Skill Stick mouse corner aiming!
      aimX = Math.max(GOAL_LEFT_X + 6, Math.min(GOAL_RIGHT_X - 6, this.input.mouseWorldX));
    } else if (isHumanP1 || isHumanP2) {
      const inputVec = this.getMoveVector(skater.teamSide);
      if (Math.abs(inputVec.x) > 0.2) {
        aimX = CENTER_X + inputVec.x * (GOAL_HALF_W - 8);
      } else {
        const oppGoalie = skater.teamSide === 'home' ? this.goalies.away : this.goalies.home;
        aimX = oppGoalie.x > CENTER_X ? GOAL_LEFT_X + 11 : GOAL_RIGHT_X - 11;
      }
    } else {
      const oppGoalie = skater.teamSide === 'home' ? this.goalies.away : this.goalies.home;
      const cornerBias = oppGoalie.x > CENTER_X ? -1 : 1;
      aimX = CENTER_X + cornerBias * (GOAL_HALF_W - 11) + (Math.random() - 0.5) * 20;
    }

    // Allow manual dump-in / wide cursor shots if cursor is far outside net horizontally
    let targetY = targetGoalY;
    if (isHumanP1 && this.input.mouseActive && Math.abs(this.input.mouseWorldX - CENTER_X) > 135) {
      aimX = this.input.mouseWorldX;
      targetY = this.input.mouseWorldY;
    }

    const dx = aimX - this.puck.x;
    const dy = targetY - this.puck.y;
    const dist = Math.max(1, Math.hypot(dx, dy));

    // X-Factor boosts!
    let xFactorBoost = 1;
    if (skater.xFactor === 'QUICK_RELEASE' && power < 0.85) {
      xFactorBoost = 1.14;
      skater.xFactorActiveTimer = 1.1;
    } else if (skater.xFactor === 'THUNDERCLAP' && power >= 0.85) {
      xFactorBoost = 1.16;
      skater.xFactorActiveTimer = 1.1;
    }

    const ratingFactor = 0.86 + (skater.shotRating / 100) * 0.28;
    const baseSpeed = 790 * power * ratingFactor * xFactorBoost * (isOneTimer ? 1.18 : 1);
    const inaccuracy = (Math.random() - 0.5) * (isOneTimer ? 0.055 : 0.04);
    const shootAngle = Math.atan2(dy, dx) + inaccuracy;

    // Track Icing origin if fired from behind center red line
    const inOwnHalf =
      (skater.teamSide === 'home' && this.puck.y > CENTER_Y + 8) ||
      (skater.teamSide === 'away' && this.puck.y < CENTER_Y - 8);
    this.puck.firedFromOwnHalf = inOwnHalf ? skater.teamSide : null;

    this.puck.ownerId = null;
    this.puck.pickupLockTimer = 0.16;
    this.puck.vx = Math.cos(shootAngle) * baseSpeed;
    this.puck.vy = Math.sin(shootAngle) * baseSpeed;
    this.puck.isOneTimerShot = isOneTimer;
    this.puck.lastTouchTeam = skater.teamSide;
    this.puck.lastTouchName = skater.name;
    this.puck.lastTouchNumber = skater.number;

    const mph = Math.round(64 + (baseSpeed / 990) * 44);
    this.puck.shotMph = mph;
    this.lastShotMph = mph;
    this.shotSpeedTimer = 1.8;
    if (mph > this.stats.fastestShotMph) {
      this.stats.fastestShotMph = mph;
    }

    // Track shots on goal + Pressure boost
    if (dist < 640 && Math.abs(aimX - CENTER_X) <= GOAL_HALF_W + 25) {
      if (skater.teamSide === 'home') this.stats.homeShots += 1;
      else this.stats.awayShots += 1;
      this.addZonePressure(skater.teamSide, 22);
    }

    soundEngine.playSlapshot(power);
    this.spawnIceSpray(this.puck.x, this.puck.y, isOneTimer ? '#FBBF24' : '#E0F2FE', 10);
    if (isOneTimer) {
      this.showBanner('ONE-TIMER BLAST!', `${mph} MPH · #${skater.number} ${skater.name}`, skater.teamSide, 1.3);
      this.screenShake = Math.max(this.screenShake, 5);
    }
  }

  private handlePassOrSwitch(side: 'home' | 'away') {
    const controlledId = side === 'home' ? this.homeControlledId : this.awayControlledId;
    const skater = this.skaters.find((s) => s.id === controlledId);
    if (!skater) return;

    if (this.puck.ownerId === skater.id) {
      const teammates = this.skaters.filter((s) => s.teamSide === side && s.id !== skater.id);
      if (teammates.length === 0) return;

      let aimAngle = skater.angle;
      if (side === 'home' && this.config.controlScheme === 'SKATER' && this.input.mouseActive) {
        aimAngle = Math.atan2(this.input.mouseWorldY - skater.y, this.input.mouseWorldX - skater.x);
      } else {
        const mv = this.getMoveVector(side);
        if (Math.hypot(mv.x, mv.y) > 0.2) {
          aimAngle = Math.atan2(mv.y, mv.x);
        }
      }

      let bestTarget = teammates[0];
      let bestScore = -Infinity;

      teammates.forEach((mate) => {
        const dx = mate.x - skater.x;
        const dy = mate.y - skater.y;
        const dist = Math.hypot(dx, dy);
        const angleToMate = Math.atan2(dy, dx);
        let diff = Math.abs(angleToMate - aimAngle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        const score = (Math.PI - diff) * 165 - dist * 0.22;
        if (score > bestScore) {
          bestScore = score;
          bestTarget = mate;
        }
      });

      this.executePass(skater, bestTarget);
      if (side === 'home') this.homeControlledId = bestTarget.id;
      else this.awayControlledId = bestTarget.id;
    } else {
      const teamSkaters = this.skaters.filter((s) => s.teamSide === side);
      if (teamSkaters.length === 0) return;
      let closest = teamSkaters[0];
      let minDist = Infinity;
      teamSkaters.forEach((s) => {
        if (s.id === controlledId && teamSkaters.length > 1) return;
        const d = Math.hypot(s.x - this.puck.x, s.y - this.puck.y);
        if (d < minDist) {
          minDist = d;
          closest = s;
        }
      });
      if (side === 'home') this.homeControlledId = closest.id;
      else this.awayControlledId = closest.id;
    }
  }

  private executePass(from: SkaterEntity, to: SkaterEntity) {
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const passSpeed = Math.min(740, Math.max(480, 390 + dist * 0.65));
    const travelTime = dist / passSpeed;
    const leadX = to.x + to.vx * travelTime * 0.62;
    const leadY = to.y + to.vy * travelTime * 0.62;

    const angle = Math.atan2(leadY - this.puck.y, leadX - this.puck.x);
    this.puck.prevTouchName = from.name;
    this.puck.prevTouchNumber = from.number;
    this.puck.prevTouchTeam = from.teamSide;

    this.puck.ownerId = null;
    this.puck.pickupLockTimer = 0.14;
    this.puck.oneTimerWindow = 0.95;
    this.puck.firedFromOwnHalf = null;
    this.puck.vx = Math.cos(angle) * passSpeed;
    this.puck.vy = Math.sin(angle) * passSpeed;
    this.puck.lastTouchTeam = from.teamSide;
    this.puck.lastTouchName = from.name;
    this.puck.lastTouchNumber = from.number;
    soundEngine.playStickTap();
  }

  private handleCheckOrDeke(side: 'home' | 'away') {
    const controlledId = side === 'home' ? this.homeControlledId : this.awayControlledId;
    const skater = this.skaters.find((s) => s.id === controlledId);
    if (!skater || skater.stunTimer > 0) return;

    if (this.puck.ownerId === skater.id) {
      if (skater.dekeTimer <= 0 && skater.stamina >= 12) {
        const isAnkleBreaker = skater.xFactor === 'ANKLE_BREAKER';
        if (isAnkleBreaker) skater.xFactorActiveTimer = 1.0;
        skater.dekeTimer = isAnkleBreaker ? 0.36 : 0.3;
        skater.stamina = Math.max(0, skater.stamina - 14);
        const burst = isAnkleBreaker ? 245 : 195;
        const perpAngle = skater.angle + (Math.random() > 0.5 ? Math.PI / 3 : -Math.PI / 3);
        skater.vx += Math.cos(perpAngle) * burst;
        skater.vy += Math.sin(perpAngle) * burst;
        this.spawnIceSpray(skater.x, skater.y, '#BAE6FD', 8);
        soundEngine.playStickTap();
      }
    } else if (skater.checkCooldown <= 0) {
      skater.checkCooldown = 0.72;
      skater.vx += Math.cos(skater.angle) * 265;
      skater.vy += Math.sin(skater.angle) * 265;
      this.spawnIceSpray(skater.x, skater.y, '#FFFFFF', 7);

      this.skaters.forEach((opp) => {
        if (opp.teamSide === skater.teamSide || opp.stunTimer > 0) return;
        const d = Math.hypot(opp.x - skater.x, opp.y - skater.y);
        if (d < 44) {
          this.applyBodyCheck(skater, opp);
        }
      });
    }
  }

  private applyBodyCheck(hitter: SkaterEntity, target: SkaterEntity) {
    const pushAngle = Math.atan2(target.y - hitter.y, target.x - hitter.x);
    const force = hitter.xFactor === 'TRUCULENCE' ? 390 : 320;
    if (hitter.xFactor === 'TRUCULENCE') hitter.xFactorActiveTimer = 1.1;

    target.vx = Math.cos(pushAngle) * force;
    target.vy = Math.sin(pushAngle) * force;
    target.stunTimer = hitter.xFactor === 'TRUCULENCE' ? 1.1 : 0.85;

    if (hitter.teamSide === 'home') this.stats.homeHits += 1;
    else this.stats.awayHits += 1;

    this.addZonePressure(hitter.teamSide, 14);

    if (this.puck.ownerId === target.id) {
      this.puck.ownerId = null;
      this.puck.pickupLockTimer = 0.25;
      this.puck.vx = Math.cos(pushAngle + 0.4) * 220;
      this.puck.vy = Math.sin(pushAngle + 0.4) * 220;
    } else if (
      !this.isShootout &&
      !this.isOvertime &&
      this.homePowerPlaySeconds <= 0 &&
      this.awayPowerPlaySeconds <= 0 &&
      Math.hypot(target.x - this.puck.x, target.y - this.puck.y) > 95 &&
      Math.random() < 0.34
    ) {
      if (hitter.teamSide === 'home') this.awayPowerPlaySeconds = 30;
      else this.homePowerPlaySeconds = 30;
      soundEngine.playWhistle();
      this.showBanner(
        'MINOR PENALTY · INTERFERENCE',
        `${hitter.teamSide === 'home' ? this.awayTeam.tricode : this.homeTeam.tricode} POWER PLAY (0:30)`,
        hitter.teamSide === 'home' ? 'away' : 'home',
        2.0
      );
    }

    this.screenShake = 6;
    soundEngine.playBodyCheck();
    this.spawnIceSpray(target.x, target.y, '#FFFFFF', 14);
  }

  // GOALIE MODE ACTIONS
  private triggerGoalieDive(side: 'home' | 'away', dirX: -1 | 1) {
    const g = this.goalies[side];
    if (g.diveTimer > 0 || g.holdingPuckTimer > 0) return;
    g.diveTimer = 0.34;
    g.butterflyActive = true;
    const speed = g.xFactor === 'POST_TO_POST' ? 470 : 410;
    g.vx = dirX * speed;
    this.spawnIceSpray(g.x, g.y, '#E0F2FE', 8);
  }

  private triggerGoaliePoke(side: 'home' | 'away') {
    const g = this.goalies[side];
    if (g.pokeTimer > 0) return;
    g.pokeTimer = 0.28;
    const dist = Math.hypot(this.puck.x - g.x, this.puck.y - g.y);
    if (dist < 48) {
      this.puck.ownerId = null;
      this.puck.pickupLockTimer = 0.25;
      const pokeDirY = side === 'home' ? -1 : 1;
      this.puck.vx = (this.puck.x - g.x) * 5 + (Math.random() - 0.5) * 140;
      this.puck.vy = pokeDirY * 460;
      soundEngine.playStickTap();
      this.goalieSaveMessage = 'POKE CHECK!';
      this.goalieSaveMsgTimer = 1.1;
    }
  }

  private goalieOutletPass(side: 'home' | 'away') {
    const g = this.goalies[side];
    const mates = this.skaters.filter((s) => s.teamSide === side);
    if (mates.length === 0) {
      this.freezePuckByGoalie(side);
      return;
    }
    const target = mates.reduce((best, curr) => {
      const currAdv = side === 'home' ? -curr.y : curr.y;
      const bestAdv = side === 'home' ? -best.y : best.y;
      return currAdv > bestAdv ? curr : best;
    }, mates[0]);

    const angle = Math.atan2(target.y - g.y, target.x - g.x);
    this.puck.ownerId = null;
    this.puck.pickupLockTimer = 0.16;
    this.puck.vx = Math.cos(angle) * 580;
    this.puck.vy = Math.sin(angle) * 580;
    this.puck.lastTouchTeam = side;
    this.puck.lastTouchName = g.name;
    this.puck.lastTouchNumber = g.number;
    g.holdingPuckTimer = 0;
    soundEngine.playStickTap();
    this.goalieSaveMessage = 'OUTLET PASS!';
    this.goalieSaveMsgTimer = 1.0;
  }

  private freezePuckByGoalie(side: 'home' | 'away') {
    const g = this.goalies[side];
    g.holdingPuckTimer = 0;
    this.puck.ownerId = null;
    if (this.isShootout) {
      this.resolveShootoutAttempt(false);
      return;
    }
    const dotX = this.puck.x < CENTER_X ? 175 : RINK_W - 175;
    const dotY = side === 'home' ? RINK_H - 225 : 225;
    this.resetToFaceoff(dotX, dotY, 'PUCK FROZEN · FACEOFF');
  }

  private getMoveVector(side: 'home' | 'away'): { x: number; y: number; sprint: boolean } {
    const keys = this.input.keys;
    let x = 0;
    let y = 0;
    let sprint = false;

    if (side === 'home') {
      if (keys.has('KeyA') || (this.config.controlScheme !== 'TWO_PLAYER' && keys.has('ArrowLeft'))) x -= 1;
      if (keys.has('KeyD') || (this.config.controlScheme !== 'TWO_PLAYER' && keys.has('ArrowRight'))) x += 1;
      if (keys.has('KeyW') || (this.config.controlScheme !== 'TWO_PLAYER' && keys.has('ArrowUp'))) y -= 1;
      if (keys.has('KeyS') || (this.config.controlScheme !== 'TWO_PLAYER' && keys.has('ArrowDown'))) y += 1;
      sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');

      // Rotate input when viewing in horizontal side-ice TV_BROADCAST (+90deg view: Right = Up-ice -Y, Up = Left-boards -X)
      if (this.config.cameraMode === 'TV_BROADCAST') {
        const tvRight = x;
        const tvDown = y;
        x = tvDown;
        y = -tvRight;
      }
    } else {
      if (keys.has('ArrowLeft')) x -= 1;
      if (keys.has('ArrowRight')) x += 1;
      if (keys.has('ArrowUp')) y -= 1;
      if (keys.has('ArrowDown')) y += 1;
      sprint = keys.has('ShiftRight');
    }

    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    return { x, y, sprint };
  }

  public update(dt: number) {
    if (this.matchEnded || this.periodEnded) return;
    let clampedDt = Math.min(0.033, dt);

    // Goal Slow-Motion Replay feel!
    if (this.goalSlowMoTimer > 0) {
      this.goalSlowMoTimer -= clampedDt;
      clampedDt *= 0.28;
    }

    // Visual timers
    this.screenShake = Math.max(0, this.screenShake - dt * 22);
    this.netRippleTop = Math.max(0, this.netRippleTop - dt * 2.4);
    this.netRippleBot = Math.max(0, this.netRippleBot - dt * 2.4);
    this.goalLightTimer = Math.max(0, this.goalLightTimer - dt);
    this.homeGoalHornTimer = Math.max(0, this.homeGoalHornTimer - dt);
    this.waterBottlePopTop = Math.max(0, this.waterBottlePopTop - dt);
    this.waterBottlePopBot = Math.max(0, this.waterBottlePopBot - dt);
    this.crowdExcitement = Math.max(0.15, this.crowdExcitement - dt * 0.25);
    this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.bannerTimer <= 0) {
      this.lastBannerText = null;
      this.lastBannerSubtext = null;
      this.lastBannerTeamSide = null;
    }
    this.shotSpeedTimer = Math.max(0, this.shotSpeedTimer - dt);
    if (this.shotSpeedTimer <= 0) this.lastShotMph = null;
    this.goalieSaveMsgTimer = Math.max(0, this.goalieSaveMsgTimer - dt);
    if (this.goalieSaveMsgTimer <= 0) this.goalieSaveMessage = null;

    this.updateParticles(clampedDt);
    this.updateCamera(dt);

    // Goal celebration freeze
    if (this.goalCelebrationTimer > 0) {
      this.goalCelebrationTimer -= dt;
      this.updatePuck(clampedDt);
      this.updatePuckTrail(clampedDt);
      if (this.goalCelebrationTimer <= 0) {
        if (this.isShootout) {
          this.resolveShootoutAttempt(true);
        } else if (this.isOvertime) {
          this.finishMatch(this.stats.homeScore > this.stats.awayScore ? 'home' : 'away');
          return;
        } else {
          this.resetToFaceoff(CENTER_X, CENTER_Y);
        }
      }
      this.syncHudPeriodically(dt);
      return;
    }

    // Interactive Faceoff countdown
    if (this.faceoffTimer > 0) {
      this.faceoffTimer -= dt;
      if (this.faceoffTimer <= 0 && !this.isShootout) {
        let homeWon = false;
        if (this.faceoffUserWon) {
          homeWon = true;
        } else if (this.faceoffLockedEarly) {
          homeWon = false;
        } else {
          const homeAdv = 0.5 + (this.homeTeam.offenseRating - this.awayTeam.offenseRating) * 0.01;
          homeWon = Math.random() < homeAdv;
        }

        if (homeWon) this.stats.homeFaceoffsWon += 1;
        else this.stats.awayFaceoffsWon += 1;

        // Clean draw goes back toward winning team's defenseman!
        this.puck.vx = (Math.random() - 0.5) * 90;
        this.puck.vy = homeWon ? 210 : -210;
        soundEngine.playStickTap();
      }
      this.syncHudPeriodically(dt);
      return;
    }

    // Clock & Power Plays
    if (!this.isShootout) {
      this.clockSeconds = Math.max(0, this.clockSeconds - clampedDt);
      if (this.homePowerPlaySeconds > 0) this.homePowerPlaySeconds = Math.max(0, this.homePowerPlaySeconds - clampedDt);
      if (this.awayPowerPlaySeconds > 0) this.awayPowerPlaySeconds = Math.max(0, this.awayPowerPlaySeconds - clampedDt);
      if (this.clockSeconds <= 0) {
        this.handlePeriodExpired();
        return;
      }
    } else {
      this.shootoutShotTimer -= clampedDt;
      if (this.shootoutShotTimer <= 0) {
        this.resolveShootoutAttempt(false);
        return;
      }
    }

    if (this.input.p1ShotCharging) {
      this.input.p1ShotChargeTime = Math.min(0.75, this.input.p1ShotChargeTime + clampedDt);
    }
    if (this.input.p2ShotCharging) {
      this.input.p2ShotChargeTime = Math.min(0.75, this.input.p2ShotChargeTime + clampedDt);
    }

    this.updateZonePressure(clampedDt);

    this.skaters.forEach((s) => this.updateSkater(s, clampedDt));
    this.resolveSkaterCollisions();

    if (!this.homeGoaliePulled) this.updateGoalie(this.goalies.home, clampedDt);
    if (!this.awayGoaliePulled) this.updateGoalie(this.goalies.away, clampedDt);

    this.updatePuck(clampedDt);
    this.updatePuckTrail(clampedDt);
    this.checkOffsideAndIcing();

    this.syncHudPeriodically(dt);
  }

  private updateCamera(dt: number) {
    let targetY = this.puck.y;
    let targetZoom = 0.96;

    if (this.config.cameraMode === 'TV_BROADCAST') {
      // Wide NHL TV broadcast lens from center-ice elevated deck
      const inDeepZone = this.puck.y < TOP_BLUE_Y - 40 || this.puck.y > BOT_BLUE_Y + 40;
      targetZoom = inDeepZone ? 0.94 : 0.88;
      targetY = Math.max(500, Math.min(RINK_H - 500, this.puck.y * 0.72 + CENTER_Y * 0.28));
    } else if (this.config.cameraMode === 'OVERHEAD' || this.config.controlScheme === 'TWO_PLAYER') {
      targetY = CENTER_Y;
      targetZoom = 0.47;
    } else if (this.config.cameraMode === 'GOALIE_CAM' || this.config.controlScheme === 'GOALIE') {
      // Anchor closer to Home crease so Goalie sees threats clearly while tracking breakouts
      targetY = Math.max(CENTER_Y - 120, Math.min(RINK_H - 310, this.puck.y * 0.6 + (BOT_GOAL_Y - 220) * 0.4));
      targetZoom = this.puck.y > CENTER_Y ? 1.08 : 0.88;
    } else {
      // Dynamic NHL Broadcast Cam: wide enough to see your wings & D-men, slight zoom in the slot
      const inDeepZone = this.puck.y < TOP_BLUE_Y - 40 || this.puck.y > BOT_BLUE_Y + 40;
      targetZoom = inDeepZone ? 1.04 : 0.92;
      targetY = Math.max(330, Math.min(RINK_H - 330, this.puck.y));
    }

    this.camY += (targetY - this.camY) * Math.min(1, dt * 4.5);
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 3.0);
  }

  private addZonePressure(attackingSide: 'home' | 'away', amount: number) {
    if (this.isShootout) return;
    const inTargetZone =
      (attackingSide === 'home' && this.puck.y < TOP_BLUE_Y) ||
      (attackingSide === 'away' && this.puck.y > BOT_BLUE_Y);
    if (!inTargetZone) return;

    if (this.pressureTeam !== attackingSide) {
      this.pressureTeam = attackingSide;
      this.pressureLevel = 0;
      this.fullPressureSeconds = 0;
    }
    this.pressureLevel = Math.min(100, this.pressureLevel + amount);
    if (this.pressureLevel >= 100 && this.fullPressureSeconds <= 0) {
      this.fullPressureSeconds = 18;
      this.showBanner(
        'FULL ZONE PRESSURE!',
        `${attackingSide === 'home' ? this.homeTeam.tricode : this.awayTeam.tricode} DOMINATING THE SLOT`,
        attackingSide,
        1.8
      );
    }
  }

  private updateZonePressure(dt: number) {
    if (this.isShootout) return;

    if (this.fullPressureSeconds > 0) {
      this.fullPressureSeconds = Math.max(0, this.fullPressureSeconds - dt);
      if (this.fullPressureSeconds <= 0) {
        this.pressureLevel = 0;
        this.pressureTeam = null;
      }
    }

    // Check if puck cleared out of the offensive zone
    if (this.pressureTeam === 'home' && this.puck.y > TOP_BLUE_Y + 26) {
      this.pressureTeam = null;
      this.pressureLevel = 0;
      this.fullPressureSeconds = 0;
      return;
    }
    if (this.pressureTeam === 'away' && this.puck.y < BOT_BLUE_Y - 26) {
      this.pressureTeam = null;
      this.pressureLevel = 0;
      this.fullPressureSeconds = 0;
      return;
    }

    if (this.puck.ownerId) {
      const owner = this.skaters.find((s) => s.id === this.puck.ownerId);
      if (owner) {
        if (owner.teamSide === 'home' && this.puck.y < TOP_BLUE_Y) {
          this.addZonePressure('home', dt * 11);
        } else if (owner.teamSide === 'away' && this.puck.y > BOT_BLUE_Y) {
          this.addZonePressure('away', dt * 11);
        }
      }
    }
  }

  private checkOffsideAndIcing() {
    if (!this.config.authenticRules || this.isShootout || this.goalCelebrationTimer > 0) return;

    const currZone: 'top' | 'neutral' | 'bot' =
      this.puck.y < TOP_BLUE_Y ? 'top' : this.puck.y > BOT_BLUE_Y ? 'bot' : 'neutral';

    // Detect puck crossing into top offensive zone (Home)
    if (this.prevPuckZone === 'neutral' && currZone === 'top') {
      const anyHomeDeep = this.skaters.some(
        (s) => s.teamSide === 'home' && s.id !== this.puck.ownerId && s.y < TOP_BLUE_Y - 14
      );
      if (anyHomeDeep && this.puck.lastTouchTeam === 'home') {
        this.delayedOffsideTeam = 'home';
      }
    }

    // Detect puck crossing into bottom offensive zone (Away)
    if (this.prevPuckZone === 'neutral' && currZone === 'bot') {
      const anyAwayDeep = this.skaters.some(
        (s) => s.teamSide === 'away' && s.id !== this.puck.ownerId && s.y > BOT_BLUE_Y + 14
      );
      if (anyAwayDeep && this.puck.lastTouchTeam === 'away') {
        this.delayedOffsideTeam = 'away';
      }
    }

    // Clear delayed offside if puck leaves zone or skaters tag up
    if (this.delayedOffsideTeam === 'home') {
      if (currZone !== 'top' || !this.skaters.some((s) => s.teamSide === 'home' && s.y < TOP_BLUE_Y - 10)) {
        this.delayedOffsideTeam = null;
      } else if (this.puck.ownerId && this.skaters.find((s) => s.id === this.puck.ownerId)?.teamSide === 'home') {
        this.delayedOffsideTeam = null;
        this.resetToFaceoff(CENTER_X < this.puck.x ? RINK_W - 180 : 180, TOP_BLUE_Y + 46, 'OFFSIDE · FACEOFF');
        return;
      }
    } else if (this.delayedOffsideTeam === 'away') {
      if (currZone !== 'bot' || !this.skaters.some((s) => s.teamSide === 'away' && s.y > BOT_BLUE_Y + 10)) {
        this.delayedOffsideTeam = null;
      } else if (this.puck.ownerId && this.skaters.find((s) => s.id === this.puck.ownerId)?.teamSide === 'away') {
        this.delayedOffsideTeam = null;
        this.resetToFaceoff(CENTER_X < this.puck.x ? RINK_W - 180 : 180, BOT_BLUE_Y - 46, 'OFFSIDE · FACEOFF');
        return;
      }
    }

    // Icing check: puck fired from own half crosses opponent goal line untouched
    if (!this.puck.ownerId && this.puck.firedFromOwnHalf) {
      if (
        this.puck.firedFromOwnHalf === 'home' &&
        this.puck.y < TOP_GOAL_Y - 4 &&
        Math.abs(this.puck.x - CENTER_X) > GOAL_HALF_W + 6 &&
        this.awayPowerPlaySeconds <= 0
      ) {
        this.resetToFaceoff(this.puck.x < CENTER_X ? 175 : RINK_W - 175, BOT_GOAL_Y - 115, 'ICING · HOME DEFENSIVE DRAW');
        return;
      }
      if (
        this.puck.firedFromOwnHalf === 'away' &&
        this.puck.y > BOT_GOAL_Y + 4 &&
        Math.abs(this.puck.x - CENTER_X) > GOAL_HALF_W + 6 &&
        this.homePowerPlaySeconds <= 0
      ) {
        this.resetToFaceoff(this.puck.x < CENTER_X ? 175 : RINK_W - 175, TOP_GOAL_Y + 115, 'ICING · AWAY DEFENSIVE DRAW');
        return;
      }
    }

    this.prevPuckZone = currZone;
  }

  private updateSkater(s: SkaterEntity, dt: number) {
    s.stunTimer = Math.max(0, s.stunTimer - dt);
    s.checkCooldown = Math.max(0, s.checkCooldown - dt);
    s.dekeTimer = Math.max(0, s.dekeTimer - dt);
    s.aiActionCooldown = Math.max(0, s.aiActionCooldown - dt);
    s.xFactorActiveTimer = Math.max(0, s.xFactorActiveTimer - dt);

    if (s.stunTimer > 0) {
      s.vx *= Math.pow(0.08, dt);
      s.vy *= Math.pow(0.08, dt);
      this.moveAndCollideSkater(s, dt);
      return;
    }

    const isHumanP1 = s.id === this.homeControlledId && (this.config.controlScheme === 'SKATER' || this.config.controlScheme === 'TWO_PLAYER');
    const isHumanP2 = s.id === this.awayControlledId && this.config.controlScheme === 'TWO_PLAYER';

    let ax = 0;
    let ay = 0;
    let sprinting = false;

    if (isHumanP1 || isHumanP2) {
      const mv = this.getMoveVector(s.teamSide);
      ax = mv.x;
      ay = mv.y;
      sprinting = mv.sprint && s.stamina > 5;
    } else {
      const ai = this.computeSkaterAI(s);
      ax = ai.ax;
      ay = ai.ay;
      sprinting = ai.sprint && s.stamina > 12;
    }

    // Full Pressure drains defending team stamina faster!
    const underPressure =
      this.fullPressureSeconds > 0 && this.pressureTeam && this.pressureTeam !== s.teamSide;

    if (sprinting && Math.hypot(ax, ay) > 0.1) {
      s.stamina = Math.max(0, s.stamina - (underPressure ? 34 : 22) * dt);
    } else {
      s.stamina = Math.min(100, s.stamina + (underPressure ? 7 : 17) * dt);
    }

    const hasPuck = this.puck.ownerId === s.id;
    const wheelsBonus = hasPuck && s.xFactor === 'WHEELS' ? 1.09 : 1.0;
    if (hasPuck && s.xFactor === 'WHEELS' && sprinting) {
      s.xFactorActiveTimer = 0.25;
    }

    const speedBonus = (0.88 + (s.speedRating / 100) * 0.24) * wheelsBonus * (underPressure ? 0.9 : 1);
    const maxSpeed = (sprinting ? 355 : 282) * speedBonus * (hasPuck && s.xFactor !== 'WHEELS' ? 0.95 : 1);
    const accel = 1020 * speedBonus;

    s.vx += ax * accel * dt;
    s.vy += ay * accel * dt;

    const drag = Math.pow(0.18, dt);
    if (Math.hypot(ax, ay) < 0.05) {
      s.vx *= drag;
      s.vy *= drag;
    } else {
      s.vx *= Math.pow(0.55, dt);
      s.vy *= Math.pow(0.55, dt);
    }

    const speed = Math.hypot(s.vx, s.vy);
    if (speed > maxSpeed) {
      s.vx = (s.vx / speed) * maxSpeed;
      s.vy = (s.vy / speed) * maxSpeed;
    }

    // Skill Stick Angle: if P1 Skater has mouse active and has puck (or charging shot), blade tracks cursor!
    if (isHumanP1 && this.config.controlScheme === 'SKATER' && this.input.mouseActive && hasPuck) {
      const targetAngle = Math.atan2(this.input.mouseWorldY - s.y, this.input.mouseWorldX - s.x);
      s.angle = targetAngle;
      s.stickSweep = Math.sin(performance.now() * 0.008) * 0.15;
    } else if (speed > 18) {
      s.angle = Math.atan2(s.vy, s.vx);
      s.stickSweep = 0;
    }

    const prevX = s.x;
    const prevY = s.y;
    this.moveAndCollideSkater(s, dt);

    if (speed > 195 && Math.random() < 0.35) {
      this.skateMarks.push({
        x1: prevX,
        y1: prevY + 4,
        x2: s.x,
        y2: s.y + 4,
        alpha: 0.22,
      });
      if (this.skateMarks.length > 260) this.skateMarks.shift();
    }
  }

  private computeSkaterAI(s: SkaterEntity): { ax: number; ay: number; sprint: boolean } {
    const diffMult =
      this.config.difficulty === 'ROOKIE' ? 0.72 : this.config.difficulty === 'PRO' ? 0.92 : 1.08;
    // Home attacks UP (-1 Y), Away attacks DOWN (+1 Y)
    const attackDirY = s.teamSide === 'home' ? -1 : 1;
    const targetGoalY = s.teamSide === 'home' ? TOP_GOAL_Y : BOT_GOAL_Y;
    const ownGoalY = s.teamSide === 'home' ? BOT_GOAL_Y : TOP_GOAL_Y;

    if (this.isShootout && this.puck.ownerId === s.id) {
      const distToGoal = Math.hypot(CENTER_X - s.x, targetGoalY - s.y);
      const weaveX = CENTER_X + Math.sin(this.shootoutShotTimer * 3.1) * 78;
      if (distToGoal < 205 && s.aiActionCooldown <= 0) {
        this.executeShot(s, 0.96 * diffMult, false);
        s.aiActionCooldown = 1.5;
        return { ax: 0, ay: 0, sprint: false };
      }
      const dx = weaveX - s.x;
      const dy = targetGoalY - attackDirY * 115 - s.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      return { ax: dx / len, ay: dy / len, sprint: distToGoal > 260 };
    }

    if (this.puck.ownerId === s.id) {
      const distToNet = Math.hypot(CENTER_X - s.x, targetGoalY - s.y);
      const inOffZone = s.teamSide === 'home' ? s.y < TOP_BLUE_Y + 15 : s.y > BOT_BLUE_Y - 15;

      if (inOffZone && distToNet < 250 && s.aiActionCooldown <= 0) {
        const shootChance = (distToNet < 170 ? 0.14 : 0.06) * diffMult;
        if (Math.random() < shootChance) {
          this.executeShot(s, 0.85 + Math.random() * 0.25, false);
          s.aiActionCooldown = 0.85;
          return { ax: 0, ay: 0, sprint: false };
        }
      }

      if (s.aiActionCooldown <= 0) {
        const mates = this.skaters.filter((m) => m.teamSide === s.teamSide && m.id !== s.id);
        const betterMate = mates.find((m) => {
          const mateDistNet = Math.hypot(CENTER_X - m.x, targetGoalY - m.y);
          return mateDistNet + 45 < distToNet && Math.hypot(m.x - s.x, m.y - s.y) < 340;
        });
        if (betterMate && Math.random() < 0.048 * diffMult) {
          this.executePass(s, betterMate);
          s.aiActionCooldown = 0.72;
          return { ax: 0, ay: 0, sprint: false };
        }
      }

      const slotY = targetGoalY - attackDirY * 145;
      const laneX = CENTER_X + (s.role === 'LW' ? -80 : s.role === 'RW' ? 80 : 0);
      const dx = laneX - s.x;
      const dy = slotY - s.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      return { ax: dx / len, ay: dy / len, sprint: Math.abs(s.y - targetGoalY) > 320 };
    }

    const teamHasPuck =
      this.puck.ownerId !== null &&
      this.skaters.some((m) => m.id === this.puck.ownerId && m.teamSide === s.teamSide);

    const teamSkaters = this.skaters.filter((m) => m.teamSide === s.teamSide);
    const closestToPuck = teamSkaters.reduce((best, curr) => {
      const db = Math.hypot(best.x - this.puck.x, best.y - this.puck.y);
      const dc = Math.hypot(curr.x - this.puck.x, curr.y - this.puck.y);
      return dc < db ? curr : best;
    }, teamSkaters[0]);

    if (!teamHasPuck && closestToPuck.id === s.id) {
      const dx = this.puck.x - s.x;
      const dy = this.puck.y - s.y;
      const dist = Math.max(1, Math.hypot(dx, dy));

      if (this.puck.ownerId && dist < 40 && s.checkCooldown <= 0 && Math.random() < 0.06 * diffMult) {
        const owner = this.skaters.find((o) => o.id === this.puck.ownerId);
        if (owner && owner.teamSide !== s.teamSide) {
          s.checkCooldown = 1.15;
          this.applyBodyCheck(s, owner);
        }
      }
      return { ax: dx / dist, ay: dy / dist, sprint: dist > 140 };
    }

    let targetX = CENTER_X;
    let targetY = CENTER_Y;

    if (teamHasPuck) {
      const puckY = this.puck.y;
      const baseForwardY = Math.max(145, Math.min(RINK_H - 145, puckY + attackDirY * 130));
      if (s.role === 'C') {
        targetX = CENTER_X + (this.puck.x > CENTER_X ? -85 : 85);
        targetY = baseForwardY;
      } else if (s.role === 'LW') {
        targetX = 145;
        targetY = baseForwardY + attackDirY * 30;
      } else if (s.role === 'RW') {
        targetX = RINK_W - 145;
        targetY = baseForwardY + attackDirY * 30;
      } else if (s.role === 'LD') {
        targetX = 210;
        targetY = s.teamSide === 'home' ? Math.max(TOP_BLUE_Y + 28, puckY + 120) : Math.min(BOT_BLUE_Y - 28, puckY - 120);
      } else {
        targetX = RINK_W - 210;
        targetY = s.teamSide === 'home' ? Math.max(TOP_BLUE_Y + 28, puckY + 120) : Math.min(BOT_BLUE_Y - 28, puckY - 120);
      }
    } else {
      if (s.role === 'LD' || s.role === 'RD') {
        targetX = s.role === 'LD' ? CENTER_X - 75 : CENTER_X + 75;
        targetY = ownGoalY - attackDirY * 140;
      } else {
        targetX = s.role === 'LW' ? 165 : s.role === 'RW' ? RINK_W - 165 : CENTER_X;
        targetY = (this.puck.y + ownGoalY) * 0.5;
      }
    }

    const dx = targetX - s.x;
    const dy = targetY - s.y;
    const d = Math.hypot(dx, dy);
    if (d < 18) return { ax: 0, ay: 0, sprint: false };
    return { ax: dx / d, ay: dy / d, sprint: d > 210 };
  }

  private moveAndCollideSkater(s: SkaterEntity, dt: number) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    this.constrainToRoundedBoards(s, 0.35);
    this.collideEntityWithGoalCage(s, TOP_GOAL_Y - GOAL_DEPTH, TOP_GOAL_Y);
    this.collideEntityWithGoalCage(s, BOT_GOAL_Y, BOT_GOAL_Y + GOAL_DEPTH);
  }

  private resolveSkaterCollisions() {
    for (let i = 0; i < this.skaters.length; i++) {
      for (let j = i + 1; j < this.skaters.length; j++) {
        const a = this.skaters[i];
        const b = this.skaters[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;
        if (dist > 0 && dist < minDist) {
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }
  }

  private updateGoalie(g: GoalieEntity, dt: number) {
    g.diveTimer = Math.max(0, g.diveTimer - dt);
    g.pokeTimer = Math.max(0, g.pokeTimer - dt);

    const isHumanGoalie = g.teamSide === 'home' && this.config.controlScheme === 'GOALIE';

    if (this.puck.ownerId === `goalie-${g.teamSide}`) {
      g.holdingPuckTimer += dt;
      if (!isHumanGoalie && g.holdingPuckTimer > 0.55) {
        if (Math.random() < 0.72) this.goalieOutletPass(g.teamSide);
        else this.freezePuckByGoalie(g.teamSide);
      } else if (isHumanGoalie && g.holdingPuckTimer > 2.2) {
        this.freezePuckByGoalie(g.teamSide);
      }
    }

    if (isHumanGoalie) {
      const mv = this.getMoveVector('home');
      const wantsButterfly =
        this.input.keys.has('Space') ||
        this.input.keys.has('KeyK') ||
        this.input.mouseLeftDown;
      const autoSquare =
        this.input.keys.has('ShiftLeft') ||
        this.input.keys.has('ShiftRight') ||
        this.input.mouseRightDown;

      if (g.diveTimer <= 0) {
        g.butterflyActive = wantsButterfly;
      }

      const maxSpeed = g.diveTimer > 0 ? 430 : g.butterflyActive ? 150 : 265;
      if (g.diveTimer <= 0) {
        let targetVx = mv.x * maxSpeed;
        const targetVy = mv.y * maxSpeed;

        // Auto-Square T-Push assist!
        if (autoSquare) {
          const idealX = Math.max(
            GOAL_LEFT_X + 8,
            Math.min(GOAL_RIGHT_X - 8, CENTER_X + (this.puck.x - CENTER_X) * 0.34)
          );
          targetVx = Math.max(-maxSpeed, Math.min(maxSpeed, (idealX - g.x) * 7));
        }

        g.vx += (targetVx - g.vx) * Math.min(1, dt * 14);
        g.vy += (targetVy - g.vy) * Math.min(1, dt * 14);
      }

      g.x += g.vx * dt;
      g.y += g.vy * dt;

      g.x = Math.max(GOAL_LEFT_X - 24, Math.min(GOAL_RIGHT_X + 24, g.x));
      g.y = Math.max(BOT_GOAL_Y - 76, Math.min(BOT_GOAL_Y - 10, g.y));
      g.angle = Math.atan2(this.puck.y - g.y, this.puck.x - g.x);
      return;
    }

    // AI Goalie tracking
    const baseCreaseY = g.teamSide === 'home' ? BOT_GOAL_Y - 20 : TOP_GOAL_Y + 20;
    const puckInZone =
      g.teamSide === 'home' ? this.puck.y > BOT_BLUE_Y : this.puck.y < TOP_BLUE_Y;

    const targetX = puckInZone
      ? Math.max(GOAL_LEFT_X + 8, Math.min(GOAL_RIGHT_X - 8, CENTER_X + (this.puck.x - CENTER_X) * 0.36))
      : CENTER_X;

    const targetY = puckInZone
      ? baseCreaseY + (g.teamSide === 'home' ? -10 : 10)
      : baseCreaseY;

    const pressurePenalty =
      this.fullPressureSeconds > 0 && this.pressureTeam && this.pressureTeam !== g.teamSide ? 0.78 : 1.0;
    const xFactorBoost = g.xFactor === 'POST_TO_POST' ? 1.18 : 1.0;
    const speedFactor = (4.6 + (g.rating - 80) * 0.22) * pressurePenalty * xFactorBoost;

    g.x += (targetX - g.x) * Math.min(1, dt * speedFactor);
    g.y += (targetY - g.y) * Math.min(1, dt * speedFactor);
    g.angle = Math.atan2(this.puck.y - g.y, this.puck.x - g.x);

    const puckSpeed = Math.hypot(this.puck.vx, this.puck.vy);
    const distToPuck = Math.hypot(this.puck.x - g.x, this.puck.y - g.y);
    g.butterflyActive = puckSpeed > 420 && distToPuck < 165;
  }

  private updatePuck(dt: number) {
    this.puck.pickupLockTimer = Math.max(0, this.puck.pickupLockTimer - dt);
    this.puck.oneTimerWindow = Math.max(0, this.puck.oneTimerWindow - dt);

    if (this.puck.ownerId === 'goalie-home' || this.puck.ownerId === 'goalie-away') {
      const side = this.puck.ownerId === 'goalie-home' ? 'home' : 'away';
      const g = this.goalies[side];
      const frontDirY = side === 'home' ? -1 : 1;
      this.puck.x = g.x;
      this.puck.y = g.y + frontDirY * 16;
      this.puck.vx = 0;
      this.puck.vy = 0;
      return;
    }

    if (this.puck.ownerId) {
      const owner = this.skaters.find((s) => s.id === this.puck.ownerId);
      if (!owner || owner.stunTimer > 0) {
        this.puck.ownerId = null;
      } else {
        const stickDist = owner.radius + 9;
        const stickAngle = owner.angle + owner.stickSweep;
        this.puck.x = owner.x + Math.cos(stickAngle) * stickDist;
        this.puck.y = owner.y + Math.sin(stickAngle) * stickDist;
        this.puck.vx = owner.vx;
        this.puck.vy = owner.vy;
        this.checkGoalScored();
        return;
      }
    }

    const prevX = this.puck.x;
    const prevY = this.puck.y;
    this.puck.x += this.puck.vx * dt;
    this.puck.y += this.puck.vy * dt;

    const friction = Math.pow(0.58, dt);
    this.puck.vx *= friction;
    this.puck.vy *= friction;

    if (this.goalCelebrationTimer <= 0) {
      if (!this.homeGoaliePulled) this.checkGoaliePuckCollision(this.goalies.home);
      if (!this.awayGoaliePulled) this.checkGoaliePuckCollision(this.goalies.away);
    }

    if (this.goalCelebrationTimer <= 0 && this.checkGoalScored(prevX, prevY)) {
      return;
    }

    this.collidePuckWithGoalFrame(TOP_GOAL_Y, 'top');
    this.collidePuckWithGoalFrame(BOT_GOAL_Y, 'bot');

    const bounced = this.constrainToRoundedBoards(this.puck, 0.78);
    if (bounced && Math.hypot(this.puck.vx, this.puck.vy) > 170) {
      soundEngine.playBoardHit(Math.min(1, Math.hypot(this.puck.vx, this.puck.vy) / 700));
    }

    if (this.puck.pickupLockTimer <= 0 && this.goalCelebrationTimer <= 0) {
      const puckSpeed = Math.hypot(this.puck.vx, this.puck.vy);
      for (const s of this.skaters) {
        if (s.stunTimer > 0) continue;
        const maxCatchSpeed = this.puck.lastTouchTeam === s.teamSide ? 780 : 520;
        if (puckSpeed > maxCatchSpeed) continue;

        const stickX = s.x + Math.cos(s.angle) * (s.radius + 6);
        const stickY = s.y + Math.sin(s.angle) * (s.radius + 6);
        const distBody = Math.hypot(this.puck.x - s.x, this.puck.y - s.y);
        const distStick = Math.hypot(this.puck.x - stickX, this.puck.y - stickY);

        if (distBody < s.radius + 8 || distStick < 16) {
          this.puck.ownerId = s.id;
          this.puck.isOneTimerShot = false;
          this.puck.oneTimerWindow = 0;
          this.puck.firedFromOwnHalf = null;

          if (this.puck.lastTouchTeam !== s.teamSide) {
            this.puck.prevTouchName = null;
            this.puck.prevTouchNumber = null;
            this.puck.prevTouchTeam = null;
          }
          this.puck.lastTouchTeam = s.teamSide;
          this.puck.lastTouchName = s.name;
          this.puck.lastTouchNumber = s.number;

          if (s.teamSide === 'home' && this.config.controlScheme !== 'GOALIE' && this.config.controlScheme !== 'WATCH') {
            this.homeControlledId = s.id;
          } else if (s.teamSide === 'away' && this.config.controlScheme === 'TWO_PLAYER') {
            this.awayControlledId = s.id;
          }
          soundEngine.playStickTap();
          break;
        }
      }
    }
  }

  private checkGoaliePuckCollision(g: GoalieEntity) {
    if (this.puck.ownerId) return;

    const padHalfW = g.butterflyActive ? 26 : 19;
    const padHalfH = g.pokeTimer > 0 ? 24 : 15;

    const dx = this.puck.x - g.x;
    const dy = this.puck.y - g.y;

    if (Math.abs(dx) < padHalfW + this.puck.radius && Math.abs(dy) < padHalfH + this.puck.radius) {
      const puckSpeed = Math.hypot(this.puck.vx, this.puck.vy);
      const isShot = puckSpeed > 180;
      const highDanger = puckSpeed > 520 || this.puck.isOneTimerShot;
      this.puck.firedFromOwnHalf = null;

      if (isShot) {
        if (g.teamSide === 'home') {
          this.stats.homeSaves += 1;
          if (highDanger) this.stats.homeHighDangerSaves += 1;
        } else {
          this.stats.awaySaves += 1;
          if (highDanger) this.stats.awayHighDangerSaves += 1;
        }
        soundEngine.playGoalieSave(highDanger);
      }

      const isHumanGoalie = g.teamSide === 'home' && this.config.controlScheme === 'GOALIE';
      if (puckSpeed < 330 || (g.butterflyActive && Math.random() < 0.42 && !this.isShootout)) {
        this.puck.ownerId = `goalie-${g.teamSide}`;
        this.puck.vx = 0;
        this.puck.vy = 0;
        g.holdingPuckTimer = 0;
        if (isHumanGoalie) {
          this.goalieSaveMessage = highDanger ? 'ROBBERY! (F: Pass · Space: Freeze)' : 'PUCK COVERED (F: Pass · Space: Freeze)';
          this.goalieSaveMsgTimer = 1.8;
        }
        return;
      }

      const reboundDirY = g.teamSide === 'home' ? -1 : 1;
      const cornerDirX = dx >= 0 ? 1 : -1;
      const reboundSpeed = Math.max(210, puckSpeed * (g.butterflyActive ? 0.34 : 0.46));
      const reboundAngle = Math.atan2(reboundDirY * 0.75, cornerDirX * 0.85);

      this.puck.y = g.y + reboundDirY * (padHalfH + 8);
      this.puck.vx = Math.cos(reboundAngle) * reboundSpeed;
      this.puck.vy = Math.sin(reboundAngle) * reboundSpeed;
      this.puck.pickupLockTimer = 0.14;
      this.puck.isOneTimerShot = false;

      if (this.isShootout && reboundSpeed > 120) {
        this.goalieSaveMessage = highDanger ? 'HIGH-DANGER SAVE!' : 'PAD SAVE!';
        this.goalieSaveMsgTimer = 1.4;
        this.resolveShootoutAttempt(false);
        return;
      }

      if (isHumanGoalie && isShot) {
        this.goalieSaveMessage = highDanger ? 'HUGE SAVE!' : g.butterflyActive ? 'BUTTERFLY STOP!' : 'PAD SAVE!';
        this.goalieSaveMsgTimer = 1.25;
      }
      this.spawnIceSpray(this.puck.x, this.puck.y, '#BAE6FD', 8);
    }
  }

  private collidePuckWithGoalFrame(goalY: number, side: 'top' | 'bot') {
    const posts = [
      { x: GOAL_LEFT_X, y: goalY },
      { x: GOAL_RIGHT_X, y: goalY },
    ];

    for (const post of posts) {
      const dx = this.puck.x - post.x;
      const dy = this.puck.y - post.y;
      const dist = Math.hypot(dx, dy);
      const minD = this.puck.radius + 5;
      if (dist > 0 && dist < minD) {
        const nx = dx / dist;
        const ny = dy / dist;
        this.puck.x = post.x + nx * minD;
        this.puck.y = post.y + ny * minD;
        const dot = this.puck.vx * nx + this.puck.vy * ny;
        this.puck.vx = (this.puck.vx - 2 * dot * nx) * 0.85;
        this.puck.vy = (this.puck.vy - 2 * dot * ny) * 0.85;
        if (Math.hypot(this.puck.vx, this.puck.vy) > 220) {
          soundEngine.playPostClang();
          this.showBanner('OFF THE IRON!', 'POST CLANG!', 'neutral', 1.1);
        }
      }
    }

    const cageMinY = side === 'top' ? goalY - GOAL_DEPTH : goalY;
    const cageMaxY = side === 'top' ? goalY : goalY + GOAL_DEPTH;

    if (
      this.puck.x > GOAL_LEFT_X - this.puck.radius &&
      this.puck.x < GOAL_RIGHT_X + this.puck.radius &&
      this.puck.y > cageMinY - this.puck.radius &&
      this.puck.y < cageMaxY + this.puck.radius
    ) {
      const backY = side === 'top' ? cageMinY : cageMaxY;
      if ((side === 'top' && this.puck.y < backY + 8) || (side === 'bot' && this.puck.y > backY - 8)) {
        this.puck.y = side === 'top' ? backY - this.puck.radius - 1 : backY + this.puck.radius + 1;
        this.puck.vy = -this.puck.vy * 0.45;
      } else if (this.puck.x < CENTER_X) {
        this.puck.x = GOAL_LEFT_X - this.puck.radius - 1;
        this.puck.vx = -Math.abs(this.puck.vx) * 0.6;
      } else {
        this.puck.x = GOAL_RIGHT_X + this.puck.radius + 1;
        this.puck.vx = Math.abs(this.puck.vx) * 0.6;
      }
    }
  }

  private checkGoalScored(prevX?: number, prevY?: number): boolean {
    const py = prevY ?? this.puck.y;
    void prevX;

    // Top Goal (Home team scores!)
    if (
      this.puck.y < TOP_GOAL_Y - 3 &&
      this.puck.y > TOP_GOAL_Y - GOAL_DEPTH - 4 &&
      this.puck.x > GOAL_LEFT_X + 3 &&
      this.puck.x < GOAL_RIGHT_X - 3 &&
      py >= TOP_GOAL_Y - 6
    ) {
      this.triggerGoal('home');
      return true;
    }

    // Bottom Goal (Away team scores!)
    if (
      this.puck.y > BOT_GOAL_Y + 3 &&
      this.puck.y < BOT_GOAL_Y + GOAL_DEPTH + 4 &&
      this.puck.x > GOAL_LEFT_X + 3 &&
      this.puck.x < GOAL_RIGHT_X - 3 &&
      py <= BOT_GOAL_Y + 6
    ) {
      this.triggerGoal('away');
      return true;
    }

    return false;
  }

  private triggerGoal(scoringSide: 'home' | 'away') {
    this.puck.ownerId = null;
    this.puck.vx *= 0.25;
    this.puck.vy *= 0.25;
    this.puck.firedFromOwnHalf = null;
    this.delayedOffsideTeam = null;
    this.pressureTeam = null;
    this.pressureLevel = 0;
    this.fullPressureSeconds = 0;

    if (scoringSide === 'home') {
      this.netRippleTop = 1.0;
      this.goalLightSide = 'home';
      this.homeGoalHornTimer = 3.0;
      this.crowdExcitement = 1.0;
      if ((this.puck.shotMph || 0) >= 82) this.waterBottlePopTop = 1.8;
    } else {
      this.netRippleBot = 1.0;
      this.goalLightSide = 'away';
      this.crowdExcitement = 0.35;
      if ((this.puck.shotMph || 0) >= 82) this.waterBottlePopBot = 1.8;
    }
    this.goalLightTimer = 2.8;
    this.goalSlowMoTimer = 0.68;
    this.goalCelebrationTimer = 2.55;
    this.screenShake = scoringSide === 'home' ? 11 : 7;
    soundEngine.playGoalHorn(scoringSide === 'home');

    const team = scoringSide === 'home' ? this.homeTeam : this.awayTeam;
    const scorerName =
      this.puck.lastTouchTeam === scoringSide && this.puck.lastTouchName
        ? this.puck.lastTouchName
        : team.roster[0].name;
    const scorerNum =
      this.puck.lastTouchTeam === scoringSide && this.puck.lastTouchNumber
        ? this.puck.lastTouchNumber
        : team.roster[0].number;

    const hasAssist =
      this.puck.prevTouchTeam === scoringSide &&
      this.puck.prevTouchName &&
      this.puck.prevTouchName !== scorerName;

    if (!this.isShootout) {
      if (scoringSide === 'home') {
        this.stats.homeScore += 1;
        const pIdx = Math.min(2, this.period - 1);
        if (this.period <= 3) this.stats.homePeriodScores[pIdx] += 1;
        if (this.homePowerPlaySeconds > 0) {
          this.stats.homePowerPlayGoals += 1;
          this.homePowerPlaySeconds = 0;
        }
      } else {
        this.stats.awayScore += 1;
        const pIdx = Math.min(2, this.period - 1);
        if (this.period <= 3) this.stats.awayPeriodScores[pIdx] += 1;
        if (this.awayPowerPlaySeconds > 0) {
          this.stats.awayPowerPlayGoals += 1;
          this.awayPowerPlaySeconds = 0;
        }
      }

      const goalEvent: GoalEvent = {
        period: this.period,
        timeRemaining: Math.ceil(this.clockSeconds),
        teamSide: scoringSide,
        scorerName,
        scorerNumber: scorerNum,
        assistName: hasAssist ? this.puck.prevTouchName || undefined : undefined,
        assistNumber: hasAssist ? this.puck.prevTouchNumber || undefined : undefined,
        shotMph: this.puck.shotMph || 78,
        isEmptyNet: scoringSide === 'home' ? this.awayGoaliePulled : this.homeGoaliePulled,
      };
      this.stats.goals.push(goalEvent);
    }

    const assistLabel = hasAssist ? ` · Assist: #${this.puck.prevTouchNumber} ${this.puck.prevTouchName}` : '';
    this.showBanner(
      `${team.tricode} GOAL!`,
      `#${scorerNum} ${scorerName}${assistLabel}`,
      scoringSide,
      2.35
    );
  }

  private resolveShootoutAttempt(scored: boolean) {
    if (this.shootoutTurn === 'home') {
      this.shootoutAttemptsTaken.home += 1;
      if (scored) this.homeShootoutScore += 1;
    } else {
      this.shootoutAttemptsTaken.away += 1;
      if (scored) this.awayShootoutScore += 1;
    }

    const maxRounds = this.config.goalieShootoutRounds;
    if (this.config.mode === 'SHOOTOUT') {
      if (this.shootoutRound >= maxRounds) {
        if (this.config.controlScheme === 'GOALIE') {
          this.stats.awayScore = this.awayShootoutScore;
          this.stats.homeScore = maxRounds - this.awayShootoutScore;
          this.finishMatch(this.stats.homeScore >= this.stats.awayScore ? 'home' : 'away');
        } else {
          this.stats.homeScore = this.homeShootoutScore;
          this.stats.awayScore = maxRounds - this.homeShootoutScore;
          this.finishMatch(this.stats.homeScore >= this.stats.awayScore ? 'home' : 'away');
        }
        return;
      }
      this.shootoutRound += 1;
      this.setupShootoutAttempt();
      return;
    }

    if (this.shootoutTurn === 'home') {
      this.shootoutTurn = 'away';
      this.setupShootoutAttempt();
    } else {
      if (this.shootoutAttemptsTaken.home >= 3 && this.homeShootoutScore !== this.awayShootoutScore) {
        if (this.homeShootoutScore > this.awayShootoutScore) this.stats.homeScore += 1;
        else this.stats.awayScore += 1;
        this.finishMatch(this.stats.homeScore > this.stats.awayScore ? 'home' : 'away');
        return;
      }
      this.shootoutRound += 1;
      this.shootoutTurn = 'home';
      this.setupShootoutAttempt();
    }
  }

  private handlePeriodExpired() {
    soundEngine.playPeriodHorn();

    if (this.period < 3) {
      this.periodEnded = true;
      this.emitHud();
      this.callbacks.onPeriodEnd(this.period, { ...this.stats });
      return;
    }

    if (this.stats.homeScore === this.stats.awayScore) {
      if (this.period === 3) {
        this.periodEnded = true;
        this.emitHud();
        this.callbacks.onPeriodEnd(3, { ...this.stats });
      } else {
        this.isOvertime = false;
        this.isShootout = true;
        this.shootoutRound = 1;
        this.shootoutTurn = 'home';
        this.setupShootoutAttempt();
      }
      return;
    }

    this.finishMatch(this.stats.homeScore > this.stats.awayScore ? 'home' : 'away');
  }

  private finishMatch(winner: 'home' | 'away') {
    this.matchEnded = true;
    this.emitHud();
    this.callbacks.onMatchEnd({ ...this.stats }, winner);
  }

  private constrainToRoundedBoards(
    entity: { x: number; y: number; vx: number; vy: number; radius: number },
    restitution: number
  ): boolean {
    let hit = false;
    const minX = BOARD_MARGIN + entity.radius;
    const maxX = RINK_W - BOARD_MARGIN - entity.radius;
    const minY = BOARD_MARGIN + entity.radius;
    const maxY = RINK_H - BOARD_MARGIN - entity.radius;

    const innerMinX = BOARD_MARGIN + CORNER_RADIUS;
    const innerMaxX = RINK_W - BOARD_MARGIN - CORNER_RADIUS;
    const innerMinY = BOARD_MARGIN + CORNER_RADIUS;
    const innerMaxY = RINK_H - BOARD_MARGIN - CORNER_RADIUS;

    let cornerX: number | null = null;
    let cornerY: number | null = null;
    if (entity.x < innerMinX && entity.y < innerMinY) {
      cornerX = innerMinX;
      cornerY = innerMinY;
    } else if (entity.x > innerMaxX && entity.y < innerMinY) {
      cornerX = innerMaxX;
      cornerY = innerMinY;
    } else if (entity.x < innerMinX && entity.y > innerMaxY) {
      cornerX = innerMinX;
      cornerY = innerMaxY;
    } else if (entity.x > innerMaxX && entity.y > innerMaxY) {
      cornerX = innerMaxX;
      cornerY = innerMaxY;
    }

    if (cornerX !== null && cornerY !== null) {
      const dx = entity.x - cornerX;
      const dy = entity.y - cornerY;
      const dist = Math.hypot(dx, dy);
      const maxR = CORNER_RADIUS - entity.radius;
      if (dist > maxR && dist > 0) {
        const nx = dx / dist;
        const ny = dy / dist;
        entity.x = cornerX + nx * maxR;
        entity.y = cornerY + ny * maxR;
        const dot = entity.vx * nx + entity.vy * ny;
        if (dot > 0) {
          entity.vx -= (1 + restitution) * dot * nx;
          entity.vy -= (1 + restitution) * dot * ny;
          hit = true;
        }
      }
      return hit;
    }

    if (entity.x < minX) {
      entity.x = minX;
      if (entity.vx < 0) {
        entity.vx = -entity.vx * restitution;
        hit = true;
      }
    } else if (entity.x > maxX) {
      entity.x = maxX;
      if (entity.vx > 0) {
        entity.vx = -entity.vx * restitution;
        hit = true;
      }
    }

    if (entity.y < minY) {
      entity.y = minY;
      if (entity.vy < 0) {
        entity.vy = -entity.vy * restitution;
        hit = true;
      }
    } else if (entity.y > maxY) {
      entity.y = maxY;
      if (entity.vy > 0) {
        entity.vy = -entity.vy * restitution;
        hit = true;
      }
    }

    return hit;
  }

  private collideEntityWithGoalCage(
    entity: { x: number; y: number; vx: number; vy: number; radius: number },
    minY: number,
    maxY: number
  ) {
    const closestX = Math.max(GOAL_LEFT_X, Math.min(GOAL_RIGHT_X, entity.x));
    const closestY = Math.max(minY, Math.min(maxY, entity.y));
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const dist = Math.hypot(dx, dy);
    if (dist > 0 && dist < entity.radius) {
      const nx = dx / dist;
      const ny = dy / dist;
      entity.x = closestX + nx * entity.radius;
      entity.y = closestY + ny * entity.radius;
      const dot = entity.vx * nx + entity.vy * ny;
      if (dot < 0) {
        entity.vx -= 1.2 * dot * nx;
        entity.vy -= 1.2 * dot * ny;
      }
    }
  }

  private spawnIceSpray(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        size: 2 + Math.random() * 2.5,
        color,
      });
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updatePuckTrail(dt: number) {
    const speed = Math.hypot(this.puck.vx, this.puck.vy);
    if (speed > 340 && !this.puck.ownerId) {
      this.puck.trail.push({
        x: this.puck.x,
        y: this.puck.y,
        alpha: 0.78,
        gold: this.puck.isOneTimerShot,
      });
    }
    for (let i = this.puck.trail.length - 1; i >= 0; i--) {
      this.puck.trail[i].alpha -= dt * 3.4;
      if (this.puck.trail[i].alpha <= 0) this.puck.trail.splice(i, 1);
    }
  }

  private showBanner(
    text: string,
    subtext: string | null,
    side: 'home' | 'away' | 'neutral',
    duration = 1.6
  ) {
    this.lastBannerText = text;
    this.lastBannerSubtext = subtext;
    this.lastBannerTeamSide = side;
    this.bannerTimer = duration;
  }

  private syncHudPeriodically(dt: number) {
    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.06) {
      this.hudSyncAccumulator = 0;
      this.emitHud();
    }
  }

  public emitHud() {
    const controlled =
      this.config.controlScheme === 'GOALIE'
        ? null
        : this.skaters.find((s) => s.id === this.homeControlledId);

    const faceoffActive = this.faceoffTimer > 0 && !this.isShootout;
    let faceoffPrompt: string | null = null;
    if (faceoffActive) {
      if (this.faceoffLockedEarly) faceoffPrompt = 'TOO EARLY';
      else if (this.faceoffTimer <= 0.52) faceoffPrompt = 'DRAW NOW! (SPACE / CLICK)';
      else faceoffPrompt = 'WAIT FOR DROP...';
    }

    this.callbacks.onHudUpdate({
      period: this.period,
      clockSeconds: Math.ceil(this.clockSeconds),
      isOvertime: this.isOvertime,
      isShootout: this.isShootout,
      shootoutRound: this.shootoutRound,
      homeShootoutScore: this.homeShootoutScore,
      awayShootoutScore: this.awayShootoutScore,
      homeScore: this.stats.homeScore,
      awayScore: this.stats.awayScore,
      homeShots: this.stats.homeShots,
      awayShots: this.stats.awayShots,
      homeHits: this.stats.homeHits,
      awayHits: this.stats.awayHits,
      homeSaves: this.stats.homeSaves,
      awaySaves: this.stats.awaySaves,
      homeHighDangerSaves: this.stats.homeHighDangerSaves,
      awayHighDangerSaves: this.stats.awayHighDangerSaves,
      homePowerPlaySeconds: Math.ceil(this.homePowerPlaySeconds),
      awayPowerPlaySeconds: Math.ceil(this.awayPowerPlaySeconds),
      homeGoaliePulled: this.homeGoaliePulled,
      awayGoaliePulled: this.awayGoaliePulled,
      lastBannerText: this.lastBannerText,
      lastBannerSubtext: this.lastBannerSubtext,
      lastBannerTeamSide: this.lastBannerTeamSide,
      lastShotMph: this.lastShotMph,
      controlledPlayerName:
        this.config.controlScheme === 'GOALIE'
          ? this.goalies.home.name
          : controlled?.name || this.homeTeam.roster[0].name,
      controlledPlayerNumber:
        this.config.controlScheme === 'GOALIE'
          ? this.goalies.home.number
          : controlled?.number || this.homeTeam.roster[0].number,
      controlledPlayerStamina:
        this.config.controlScheme === 'GOALIE'
          ? this.goalies.home.stamina
          : controlled?.stamina ?? 100,
      controlledPlayerXFactor:
        this.config.controlScheme === 'GOALIE'
          ? this.goalies.home.xFactor || null
          : controlled?.xFactor || null,
      goalieButterflyActive: this.goalies.home.butterflyActive,
      goalieSaveMessage: this.goalieSaveMessage,
      faceoffActive,
      faceoffPrompt,
      pressureTeam: this.pressureTeam,
      pressureLevel: Math.round(this.pressureLevel),
      fullPressureSeconds: Math.ceil(this.fullPressureSeconds),
      delayedOffsideTeam: this.delayedOffsideTeam,
    });
  }
}
