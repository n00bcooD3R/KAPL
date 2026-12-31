// High-DPI 60fps Canvas Renderer for KAPL Filling Tunnel System
// Draws 3D-shaded stainless/copper machinery, rotating sprockets, closed-loop roller chain,
// moving mesh belt slats, 3D glass vials, spinning centrifugal impellers, and volumetric airflow/heat particles.

export const LOGICAL_W = 1280;
export const LOGICAL_H = 540;

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawStainlessGrad(ctx, x1, y1, x2, y2, dark = '#1E293B', mid = '#64748B', light = '#CBD5E1') {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, dark);
  g.addColorStop(0.32, mid);
  g.addColorStop(0.55, light);
  g.addColorStop(0.78, mid);
  g.addColorStop(1, dark);
  return g;
}

function drawCopperGrad(ctx, x1, y1, x2, y2) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, '#451A03');
  g.addColorStop(0.3, '#B45309');
  g.addColorStop(0.52, '#F59E0B');
  g.addColorStop(0.78, '#92400E');
  g.addColorStop(1, '#451A03');
  return g;
}

function drawSprocket(ctx, cx, cy, r, teeth, angle, rimColor = '#94A3B8') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Gear teeth
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const outerR = r + 3.2;
  const innerR = r - 1;
  for (let i = 0; i < teeth; i++) {
    const a1 = (i / teeth) * Math.PI * 2;
    const a2 = ((i + 0.35) / teeth) * Math.PI * 2;
    const a3 = ((i + 0.5) / teeth) * Math.PI * 2;
    const a4 = ((i + 0.85) / teeth) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
    else ctx.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    ctx.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner metallic hub + rotating spokes
  const hubG = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 1, 0, 0, r);
  hubG.addColorStop(0, '#CBD5E1');
  hubG.addColorStop(0.65, '#334155');
  hubG.addColorStop(1, '#0F172A');
  ctx.fillStyle = hubG;
  ctx.beginPath();
  ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
  ctx.fill();

  // Spokes & keyway
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  for (let s = 0; s < 4; s++) {
    const sa = (s * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(sa) * 3, Math.sin(sa) * 3);
    ctx.lineTo(Math.cos(sa) * (r - 4), Math.sin(sa) * (r - 4));
    ctx.stroke();
  }
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
}

function drawElectricMotor(ctx, x, y, w, h, bodyGrad, flipRight = false) {
  ctx.save();
  ctx.translate(x, y);
  if (flipRight) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }

  // Motor mounting feet
  ctx.fillStyle = '#334155';
  ctx.fillRect(6, h - 2, w - 12, 5);

  // Stator body
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.2;
  drawRoundedRect(ctx, 0, 0, w, h, 5);
  ctx.fill();
  ctx.stroke();

  // Cooling fins
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.2;
  for (let fy = 5; fy < h - 3; fy += 4.5) {
    ctx.beginPath();
    ctx.moveTo(6, fy);
    ctx.lineTo(w - 8, fy);
    ctx.stroke();
  }

  // Fan cowl on rear
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  drawRoundedRect(ctx, 0, 1, 9, h - 2, 3);
  ctx.fill();

  // Terminal box on top
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#64748B';
  drawRoundedRect(ctx, w * 0.35, -6, w * 0.28, 7, 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawCentrifugalBlower(ctx, cx, cy, r, impellerAngle, running, variant = 'steel', motorSide = 'left') {
  ctx.save();

  // Side-mounted drive motor
  const mGrad = variant === 'bronze'
    ? drawCopperGrad(ctx, 0, cy - 14, 0, cy + 14)
    : drawStainlessGrad(ctx, 0, cy - 14, 0, cy + 14);
  if (motorSide === 'left') {
    drawElectricMotor(ctx, cx - r - 48, cy - 14, 44, 28, mGrad, false);
    // Shaft coupling
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(cx - r - 5, cy - 5, 8, 10);
  } else {
    drawElectricMotor(ctx, cx + r + 4, cy - 14, 44, 28, mGrad, true);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(cx + r - 3, cy - 5, 8, 10);
  }

  // Volute Scroll Outer Housing
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  const shellGrad = variant === 'bronze'
    ? drawCopperGrad(ctx, cx - r, cy - r, cx + r, cy + r)
    : drawStainlessGrad(ctx, cx - r, cy - r, cx + r, cy + r);
  ctx.fillStyle = shellGrad;
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Flange bolts
  for (let i = 0; i < 8; i++) {
    const ba = (i / 8) * Math.PI * 2;
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ba) * (r + 2.5), cy + Math.sin(ba) * (r + 2.5), 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cutaway Impeller Window
  ctx.fillStyle = '#09111E';
  ctx.strokeStyle = running ? '#00E676' : '#FF3366';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating 8-blade backward-curved centrifugal impeller
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(impellerAngle);

  const bladeColor = variant === 'bronze' ? '#FDBA74' : '#CBD5E1';
  ctx.strokeStyle = bladeColor;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let b = 0; b < 8; b++) {
    const a = (b / 8) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.quadraticCurveTo(r * 0.45, -r * 0.32, r - 5, -1);
    ctx.stroke();
    ctx.restore();
  }

  // Center rotor nut
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = running ? '#00E676' : '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawGlassVial(ctx, x, y, warmGlow = 0) {
  // Contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x + 5, y + 25, 5.5, 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glass bottle body
  const glassG = ctx.createLinearGradient(x, y, x + 10, y);
  glassG.addColorStop(0, 'rgba(186, 230, 253, 0.78)');
  glassG.addColorStop(0.35, 'rgba(240, 249, 255, 0.92)');
  glassG.addColorStop(0.75, 'rgba(125, 211, 252, 0.55)');
  glassG.addColorStop(1, 'rgba(56, 189, 248, 0.75)');
  ctx.fillStyle = glassG;
  drawRoundedRect(ctx, x, y + 5, 10, 19, 2);
  ctx.fill();

  // Warm thermal reflection when passing through Hot Zone
  if (warmGlow > 0.05) {
    ctx.fillStyle = `rgba(251, 146, 60, ${0.42 * warmGlow})`;
    drawRoundedRect(ctx, x + 1, y + 6, 8, 17, 1.5);
    ctx.fill();
  }

  // Bottle neck + aluminum crimp cap
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(x + 2.5, y + 2, 5, 3);
  ctx.fillStyle = '#94A3B8';
  drawRoundedRect(ctx, x + 1.5, y, 7, 3, 1);
  ctx.fill();

  // Specular highlight
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(x + 2, y + 7, 1.6, 14);
}

function drawClosedLoopChain(ctx, x1, y1, r1, x2, y2, r2, phase, running) {
  // Compute outer tangent vectors between sprocket 1 (x1,y1,r1) and sprocket 2 (x2,y2,r2)
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const baseAngle = Math.atan2(dy, dx);
  const delta = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / dist)));

  const aTop1 = baseAngle + delta;
  const aBot1 = baseAngle - delta;

  const p1Top = { x: x1 + Math.cos(aTop1) * r1, y: y1 + Math.sin(aTop1) * r1 };
  const p2Top = { x: x2 + Math.cos(aTop1) * r2, y: y2 + Math.sin(aTop1) * r2 };
  const p2Bot = { x: x2 + Math.cos(aBot1) * r2, y: y2 + Math.sin(aBot1) * r2 };
  const p1Bot = { x: x1 + Math.cos(aBot1) * r1, y: y1 + Math.sin(aBot1) * r1 };

  // Chain track shadow & base loop
  ctx.save();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(p1Top.x, p1Top.y);
  ctx.lineTo(p2Top.x, p2Top.y);
  ctx.arc(x2, y2, r2, aTop1, aBot1, true);
  ctx.lineTo(p1Bot.x, p1Bot.y);
  ctx.arc(x1, y1, r1, aBot1, aTop1, true);
  ctx.closePath();
  ctx.stroke();

  // Sample points evenly around the closed loop to draw individual steel roller chain links
  const lenTop = Math.hypot(p2Top.x - p1Top.x, p2Top.y - p1Top.y);
  const arc2Len = Math.abs(aTop1 - aBot1) * r2;
  const lenBot = Math.hypot(p1Bot.x - p2Bot.x, p1Bot.y - p2Bot.y);
  const arc1Len = (Math.PI * 2 - Math.abs(aTop1 - aBot1)) * r1;
  const totalLen = lenTop + arc2Len + lenBot + arc1Len;

  const linkCount = 26;
  for (let i = 0; i < linkCount; i++) {
    let s = ((i / linkCount) * totalLen + phase * totalLen) % totalLen;
    let px, py;
    if (s < lenTop) {
      const t = s / lenTop;
      px = p1Top.x + (p2Top.x - p1Top.x) * t;
      py = p1Top.y + (p2Top.y - p1Top.y) * t;
    } else if (s < lenTop + arc2Len) {
      const t = (s - lenTop) / arc2Len;
      const ang = aTop1 - t * Math.abs(aTop1 - aBot1);
      px = x2 + Math.cos(ang) * r2;
      py = y2 + Math.sin(ang) * r2;
    } else if (s < lenTop + arc2Len + lenBot) {
      const t = (s - lenTop - arc2Len) / lenBot;
      px = p2Bot.x + (p1Bot.x - p2Bot.x) * t;
      py = p2Bot.y + (p1Bot.y - p2Bot.y) * t;
    } else {
      const t = (s - lenTop - arc2Len - lenBot) / arc1Len;
      const ang = aBot1 - t * (Math.PI * 2 - Math.abs(aTop1 - aBot1));
      px = x1 + Math.cos(ang) * r1;
      py = y1 + Math.sin(ang) * r1;
    }

    // Steel chain pin + link plate
    ctx.fillStyle = running ? '#E2E8F0' : '#94A3B8';
    ctx.beginPath();
    ctx.arc(px, py, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();
}

export function createTunnelState() {
  const mkParticles = (count, xMin, xMax, yMin, yMax) =>
    Array.from({ length: count }, () => ({
      x: xMin + Math.random() * (xMax - xMin),
      y: yMin + Math.random() * (yMax - yMin),
      speed: 0.7 + Math.random() * 0.9,
      len: 10 + Math.random() * 14,
      alpha: 0.25 + Math.random() * 0.55,
    }));

  return {
    beltOffset: 0,
    vialOffset: 0,
    chainPhase: 0,
    rollerAngle: 0,
    impellerAngles: [0, 0, 0, 0, 0],
    impellerSpeeds: [0, 0, 0, 0, 0],
    heaterGlow: [0, 0, 0, 0, 0],
    conveyorSpeed: 0,
    airFade: [0, 0, 0, 0, 0], // Smooth fade 0..1 for Dry, Hot, Cool, Recirc, Exhaust
    dryParticles: mkParticles(45, 212, 390, 224, 326),
    coolParticles: mkParticles(45, 838, 1012, 224, 326),
    hotEmbers: mkParticles(35, 462, 768, 220, 325),
    exhaustParticles: mkParticles(28, 1110, 1142, 48, 200),
    recircParticles: Array.from({ length: 24 }, (_, i) => ({ t: i / 24 })),
  };
}

export function renderTunnelFrame(ctx, state, telemetry, dt) {
  const motors = telemetry?.motors || {};
  const heaters = telemetry?.heaters || {};
  const m1On = Boolean(motors.m1?.running);
  const m2On = Boolean(motors.m2?.running);
  const m3On = Boolean(motors.m3?.running);
  const m4On = Boolean(motors.m4?.running);
  const m5On = Boolean(motors.m5?.running);
  const m6On = Boolean(motors.m6?.running);

  // Smooth inertia for motors, heaters, conveyor, and air/heat fades
  const targetSpeeds = [m1On ? 1 : 0, m2On ? 1 : 0, m3On ? 1 : 0, m4On ? 1 : 0, m5On ? 1 : 0];
  for (let i = 0; i < 5; i++) {
    state.impellerSpeeds[i] += (targetSpeeds[i] - state.impellerSpeeds[i]) * Math.min(1, dt * 4);
    state.impellerAngles[i] += state.impellerSpeeds[i] * dt * 11;
    state.airFade[i] += (targetSpeeds[i] - state.airFade[i]) * Math.min(1, dt * 3.5);

    const htOn = heaters[`ht${i + 1}`] ? Boolean(heaters[`ht${i + 1}`].running) : (m2On || m4On);
    state.heaterGlow[i] += ((htOn ? 1 : 0) - state.heaterGlow[i]) * Math.min(1, dt * 3.5);
  }
  const avgHeaterGlow = state.heaterGlow.reduce((s, v) => s + v, 0) / 5;
  const hotHeat = Math.min(1, avgHeaterGlow * (0.4 + 0.6 * Math.max(state.airFade[1], state.airFade[3], 0.5)));

  state.conveyorSpeed += ((m6On ? 1 : 0) - state.conveyorSpeed) * Math.min(1, dt * 3.5);
  const pxPerSec = 58 * state.conveyorSpeed;
  state.beltOffset = (state.beltOffset + pxPerSec * dt) % 14;
  state.vialOffset = (state.vialOffset + pxPerSec * dt) % 38;
  state.rollerAngle += (pxPerSec / 16) * dt;
  state.chainPhase = (state.chainPhase + state.conveyorSpeed * dt * 0.45) % 1;

  // Clear canvas
  ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Subtle floor shadow
  const floorG = ctx.createRadialGradient(620, 466, 60, 620, 466, 600);
  floorG.addColorStop(0, 'rgba(0, 242, 254, 0.08)');
  floorG.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = floorG;
  ctx.fillRect(0, 430, LOGICAL_W, 80);

  // ================= 1. SUPPORT LEGS & STRUCTURAL FRAME =================
  const legs = [90, 195, 405, 445, 785, 825, 1025, 1140];
  legs.forEach(lx => {
    ctx.fillStyle = drawStainlessGrad(ctx, lx, 0, lx + 11, 0);
    ctx.fillRect(lx, 364, 11, 92);
    // Gusset triangles
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(lx, 364);
    ctx.lineTo(lx - 9, 364);
    ctx.lineTo(lx, 376);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(lx + 11, 364);
    ctx.lineTo(lx + 20, 364);
    ctx.lineTo(lx + 11, 376);
    ctx.closePath();
    ctx.fill();
    // Leveling foot
    ctx.fillStyle = '#64748B';
    drawRoundedRect(ctx, lx - 5, 454, 21, 6, 2);
    ctx.fill();
  });
  // Horizontal brace bar
  ctx.fillStyle = drawStainlessGrad(ctx, 0, 424, 0, 430);
  ctx.fillRect(90, 424, 1061, 6);

  // ================= 2. CHAMBER BACKGROUNDS (CLEAN INTERIOR ALWAYS VISIBLE) =================
  // Dry Zone Backwall
  ctx.fillStyle = '#0F1B2E';
  ctx.fillRect(195, 206, 210, 128);
  // Subtle stainless panel seams on backwall
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(265, 206); ctx.lineTo(265, 334);
  ctx.moveTo(335, 206); ctx.lineTo(335, 334);
  ctx.stroke();

  // Hot Zone Refractory Backwall
  const hotWallG = ctx.createLinearGradient(0, 198, 0, 334);
  hotWallG.addColorStop(0, hotHeat > 0.1 ? `rgba(124, 45, 18, ${0.4 + 0.55 * hotHeat})` : '#1F1B18');
  hotWallG.addColorStop(1, hotHeat > 0.1 ? `rgba(67, 20, 7, ${0.4 + 0.55 * hotHeat})` : '#14110F');
  ctx.fillStyle = hotWallG;
  ctx.fillRect(450, 198, 330, 136);

  // Cooling Zone Backwall
  ctx.fillStyle = '#0E1C2E';
  ctx.fillRect(825, 206, 200, 128);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.beginPath();
  ctx.moveTo(892, 206); ctx.lineTo(892, 334);
  ctx.moveTo(958, 206); ctx.lineTo(958, 334);
  ctx.stroke();

  // ================= 3. HOT ZONE RECIRCULATION DUCTWORK (BEHIND CONVEYOR) =================
  ctx.save();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 26;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(525, 355);
  ctx.lineTo(525, 415);
  ctx.lineTo(705, 415);
  ctx.lineTo(705, 355);
  ctx.stroke();

  ctx.strokeStyle = drawStainlessGrad(ctx, 0, 402, 0, 428);
  ctx.lineWidth = 20;
  ctx.stroke();

  // Recirculation glowing air pulses when Motor 4 is ON
  if (state.airFade[3] > 0.03) {
    state.recircParticles.forEach(p => {
      p.t = (p.t + dt * 0.45 * state.impellerSpeeds[3]) % 1;
      // Path: (525,355)->(525,415)->(705,415)->(705,355)
      let px, py;
      if (p.t < 0.25) {
        const u = p.t / 0.25;
        px = 525; py = 355 + u * 60;
      } else if (p.t < 0.75) {
        const u = (p.t - 0.25) / 0.5;
        px = 525 + u * 180; py = 415;
      } else {
        const u = (p.t - 0.75) / 0.25;
        px = 705; py = 415 - u * 60;
      }
      ctx.fillStyle = `rgba(251, 146, 60, ${0.75 * state.airFade[3]})`;
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.restore();

  // ================= 4. CONTINUOUS MOVING CONVEYOR BELT & GLASS VIALS =================
  // Conveyor Side Rails
  ctx.fillStyle = drawStainlessGrad(ctx, 0, 332, 0, 366);
  drawRoundedRect(ctx, 64, 332, 1108, 34, 5);
  ctx.fill();

  // Inner dark track channel
  ctx.fillStyle = '#0B1322';
  ctx.fillRect(72, 337, 1092, 24);

  // Moving Mesh Belt Slats (top track moves right, bottom return moves left)
  ctx.save();
  ctx.beginPath();
  ctx.rect(72, 333, 1092, 32);
  ctx.clip();

  // Top belt cleats
  for (let bx = 64 + state.beltOffset; bx < 1172; bx += 14) {
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(bx, 333, 8, 4.5);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(bx + 2, 334, 3, 2);
  }
  // Bottom return belt cleats (moving opposite direction!)
  for (let bx = 1172 - state.beltOffset; bx > 50; bx -= 14) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(bx, 360.5, 8, 4);
  }
  ctx.restore();

  // Intermediate Return Rollers
  [135, 255, 365, 485, 615, 745, 865, 985, 1095].forEach(rx => {
    drawSprocket(ctx, rx, 349, 6.5, 8, state.rollerAngle, '#64748B');
  });

  // Main Head & Tail Drive Sprockets
  drawSprocket(ctx, 64, 349, 16, 12, state.rollerAngle, '#CBD5E1');
  drawSprocket(ctx, 1172, 349, 16, 12, state.rollerAngle, '#CBD5E1');

  // Moving 3D Glass Vials riding physically on top of the belt (y = 309..334)
  ctx.save();
  ctx.beginPath();
  ctx.rect(68, 300, 1100, 36);
  ctx.clip();
  for (let vx = 40 + state.vialOffset; vx < 1180; vx += 38) {
    const inHot = vx > 445 && vx < 785 ? hotHeat : 0;
    drawGlassVial(ctx, vx, 308, inHot);
  }
  ctx.restore();

  // ================= 5. VOLUMETRIC AIRFLOW, HEAT COILS & EXHAUST =================
  // --- Dry Zone HEPA Diffuser & Laminar Air ---
  ctx.fillStyle = drawStainlessGrad(ctx, 210, 0, 390, 0);
  drawRoundedRect(ctx, 212, 212, 176, 11, 2);
  ctx.fill();

  if (state.airFade[0] > 0.02) {
    const a = state.airFade[0];
    const plumeG = ctx.createLinearGradient(0, 223, 0, 326);
    plumeG.addColorStop(0, `rgba(56, 189, 248, ${0.35 * a})`);
    plumeG.addColorStop(1, `rgba(56, 189, 248, ${0.03 * a})`);
    ctx.fillStyle = plumeG;
    ctx.beginPath();
    ctx.moveTo(216, 223);
    ctx.lineTo(384, 223);
    ctx.lineTo(396, 328);
    ctx.lineTo(204, 328);
    ctx.closePath();
    ctx.fill();

    ctx.lineCap = 'round';
    state.dryParticles.forEach(p => {
      p.y += p.speed * dt * 95 * state.impellerSpeeds[0];
      if (p.y > 324) {
        p.y = 224;
        p.x = 214 + Math.random() * 172;
      }
      ctx.strokeStyle = `rgba(125, 211, 252, ${p.alpha * a})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, Math.min(326, p.y + p.len));
      ctx.stroke();
    });
  }

  // --- Hot Zone 5x Radiant Heating Coils HT1 - HT5 ---
  [495, 555, 615, 675, 735].forEach((hx, idx) => {
    const cy = 256;
    const hGlow = state.heaterGlow[idx];
    if (hGlow > 0.05) {
      const rg = ctx.createRadialGradient(hx, cy, 4, hx, cy, 34);
      rg.addColorStop(0, `rgba(254, 240, 138, ${0.88 * hGlow})`);
      rg.addColorStop(0.45, `rgba(249, 115, 22, ${0.58 * hGlow})`);
      rg.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(hx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Multi-turn metallic coil rings
    for (let r = 17; r >= 7; r -= 5) {
      ctx.strokeStyle = hGlow > 0.1
        ? `rgba(253, ${Math.round(140 + 80 * hGlow)}, ${Math.round(60 + 80 * hGlow)}, 0.95)`
        : '#57534E';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(hx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = hGlow > 0.15 ? '#FEF08A' : '#78716C';
    ctx.font = '800 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`HT${idx + 1}`, hx, 294);
  });

  // Rising thermal convection embers in Hot Zone
  if (hotHeat > 0.03) {
    state.hotEmbers.forEach(p => {
      p.y -= p.speed * dt * 42 * hotHeat;
      if (p.y < 208) {
        p.y = 324;
        p.x = 465 + Math.random() * 300;
      }
      ctx.fillStyle = `rgba(254, 215, 170, ${p.alpha * 0.7 * hotHeat})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // --- Cooling Zone HEPA Diffuser & Cyan Laminar Air ---
  ctx.fillStyle = drawStainlessGrad(ctx, 836, 0, 1014, 0);
  drawRoundedRect(ctx, 838, 212, 174, 11, 2);
  ctx.fill();

  if (state.airFade[2] > 0.02) {
    const a = state.airFade[2];
    const plumeG = ctx.createLinearGradient(0, 223, 0, 326);
    plumeG.addColorStop(0, `rgba(34, 211, 238, ${0.35 * a})`);
    plumeG.addColorStop(1, `rgba(34, 211, 238, ${0.03 * a})`);
    ctx.fillStyle = plumeG;
    ctx.beginPath();
    ctx.moveTo(842, 223);
    ctx.lineTo(1008, 223);
    ctx.lineTo(1020, 328);
    ctx.lineTo(830, 328);
    ctx.closePath();
    ctx.fill();

    ctx.lineCap = 'round';
    state.coolParticles.forEach(p => {
      p.y += p.speed * dt * 95 * state.impellerSpeeds[2];
      if (p.y > 324) {
        p.y = 224;
        p.x = 840 + Math.random() * 170;
      }
      ctx.strokeStyle = `rgba(103, 232, 249, ${p.alpha * a})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, Math.min(326, p.y + p.len));
      ctx.stroke();
    });
  }

  // ================= 6. CHAMBER FRAMES & GLASS CUTAWAY WINDOWS =================
  // Dry Zone Stainless Frame
  ctx.strokeStyle = drawStainlessGrad(ctx, 185, 195, 415, 353);
  ctx.lineWidth = 12;
  drawRoundedRect(ctx, 191, 201, 218, 146, 4);
  ctx.stroke();
  // Glass reflection streak
  ctx.fillStyle = 'rgba(224, 242, 254, 0.05)';
  ctx.beginPath();
  ctx.moveTo(205, 208); ctx.lineTo(255, 208); ctx.lineTo(215, 328); ctx.lineTo(205, 328); ctx.closePath();
  ctx.fill();

  // Hot Zone Copper/Insulated Frame
  ctx.strokeStyle = drawCopperGrad(ctx, 435, 184, 795, 354);
  ctx.lineWidth = 14;
  drawRoundedRect(ctx, 442, 191, 346, 156, 4);
  ctx.stroke();

  // Cooling Zone Stainless Frame
  ctx.strokeStyle = drawStainlessGrad(ctx, 815, 195, 1035, 353);
  ctx.lineWidth = 12;
  drawRoundedRect(ctx, 821, 201, 208, 146, 4);
  ctx.stroke();
  ctx.fillStyle = 'rgba(224, 242, 254, 0.05)';
  ctx.beginPath();
  ctx.moveTo(835, 208); ctx.lineTo(885, 208); ctx.lineTo(845, 328); ctx.lineTo(835, 328); ctx.closePath();
  ctx.fill();

  // ================= 7. DUCTWORK & EXHAUST CHIMNEY =================
  // Motor 1 Elbow Duct into Dry Zone
  ctx.strokeStyle = drawStainlessGrad(ctx, 315, 120, 370, 120);
  ctx.lineWidth = 24;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(315, 132);
  ctx.quadraticCurveTo(366, 132, 366, 196);
  ctx.stroke();

  // Motor 2 Copper Elbow Duct into Hot Zone
  ctx.strokeStyle = drawCopperGrad(ctx, 628, 110, 695, 110);
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.moveTo(628, 122);
  ctx.quadraticCurveTo(686, 122, 686, 185);
  ctx.stroke();

  // Motor 3 Elbow Duct into Cooling Zone
  ctx.strokeStyle = drawStainlessGrad(ctx, 935, 120, 990, 120);
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.moveTo(935, 132);
  ctx.quadraticCurveTo(986, 132, 986, 196);
  ctx.stroke();

  // Exhaust Duct from Cooling Zone -> Motor 5 -> Stack
  ctx.fillStyle = drawStainlessGrad(ctx, 0, 248, 0, 282);
  ctx.fillRect(1032, 248, 86, 34);
  // Vertical Exhaust Chimney Stack
  ctx.fillStyle = drawStainlessGrad(ctx, 1108, 0, 1144, 0);
  ctx.fillRect(1108, 86, 36, 166);
  ctx.fillStyle = '#94A3B8';
  drawRoundedRect(ctx, 1102, 82, 48, 6, 2);
  ctx.fill();

  // Exhaust Stack Cutaway Window (shows brushed interior when OFF, rising heat/plume when ON)
  ctx.fillStyle = '#141D2B';
  drawRoundedRect(ctx, 1116, 108, 20, 98, 4);
  ctx.fill();
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (state.airFade[4] > 0.02) {
    const a = state.airFade[4];
    const exG = ctx.createLinearGradient(0, 206, 0, 38);
    exG.addColorStop(0, `rgba(245, 158, 11, ${0.55 * a})`);
    exG.addColorStop(0.6, `rgba(245, 158, 11, ${0.28 * a})`);
    exG.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = exG;
    ctx.fillRect(1117, 109, 18, 96);
    ctx.beginPath();
    ctx.moveTo(1108, 82);
    ctx.lineTo(1144, 82);
    ctx.lineTo(1162, 34);
    ctx.lineTo(1090, 34);
    ctx.closePath();
    ctx.fill();

    state.exhaustParticles.forEach(p => {
      p.y -= p.speed * dt * 88 * state.impellerSpeeds[4];
      if (p.y < 36) {
        p.y = 202;
        p.x = 1114 + Math.random() * 24;
      }
      ctx.strokeStyle = `rgba(251, 191, 36, ${p.alpha * a})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, Math.max(34, p.y - p.len));
      ctx.stroke();
    });
  }

  // ================= 8. ALL 6 MOTORS & BLOWERS =================
  // M1: Dry Zone Blower
  drawCentrifugalBlower(ctx, 315, 132, 24, state.impellerAngles[0], m1On, 'steel', 'left');
  // M2: Hot Zone Blower
  drawCentrifugalBlower(ctx, 628, 122, 23, state.impellerAngles[1], m2On, 'bronze', 'left');
  // M3: Cooling Zone Blower
  drawCentrifugalBlower(ctx, 935, 132, 24, state.impellerAngles[2], m3On, 'steel', 'left');
  // M4: Heater Recirculation Blower
  drawCentrifugalBlower(ctx, 615, 415, 22, state.impellerAngles[3], m4On, 'steel', 'left');
  // M5: Exhaust Blower
  drawCentrifugalBlower(ctx, 1126, 265, 21, state.impellerAngles[4], m5On, 'steel', 'right');

  // M6: Conveyor Drive Motor + Gearbox + Closed-Loop Chain Drive
  const blueGrad = ctx.createLinearGradient(0, 396, 0, 430);
  blueGrad.addColorStop(0, '#60A5FA');
  blueGrad.addColorStop(0.45, '#2563EB');
  blueGrad.addColorStop(1, '#1E3A8A');
  drawElectricMotor(ctx, 1038, 398, 60, 30, blueGrad, false);
  // Gearbox
  ctx.fillStyle = drawStainlessGrad(ctx, 1098, 398, 1124, 430);
  drawRoundedRect(ctx, 1098, 398, 28, 32, 4);
  ctx.fill();
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Closed-Loop Animated Roller Chain + Drive Sprocket
  drawClosedLoopChain(ctx, 1134, 414, 11, 1172, 349, 16, state.chainPhase, m6On);
  drawSprocket(ctx, 1134, 414, 11, 10, state.rollerAngle * 1.4, '#CBD5E1');
}
