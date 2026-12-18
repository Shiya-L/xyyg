import * as T from 'three';
import {
  TERR_GRID, TERR_DEFAULTS, TERR_FACTIONS,
  worldToCell, cellToWorld, indexToColRow, decodeGrid,
} from './territory-rules.js';

const $ = s => document.querySelector(s);

function formatClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60), r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

function buildPaletteUniforms() {
  const fill = [new T.Vector3(0, 0, 0)];
  const trail = [new T.Vector3(0, 0, 0)];
  for (let i = 1; i <= 8; i++) {
    const f = TERR_FACTIONS[i];
    fill.push(new T.Vector3(f.rgb[0] / 255, f.rgb[1] / 255, f.rgb[2] / 255));
    trail.push(new T.Vector3(f.trailRgb[0] / 255, f.trailRgb[1] / 255, f.trailRgb[2] / 255));
  }
  return { fill, trail };
}

export function createTerritory({
  scene, audio, toast, send, onEnterMatch, onExitMatch, onTeleport, onBoost, onRefreshUI,
}) {
  const hud = $('#terr-hud');
  const barEl = $('#terr-bar');
  const timerEl = $('#terr-timer');
  const scoreTagsEl = $('#terr-scores');
  const bannerEl = $('#terr-banner');
  const statusEl = $('#terr-status');
  const statusStateEl = $('#terr-state-text');
  const respawnOverlay = $('#terr-respawn');
  const respawnTimerEl = $('#terr-respawn-timer');
  const respawnTitleEl = $('#terr-respawn-title');
  const miniWrap = $('#terr-mini-wrap');
  const miniCanvas = $('#terr-mini-canvas');
  const miniCtx = miniCanvas?.getContext('2d');
  const summaryDialog = $('#terr-summary');
  const sumWinner = $('#terr-sum-winner');
  const sumReason = $('#terr-sum-reason');
  const sumMvp = $('#terr-sum-mvp');
  const sumList = $('#terr-sum-list');
  const sumCanvas = $('#terr-sum-canvas');
  const sumAgain = $('#terr-sum-again');

  const group = new T.Group();
  group.name = 'TerritoryDuelFX';
  group.visible = false;
  scene.add(group);

  // Single-draw-call 40x64 DataTexture board over the real soccer grass pitch.
  // R = owner faction (0..8), G = trail faction (0..8), B = flags (1=golden), A = flash (0..255)
  const { cols, rows, total, width, depth, cx, cz } = TERR_GRID;
  const texData = new Uint8Array(total * 4);
  const boardTex = new T.DataTexture(texData, cols, rows, T.RGBAFormat, T.UnsignedByteType);
  boardTex.minFilter = T.NearestFilter;
  boardTex.magFilter = T.NearestFilter;
  boardTex.generateMipmaps = false;
  boardTex.flipY = false;
  boardTex.needsUpdate = true;

  const { fill: fillPalette, trail: trailPalette } = buildPaletteUniforms();
  const boardUniforms = {
    uBoard: { value: boardTex },
    uGrid: { value: new T.Vector2(cols, rows) },
    uTime: { value: 0 },
    uFill: { value: fillPalette },
    uTrail: { value: trailPalette },
    uMyFaction: { value: 0 },
  };
  const boardMat = new T.ShaderMaterial({
    uniforms: boardUniforms,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uBoard;
      uniform vec2 uGrid;
      uniform float uTime;
      uniform vec3 uFill[9];
      uniform vec3 uTrail[9];
      uniform float uMyFaction;
      varying vec2 vUv;

      int cellOwner(vec2 ij) {
        if (ij.x < 0.0 || ij.x >= uGrid.x || ij.y < 0.0 || ij.y >= uGrid.y) return -1;
        vec2 suv = (ij + 0.5) / uGrid;
        return int(floor(texture2D(uBoard, suv).r * 255.0 + 0.5));
      }

      void main() {
        // Flip vUv.y so row 0 maps to north (-Z) matching world z0
        vec2 gPos = vec2(vUv.x * uGrid.x, (1.0 - vUv.y) * uGrid.y);
        vec2 ij = floor(gPos);
        vec2 f = fract(gPos);
        vec2 suv = (ij + 0.5) / uGrid;
        vec4 raw = texture2D(uBoard, suv);
        int owner = int(floor(raw.r * 255.0 + 0.5));
        int trail = int(floor(raw.g * 255.0 + 0.5));
        int flags = int(floor(raw.b * 255.0 + 0.5));
        float flash = raw.a;

        // Crisp 1.5m tile lines
        float edgeDist = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
        float gridLine = 1.0 - smoothstep(0.032, 0.055, edgeDist);
        // Outer arena frame border
        float outerDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float arenaBorder = 1.0 - smoothstep(0.0025, 0.006, outerDist);

        vec3 col = vec3(1.0);
        float alpha = gridLine * 0.14 + arenaBorder * 0.52;

        if (owner > 0 && owner <= 8) {
          col = uFill[owner];
          alpha = 0.50;
          // Crisp territory boundary outline when neighbor has a different owner
          bool bL = cellOwner(ij + vec2(-1.0, 0.0)) != owner;
          bool bR = cellOwner(ij + vec2( 1.0, 0.0)) != owner;
          bool bU = cellOwner(ij + vec2( 0.0,-1.0)) != owner;
          bool bD = cellOwner(ij + vec2( 0.0, 1.0)) != owner;
          float bMask = 0.0;
          if (bL) bMask = max(bMask, 1.0 - smoothstep(0.09, 0.14, f.x));
          if (bR) bMask = max(bMask, 1.0 - smoothstep(0.09, 0.14, 1.0 - f.x));
          if (bU) bMask = max(bMask, 1.0 - smoothstep(0.09, 0.14, f.y));
          if (bD) bMask = max(bMask, 1.0 - smoothstep(0.09, 0.14, 1.0 - f.y));
          if (bMask > 0.01) {
            vec3 rim = mix(uTrail[owner], vec3(1.0), float(owner == int(uMyFaction + 0.5)) * 0.35);
            col = mix(col, rim, bMask * 0.85);
            alpha = max(alpha, 0.78 * bMask);
          }
          // Subtle interior grid + capture wave flash
          col = mix(col, vec3(1.0), gridLine * 0.10 + flash * 0.45);
          alpha = min(0.88, alpha + flash * 0.28);
        }

        if (trail > 0 && trail <= 8) {
          float pulse = 0.55 + 0.45 * sin(uTime * 6.5 + (ij.x + ij.y) * 0.45);
          float inner = 1.0 - smoothstep(0.08, 0.24, edgeDist);
          col = mix(uTrail[trail], vec3(1.0, 0.98, 0.92), inner * 0.45 + pulse * 0.22);
          alpha = max(alpha, 0.72 + pulse * 0.22);
        }

        // Golden high-value node highlight (rotating diamond + glow)
        if (flags > 0) {
          vec2 d = abs(f - 0.5);
          float diamond = d.x + d.y;
          float ring = 1.0 - smoothstep(0.05, 0.11, abs(diamond - (0.36 + 0.04 * sin(uTime * 4.2))));
          float core = 1.0 - smoothstep(0.18, 0.32, diamond);
          vec3 gold = vec3(1.0, 0.86, 0.34);
          col = mix(col, gold, max(ring * 0.95, core * 0.55));
          alpha = max(alpha, max(ring * 0.95, core * 0.45));
        }

        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const boardGeo = new T.PlaneGeometry(width, depth);
  boardGeo.rotateX(-Math.PI / 2);
  const boardMesh = new T.Mesh(boardGeo, boardMat);
  boardMesh.position.set(cx, 0.135, cz);
  boardMesh.renderOrder = 3;
  group.add(boardMesh);

  // 3 floating 3D golden beacon rings for the golden high-value nodes
  const goldenRings = [];
  const goldenRingGeo = new T.RingGeometry(0.65, 0.92, 6);
  goldenRingGeo.rotateX(-Math.PI / 2);
  const goldenPillarGeo = new T.CylinderGeometry(0.14, 0.48, 3.6, 6, 1, true);
  goldenPillarGeo.translate(0, 1.8, 0);
  for (let i = 0; i < TERR_DEFAULTS.goldenCount; i++) {
    const holder = new T.Group();
    const rMat = new T.MeshBasicMaterial({
      color: 0xffd864, transparent: true, opacity: 0.92, side: T.DoubleSide, depthWrite: false,
    });
    const pMat = new T.MeshBasicMaterial({
      color: 0xffd45c, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending,
    });
    const ring = new T.Mesh(goldenRingGeo, rMat);
    ring.position.y = 0.28;
    const pillar = new T.Mesh(goldenPillarGeo, pMat);
    holder.add(ring, pillar);
    holder.visible = false;
    group.add(holder);
    goldenRings.push({ holder, ring, pillar, rMat, pMat });
  }

  // Short burst shockwave rings on cut / capture
  const burstGeo = new T.RingGeometry(0.6, 1.0, 24);
  burstGeo.rotateX(-Math.PI / 2);
  const bursts = [];
  function spawnBurst(x, z, hexColor, maxRadius = 6.5, duration = 0.75) {
    const mat = new T.MeshBasicMaterial({
      color: hexColor, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending,
    });
    const mesh = new T.Mesh(burstGeo, mat);
    mesh.position.set(x, 0.24, z);
    mesh.renderOrder = 6;
    group.add(mesh);
    bursts.push({ mesh, mat, age: 0, maxRadius, duration });
  }
  function clearBursts() {
    while (bursts.length) {
      const b = bursts.pop();
      b.mesh.removeFromParent();
      b.mat.dispose();
    }
  }

  let mode = 'roam';
  let selfId = '';
  let hostId = '';
  let options = { durationSec: TERR_DEFAULTS.durationSec, teamMode: TERR_DEFAULTS.teamMode };
  let game = null;
  let phaseAnchorMs = 0;
  let tacticalCam = true; // Default 50 deg oblique aerial camera on match start
  let lastRoundEntered = 0;
  let lastSummaryRound = 0;
  let respawnUntilMs = 0;
  let bannerTimer = null;

  const ownerGrid = new Uint8Array(total);
  const prevOwnerGrid = new Uint8Array(total);
  const trailGrid = new Uint8Array(total);
  const localTrailCells = new Set();
  const flashLevel = new Float32Array(total);
  let goldenNodes = [];
  let scores = [];
  let texDirty = false;
  let mapDirty = true;

  const isMode = () => mode === 'territory';
  const phase = () => (isMode() && game ? game.phase : 'lobby');
  const isActive = () => phase() === 'playing';
  const isHost = () => !!selfId && selfId === hostId;
  const myInfo = () => (isMode() && game && selfId ? game.players?.[selfId] || null : null);
  const myFaction = () => myInfo()?.faction || 0;
  const isRespawning = (now = performance.now()) => isActive() && respawnUntilMs > now;
  const isTacticalCam = () => isActive() && tacticalCam;

  function remainingMs(now = performance.now()) {
    if (!isActive() || !game) return 0;
    return Math.max(0, (game.remainingMs || 0) - (now - phaseAnchorMs));
  }

  function showBanner(text, tone = 'info', ms = 3600) {
    if (!bannerEl) return;
    bannerEl.textContent = text;
    bannerEl.dataset.tone = tone;
    bannerEl.hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { bannerEl.hidden = true; }, ms);
  }

  function syncBoardTexture(dt = 0) {
    let anyFlash = false;
    const goldenSet = new Set(goldenNodes);
    for (let i = 0; i < total; i++) {
      if (flashLevel[i] > 0) {
        flashLevel[i] = Math.max(0, flashLevel[i] - dt * 2.2);
        if (flashLevel[i] > 0) anyFlash = true;
        texDirty = true;
      }
      const o = ownerGrid[i];
      const tr = trailGrid[i];
      const off = i * 4;
      texData[off] = o;
      texData[off + 1] = tr;
      texData[off + 2] = goldenSet.has(i) ? 1 : 0;
      texData[off + 3] = Math.round(flashLevel[i] * 255);
    }
    if (texDirty || anyFlash) {
      boardTex.needsUpdate = true;
      texDirty = false;
    }
  }

  function syncGoldenMeshes(t) {
    for (let i = 0; i < goldenRings.length; i++) {
      const g = goldenRings[i];
      const idx = goldenNodes[i];
      if (!isActive() || idx === undefined) {
        g.holder.visible = false;
        continue;
      }
      const [c, r] = indexToColRow(idx);
      const pt = cellToWorld(c, r);
      g.holder.visible = true;
      g.holder.position.set(pt.x, 0, pt.z);
      g.ring.rotation.z = t * 1.1 + i;
      g.ring.position.y = 0.28 + Math.sin(t * 3.2 + i * 1.4) * 0.1;
      const heldBy = ownerGrid[idx];
      if (heldBy && TERR_FACTIONS[heldBy]) {
        g.rMat.color.set(TERR_FACTIONS[heldBy].trail);
      } else {
        g.rMat.color.setHex(0xffd864);
      }
    }
  }

  function drawBoardCanvas(canvas, ctx, gridArr, trailsArr, gNodes, selfPos = null, peers = []) {
    if (!canvas || !ctx) return;
    const cw = canvas.width, ch = canvas.height;
    const sx = cw / cols, sy = ch / rows;
    ctx.fillStyle = '#254233';
    ctx.fillRect(0, 0, cw, ch);
    // Subtle pitch center line & circle
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, ch / 2); ctx.lineTo(cw, ch / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cw / 2, ch / 2, cw * 0.15, 0, Math.PI * 2);
    ctx.stroke();

    for (let r = 0; r < rows; r++) {
      const y = r * sy;
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const o = gridArr[idx];
        const tr = trailsArr ? trailsArr[idx] : 0;
        if (o && TERR_FACTIONS[o]) {
          ctx.fillStyle = TERR_FACTIONS[o].fill;
          ctx.fillRect(c * sx, y, Math.ceil(sx), Math.ceil(sy));
        }
        if (tr && TERR_FACTIONS[tr]) {
          ctx.fillStyle = TERR_FACTIONS[tr].trail;
          ctx.fillRect(c * sx, y, Math.ceil(sx), Math.ceil(sy));
        }
      }
    }
    // Golden nodes
    for (const idx of gNodes) {
      const [c, r] = indexToColRow(idx);
      const px = (c + 0.5) * sx, py = (r + 0.5) * sy;
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(px, py, Math.max(3.2, sx * 0.85), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1b2926';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // Player markers
    const drawDot = (x, z, color, isMe) => {
      const cell = worldToCell(x, z);
      const px = (cell.col + 0.5) * sx;
      const py = (cell.row + 0.5) * sy;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, isMe ? 4.4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isMe ? '#fff8e6' : '#10201d';
      ctx.lineWidth = isMe ? 2 : 1.2;
      ctx.stroke();
    };
    for (const p of peers) {
      if (!p.visible) continue;
      const pf = game?.players?.[p.id]?.faction || 0;
      const col = TERR_FACTIONS[pf]?.trail || '#ffffff';
      drawDot(p.x, p.z, col, false);
    }
    if (selfPos) {
      const mf = myFaction();
      drawDot(selfPos.x, selfPos.z, TERR_FACTIONS[mf]?.trail || '#ffe79a', true);
    }
  }

  function renderScoresUI() {
    if (!barEl || !scoreTagsEl) return;
    const totalScore = Math.max(1, scores.reduce((acc, s) => acc + s.score, 0));
    const occupiedPct = scores.reduce((acc, s) => acc + s.pct, 0);
    const segs = [];
    const tags = [];
    for (const s of scores) {
      const f = TERR_FACTIONS[s.faction];
      if (!f) continue;
      const w = Math.max(1.5, Math.min(100, s.pct));
      const div = document.createElement('span');
      div.className = 'terr-bar-seg';
      div.style.width = `${w}%`;
      div.style.background = f.fill;
      segs.push(div);

      const tag = document.createElement('span');
      tag.className = 'terr-score-tag';
      const label = game?.isTeams
        ? f.name
        : (Object.values(game?.players || {}).find(p => p.faction === s.faction)?.name || f.name);
      const star = s.golden > 0 ? ` ★${s.golden}` : '';
      tag.innerHTML = `<i style="background:${f.fill}"></i><b>${label}</b><em>${s.pct.toFixed(1)}%${star}</em>`;
      if (s.faction === myFaction()) tag.classList.add('mine');
      tags.push(tag);
    }
    if (occupiedPct < 100) {
      const rest = document.createElement('span');
      rest.className = 'terr-bar-empty';
      rest.style.width = `${Math.max(0, 100 - occupiedPct)}%`;
      segs.push(rest);
    }
    barEl.replaceChildren(...segs);
    scoreTagsEl.replaceChildren(...tags.slice(0, 4));
    void totalScore;
  }

  function applyBoardSnapshot(boardStr, trailsArr, gNodes, nextScores, withFlash = true) {
    prevOwnerGrid.set(ownerGrid);
    decodeGrid(boardStr, ownerGrid);
    if (withFlash) {
      for (let i = 0; i < total; i++) {
        if (ownerGrid[i] !== prevOwnerGrid[i] && ownerGrid[i] !== 0) {
          flashLevel[i] = 1.0;
        }
      }
    }
    trailGrid.fill(0);
    localTrailCells.clear();
    if (Array.isArray(trailsArr)) {
      for (const tr of trailsArr) {
        const f = tr.faction || 0;
        for (const idx of tr.cells || []) {
          trailGrid[idx] = f;
          if (tr.id === selfId) localTrailCells.add(idx);
        }
      }
    }
    if (Array.isArray(gNodes)) goldenNodes = gNodes.slice();
    if (Array.isArray(nextScores)) scores = nextScores.slice();
    texDirty = true;
    mapDirty = true;
    renderScoresUI();
  }

  function renderSummary() {
    const sum = game?.summary;
    if (!sum || !summaryDialog) return;
    if (lastSummaryRound === game.round) return;
    lastSummaryRound = game.round;
    const winF = TERR_FACTIONS[sum.winnerFaction];
    sumWinner.textContent = `${sum.winnerLabel} 获胜！`;
    sumWinner.style.color = winF ? winF.trail : '#ffe082';
    sumReason.textContent = `${sum.reason} · 用时 ${formatClock(sum.durationSec * 1000)}`;
    const mvps = [];
    if (sum.mvpCapture) {
      const isl = sum.mvpCapture.islands > 0 ? `（含孤岛提子 ${sum.mvpCapture.islands} 格）` : '';
      mvps.push(`最佳棋手：${sum.mvpCapture.name}（单次围吃 ${sum.mvpCapture.bestCapture} 格${isl}）`);
    }
    if (sum.mvpCutter) mvps.push(`断链猎手：${sum.mvpCutter.name}（反杀 ${sum.mvpCutter.cuts} 次）`);
    sumMvp.textContent = mvps.join(' · ') || '势均力敌的精彩对弈！';
    sumList.replaceChildren(...(sum.players || []).map(p => {
      const li = document.createElement('li');
      const f = TERR_FACTIONS[p.faction];
      const dot = `<i class="terr-dot" style="background:${f?.fill || '#888'}"></i>`;
      const star = p.factionGolden > 0 ? ` · 核心格×${p.factionGolden}` : '';
      const isl = p.islandsCaptured > 0 ? ` · 提子 ${p.islandsCaptured}` : '';
      li.innerHTML = `<span>${dot}<strong>${p.name}</strong>${sum.isTeams ? `<em>${p.teamName}</em>` : ''}</span>`
        + `<small>占领 ${p.factionPct.toFixed(1)}%${star} · 总围 ${p.totalCaptured} 格${isl} · 断链 ${p.cuts} 次</small>`;
      return li;
    }));
    if (sum.board && sumCanvas) {
      const finalGrid = decodeGrid(sum.board, new Uint8Array(total));
      drawBoardCanvas(sumCanvas, sumCanvas.getContext('2d'), finalGrid, null, sum.goldenNodes || []);
    }
    sumAgain.hidden = !isHost();
    if (!summaryDialog.open) summaryDialog.showModal();
  }

  function updateHud(now = performance.now()) {
    const active = isActive();
    group.visible = active;
    hud.hidden = !active;
    statusEl.hidden = !active;
    miniWrap.hidden = !active;
    document.body.classList.toggle('territory-active', active);
    if (!active) {
      respawnOverlay.hidden = true;
      return;
    }
    const rem = remainingMs(now);
    timerEl.textContent = formatClock(rem);
    timerEl.classList.toggle('urgent', rem <= 30000);
    const respLeft = Math.max(0, respawnUntilMs - now);
    if (respLeft > 0) {
      respawnOverlay.hidden = false;
      respawnTimerEl.textContent = (respLeft / 1000).toFixed(1) + 's';
      statusStateEl.textContent = `重生中 · ${(respLeft / 1000).toFixed(1)}s`;
      statusEl.dataset.state = 'respawn';
    } else {
      respawnOverlay.hidden = true;
      if (localTrailCells.size > 0) {
        statusStateEl.textContent = `拉线中 · ${localTrailCells.size} 格（回己方领地闭环）`;
        statusEl.dataset.state = 'trail';
      } else {
        const f = TERR_FACTIONS[myFaction()];
        statusStateEl.textContent = `安全领地 · ${f?.name || '本阵营'} · ${tacticalCam ? '战术视角' : '第三人称'}`;
        statusEl.dataset.state = 'safe';
      }
    }
  }

  function applyState(payload) {
    const prevActive = isActive();
    selfId = payload.selfId || selfId;
    mode = payload.mode || 'roam';
    hostId = payload.hostId || '';
    if (payload.options && mode === 'territory') options = payload.options;
    game = mode === 'territory' ? (payload.game || null) : null;
    phaseAnchorMs = performance.now();

    if (isActive()) {
      boardUniforms.uMyFaction.value = myFaction();
      applyBoardSnapshot(game.board, game.trails, game.goldenNodes, game.scores, false);
      const mine = myInfo();
      if (mine?.respawnMs > 0) respawnUntilMs = performance.now() + mine.respawnMs;
      if (!prevActive || lastRoundEntered !== game.round) {
        lastRoundEntered = game.round;
        tacticalCam = true; // Default 50 deg tactical aerial view at match start
        respawnUntilMs = 0;
        if (summaryDialog?.open) summaryDialog.close();
        onEnterMatch?.(mine?.spawn || null);
        if (mine?.spawn) onTeleport?.(mine.spawn.x, mine.spawn.z, mine.spawn.yaw);
        const f = TERR_FACTIONS[myFaction()];
        showBanner(`第 ${game.round} 局开始！你是【${f?.name || '选手'}】· 50° 战术视角已就绪（按 V 切换）`, 'info', 4500);
      }
    } else {
      if (prevActive) {
        respawnUntilMs = 0;
        clearBursts();
        onExitMatch?.();
      }
      if (phase() === 'ended' && game?.summary) {
        renderSummary();
      }
    }
    updateHud();
    onRefreshUI?.();
  }

  function onBoardUpdate(msg) {
    if (!isActive()) return;
    applyBoardSnapshot(msg.board, msg.trails, msg.goldenNodes, msg.scores, true);
    const ev = msg.event;
    if (ev?.kind === 'capture') {
      const f = TERR_FACTIONS[ev.faction];
      spawnBurst(ev.x, ev.z, f?.trail || '#ffffff', Math.min(12, 4 + Math.sqrt(ev.gained) * 0.7), 0.75);
      if (ev.byId === selfId) {
        audio?.playTerrCapture?.(ev.gained, ev.islands > 0);
        const islNote = ev.islands > 0 ? ` · 孤岛提子 +${ev.islands}！` : '';
        showBanner(`围吃成功 +${ev.gained} 格${islNote}`, ev.islands > 0 ? 'gold' : 'good', 2600);
      } else if (ev.gained >= 45 || ev.islands >= 10) {
        const islNote = ev.islands > 0 ? `（含孤岛提子 ${ev.islands} 格！）` : '';
        showBanner(`${ev.byName} 一举围吃 +${ev.gained} 格${islNote}`, 'info', 3000);
      }
    }
  }

  function onDelta(msg) {
    if (!isActive() || !Array.isArray(msg.add)) return;
    for (let i = 0; i + 1 < msg.add.length; i += 2) {
      const idx = msg.add[i], fac = msg.add[i + 1];
      trailGrid[idx] = fac;
    }
    texDirty = true;
    mapDirty = true;
  }

  function onGolden(msg) {
    if (!isActive()) return;
    goldenNodes = Array.isArray(msg.goldenNodes) ? msg.goldenNodes.slice() : [];
    if (Array.isArray(msg.scores)) scores = msg.scores.slice();
    texDirty = true;
    mapDirty = true;
    renderScoresUI();
    audio?.playTerrGolden?.();
    showBanner('中场 3 处金色核心格已刷新！占领每格享 +40 额外积分', 'gold', 3800);
  }

  function onEvent(msg) {
    if (!isActive()) return;
    if (msg.kind === 'cut') {
      for (const idx of msg.cleared || []) {
        trailGrid[idx] = 0;
        if (msg.victimId === selfId) localTrailCells.delete(idx);
      }
      texDirty = true;
      mapDirty = true;
      const f = TERR_FACTIONS[msg.victimFaction || msg.faction];
      if (msg.cleared?.length) {
        const mid = msg.cleared[Math.floor(msg.cleared.length / 2)];
        const [c, r] = indexToColRow(mid);
        const pt = cellToWorld(c, r);
        spawnBurst(pt.x, pt.z, f?.trail || '#ff8877', 7.5, 0.7);
      }
      if (msg.victimId === selfId) {
        respawnUntilMs = performance.now() + (msg.respawnMs || 4000);
        respawnTitleEl.textContent = msg.selfCut ? '失误自断轨迹 · 基地重生中' : `被 ${msg.byName} 断链反杀 · 基地重生中`;
        audio?.playTerrCut?.(true);
        if (msg.respawnPos) onTeleport?.(msg.respawnPos.x, msg.respawnPos.z, msg.respawnPos.yaw);
        showBanner(msg.selfCut ? '踩到自己的未闭合轨迹，4 秒后基地复活！' : `${msg.byName} 切断了你的长线！4 秒后基地复活`, 'warn', 3500);
      } else if (msg.byId === selfId) {
        audio?.playTerrCut?.(false);
        onBoost?.(msg.boostMs || TERR_DEFAULTS.cutBoostMs, 0.45);
        showBanner(`⚡ 断链反杀 ${msg.victimName}！获得短时加速与体力回复`, 'good', 3000);
      } else {
        showBanner(msg.selfCut ? `${msg.victimName} 不慎自断轨迹` : `⚡ ${msg.byName} 切断了 ${msg.victimName} 的长线！`, 'info', 2600);
      }
    } else if (msg.kind === 'respawn') {
      if (msg.playerId === selfId) {
        respawnUntilMs = 0;
        if (msg.pos) onTeleport?.(msg.pos.x, msg.pos.z, msg.pos.yaw);
        toast?.('已回到基地复活，继续围地！');
      }
    } else if (msg.kind === 'clear') {
      for (const idx of msg.cleared || []) trailGrid[idx] = 0;
      texDirty = true;
      mapDirty = true;
    }
  }

  function reset() {
    const wasActive = isActive();
    mode = 'roam';
    game = null;
    hostId = '';
    respawnUntilMs = 0;
    lastRoundEntered = 0;
    lastSummaryRound = 0;
    ownerGrid.fill(0);
    trailGrid.fill(0);
    localTrailCells.clear();
    goldenNodes = [];
    scores = [];
    clearBursts();
    group.visible = false;
    hud.hidden = true;
    statusEl.hidden = true;
    miniWrap.hidden = true;
    respawnOverlay.hidden = true;
    document.body.classList.remove('territory-active');
    if (summaryDialog?.open) summaryDialog.close();
    if (wasActive) onExitMatch?.();
  }

  function toggleCam() {
    if (!isActive()) return false;
    tacticalCam = !tacticalCam;
    toast?.(tacticalCam ? '50° 战术高空视角' : '第三人称 · 背视');
    updateHud();
    return true;
  }

  // Local 0ms optimistic trail prediction while moving outside own territory
  function predictLocalStep(x, z, now) {
    if (!isActive() || isRespawning(now)) return;
    const mf = myFaction();
    if (!mf) return;
    const cell = worldToCell(x, z);
    if (!cell.inside) return;
    if (ownerGrid[cell.idx] !== mf && trailGrid[cell.idx] === 0) {
      trailGrid[cell.idx] = mf;
      localTrailCells.add(cell.idx);
      texDirty = true;
      mapDirty = true;
    }
  }

  let lastMapDraw = 0;
  function tick(now, dt, selfPos, peers) {
    if (!isActive()) return false;
    const tSec = now * 0.001;
    boardUniforms.uTime.value = tSec;
    predictLocalStep(selfPos.x, selfPos.z, now);
    syncBoardTexture(dt);
    syncGoldenMeshes(tSec);

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      const p = Math.min(1, b.age / b.duration);
      const r = 0.8 + p * b.maxRadius;
      b.mesh.scale.set(r, r, 1);
      b.mat.opacity = 0.85 * (1 - p);
      if (p >= 1) {
        b.mesh.removeFromParent();
        b.mat.dispose();
        bursts.splice(i, 1);
      }
    }

    updateHud(now);
    if (miniCtx && (mapDirty || now - lastMapDraw >= 90)) {
      lastMapDraw = now;
      mapDirty = false;
      drawBoardCanvas(miniCanvas, miniCtx, ownerGrid, trailGrid, goldenNodes, selfPos, peers);
    }
    return true;
  }

  sumAgain?.addEventListener('click', () => {
    summaryDialog.close();
    send?.({ type: 'game-start' });
  });
  summaryDialog?.addEventListener('click', e => {
    if (e.target === summaryDialog) {
      const b = summaryDialog.getBoundingClientRect();
      if (e.clientY < b.top || e.clientY > b.bottom || e.clientX < b.left || e.clientX > b.right) summaryDialog.close();
    }
  });

  return {
    applyState,
    onBoardUpdate,
    onDelta,
    onGolden,
    onEvent,
    reset,
    tick,
    toggleCam,
    isMode,
    phase,
    isActive,
    isHost,
    isRespawning,
    isTacticalCam,
    myFaction,
    getMeta: () => ({
      mode,
      active: isActive(),
      phase: phase(),
      isHost: isHost(),
      hostId,
      options,
      players: game?.players || {},
      isTeams: !!game?.isTeams,
    }),
  };
}
