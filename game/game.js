// Starlight Salvage — an original arcade game.
// You pilot a salvage drone through a debris field. Collect star shards,
// blast asteroids, survive the waves. No external assets: all art is drawn
// on canvas, all sounds are synthesised with WebAudio.
(function () {
  'use strict';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var overlay = document.getElementById('overlay');
  var scoreEl = document.getElementById('score');
  var comboEl = document.getElementById('combo');
  var livesEl = document.getElementById('lives');
  var waveEl = document.getElementById('wave');

  var W = canvas.width, H = canvas.height;
  var TAU = Math.PI * 2;

  // ---------- audio (synthesised, no files) ----------
  var audioCtx = null;
  function beep(freq, dur, type, vol, slideTo) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, audioCtx.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.12, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch (e) { /* audio is optional */ }
  }
  var sfx = {
    collect: function () { beep(880, 0.12, 'sine', 0.14, 1320); },
    shoot: function () { beep(520, 0.08, 'square', 0.05, 240); },
    boom: function () { beep(140, 0.3, 'sawtooth', 0.16, 40); },
    hit: function () { beep(220, 0.4, 'sawtooth', 0.2, 50); },
    wave: function () { beep(440, 0.15, 'triangle', 0.14, 880); },
    over: function () { beep(330, 0.9, 'triangle', 0.16, 55); }
  };

  // ---------- state ----------
  var state = 'menu'; // menu | playing | paused | over
  var score = 0, lives = 3, wave = 1, combo = 0, comboTimer = 0;
  var shardsCollected = 0, asteroidsDestroyed = 0, shotsFired = 0;
  var time = 0, shake = 0, spawnTimer = 0, shardTimer = 0;
  var keys = {};

  var player = { x: W / 2, y: H - 90, r: 16, vx: 0, vy: 0, invuln: 0, fireCd: 0 };
  var bolts = [], asteroids = [], shards = [], particles = [], popups = [], stars = [];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  for (var i = 0; i < 110; i++) {
    stars.push({ x: Math.random() * W, y: Math.random() * H, z: rand(0.2, 1), s: rand(0.6, 2.2) });
  }

  // ---------- spawning ----------
  function spawnAsteroid() {
    var r = rand(14, 34);
    var speed = rand(60, 120) + wave * 12;
    asteroids.push({
      x: rand(30, W - 30), y: -r - 10, r: r,
      vx: rand(-40, 40), vy: speed, rot: rand(0, TAU), vr: rand(-1.5, 1.5),
      hp: r > 26 ? 2 : 1, jag: makeJag(r)
    });
  }
  function makeJag(r) {
    var pts = [];
    for (var k = 0; k < 9; k++) pts.push(rand(0.75, 1.15));
    return pts;
  }
  function spawnShard(x, y) {
    shards.push({ x: x !== undefined ? x : rand(30, W - 30), y: y !== undefined ? y : -20,
      r: 9, vy: rand(55, 95), phase: rand(0, TAU) });
  }
  function burst(x, y, color, n, speed) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, TAU), s = rand(speed * 0.3, speed);
      particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: rand(0.3, 0.8), max: 0.8, color: color, r: rand(1.5, 4) });
    }
  }
  function popup(x, y, text, color) {
    popups.push({ x: x, y: y, text: text, color: color || '#ffe066', life: 0.9 });
  }

  // ---------- game flow ----------
  function reset() {
    score = 0; lives = 3; wave = 1; combo = 0; comboTimer = 0;
    shardsCollected = 0; asteroidsDestroyed = 0; shotsFired = 0;
    time = 0; shake = 0; spawnTimer = 0; shardTimer = 0;
    bolts = []; asteroids = []; shards = []; particles = []; popups = [];
    player.x = W / 2; player.y = H - 90; player.vx = 0; player.vy = 0; player.invuln = 2; player.fireCd = 0;
    for (var i = 0; i < 4; i++) spawnShard(rand(60, W - 60), rand(60, 300));
    updateHud();
  }
  function startGame() {
    reset();
    state = 'playing';
    overlay.classList.add('hidden');
  }
  function gameOver() {
    state = 'over';
    sfx.over();
    overlay.innerHTML =
      '<h1>GAME OVER</h1>' +
      '<p class="big">Final score: <b>' + score + '</b></p>' +
      '<p>Wave reached: ' + wave + ' &nbsp;·&nbsp; Shards collected: ' + shardsCollected +
      ' &nbsp;·&nbsp; Asteroids blasted: ' + asteroidsDestroyed + '</p>' +
      '<p>Your drone ran out of hull. The starfield keeps the shards — fly again?</p>' +
      '<button id="againBtn">FLY AGAIN</button>' +
      '<p>Press R to restart</p>';
    overlay.classList.remove('hidden');
    document.getElementById('againBtn').addEventListener('click', startGame);
  }
  function showMenu() {
    state = 'menu';
    overlay.innerHTML =
      '<h1>STARLIGHT SALVAGE</h1>' +
      '<h2>An original arcade game</h2>' +
      '<p>Your salvage drone is the only ship left in the debris field. ' +
      'Scoop up the glowing star shards, blast the asteroids out of your way, ' +
      'and survive as the waves get faster and thicker.</p>' +
      '<p>Shards are worth 10 points — chain them without a hit to build a combo multiplier. ' +
      'Blasting an asteroid is worth 5. You have 3 hulls. Good hunting.</p>' +
      '<button id="startBtn">START FLYING</button>' +
      '<p>Arrows / WASD to fly · SPACE to fire · P to pause</p>';
    overlay.classList.remove('hidden');
    document.getElementById('startBtn').addEventListener('click', startGame);
  }
  function nextWave() {
    wave++;
    sfx.wave();
    popup(W / 2, H / 2 - 40, 'WAVE ' + wave, '#7db4ff');
    updateHud();
  }

  function updateHud() {
    scoreEl.textContent = score;
    livesEl.textContent = '♥ '.repeat(lives) + '♡ '.repeat(Math.max(0, 3 - lives));
    waveEl.textContent = wave;
    comboEl.textContent = combo > 1 ? 'x' + combo + ' COMBO' : '';
  }

  // ---------- update ----------
  function update(dt) {
    time += dt;
    if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) { combo = 0; updateHud(); } }
    if (player.invuln > 0) player.invuln -= dt;
    if (player.fireCd > 0) player.fireCd -= dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 30);

    // player movement
    var ax = 0, ay = 0;
    if (keys.ArrowLeft || keys.KeyA) ax -= 1;
    if (keys.ArrowRight || keys.KeyD) ax += 1;
    if (keys.ArrowUp || keys.KeyW) ay -= 1;
    if (keys.ArrowDown || keys.KeyS) ay += 1;
    var len = Math.hypot(ax, ay) || 1;
    player.vx += (ax / len) * 2400 * dt;
    player.vy += (ay / len) * 2400 * dt;
    player.vx *= Math.pow(0.0015, dt); player.vy *= Math.pow(0.0015, dt);
    player.x = clamp(player.x + player.vx * dt, 24, W - 24);
    player.y = clamp(player.y + player.vy * dt, 24, H - 24);

    if ((keys.Space) && player.fireCd <= 0) {
      player.fireCd = 0.22;
      shotsFired++;
      bolts.push({ x: player.x, y: player.y - 20, vy: -520, r: 4 });
      sfx.shoot();
    }

    // spawning: asteroids get denser each wave, shards keep coming
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnAsteroid();
      spawnTimer = Math.max(0.28, 0.95 - wave * 0.07) * rand(0.7, 1.3);
    }
    shardTimer -= dt;
    if (shardTimer <= 0) { spawnShard(); shardTimer = rand(0.5, 1.1); }

    // wave up every 25 shards
    if (shardsCollected > 0 && shardsCollected % 25 === 0 && shardsCollected !== update._lastWaveAt) {
      update._lastWaveAt = shardsCollected;
      nextWave();
    }

    // bolts
    for (var i = bolts.length - 1; i >= 0; i--) {
      var b = bolts[i];
      b.y += b.vy * dt;
      if (b.y < -10) bolts.splice(i, 1);
    }
    // asteroids
    for (var j = asteroids.length - 1; j >= 0; j--) {
      var a = asteroids[j];
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
      if (a.x < -50 || a.x > W + 50) a.vx *= -1;
      if (a.y > H + 50) asteroids.splice(j, 1);
    }
    // shards drift down, gentle sway
    for (var k = shards.length - 1; k >= 0; k--) {
      var s = shards[k];
      s.phase += dt * 3; s.y += s.vy * dt; s.x += Math.sin(s.phase) * 18 * dt;
      if (s.y > H + 20) shards.splice(k, 1);
    }
    // particles & popups
    for (var p = particles.length - 1; p >= 0; p--) {
      var pt = particles[p];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 60 * dt; pt.life -= dt;
      if (pt.life <= 0) particles.splice(p, 1);
    }
    for (var q = popups.length - 1; q >= 0; q--) {
      popups[q].y -= 34 * dt; popups[q].life -= dt;
      if (popups[q].life <= 0) popups.splice(q, 1);
    }

    collide();
  }

  function collide() {
    // bolts vs asteroids
    for (var i = bolts.length - 1; i >= 0; i--) {
      for (var j = asteroids.length - 1; j >= 0; j--) {
        var b = bolts[i], a = asteroids[j];
        if (!b || !a) continue;
        var dx = b.x - a.x, dy = b.y - a.y;
        if (dx * dx + dy * dy < (a.r + b.r) * (a.r + b.r)) {
          bolts.splice(i, 1);
          a.hp--;
          burst(b.x, b.y, '#ffb347', 8, 160);
          if (a.hp <= 0) {
            asteroids.splice(j, 1);
            asteroidsDestroyed++;
            score += 5; updateHud();
            burst(a.x, a.y, '#c9a2ff', 22, 260);
            popup(a.x, a.y, '+5', '#c9a2ff');
            sfx.boom();
            if (Math.random() < 0.4) spawnShard(a.x, a.y);
          }
          break;
        }
      }
    }
    // player vs shards
    for (var k = shards.length - 1; k >= 0; k--) {
      var s = shards[k];
      var ddx = s.x - player.x, ddy = s.y - player.y;
      if (ddx * ddx + ddy * ddy < (s.r + player.r) * (s.r + player.r)) {
        shards.splice(k, 1);
        combo++; comboTimer = 4;
        var gain = 10 * Math.min(combo, 5);
        score += gain; shardsCollected++;
        burst(s.x, s.y, '#ffe066', 12, 180);
        popup(s.x, s.y, '+' + gain, '#ffe066');
        sfx.collect();
        updateHud();
      }
    }
    // player vs asteroids
    if (player.invuln <= 0) {
      for (var m = asteroids.length - 1; m >= 0; m--) {
        var as = asteroids[m];
        var ex = as.x - player.x, ey = as.y - player.y;
        if (ex * ex + ey * ey < (as.r + player.r - 6) * (as.r + player.r - 6)) {
          asteroids.splice(m, 1);
          lives--; combo = 0; comboTimer = 0;
          player.invuln = 2; shake = 14;
          burst(player.x, player.y, '#ff5d7a', 26, 300);
          sfx.hit();
          updateHud();
          if (lives <= 0) { gameOver(); }
          break;
        }
      }
    }
  }

  // ---------- draw ----------
  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate(rand(-shake, shake), rand(-shake, shake));

    // background: deep-space gradient + parallax stars
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a0e28'); g.addColorStop(0.6, '#070a1c'); g.addColorStop(1, '#12082a');
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      st.y += st.z * 14 * 0.016;
      if (st.y > H) { st.y = 0; st.x = Math.random() * W; }
      ctx.globalAlpha = 0.35 + st.z * 0.6;
      ctx.fillStyle = '#dfe6ff';
      ctx.fillRect(st.x, st.y, st.s, st.s);
    }
    ctx.globalAlpha = 1;

    // shards (pulsing 4-point stars)
    for (var k = 0; k < shards.length; k++) {
      var s = shards[k], pulse = 1 + Math.sin(s.phase * 2) * 0.25;
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.phase * 0.5); ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffe066';
      ctx.shadowColor = '#ffe066'; ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, -11); ctx.quadraticCurveTo(3, -3, 11, 0); ctx.quadraticCurveTo(3, 3, 0, 11);
      ctx.quadraticCurveTo(-3, 3, -11, 0); ctx.quadraticCurveTo(-3, -3, 0, -11);
      ctx.fill(); ctx.restore();
    }

    // asteroids (jagged rocks)
    for (var j = 0; j < asteroids.length; j++) {
      var a = asteroids[j];
      ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot);
      ctx.fillStyle = a.hp > 1 ? '#8a6f5c' : '#6b5a52';
      ctx.strokeStyle = '#a98f7d'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (var v = 0; v < a.jag.length; v++) {
        var ang = (v / a.jag.length) * TAU;
        var rr = a.r * a.jag[v];
        if (v === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.arc(-a.r * 0.3, -a.r * 0.2, a.r * 0.25, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // bolts
    ctx.fillStyle = '#7df9c8'; ctx.shadowColor = '#7df9c8'; ctx.shadowBlur = 10;
    for (var i = 0; i < bolts.length; i++) {
      ctx.fillRect(bolts[i].x - 2, bolts[i].y - 10, 4, 16);
    }
    ctx.shadowBlur = 0;

    // player drone (blinking while invulnerable)
    if (state === 'playing' || state === 'paused') {
      if (!(player.invuln > 0 && Math.floor(time * 10) % 2 === 0)) {
        ctx.save(); ctx.translate(player.x, player.y);
        ctx.shadowColor = '#7db4ff'; ctx.shadowBlur = 18;
        ctx.fillStyle = '#dfe9ff';
        ctx.beginPath();
        ctx.moveTo(0, -20); ctx.lineTo(14, 12); ctx.lineTo(5, 8); ctx.lineTo(0, 14); ctx.lineTo(-5, 8); ctx.lineTo(-14, 12);
        ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffe066';
        ctx.beginPath(); ctx.arc(0, -4, 4.5, 0, TAU); ctx.fill();
        // engine flame
        ctx.fillStyle = '#ff9d4d';
        ctx.beginPath();
        ctx.moveTo(-6, 14); ctx.lineTo(0, 14 + rand(8, 18)); ctx.lineTo(6, 14);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }

    // particles
    for (var p = 0; p < particles.length; p++) {
      var pt = particles[p];
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // popups
    ctx.font = 'bold 16px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
    for (var q = 0; q < popups.length; q++) {
      var pu = popups[q];
      ctx.globalAlpha = Math.max(0, pu.life);
      ctx.fillStyle = pu.color;
      ctx.fillText(pu.text, pu.x, pu.y);
    }
    ctx.globalAlpha = 1;

    if (state === 'paused') {
      ctx.fillStyle = 'rgba(5,6,20,.6)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 40px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, H / 2);
      ctx.font = '18px "Segoe UI", sans-serif';
      ctx.fillText('Press P to resume', W / 2, H / 2 + 36);
    }
    ctx.restore();
  }

  // ---------- main loop ----------
  var last = 0;
  function frame(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    if (state === 'playing') update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // ---------- input ----------
  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyP' && (state === 'playing' || state === 'paused')) {
      state = state === 'playing' ? 'paused' : 'playing';
    }
    if (e.code === 'KeyR' && (state === 'over' || state === 'paused')) startGame();
    if (e.code === 'Enter' && state === 'menu') startGame();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  overlay.addEventListener('click', function (e) {
    if (e.target === overlay && state === 'menu') startGame();
  });

  // touch / mouse: drag to fly, tap to fire
  var dragging = false;
  function pointerPos(e) {
    var r = canvas.getBoundingClientRect();
    var cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    var cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
    return { x: cx * (W / r.width), y: cy * (H / r.height) };
  }
  canvas.addEventListener('pointerdown', function (e) { dragging = true; moveTo(e); });
  canvas.addEventListener('pointermove', function (e) { if (dragging) moveTo(e); });
  window.addEventListener('pointerup', function () { dragging = false; });
  function moveTo(e) {
    var p = pointerPos(e);
    player.x = clamp(p.x, 24, W - 24); player.y = clamp(p.y, 24, H - 24);
  }

  showMenu();
  updateHud();
  requestAnimationFrame(frame);
})();
