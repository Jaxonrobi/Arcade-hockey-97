import React, { useEffect, useRef } from 'react';
import {
  BOARD_MARGIN,
  BOT_BLUE_Y,
  BOT_GOAL_Y,
  CENTER_X,
  CENTER_Y,
  CORNER_RADIUS,
  GOAL_DEPTH,
  GOAL_HALF_W,
  GOAL_LEFT_X,
  GOAL_RIGHT_X,
  GoalieEntity,
  HockeyEngine,
  RINK_H,
  RINK_W,
  SkaterEntity,
  TOP_BLUE_Y,
  TOP_GOAL_Y,
} from '../engine/hockeyEngine';
import { Team } from '../types/hockey';

export const VIEWPORT_W = 1160;
export const VIEWPORT_H = 640;

interface RinkCanvasProps {
  engine: HockeyEngine;
  paused: boolean;
}

export const RinkCanvas: React.FC<RinkCanvasProps> = ({ engine, paused }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const clientToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: CENTER_X, y: CENTER_Y };
    const rect = canvas.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * VIEWPORT_W;
    const vy = ((clientY - rect.top) / rect.height) * VIEWPORT_H;

    if (engine.config.cameraMode === 'TV_BROADCAST') {
      const hx = (vx - VIEWPORT_W / 2) / engine.camZoom + (RINK_H - engine.camY);
      const hy = (vy - VIEWPORT_H * 0.56) / (engine.camZoom * 0.72) + CENTER_X;
      return { x: hy, y: RINK_H - hx };
    }

    const worldX = (vx - VIEWPORT_W / 2) / engine.camZoom + CENTER_X;
    const worldY = (vy - VIEWPORT_H / 2) / engine.camZoom + engine.camY;
    return { x: worldX, y: worldY };
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          e.code
        )
      ) {
        e.preventDefault();
      }
      if (!paused) {
        engine.handleKeyDown(e.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engine.handleKeyUp(e.code);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [engine, paused]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (!paused) {
        engine.update(dt);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderBroadcastViewport(ctx, engine);
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [engine, paused]);

  return (
    <div className="relative w-full flex items-center justify-center">
      <canvas
        ref={canvasRef}
        width={VIEWPORT_W}
        height={VIEWPORT_H}
        onMouseMove={(e) => {
          if (paused) return;
          const pt = clientToWorld(e.clientX, e.clientY);
          engine.handleMouseMove(pt.x, pt.y);
        }}
        onMouseDown={(e) => {
          if (paused) return;
          const pt = clientToWorld(e.clientX, e.clientY);
          engine.handleMouseMove(pt.x, pt.y);
          engine.handleMouseDown(e.button);
        }}
        onMouseUp={(e) => {
          engine.handleMouseUp(e.button);
        }}
        onContextMenu={(e) => e.preventDefault()}
        className="w-full max-w-[1160px] aspect-[1160/640] rounded-2xl shadow-2xl border border-white/15 bg-[#060A11] cursor-crosshair select-none"
      />
    </div>
  );
};

function traceRoundedRink(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function worldToScreen(
  wx: number,
  wy: number,
  engine: HockeyEngine
): { x: number; y: number } {
  if (engine.config.cameraMode === 'TV_BROADCAST') {
    const hx = RINK_H - wy;
    const hy = wx;
    return {
      x: (hx - (RINK_H - engine.camY)) * engine.camZoom + VIEWPORT_W / 2,
      y: (hy - CENTER_X) * (engine.camZoom * 0.72) + VIEWPORT_H * 0.56,
    };
  }
  return {
    x: (wx - CENTER_X) * engine.camZoom + VIEWPORT_W / 2,
    y: (wy - engine.camY) * engine.camZoom + VIEWPORT_H / 2,
  };
}

function renderBroadcastViewport(ctx: CanvasRenderingContext2D, engine: HockeyEngine) {
  const isTV = engine.config.cameraMode === 'TV_BROADCAST';
  const uprightRot = isTV ? -Math.PI / 2 : 0;

  ctx.save();
  ctx.clearRect(0, 0, VIEWPORT_W, VIEWPORT_H);

  // Arena Darkness & Overhead Spotlight Rig Glow
  const bgGrad = ctx.createRadialGradient(
    VIEWPORT_W / 2,
    VIEWPORT_H * 0.35,
    60,
    VIEWPORT_W / 2,
    VIEWPORT_H * 0.5,
    780
  );
  bgGrad.addColorStop(0, '#101A2C');
  bgGrad.addColorStop(0.55, '#080D17');
  bgGrad.addColorStop(1, '#04070D');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);

  // Apply Camera Transform
  if (isTV) {
    ctx.translate(VIEWPORT_W / 2, VIEWPORT_H * 0.56);
    if (engine.screenShake > 0.2) {
      ctx.translate(
        (Math.random() - 0.5) * engine.screenShake,
        (Math.random() - 0.5) * engine.screenShake
      );
    }
    ctx.scale(engine.camZoom, engine.camZoom * 0.72);
    ctx.translate(-(RINK_H - engine.camY), -CENTER_X);
    ctx.translate(RINK_H, 0);
    ctx.rotate(Math.PI / 2);
  } else {
    ctx.translate(VIEWPORT_W / 2, VIEWPORT_H / 2);
    if (engine.screenShake > 0.2) {
      ctx.translate(
        (Math.random() - 0.5) * engine.screenShake,
        (Math.random() - 0.5) * engine.screenShake
      );
    }
    ctx.scale(engine.camZoom, engine.camZoom);
    ctx.translate(-CENTER_X, -engine.camY);
  }

  // Stadium Bowl, LED Ribbon Boards, Benches & Penalty Boxes
  drawArenaFans(ctx, engine, isTV);
  drawArenaSidelines(ctx, engine);

  const rinkX = BOARD_MARGIN;
  const rinkY = BOARD_MARGIN;
  const rinkW = RINK_W - BOARD_MARGIN * 2;
  const rinkH = RINK_H - BOARD_MARGIN * 2;

  // Outer Concrete Arena Apron around boards
  traceRoundedRink(ctx, rinkX - 18, rinkY - 18, rinkW + 36, rinkH + 36, CORNER_RADIUS + 18);
  ctx.fillStyle = '#0D1420';
  ctx.fill();

  // Clip Ice Surface
  ctx.save();
  traceRoundedRink(ctx, rinkX, rinkY, rinkW, rinkH, CORNER_RADIUS);
  ctx.clip();

  // Authentic NHL Ice Sheet Base
  const iceGrad = ctx.createRadialGradient(CENTER_X, CENTER_Y, 90, CENTER_X, CENTER_Y, 780);
  iceGrad.addColorStop(0, '#F9FCFF');
  iceGrad.addColorStop(0.62, '#EDF5FD');
  iceGrad.addColorStop(1, '#DCEAF8');
  ctx.fillStyle = iceGrad;
  ctx.fillRect(rinkX, rinkY, rinkW, rinkH);

  // Subtle Zamboni Resurfacing Lanes
  const laneCount = 7;
  const laneW = rinkW / laneCount;
  for (let i = 0; i < laneCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.24)' : 'rgba(203, 224, 248, 0.14)';
    ctx.fillRect(rinkX + i * laneW, rinkY, laneW, rinkH);
  }

  // Overhead Arena Jumbotron & Spotlight Sheen
  const sheen = ctx.createLinearGradient(rinkX, 0, rinkX + rinkW, 0);
  sheen.addColorStop(0, 'rgba(191, 219, 254, 0.22)');
  sheen.addColorStop(0.32, 'rgba(255, 255, 255, 0.12)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.45)');
  sheen.addColorStop(0.68, 'rgba(255, 255, 255, 0.12)');
  sheen.addColorStop(1, 'rgba(191, 219, 254, 0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(rinkX, rinkY, rinkW, rinkH);

  // Diagonal Jumbotron Glare Patch at Center Ice
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(CENTER_X, CENTER_Y, 150, 230, 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Goal Lines (Top & Bottom)
  ctx.strokeStyle = 'rgba(200, 30, 30, 0.85)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(rinkX, TOP_GOAL_Y);
  ctx.lineTo(rinkX + rinkW, TOP_GOAL_Y);
  ctx.moveTo(rinkX, BOT_GOAL_Y);
  ctx.lineTo(rinkX + rinkW, BOT_GOAL_Y);
  ctx.stroke();

  // Goalie Trapezoids behind Top & Bottom Nets
  ctx.strokeStyle = 'rgba(200, 30, 30, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(CENTER_X - 72, TOP_GOAL_Y);
  ctx.lineTo(CENTER_X - 98, rinkY);
  ctx.moveTo(CENTER_X + 72, TOP_GOAL_Y);
  ctx.lineTo(CENTER_X + 98, rinkY);
  ctx.moveTo(CENTER_X - 72, BOT_GOAL_Y);
  ctx.lineTo(CENTER_X - 98, rinkY + rinkH);
  ctx.moveTo(CENTER_X + 72, BOT_GOAL_Y);
  ctx.lineTo(CENTER_X + 98, rinkY + rinkH);
  ctx.stroke();

  // Blue Lines (Official wide NHL lines)
  ctx.fillStyle = 'rgba(24, 72, 204, 0.82)';
  ctx.fillRect(rinkX, TOP_BLUE_Y - 5, rinkW, 10);
  ctx.fillRect(rinkX, BOT_BLUE_Y - 5, rinkW, 10);

  // Center Red Line (Official dashed NHL pattern)
  ctx.fillStyle = 'rgba(205, 28, 28, 0.86)';
  ctx.fillRect(rinkX, CENTER_Y - 5, rinkW, 10);
  ctx.fillStyle = '#F2F8FF';
  for (let x = rinkX + 18; x < rinkX + rinkW - 14; x += 26) {
    ctx.fillRect(x, CENTER_Y - 2.2, 10, 4.4);
  }

  // Referee's Crease (Semi-circle at Penalty Box / Center Boards)
  ctx.beginPath();
  ctx.arc(rinkX + rinkW, CENTER_Y, 30, Math.PI * 0.5, Math.PI * 1.5);
  ctx.strokeStyle = 'rgba(205, 28, 28, 0.78)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Center Ice Circle & Home Team Under-Ice Crest
  drawCenterIceLogo(ctx, engine.homeTeam, uprightRot);

  // Endzone Faceoff Circles + Official NHL Hash Marks & Dot L-Ticks
  const endCircles = [
    { x: 175, y: 225 },
    { x: RINK_W - 175, y: 225 },
    { x: 175, y: RINK_H - 225 },
    { x: RINK_W - 175, y: RINK_H - 225 },
  ];
  endCircles.forEach((c) => {
    ctx.beginPath();
    ctx.arc(c.x, c.y, 58, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(205, 28, 28, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Exterior Hash Marks (two pairs per circle)
    ctx.strokeStyle = 'rgba(205, 28, 28, 0.68)';
    ctx.lineWidth = 2.2;
    [-14, 14].forEach((offsetY) => {
      ctx.beginPath();
      ctx.moveTo(c.x - 58, c.y + offsetY);
      ctx.lineTo(c.x - 67, c.y + offsetY);
      ctx.moveTo(c.x + 58, c.y + offsetY);
      ctx.lineTo(c.x + 67, c.y + offsetY);
      ctx.stroke();
    });

    // Interior L-shaped faceoff dot alignment ticks
    ctx.lineWidth = 1.6;
    [-1, 1].forEach((sx) => {
      [-1, 1].forEach((sy) => {
        const tx = c.x + sx * 12;
        const ty = c.y + sy * 8;
        ctx.beginPath();
        ctx.moveTo(tx + sx * 10, ty);
        ctx.lineTo(tx, ty);
        ctx.lineTo(tx, ty + sy * 12);
        ctx.stroke();
      });
    });

    // Faceoff Dot
    ctx.beginPath();
    ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(205, 28, 28, 0.9)';
    ctx.fill();
  });

  // Neutral Zone Dots
  [
    { x: 180, y: TOP_BLUE_Y + 46 },
    { x: RINK_W - 180, y: TOP_BLUE_Y + 46 },
    { x: 180, y: BOT_BLUE_Y - 46 },
    { x: RINK_W - 180, y: BOT_BLUE_Y - 46 },
  ].forEach((d) => {
    ctx.beginPath();
    ctx.arc(d.x, d.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(205, 28, 28, 0.85)';
    ctx.fill();
  });

  // NHL 27 ON-ICE ZONE PRESSURE RING
  if (engine.pressureTeam && engine.pressureLevel > 4) {
    drawOnIcePressureMeter(ctx, engine, uprightRot);
  }

  // Goal Creases
  drawCrease(ctx, TOP_GOAL_Y, 'top');
  drawCrease(ctx, BOT_GOAL_Y, 'bot');

  // Skate Carve Marks
  ctx.lineWidth = 1.3;
  engine.skateMarks.forEach((m) => {
    ctx.strokeStyle = `rgba(148, 163, 184, ${m.alpha})`;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  });

  // GOALIE MODE: Shooter Angle Sightline Cone
  if (engine.config.controlScheme === 'GOALIE') {
    drawGoalieAngleCone(ctx, engine);
  }

  // SKILL STICK AIM LASER & SHOT TARGET RETICLE
  if (engine.config.controlScheme === 'SKATER' && !engine.faceoffTimer) {
    drawSkillStickReticle(ctx, engine);
  }

  // Puck Trail
  engine.puck.trail.forEach((t) => {
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.gold ? 5.5 : 4.2, 0, Math.PI * 2);
    ctx.fillStyle = t.gold
      ? `rgba(245, 158, 11, ${t.alpha * 0.78})`
      : `rgba(37, 99, 235, ${t.alpha * 0.48})`;
    ctx.fill();
  });

  // Goal Nets (with popping goalie water bottle!)
  drawGoalCage(ctx, TOP_GOAL_Y, 'top', engine.netRippleTop, engine.waterBottlePopTop, engine.awayTeam.secondaryColor);
  drawGoalCage(ctx, BOT_GOAL_Y, 'bot', engine.netRippleBot, engine.waterBottlePopBot, engine.homeTeam.secondaryColor);

  // On-Ice Referees (2 visual NHL officials outside play lanes)
  drawOnIceReferees(ctx, engine, uprightRot);

  // Goalies
  if (!engine.awayGoaliePulled) {
    drawGoalie(
      ctx,
      engine.goalies.away,
      engine.awayTeam.primaryColor,
      engine.awayTeam.secondaryColor,
      false,
      uprightRot
    );
  }
  if (!engine.homeGoaliePulled) {
    drawGoalie(
      ctx,
      engine.goalies.home,
      engine.homeTeam.primaryColor,
      engine.homeTeam.secondaryColor,
      engine.config.controlScheme === 'GOALIE',
      uprightRot
    );
  }

  // Skaters
  engine.skaters.forEach((s) => {
    const team = s.teamSide === 'home' ? engine.homeTeam : engine.awayTeam;
    const isP1Controlled =
      s.id === engine.homeControlledId &&
      (engine.config.controlScheme === 'SKATER' || engine.config.controlScheme === 'TWO_PLAYER');
    const isP2Controlled =
      s.id === engine.awayControlledId && engine.config.controlScheme === 'TWO_PLAYER';
    const charge =
      isP1Controlled && engine.input.p1ShotCharging
        ? engine.input.p1ShotChargeTime / 0.75
        : isP2Controlled && engine.input.p2ShotCharging
        ? engine.input.p2ShotChargeTime / 0.75
        : 0;

    drawSkater(
      ctx,
      s,
      team.primaryColor,
      team.secondaryColor,
      isP1Controlled || isP2Controlled,
      isP2Controlled ? '#F59E0B' : '#0EA5E9',
      charge,
      engine.puck.ownerId === s.id,
      uprightRot
    );
  });

  // Interactive Faceoff Timing Ring
  if (engine.faceoffTimer > 0 && !engine.isShootout) {
    drawFaceoffTimingRing(ctx, engine);
  }

  // Puck
  ctx.save();
  ctx.beginPath();
  ctx.arc(engine.puck.x + 1.8, engine.puck.y + 2.2, engine.puck.radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(engine.puck.x, engine.puck.y, engine.puck.radius, 0, Math.PI * 2);
  ctx.fillStyle = '#090D14';
  ctx.fill();
  ctx.strokeStyle = engine.puck.oneTimerWindow > 0 ? '#F59E0B' : '#475569';
  ctx.lineWidth = engine.puck.oneTimerWindow > 0 ? 2 : 1;
  ctx.stroke();
  ctx.restore();

  // Ice Spray Particles
  engine.particles.forEach((p) => {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // Goal Light Ice Flood Overlay
  if (engine.goalLightTimer > 0 && Math.floor(engine.goalLightTimer * 10) % 2 === 0) {
    const gy = engine.goalLightSide === 'home' ? TOP_GOAL_Y - 22 : BOT_GOAL_Y + 22;
    const glow = ctx.createRadialGradient(CENTER_X, gy, 10, CENTER_X, gy, 270);
    glow.addColorStop(0, 'rgba(239, 68, 68, 0.62)');
    glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(rinkX, rinkY, rinkW, rinkH);
  }

  ctx.restore(); // end ice clip

  // Authentic NHL Dasher Boards, Ad Panels, Kickplate & Glass
  drawDasherBoardsAndAds(ctx, engine, rinkX, rinkY, rinkW, rinkH);

  // Red Goal Lights Mounted Outside Endzone Glass
  drawGoalLightBeacons(ctx, engine);

  ctx.restore();

  // Off-screen player directional markers so every skater is trackable
  drawOffscreenPlayerMarkers(ctx, engine);

  // TV Broadcast Network Bug & Lower-Third Goal Graphics
  drawBroadcastTvOverlay(ctx, engine);
}

function drawCenterIceLogo(
  ctx: CanvasRenderingContext2D,
  team: Team,
  uprightRot: number
) {
  ctx.save();
  ctx.translate(CENTER_X, CENTER_Y);

  // Outer Center Ice Circle
  ctx.beginPath();
  ctx.arc(0, 0, 72, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(24, 72, 204, 0.78)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Team Ring
  ctx.save();
  ctx.rotate(uprightRot);
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.fillStyle = team.primaryColor;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = team.secondaryColor;
  ctx.stroke();

  // Inner Crest Accent
  ctx.beginPath();
  if (team.crestStyle === 'diamond') {
    ctx.moveTo(0, -34);
    ctx.lineTo(34, 0);
    ctx.lineTo(0, 34);
    ctx.lineTo(-34, 0);
    ctx.closePath();
  } else if (team.crestStyle === 'shield' || team.crestStyle === 'crest') {
    ctx.moveTo(-28, -24);
    ctx.lineTo(28, -24);
    ctx.lineTo(24, 10);
    ctx.lineTo(0, 32);
    ctx.lineTo(-24, 10);
    ctx.closePath();
  } else {
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
  }
  ctx.fillStyle = team.secondaryColor;
  ctx.fill();

  // Crisp Tricode & Arena City Wordmark Under Ice
  ctx.globalAlpha = 0.62;
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 22px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(team.tricode, 0, -2);

  ctx.font = '700 9px "Barlow Condensed", sans-serif';
  ctx.fillStyle = '#0F172A';
  ctx.fillText(`${team.city.toUpperCase()} · NHL 27`, 0, 16);
  ctx.restore();

  // Center Faceoff Dot
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = '#1D4ED8';
  ctx.fill();

  ctx.restore();
}

function drawDasherBoardsAndAds(
  ctx: CanvasRenderingContext2D,
  engine: HockeyEngine,
  rinkX: number,
  rinkY: number,
  rinkW: number,
  rinkH: number
) {
  // White Dasher Board Wall Thickness
  traceRoundedRink(ctx, rinkX - 6, rinkY - 6, rinkW + 12, rinkH + 12, CORNER_RADIUS + 6);
  ctx.strokeStyle = '#F1F5F9';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Subtle Sponsor Ad Panels along the Left & Right Dasher Boards
  const ads = [
    { y: 270, label: 'NHL 27', bg: '#0F172A', fg: '#F8FAFC' },
    { y: 400, label: engine.homeTeam.city.toUpperCase(), bg: engine.homeTeam.primaryColor, fg: engine.homeTeam.secondaryColor },
    { y: 550, label: 'STANLEY CUP', bg: '#1E293B', fg: '#FBBF24' },
    { y: 770, label: 'HOCKEY NIGHT', bg: '#1D4ED8', fg: '#FFFFFF' },
    { y: 920, label: engine.awayTeam.city.toUpperCase(), bg: engine.awayTeam.primaryColor, fg: engine.awayTeam.secondaryColor },
    { y: 1050, label: 'POWER PLAY', bg: '#B91C1C', fg: '#FFFFFF' },
  ];

  ads.forEach((ad) => {
    // Left board ad (facing in / visible in TV top boards)
    ctx.save();
    ctx.fillStyle = ad.bg;
    ctx.fillRect(rinkX - 11, ad.y - 44, 10, 88);
    ctx.translate(rinkX - 6, ad.y);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = ad.fg;
    ctx.font = '800 8px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ad.label, 0, 0);
    ctx.restore();

    // Right board ad
    ctx.save();
    ctx.fillStyle = ad.bg;
    ctx.fillRect(rinkX + rinkW + 1, ad.y - 44, 10, 88);
    ctx.translate(rinkX + rinkW + 6, ad.y);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = ad.fg;
    ctx.font = '800 8px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ad.label, 0, 0);
    ctx.restore();
  });

  // Yellow Ice-Level Kickplate
  traceRoundedRink(ctx, rinkX, rinkY, rinkW, rinkH, CORNER_RADIUS);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 3.6;
  ctx.stroke();

  // Top Red/Navy Board Cap Rail
  traceRoundedRink(ctx, rinkX - 10, rinkY - 10, rinkW + 20, rinkH + 20, CORNER_RADIUS + 10);
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Plexiglas Stanchions & Translucent Glass Edge
  traceRoundedRink(ctx, rinkX - 13, rinkY - 13, rinkW + 26, rinkH + 26, CORNER_RADIUS + 13);
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = 'rgba(203, 213, 225, 0.55)';
  for (let y = 160; y <= RINK_H - 160; y += 90) {
    ctx.fillRect(BOARD_MARGIN - 15, y - 1.5, 7, 3);
    ctx.fillRect(RINK_W - BOARD_MARGIN + 8, y - 1.5, 7, 3);
  }
}

function drawGoalLightBeacons(ctx: CanvasRenderingContext2D, engine: HockeyEngine) {
  const now = performance.now() * 0.015;
  const beacons = [
    { x: CENTER_X, y: BOARD_MARGIN - 16, active: engine.goalLightTimer > 0 && engine.goalLightSide === 'home' },
    { x: CENTER_X, y: RINK_H - BOARD_MARGIN + 16, active: engine.goalLightTimer > 0 && engine.goalLightSide === 'away' },
  ];

  beacons.forEach((b) => {
    ctx.save();
    ctx.translate(b.x, b.y);

    // Housing
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();

    // Red Lamp Dome
    ctx.fillStyle = b.active ? '#EF4444' : '#7F1D1D';
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();

    if (b.active) {
      // Rotating Strobe Beams
      ctx.rotate(now);
      const beam = ctx.createRadialGradient(0, 0, 2, 0, 0, 52);
      beam.addColorStop(0, 'rgba(239, 68, 68, 0.95)');
      beam.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 52, -0.45, 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 52, Math.PI - 0.45, Math.PI + 0.45);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  });
}

function drawArenaSidelines(ctx: CanvasRenderingContext2D, engine: HockeyEngine) {
  const now = performance.now() * 0.006;
  const homeCheer = engine.goalLightTimer > 0 && engine.goalLightSide === 'home';
  const awayCheer = engine.goalLightTimer > 0 && engine.goalLightSide === 'away';

  // Left Side: Away Bench (top) & Home Bench (bottom)
  const drawBench = (
    yStart: number,
    height: number,
    team: Team,
    cheering: boolean
  ) => {
    ctx.save();
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.fillRect(-34, yStart, 46, height);
    ctx.strokeRect(-34, yStart, 46, height);

    // Bench dasher top rail
    ctx.fillStyle = team.secondaryColor;
    ctx.fillRect(6, yStart + 2, 5, height - 4);

    // 4 Seated Backup Skaters
    for (let i = 0; i < 4; i++) {
      const py = yStart + 22 + i * 36;
      const stand = cheering ? Math.abs(Math.sin(now * 2 + i)) * 5 : 0;
      ctx.fillStyle = team.primaryColor;
      ctx.beginPath();
      ctx.roundRect(-14 + stand, py - 9, 13, 18, 4);
      ctx.fill();
      ctx.strokeStyle = team.secondaryColor;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = team.primaryColor;
      ctx.beginPath();
      ctx.arc(-6 + stand, py, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Coach standing in suit behind players
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-28, yStart + height * 0.45 - 10, 11, 20, 3);
    ctx.fill();
    ctx.fillStyle = '#E2C6B0';
    ctx.beginPath();
    ctx.arc(-22, yStart + height * 0.45, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawBench(450, 172, engine.awayTeam, awayCheer);
  drawBench(698, 172, engine.homeTeam, homeCheer);

  // Right Side: Penalty Boxes & Center Scorekeeper Box
  ctx.save();
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;

  // Away Penalty Box
  ctx.fillRect(RINK_W - 12, 480, 42, 120);
  ctx.strokeRect(RINK_W - 12, 480, 42, 120);
  // Scorekeeper / Off-ice officials box at center ice
  ctx.fillRect(RINK_W - 12, 616, 42, 88);
  ctx.strokeRect(RINK_W - 12, 616, 42, 88);
  // Home Penalty Box
  ctx.fillRect(RINK_W - 12, 720, 42, 120);
  ctx.strokeRect(RINK_W - 12, 720, 42, 120);

  // Off-ice scorekeepers in center box
  [642, 678].forEach((oy) => {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(RINK_W + 4, oy - 7, 11, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#E2C6B0';
    ctx.beginPath();
    ctx.arc(RINK_W + 8, oy, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawOnIceReferees(
  ctx: CanvasRenderingContext2D,
  engine: HockeyEngine,
  uprightRot: number
) {
  const now = performance.now() * 0.001;
  const puckY = engine.puck.y;

  // 2 NHL Referees shadowing the play along the perimeter
  const refs = [
    {
      x: engine.puck.x > CENTER_X ? 66 : RINK_W - 66,
      y: Math.max(150, Math.min(RINK_H - 150, puckY * 0.72 + TOP_BLUE_Y * 0.28 + Math.sin(now * 1.4) * 14)),
      armUp: Boolean(engine.delayedOffsideTeam),
    },
    {
      x: engine.puck.x > CENTER_X ? 74 : RINK_W - 74,
      y: Math.max(150, Math.min(RINK_H - 150, puckY * 0.72 + BOT_BLUE_Y * 0.28 + Math.cos(now * 1.2) * 14)),
      armUp: engine.homePowerPlaySeconds > 28 || engine.awayPowerPlaySeconds > 28,
    },
  ];

  refs.forEach((r) => {
    const angle = Math.atan2(engine.puck.y - r.y, engine.puck.x - r.x);
    ctx.save();
    ctx.translate(r.x, r.y);

    // Subtle ice shadow
    ctx.beginPath();
    ctx.ellipse(0, 5, 13, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.fill();

    ctx.rotate(angle + Math.PI / 2);

    // Striped Referee Sweater
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(-13, -8, 26, 16, 7);
    ctx.fill();

    // Vertical black stripes
    ctx.fillStyle = '#0F172A';
    [-8, -2, 4].forEach((sx) => {
      ctx.fillRect(sx, -7, 3.2, 14);
    });

    // Orange NHL Referee Armbands
    ctx.fillStyle = '#F97316';
    ctx.fillRect(-13, -4, 3.5, 7);
    ctx.fillRect(9.5, -4, 3.5, 7);

    // Raised Arm Signal if delayed offside/penalty
    if (r.armUp) {
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(11, -3);
      ctx.lineTo(17, -14);
      ctx.stroke();
    }

    // Black Helmet
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#0B0F17';
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();

    // Keep unused uprightRot referenced cleanly if needed
    void uprightRot;
  });
}

function drawOnIcePressureMeter(
  ctx: CanvasRenderingContext2D,
  engine: HockeyEngine,
  uprightRot: number
) {
  const slotY = engine.pressureTeam === 'home' ? TOP_GOAL_Y + 170 : BOT_GOAL_Y - 170;
  const pct = engine.pressureLevel / 100;
  const isFull = engine.fullPressureSeconds > 0;

  ctx.save();
  ctx.translate(CENTER_X, slotY);

  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fillStyle = isFull ? 'rgba(245, 158, 11, 0.14)' : 'rgba(15, 23, 42, 0.06)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
  ctx.strokeStyle = isFull ? '#F59E0B' : '#0EA5E9';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.rotate(uprightRot);
  ctx.fillStyle = isFull ? '#B45309' : 'rgba(15, 23, 42, 0.6)';
  ctx.font = '800 11px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isFull ? 'FULL PRESSURE' : `PRESSURE ${Math.round(engine.pressureLevel)}%`, 0, 0);
  ctx.restore();
}

function drawFaceoffTimingRing(ctx: CanvasRenderingContext2D, engine: HockeyEngine) {
  const ratio = Math.max(0, engine.faceoffTimer / engine.faceoffMaxTimer);
  const inWindow = engine.faceoffTimer <= 0.52 && !engine.faceoffLockedEarly;
  ctx.save();
  ctx.beginPath();
  ctx.arc(engine.puck.x, engine.puck.y, 12 + ratio * 34, 0, Math.PI * 2);
  ctx.strokeStyle = engine.faceoffLockedEarly
    ? '#EF4444'
    : inWindow
    ? '#10B981'
    : 'rgba(245, 158, 11, 0.78)';
  ctx.lineWidth = inWindow ? 3 : 2;
  ctx.stroke();
  ctx.restore();
}

function drawSkillStickReticle(ctx: CanvasRenderingContext2D, engine: HockeyEngine) {
  const skater = engine.skaters.find((s) => s.id === engine.homeControlledId);
  if (!skater || engine.puck.ownerId !== skater.id) return;
  if (!engine.input.mouseActive && !engine.input.p1ShotCharging) return;

  const aimX = engine.input.mouseActive
    ? Math.max(GOAL_LEFT_X + 6, Math.min(GOAL_RIGHT_X - 6, engine.input.mouseWorldX))
    : CENTER_X;
  const aimY = TOP_GOAL_Y;

  ctx.save();
  if (skater.y < CENTER_Y + 90) {
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = engine.input.p1ShotCharging
      ? 'rgba(239, 68, 68, 0.6)'
      : 'rgba(56, 189, 248, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(engine.puck.x, engine.puck.y);
    ctx.lineTo(aimX, aimY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(aimX, aimY, engine.input.p1ShotCharging ? 8 : 6, 0, Math.PI * 2);
    ctx.strokeStyle = engine.input.p1ShotCharging ? '#EF4444' : '#0284C7';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCrease(ctx: CanvasRenderingContext2D, goalY: number, side: 'top' | 'bot') {
  ctx.save();
  ctx.beginPath();
  if (side === 'top') {
    ctx.arc(CENTER_X, goalY, 48, 0, Math.PI);
  } else {
    ctx.arc(CENTER_X, goalY, 48, Math.PI, Math.PI * 2);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(37, 145, 235, 0.38)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(205, 28, 28, 0.8)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

function drawGoalCage(
  ctx: CanvasRenderingContext2D,
  goalY: number,
  side: 'top' | 'bot',
  ripple: number,
  waterBottlePop: number,
  bottleColor: string
) {
  ctx.save();
  const depth = side === 'top' ? -GOAL_DEPTH : GOAL_DEPTH;
  const rippleOffset = Math.sin(ripple * 18) * ripple * 6;

  // Net Shadow & Floor Skirt
  ctx.beginPath();
  ctx.moveTo(GOAL_LEFT_X, goalY);
  ctx.lineTo(GOAL_LEFT_X + 6, goalY + depth + (side === 'top' ? -rippleOffset : rippleOffset));
  ctx.lineTo(GOAL_RIGHT_X - 6, goalY + depth + (side === 'top' ? -rippleOffset : rippleOffset));
  ctx.lineTo(GOAL_RIGHT_X, goalY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.fill();

  // White/Grey Twine Mesh Cross-Grid
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.lineWidth = 1.1;
  for (let x = GOAL_LEFT_X + 8; x < GOAL_RIGHT_X; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, goalY);
    ctx.lineTo(x + (CENTER_X - x) * 0.12, goalY + depth * 0.92);
    ctx.stroke();
  }
  for (let row = 0.25; row <= 0.85; row += 0.3) {
    ctx.beginPath();
    ctx.moveTo(GOAL_LEFT_X + row * 6, goalY + depth * row);
    ctx.lineTo(GOAL_RIGHT_X - row * 6, goalY + depth * row);
    ctx.stroke();
  }

  // Red Base Padding Skirt along Back Iron
  ctx.strokeStyle = '#991B1B';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(GOAL_LEFT_X + 5, goalY + depth);
  ctx.lineTo(GOAL_RIGHT_X - 5, goalY + depth);
  ctx.stroke();

  // Red Steel Goal Frame & Crossbar
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(GOAL_LEFT_X, goalY);
  ctx.lineTo(GOAL_LEFT_X + 5, goalY + depth);
  ctx.lineTo(GOAL_RIGHT_X - 5, goalY + depth);
  ctx.lineTo(GOAL_RIGHT_X, goalY);
  ctx.stroke();

  // Goal Posts
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(GOAL_LEFT_X, goalY, 4.6, 0, Math.PI * 2);
  ctx.arc(GOAL_RIGHT_X, goalY, 4.6, 0, Math.PI * 2);
  ctx.fill();

  // Goalie Water Bottle perched on top of the net (pops off on 82+ MPH rocket goals!)
  const popProgress = waterBottlePop > 0 ? 1.8 - waterBottlePop : 0;
  const bottleOffsetX = popProgress > 0 ? popProgress * 22 : 0;
  const bottleOffsetY =
    popProgress > 0
      ? (side === 'top' ? -1 : 1) * (Math.sin(Math.min(1, popProgress) * Math.PI) * 26 + popProgress * 8)
      : 0;
  ctx.save();
  ctx.translate(CENTER_X + 10 + bottleOffsetX, goalY + depth * 0.45 + bottleOffsetY);
  if (popProgress > 0) ctx.rotate(popProgress * 7);
  ctx.fillStyle = bottleColor;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-2.5, -4, 5, 8, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-1.5, -6, 3, 2);
  ctx.restore();

  ctx.restore();
}

function drawGoalieAngleCone(ctx: CanvasRenderingContext2D, engine: HockeyEngine) {
  const puck = engine.puck;
  if (puck.y < CENTER_Y - 120) return;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(puck.x, puck.y);
  ctx.lineTo(GOAL_LEFT_X + 3, BOT_GOAL_Y);
  ctx.lineTo(GOAL_RIGHT_X - 3, BOT_GOAL_Y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
  ctx.fill();
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawGoalie(
  ctx: CanvasRenderingContext2D,
  g: GoalieEntity,
  primary: string,
  secondary: string,
  isHumanGoalie: boolean,
  uprightRot: number
) {
  ctx.save();
  ctx.translate(g.x, g.y);

  if (isHumanGoalie) {
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.strokeStyle = g.butterflyActive ? '#F59E0B' : '#38BDF8';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.ellipse(0, 4, g.butterflyActive ? 25 : 19, 16, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.fill();

  const padSpan = g.butterflyActive ? 23 : 15;
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = primary;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-padSpan, -7, padSpan * 2, 14, 5);
  ctx.fill();
  ctx.stroke();

  // Pad Accent Stripes
  ctx.fillStyle = secondary;
  ctx.fillRect(-padSpan + 3, -5, 4, 10);
  ctx.fillRect(padSpan - 7, -5, 4, 10);

  // Goalie Sweater / Chest Protector
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Trapper Glove & Blocker
  const frontDirY = g.teamSide === 'home' ? -1 : 1;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = primary;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-13, frontDirY * 11, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(7, frontDirY * 8 - 4, 10, 9, 2);
  ctx.fill();
  ctx.stroke();

  // Goalie Stick
  const pokeExt = g.pokeTimer > 0 ? 16 : 0;
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(12, frontDirY * 6);
  ctx.lineTo(6, frontDirY * (18 + pokeExt));
  ctx.stroke();

  // Goalie Mask
  ctx.beginPath();
  ctx.arc(0, 0, 7.8, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Screen-Upright Jersey Number & Nameplate
  ctx.save();
  ctx.rotate(uprightRot);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(g.number), 0, 0.5);

  const lastName = g.name.split(' ').slice(-1)[0].toUpperCase();
  ctx.font = '700 10px "Barlow Condensed", sans-serif';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.strokeText(`#${g.number} ${lastName}`, 0, isHumanGoalie ? 30 : -26);
  ctx.fillStyle = isHumanGoalie ? '#0284C7' : '#0F172A';
  ctx.fillText(`#${g.number} ${lastName}`, 0, isHumanGoalie ? 30 : -26);
  ctx.restore();

  ctx.restore();
}

function drawSkater(
  ctx: CanvasRenderingContext2D,
  s: SkaterEntity,
  primary: string,
  secondary: string,
  isControlled: boolean,
  ringColor: string,
  shotCharge: number,
  hasPuck: boolean,
  uprightRot: number
) {
  ctx.save();
  ctx.translate(s.x, s.y);

  // X-Factor Superstar Glow Ring
  if (s.xFactorActiveTimer > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // EA NHL Style Directional Under-Skate Halo
  if (isControlled) {
    ctx.save();
    ctx.rotate(s.angle);
    ctx.beginPath();
    ctx.arc(0, 0, 26, -Math.PI * 0.78, Math.PI * 0.78);
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Directional Pointer Triangle
    ctx.fillStyle = ringColor;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(24, -5);
    ctx.lineTo(24, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (shotCharge > 0.05) {
      ctx.beginPath();
      ctx.arc(0, 0, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * shotCharge);
      ctx.strokeStyle = shotCharge > 0.7 ? '#EF4444' : '#F59E0B';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
  }

  // Ice Drop Shadow
  ctx.beginPath();
  ctx.ellipse(0, 6, 16, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.fill();

  // Hockey Stick extending from gloves to blade
  const stickAngle =
    s.angle + s.stickSweep + (s.dekeTimer > 0 ? Math.sin(s.dekeTimer * 28) * 0.75 : 0.18);
  const handX = Math.cos(s.angle + 0.65) * 11;
  const handY = Math.sin(s.angle + 0.65) * 11;
  const bladeX = Math.cos(stickAngle) * (s.radius + 14);
  const bladeY = Math.sin(stickAngle) * (s.radius + 14);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(bladeX, bladeY);
  ctx.stroke();

  ctx.strokeStyle = hasPuck ? '#F8FAFC' : '#0F172A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(bladeX, bladeY);
  ctx.lineTo(
    bladeX + Math.cos(stickAngle + Math.PI / 2) * 7.5,
    bladeY + Math.sin(stickAngle + Math.PI / 2) * 7.5
  );
  ctx.stroke();

  // Animated Skating Legs & Hockey Socks (rotated upright in screen space!)
  const speed = Math.hypot(s.vx, s.vy);
  const stride = speed > 25 ? Math.sin(performance.now() * 0.015 + s.number) * 5.5 : 0;

  ctx.save();
  ctx.rotate(uprightRot);
  // Hockey Socks in Team Primary
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(-9, 6 + stride * 0.55, 6, 8, 2);
  ctx.roundRect(3, 6 - stride * 0.55, 6, 8, 2);
  ctx.fill();
  // Sock Stripes
  ctx.fillStyle = secondary;
  ctx.fillRect(-9, 9 + stride * 0.55, 6, 2);
  ctx.fillRect(3, 9 - stride * 0.55, 6, 2);
  // Skate Blades
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-6, 14 + stride * 0.55);
  ctx.lineTo(-6, 17 + stride * 0.55);
  ctx.moveTo(6, 14 - stride * 0.55);
  ctx.lineTo(6, 17 - stride * 0.55);
  ctx.stroke();
  ctx.restore();

  // Broad Hockey Shoulder Pads / Jersey Torso
  ctx.save();
  ctx.rotate(s.angle + Math.PI / 2);
  ctx.beginPath();
  ctx.roundRect(-16, -10, 32, 20, 9);
  ctx.fillStyle = s.stunTimer > 0 ? '#64748B' : primary;
  ctx.fill();
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Shoulder Yoke & Jersey Waist Stripe
  ctx.fillStyle = secondary;
  ctx.fillRect(-13, 3.5, 26, 3.5);
  ctx.fillRect(-14, -8.5, 28, 2.5);

  // Hockey Gloves
  ctx.fillStyle = primary;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-13, -7, 4.2, 0, Math.PI * 2);
  ctx.arc(13, -7, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Helmet & Clear Visor Glint
  const hx = Math.cos(s.angle) * 3;
  const hy = Math.sin(s.angle) * 3;
  ctx.beginPath();
  ctx.arc(hx, hy, 8, 0, Math.PI * 2);
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Visor Glint arc on front of helmet
  ctx.beginPath();
  ctx.arc(hx, hy, 7.5, s.angle - 0.55, s.angle + 0.55);
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Screen-Upright Jersey Number & Broadcast Player Nameplate
  ctx.save();
  ctx.rotate(uprightRot);

  ctx.font = '800 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
  ctx.strokeText(String(s.number), 0, 1);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(String(s.number), 0, 1);

  const lastName = s.name.split(' ').slice(-1)[0].toUpperCase();
  ctx.font = isControlled
    ? '800 11px "Barlow Condensed", sans-serif'
    : '700 10px "Barlow Condensed", sans-serif';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.strokeText(`#${s.number} ${lastName}`, 0, 27);
  ctx.fillStyle = isControlled
    ? ringColor === '#F59E0B'
      ? '#B45309'
      : '#0369A1'
    : s.teamSide === 'home'
    ? '#0F172A'
    : '#475569';
  ctx.fillText(`#${s.number} ${lastName}`, 0, 27);
  ctx.restore();

  ctx.restore();
}

function drawOffscreenPlayerMarkers(ctx: CanvasRenderingContext2D, engine: HockeyEngine) {
  ctx.save();
  ctx.font = '700 11px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  engine.skaters.forEach((s) => {
    const pt = worldToScreen(s.x, s.y, engine);
    const outX = pt.x < 42 || pt.x > VIEWPORT_W - 42;
    const outY = pt.y < 18 || pt.y > VIEWPORT_H - 18;

    if (outX || outY) {
      const clampedX = Math.max(54, Math.min(VIEWPORT_W - 54, pt.x));
      const clampedY = Math.max(20, Math.min(VIEWPORT_H - 20, pt.y));
      const arrow = outX ? (pt.x < 42 ? '◄' : '►') : pt.y < 18 ? '▲' : '▼';
      const lastName = s.name.split(' ').slice(-1)[0].toUpperCase();
      const label = `${arrow} #${s.number} ${lastName}`;
      const team = s.teamSide === 'home' ? engine.homeTeam : engine.awayTeam;

      ctx.fillStyle = 'rgba(9, 14, 22, 0.88)';
      ctx.strokeStyle = team.secondaryColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(clampedX - 44, clampedY - 10, 88, 20, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(label, clampedX, clampedY + 0.5);
    }
  });
  ctx.restore();
}

function drawArenaFans(ctx: CanvasRenderingContext2D, engine: HockeyEngine, isTV: boolean) {
  const now = performance.now() * 0.001;
  const homeGoal = engine.homeGoalHornTimer > 0;
  const excite = engine.crowdExcitement;
  const { primaryColor, secondaryColor, city, name, tricode } = engine.homeTeam;

  // Stadium Seating Tiers
  const sideCols = isTV
    ? [
        // Far Upper & Lower Bowl (top of TV screen: x < 0)
        -48, -78, -108, -158, -188, -218, -248,
        // Near Lower Bowl (bottom of TV screen: x > RINK_W)
        RINK_W + 46, RINK_W + 76, RINK_W + 106,
      ]
    : [
        -48, -78, -108, -154, -184, -214,
        RINK_W + 48, RINK_W + 78, RINK_W + 108, RINK_W + 154, RINK_W + 184, RINK_W + 214,
      ];

  ctx.save();

  // Illuminated LED Arena Ribbon Board between Lower & Upper Bowls
  const drawRibbonBoard = (x: number) => {
    ctx.save();
    ctx.fillStyle = '#090F1A';
    ctx.fillRect(x - 10, 30, 20, RINK_H - 60);
    ctx.strokeStyle = homeGoal ? '#EF4444' : secondaryColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 10, 30, 20, RINK_H - 60);

    const ribbonText = homeGoal
      ? `${tricode} GOAL!!   ·   MAKE SOME NOISE!`
      : engine.fullPressureSeconds > 0
      ? `FULL ZONE PRESSURE   ·   ${city.toUpperCase()} ${name.toUpperCase()}`
      : `NHL 27   ·   ${city.toUpperCase()} ${name.toUpperCase()}   ·   LIVE ARENA`;

    ctx.fillStyle = homeGoal ? '#FDE047' : secondaryColor;
    ctx.font = '800 11px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let ry = 160; ry <= RINK_H - 160; ry += 340) {
      ctx.save();
      ctx.translate(x, ry);
      ctx.rotate(x < 0 ? -Math.PI / 2 : Math.PI / 2);
      ctx.fillText(ribbonText, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };

  drawRibbonBoard(-132);
  if (!isTV) drawRibbonBoard(RINK_W + 132);

  // Arena Concrete Aisles / Stairs
  ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
  [220, 660, 1100].forEach((aisleY) => {
    ctx.fillRect(-260, aisleY - 8, 225, 16);
    if (!isTV) ctx.fillRect(RINK_W + 35, aisleY - 8, 225, 16);
  });

  // Spectators
  for (let cIdx = 0; cIdx < sideCols.length; cIdx++) {
    const x = sideCols[cIdx];
    const stepY = isTV ? 30 : 34;
    for (let y = 36 + (cIdx % 2) * 15; y <= RINK_H - 36; y += stepY) {
      // Leave space for benches & penalty boxes in middle lower rows
      if (Math.abs(x) < 54 && y > 438 && y < 882) continue;
      if (x > RINK_W && x < RINK_W + 54 && y > 465 && y < 855) continue;

      const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const rand = seed - Math.floor(seed);

      const bounce = homeGoal
        ? Math.abs(Math.sin(now * 11 + rand * 6)) * -9
        : Math.sin(now * 3.5 + rand * 10) * (1.2 + excite * 3.5);

      const fx = x + (rand - 0.5) * 6;
      const fy = y + bounce;

      // Seat Back
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(fx - 9, y - 5, 18, 12);

      // Fan Jersey Color
      const jersey =
        rand < 0.46
          ? primaryColor
          : rand < 0.78
          ? secondaryColor
          : '#334155';

      // Shoulders / Torso
      ctx.fillStyle = jersey;
      ctx.beginPath();
      ctx.roundRect(fx - 8, fy - 4, 16, 11, 4);
      ctx.fill();

      // Head
      ctx.fillStyle = rand < 0.5 ? '#E2C6B0' : '#C69C7B';
      ctx.beginPath();
      ctx.arc(fx, fy - 7, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Team Cap / Beanie
      if (rand > 0.38 && rand < 0.85) {
        ctx.fillStyle = rand > 0.65 ? secondaryColor : primaryColor;
        ctx.beginPath();
        ctx.arc(fx, fy - 9, 3.8, Math.PI, Math.PI * 2);
        ctx.fill();
      }

      // Waving Rally Towels on Home Goal!
      if (homeGoal && rand > 0.22) {
        const wave = Math.sin(now * 16 + rand * 12) * 8;
        ctx.strokeStyle = secondaryColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(fx + 6, fy - 4);
        ctx.lineTo(fx + 10 + wave * 0.5, fy - 17);
        ctx.stroke();
      }

      // Sparkling Camera Flashes during high excitement / goals
      if (excite > 0.45 || homeGoal) {
        const flashPhase = Math.sin(now * 24 + rand * 90);
        if (flashPhase > 0.965) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.beginPath();
          ctx.arc(fx, fy - 5, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  ctx.restore();
}

function drawBroadcastTvOverlay(ctx: CanvasRenderingContext2D, engine: HockeyEngine) {
  const isWatch = engine.config.controlScheme === 'WATCH';
  const camLabel =
    engine.config.cameraMode === 'TV_BROADCAST'
      ? 'TV BROADCAST'
      : engine.config.cameraMode === 'GOALIE_CAM'
      ? 'GOALIE CAM'
      : engine.config.cameraMode === 'OVERHEAD'
      ? 'ALL-22 ICE'
      : 'DYNAMIC CAM';

  ctx.save();

  // Top-Right Network Broadcast Bug
  const bugW = isWatch ? 182 : 168;
  ctx.fillStyle = 'rgba(9, 14, 22, 0.86)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(VIEWPORT_W - bugW - 16, 16, bugW, 30, 6);
  ctx.fill();
  ctx.stroke();

  // Network Accent Bar
  ctx.fillStyle = isWatch ? '#EF4444' : '#F59E0B';
  ctx.fillRect(VIEWPORT_W - bugW - 12, 20, 4, 22);

  if (isWatch) {
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(VIEWPORT_W - bugW + 3, 31, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 13px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isWatch ? 'NHL 27 · LIVE BROADCAST' : `NHL ON TV · ${camLabel}`,
    VIEWPORT_W - bugW + (isWatch ? 13 : 2),
    31.5
  );

  // Lower-Third TV Broadcast Goal Graphic (Home OR Away Goal!)
  if (engine.goalLightTimer > 0 && engine.goalLightSide) {
    const isHomeGoal = engine.goalLightSide === 'home';
    const pulse = Math.floor(performance.now() / 110) % 2 === 0;
    const team = isHomeGoal ? engine.homeTeam : engine.awayTeam;
    const { primaryColor, secondaryColor, tricode, city, name } = team;
    const latestGoal = engine.stats.goals[engine.stats.goals.length - 1];

    // Red Goal Lamp Glow along top edge on Home Goal
    if (isHomeGoal && pulse) {
      const barGrad = ctx.createLinearGradient(0, 0, 0, 46);
      barGrad.addColorStop(0, 'rgba(220, 38, 38, 0.48)');
      barGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = barGrad;
      ctx.fillRect(0, 0, VIEWPORT_W, 46);
    }

    const boxW = 540;
    const boxH = 62;
    const boxX = VIEWPORT_W / 2 - boxW / 2;
    const boxY = VIEWPORT_H - 80;

    // Broadcast Lower-Third Slate
    ctx.fillStyle = 'rgba(7, 11, 18, 0.95)';
    ctx.strokeStyle = secondaryColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    // Left Team Slash Block
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.roundRect(boxX + 4, boxY + 4, 84, boxH - 8, 5);
    ctx.fill();
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(boxX + 84, boxY + 4, 4, boxH - 8);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 26px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tricode, boxX + 46, boxY + boxH / 2 + 1);

    // Goal Headline & Scorer Info
    ctx.fillStyle = secondaryColor;
    ctx.font = '800 22px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${city.toUpperCase()} ${name.toUpperCase()} GOAL!`, boxX + 102, boxY + 22);

    const detail = latestGoal
      ? `#${latestGoal.scorerNumber} ${latestGoal.scorerName}${
          latestGoal.assistName ? `  ·  AST: #${latestGoal.assistNumber} ${latestGoal.assistName}` : ''
        }  ·  ${latestGoal.shotMph} MPH`
      : engine.lastBannerSubtext || `${city} lights the lamp!`;

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(detail, boxX + 102, boxY + 44);

    if (isHomeGoal) {
      ctx.fillStyle = pulse ? '#EF4444' : '#F59E0B';
      ctx.font = '800 14px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('GOAL HORN', boxX + boxW - 16, boxY + 23);
    }
  } else if (engine.lastBannerText) {
    // Non-Goal Broadcast Ticker Pill (One-Timer / Power Play / Offside / Full Pressure)
    const team =
      engine.lastBannerTeamSide === 'home'
        ? engine.homeTeam
        : engine.lastBannerTeamSide === 'away'
        ? engine.awayTeam
        : null;
    const accent = team ? team.secondaryColor : '#F59E0B';
    const boxW = 410;
    const boxH = 40;
    const boxX = VIEWPORT_W / 2 - boxW / 2;
    const boxY = VIEWPORT_H - 56;

    ctx.fillStyle = 'rgba(9, 14, 22, 0.9)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = '800 16px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const txt = engine.lastBannerSubtext
      ? `${engine.lastBannerText}  ·  ${engine.lastBannerSubtext}`
      : engine.lastBannerText;
    ctx.fillText(txt, VIEWPORT_W / 2, boxY + boxH / 2 + 0.5);
  }

  ctx.restore();
}
