import { createClient } from '@supabase/supabase-js';
import './style.css';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const app = document.querySelector('#app');

let currentUser = null;
let currentProfile = null;
let isPlaying = false;
let bonusReady = false;

let audioContext = null;
let musicEnabled = true;
let musicTimer = null;
let musicStep = 0;
let musicNodes = new Set();

let lastJarCoinCount = 0;
let lastOverflowCount = 0;
let fakeHammerRunning = false;
let fakeHammerToken = 0;

const games = [
  { name: 'Ruleta', icon: '🎡', description: 'Prueba tu suerte' },
  { name: 'Blackjack', icon: '🃏', description: 'Juega tus cartas' },
  { name: 'Tragamonedas', icon: '🎰', description: 'Consigue combinaciones' },
  { name: 'Dados', icon: '🎲', description: 'Lanza los dados' },
  { name: 'Baccarat', icon: '♠️', description: 'Un clásico del casino' },
  { name: 'Poker', icon: '♦️', description: 'Demuestra tu estrategia' },
  { name: 'Crash', icon: '🚀', description: 'Multiplica tu apuesta' },
  { name: 'Plinko', icon: '🔴', description: 'Deja caer la ficha' },
  { name: 'Mines', icon: '💣', description: 'Encuentra los premios' },
  { name: 'Keno', icon: '🎯', description: 'Elige tus números' }
];

const slotSymbols = [
  '🍒', '🍋', '🍇', '🔔', '💎', '7️⃣', '🪙', '🏆'
];

function phoneToEmail(phone) {
  const digits = phone.replace(/\D/g, '');
  return `phone-${digits}@aurora.invalid`;
}

function formatCredits(value) {
  return Number(value || 0).toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function showMessage(message, type = 'error') {
  const box = document.querySelector('#auth-message');
  if (!box) return;

  box.textContent = message;
  box.className = `message ${type}`;
}

function getAudioContext() {
  const AudioContextClass =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioContextClass) return null;

  audioContext ||= new AudioContextClass();

  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }

  return audioContext;
}

function playSound(type = 'spin') {
  try {
    const context = getAudioContext();
    if (!context) return;

    const sounds = {
      spin: [180, 230, 290, 350, 420],
      stop: [420, 300],
      win: [523, 659, 784, 1046, 1318],
      lose: [300, 240],
      bonus: [330, 440, 660, 880, 1100, 1320],
      hammer: [180, 120, 75, 55],
      coin: [880, 1174, 1480],
      nearMiss: [440, 330, 220],
      payout: [660, 880, 1046, 1320, 1568]
    };

    const notes = sounds[type] || sounds.spin;

    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();

      const start = context.currentTime + index * 0.105;
      const duration = type === 'hammer' ? 0.16 : 0.19;

      oscillator.type =
        type === 'spin' || type === 'hammer'
          ? 'sawtooth'
          : 'sine';

      oscillator.frequency.setValueAtTime(frequency, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(
        type === 'coin' ? 0.045 : 0.065,
        start + 0.02
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        start + duration
      );

      oscillator.connect(gain);
      gain.connect(context.destination);

      oscillator.start(start);
      oscillator.stop(start + duration);
    });
  } catch (error) {
    console.warn('No se pudo reproducir el sonido:', error);
  }
}

/* MÚSICA ORIGINAL DE CASINO */

function playMusicNote(frequency, duration = 0.24, volume = 0.012) {
  if (!audioContext || !musicEnabled) return;

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(
    frequency,
    audioContext.currentTime
  );

  gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
  gain.gain.linearRampToValueAtTime(
    volume,
    audioContext.currentTime + 0.035
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    audioContext.currentTime + duration
  );

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  musicNodes.add(oscillator);

  oscillator.onended = () => {
    musicNodes.delete(oscillator);
  };

  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

function musicTick() {
  if (!musicEnabled || !document.querySelector('#slots-modal')) {
    stopCasinoMusic();
    return;
  }

  const melody = [
    784, 988, 1174, 988,
    880, 1046, 1318, 1046,
    784, 988, 1174, 1568,
    1318, 1174, 988, 880
  ];

  const bass = [
    196, 196, 220, 220,
    174, 174, 220, 220
  ];

  const note = melody[musicStep % melody.length];

  playMusicNote(note, 0.25, 0.013);

  if (musicStep % 2 === 0) {
    playMusicNote(
      bass[Math.floor(musicStep / 2) % bass.length],
      0.34,
      0.008
    );
  }

  musicStep++;

  musicTimer = setTimeout(musicTick, 260);
}

function startCasinoMusic() {
  if (!musicEnabled || musicTimer) return;

  try {
    if (!getAudioContext()) return;
    musicTick();
  } catch (error) {
    console.warn('No se pudo iniciar la música:', error);
  }
}

function stopCasinoMusic() {
  if (musicTimer) {
    clearTimeout(musicTimer);
    musicTimer = null;
  }

  musicNodes.forEach(node => {
    try {
      node.stop();
    } catch {}
  });

  musicNodes.clear();
}

function updateMusicButton() {
  const button = document.querySelector('#music-toggle');
  if (!button) return;

  button.textContent = musicEnabled
    ? '♫ MÚSICA ACTIVADA'
    : '♫ MÚSICA DESACTIVADA';

  button.classList.toggle('music-off', !musicEnabled);
}

/* AUTENTICACIÓN */

function renderAuth() {
  stopCasinoMusic();
  document.body.classList.remove('game-open');

  app.innerHTML = `
    <main class="auth-container">
      <section class="auth-card">
        <div class="logo">✦</div>
        <h1>AURORA <span>CASINO</span></h1>
        <p class="subtitle">Tu experiencia de entretenimiento</p>

        <div class="auth-tabs">
          <button id="login-tab" class="tab active">
            Iniciar sesión
          </button>
          <button id="register-tab" class="tab">
            Crear cuenta
          </button>
        </div>

        <form id="auth-form">
          <label>Teléfono</label>
          <input id="phone" type="tel"
            placeholder="Tu número de teléfono"
            autocomplete="tel" required />

          <label>Contraseña</label>
          <input id="password" type="password"
            placeholder="Tu contraseña" required />

          <div id="confirm-container" hidden>
            <label>Confirmar contraseña</label>
            <input id="confirm-password" type="password"
              placeholder="Repite tu contraseña" />
          </div>

          <div id="auth-message" class="message"></div>

          <button id="submit-auth" class="primary-button" type="submit">
            Iniciar sesión
          </button>
        </form>

        <p class="small-note">
          Aurora Casino utiliza créditos virtuales de entretenimiento.
        </p>
      </section>
    </main>
  `;

  let mode = 'login';

  const loginTab = document.querySelector('#login-tab');
  const registerTab = document.querySelector('#register-tab');
  const form = document.querySelector('#auth-form');
  const confirmContainer = document.querySelector('#confirm-container');
  const submitButton = document.querySelector('#submit-auth');

  function changeMode(newMode) {
    mode = newMode;

    loginTab.classList.toggle('active', mode === 'login');
    registerTab.classList.toggle('active', mode === 'register');

    confirmContainer.hidden = mode !== 'register';

    submitButton.textContent =
      mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta';

    showMessage('');
  }

  loginTab.addEventListener('click', () => changeMode('login'));
  registerTab.addEventListener('click', () => changeMode('register'));

  form.addEventListener('submit', async event => {
    event.preventDefault();

    const phone = document.querySelector('#phone').value.trim();
    const password = document.querySelector('#password').value;

    const confirmPassword =
      document.querySelector('#confirm-password')?.value || '';

    const digits = phone.replace(/\D/g, '');

    if (digits.length < 10 || digits.length > 13) {
      showMessage('Escribe un número de teléfono válido.');
      return;
    }

    if (password.length < 6) {
      showMessage('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (mode === 'register' && password !== confirmPassword) {
      showMessage('Las contraseñas no coinciden.');
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Procesando...';

    try {
      const email = phoneToEmail(phone);

      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { phone: digits }
          }
        });

        if (error) throw error;

        if (data.session) {
          currentUser = data.user;
          await renderDashboard();
        } else {
          changeMode('login');
          showMessage(
            'Cuenta creada. Ahora inicia sesión.',
            'success'
          );
        }
      } else {
        const { data, error } =
          await supabase.auth.signInWithPassword({
            email,
            password
          });

        if (error) throw error;

        currentUser = data.user;
        await renderDashboard();
      }
    } catch (error) {
      showMessage(error.message || 'Ocurrió un error.');
    } finally {
      const button = document.querySelector('#submit-auth');

      if (button) {
        button.disabled = false;
        button.textContent =
          mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta';
      }
    }
  });
}

/* PANEL PRINCIPAL */

async function renderDashboard() {
  if (!currentUser) return;

  stopCasinoMusic();
  document.body.classList.remove('game-open');

  app.innerHTML = `
    <div class="casino-container">
      <header class="casino-header">
        <div>
          <h1>AURORA <span>CASINO</span></h1>
          <p>Bienvenido a tu casino virtual</p>
        </div>

        <button id="logout-button" class="logout-button">
          Cerrar sesión
        </button>
      </header>

      <section class="balance-card">
        <p>MI SALDO VIRTUAL</p>
        <h2 id="balance-value">Cargando...</h2>
        <div id="user-number">Cargando usuario...</div>
      </section>

      <section class="games-section">
        <h2>🎮 Juegos disponibles</h2>
        <p class="section-description">Elige tu juego favorito</p>

        <div class="games-grid">
          ${games.map(game => `
            <article class="game-card">
              <div class="game-icon">${game.icon}</div>
              <h3>${game.name}</h3>
              <p>${game.description}</p>

              <button class="game-button"
                data-game="${game.name}"
                ${game.name === 'Tragamonedas' ? '' : 'disabled'}>
                ${game.name === 'Tragamonedas'
                  ? 'JUGAR AHORA'
                  : 'PRÓXIMAMENTE'}
              </button>
            </article>
          `).join('')}
        </div>
      </section>
    </div>
  `;

  document.querySelector('#logout-button')
    .addEventListener('click', async () => {
      stopCasinoMusic();

      await supabase.auth.signOut();

      currentUser = null;
      currentProfile = null;
      bonusReady = false;

      renderAuth();
    });

  document.querySelectorAll('.game-button').forEach(button => {
    button.addEventListener('click', () => {
      if (button.dataset.game === 'Tragamonedas') {
        renderSlots();
      }
    });
  });

  await loadProfile();
}

async function loadProfile() {
  if (!currentUser) return;

  const balanceElement = document.querySelector('#balance-value');
  const numberElement = document.querySelector('#user-number');

  const { data, error } = await supabase
    .from('profiles')
    .select('user_number, balance, status')
    .eq('user_id', currentUser.id)
    .maybeSingle();

  if (error) {
    balanceElement.textContent = 'No disponible';
    numberElement.textContent = error.message;
    return;
  }

  if (!data) {
    balanceElement.textContent = 'No disponible';
    numberElement.textContent = 'No se encontró tu perfil.';
    return;
  }

  if (data.status !== 'active') {
    await supabase.auth.signOut();

    currentUser = null;
    renderAuth();
    return;
  }

  currentProfile = data;

  balanceElement.textContent =
    `${formatCredits(data.balance)} créditos`;

  numberElement.textContent =
    `Usuario: ${data.user_number}`;
}

function updateBalances(balance) {
  if (currentProfile) {
    currentProfile.balance = Number(balance);
  }

  const dashboardBalance = document.querySelector('#balance-value');
  const slotBalance = document.querySelector('#slot-balance');

  if (dashboardBalance) {
    dashboardBalance.textContent =
      `${formatCredits(balance)} créditos`;
  }

  if (slotBalance) {
    slotBalance.textContent = formatCredits(balance);
  }
}

/* MODO NORMAL Y MODO BONO */

function setBonusMode(enabled) {
  const machine = document.querySelector('.slots-machine');
  const windowElement = document.querySelector('#slot-window');
  const button = document.querySelector('#spin-button');

  if (!machine || !windowElement || !button) return;

  bonusReady = Boolean(enabled);

  machine.classList.toggle('bonus-mode', bonusReady);
  windowElement.classList.toggle('bonus-mode', bonusReady);

  const count = bonusReady ? 6 : 3;

  windowElement.innerHTML = Array.from(
    { length: count },
    (_, index) => `
      <div class="slot-reel" id="reel-${index + 1}">
        ${bonusReady ? '❔' : slotSymbols[index]}
      </div>
    `
  ).join('');

  button.innerHTML = bonusReady
    ? '<span>🎁</span> ACTIVAR BONO'
    : '<span>🎰</span> GIRAR';

  const betControls = document.querySelector('.slot-controls');

  if (betControls) {
    betControls.classList.toggle('bonus-controls', bonusReady);
  }

  const betInput = document.querySelector('#slot-bet');

  if (betInput) {
    betInput.disabled = bonusReady;
  }

  document.querySelectorAll('.bet-control button')
    .forEach(control => {
      control.disabled = bonusReady;
    });

  const rules = document.querySelector('.slot-rules');

  if (rules) {
    rules.innerHTML = bonusReady
      ? '<div>✨ RONDA ESPECIAL · SEIS CARRETES</div>' +
        '<div>🎁 Tu bono no requiere una apuesta adicional</div>'
      : '<div>💎 Tres iguales: premio especial</div>' +
        '<div>🪙 BONO y 🏆 llenan el recipiente</div>';
  }

  const title = document.querySelector('#machine-mode-title');

  if (title) {
    title.textContent = bonusReady
      ? '✨ MODO BONO ESPECIAL ✨'
      : '✨ TRIPLE JACKPOT ✨';
  }
}

/* CONSTRUCCIÓN DE LA MÁQUINA */

function renderSlots() {
  if (document.querySelector('#slots-modal')) return;

  document.body.classList.add('game-open');

  bonusReady = false;
  lastJarCoinCount = 0;
  lastOverflowCount = 0;
  fakeHammerRunning = false;

  document.body.insertAdjacentHTML('beforeend', `
    <div id="slots-modal" class="slots-modal">
      <div class="slots-backdrop"></div>

      <section class="slots-machine">

        <div class="machine-led-frame" aria-hidden="true">
          ${Array.from(
            { length: 36 },
            () => '<i></i>'
          ).join('')}
        </div>

        <button id="close-slots"
          class="close-game"
          aria-label="Cerrar">✕</button>

        <div class="machine-lights">
          ${Array.from(
            { length: 16 },
            () => '<span>✦</span>'
          ).join('')}
        </div>

        <div class="slots-heading">
          <div class="slots-crown">👑</div>
          <h2>AURORA <span>SLOTS</span></h2>
          <p>¡LA SUERTE ESTÁ DE TU LADO!</p>

          <button id="music-toggle" class="music-toggle">
            ♫ MÚSICA ACTIVADA
          </button>
        </div>

        <div class="jackpot-display" id="machine-mode-title">
          ✨ TRIPLE JACKPOT ✨
        </div>

        <div class="bonus-area">
          <p class="bonus-title">
            ✨ RECIPIENTE MISTERIOSO ✨
          </p>

          <div class="hammer-scene">
            <div class="hammer-glow"></div>

            <div class="jar-hammer" id="jar-hammer">
              <span class="hammer-head"></span>
              <span class="hammer-handle"></span>
            </div>
          </div>

          <div id="bonus-jar" class="bonus-jar">
            <div class="jar-mouth"></div>
            <div class="jar-neck"></div>

            <div class="jar-glass">
              <div class="jar-reflection"></div>
              <div id="jar-fill" class="jar-fill"></div>
              <div id="jar-coins" class="jar-coins"></div>
              <div class="jar-shine"></div>
              <div class="jar-crack"></div>

              <div class="jar-glass-shard shard-one"></div>
              <div class="jar-glass-shard shard-two"></div>
              <div class="jar-glass-shard shard-three"></div>
              <div class="jar-glass-shard shard-four"></div>
              <div class="jar-glass-shard shard-five"></div>
            </div>

            <div id="jar-overflow" class="jar-overflow"></div>
            <div class="jar-base"></div>
          </div>

          <p id="jar-message" class="jar-message">
            Las monedas especiales llenan el recipiente...
          </p>

          <div id="coin-burst" class="coin-burst"></div>
        </div>

        <div class="slot-window" id="slot-window">
          <div class="slot-reel" id="reel-1">🍒</div>
          <div class="slot-reel" id="reel-2">💎</div>
          <div class="slot-reel" id="reel-3">7️⃣</div>
        </div>

        <div class="slot-result" id="slot-message">
          ¡PREPÁRATE PARA JUGAR!
        </div>

        <div class="slot-rules">
          <div>💎 Tres iguales: premio especial</div>
          <div>🪙 BONO y 🏆 llenan el recipiente</div>
        </div>

        <div class="slot-controls">
          <div class="controls-topline">
            <div class="bet-box">
              <label for="slot-bet">APUESTA</label>

              <div class="bet-control">
                <button id="bet-minus"
                  type="button"
                  aria-label="Bajar apuesta">−</button>

                <input id="slot-bet"
                  type="number"
                  min="0.80"
                  max="1000"
                  step="0.20"
                  value="0.80" />

                <button id="bet-plus"
                  type="button"
                  aria-label="Subir apuesta">+</button>
              </div>
            </div>

            <div class="slot-balance-mini">
              <span>💰 SALDO</span>
              <strong id="slot-balance">
                ${formatCredits(currentProfile?.balance)}
              </strong>
            </div>
          </div>

          <button id="spin-button" class="spin-button">
            <span>🎰</span> GIRAR
          </button>
        </div>

        <section class="recent-history">
          <h3>📜 Últimas partidas</h3>
          <div id="history-list">Cargando historial...</div>
        </section>

        <button id="fullscreen-button" class="fullscreen-button">
          ⛶ Pantalla completa
        </button>

        <div class="machine-footer">
          AURORA CASINO · JUEGO DE ENTRETENIMIENTO
        </div>
      </section>
    </div>
  `);

  const closeModal = () => {
    stopCasinoMusic();
    cancelFakeHammer();

    document.querySelector('#slots-modal')?.remove();
    document.body.classList.remove('game-open');

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  document.querySelector('#close-slots')
    .addEventListener('click', closeModal);

  document.querySelector('.slots-backdrop')
    .addEventListener('click', closeModal);

  document.querySelector('#music-toggle')
    .addEventListener('click', () => {
      musicEnabled = !musicEnabled;

      if (musicEnabled) {
        startCasinoMusic();
      } else {
        stopCasinoMusic();
      }

      updateMusicButton();
    });

  document.querySelector('#bet-minus').addEventListener('click', () => {
    const input = document.querySelector('#slot-bet');
    const value = Math.round(Number(input.value || 0.8) * 100);

    input.value = (
      Math.max(80, value - 20) / 100
    ).toFixed(2);
  });

  document.querySelector('#bet-plus').addEventListener('click', () => {
    const input = document.querySelector('#slot-bet');
    const value = Math.round(Number(input.value || 0.8) * 100);

    input.value = (
      Math.min(100000, value + 20) / 100
    ).toFixed(2);
  });

  document.querySelector('#spin-button')
    .addEventListener('click', handleSpin);

  document.querySelector('#fullscreen-button')
    .addEventListener('click', async () => {
      const machine = document.querySelector('.slots-machine');

      try {
        if (!document.fullscreenElement) {
          await machine.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch {
        document.querySelector('#slot-message').textContent =
          'No se pudo activar pantalla completa en este navegador.';
      }
    });

  updateMusicButton();
  loadBonusState();
  loadRecentHistory();
}

/* MONEDAS DEL RECIPIENTE */

function createFallingCoin(index, total) {
  const coin = document.createElement('span');

  coin.className = 'jar-coin';
  coin.textContent = '$';

  const column = index % 5;
  const row = Math.floor(index / 5);

  const left =
    8 + column * 18 + (Math.random() * 9 - 4.5);

  const bottom =
    5 + row * 13 + Math.random() * 4;

  coin.style.left = `${left}%`;

  coin.style.setProperty(
    '--coin-bottom',
    `${bottom}%`
  );

  coin.style.setProperty(
    '--fall-delay',
    `${Math.random() * 0.28}s`
  );

  coin.style.setProperty(
    '--coin-tilt',
    `${Math.random() * 80 - 40}deg`
  );

  coin.style.setProperty(
    '--coin-duration',
    `${0.75 + Math.random() * 0.45}s`
  );

  coin.style.setProperty(
    '--coin-spin',
    `${540 + Math.random() * 720}deg`
  );

  return coin;
}

function createOverflowCoin(index) {
  const coin = document.createElement('span');

  coin.className = 'overflow-coin';
  coin.textContent = '$';

  const side = index % 2 === 0 ? -1 : 1;

  coin.style.setProperty(
    '--spill-x',
    `${side * (25 + Math.random() * 42)}px`
  );

  coin.style.setProperty(
    '--spill-y',
    `${-12 - Math.random() * 32}px`
  );

  coin.style.setProperty(
    '--spill-rotate',
    `${Math.random() * 360}deg`
  );

  coin.style.setProperty(
    '--spill-delay',
    `${Math.random() * 0.3}s`
  );

  coin.style.left = `${20 + Math.random() * 60}%`;

  return coin;
}

function renderJar(coins, ready) {
  const jarCoins = document.querySelector('#jar-coins');
  const jarFill = document.querySelector('#jar-fill');
  const jar = document.querySelector('#bonus-jar');
  const overflow = document.querySelector('#jar-overflow');

  if (!jarCoins || !jarFill || !jar || !overflow) return;

  const amount = Math.max(
    0,
    Math.min(24, Number(coins || 0))
  );

  if (amount < lastJarCoinCount) {
    jarCoins.innerHTML = '';
    lastJarCoinCount = 0;
  }

  for (let i = lastJarCoinCount; i < amount; i++) {
    const coin = createFallingCoin(i, amount);
    jarCoins.appendChild(coin);
  }

  const addedCoins = amount > lastJarCoinCount;

  lastJarCoinCount = amount;

  const overflowAmount = Math.max(0, amount - 16);

  if (overflowAmount < lastOverflowCount) {
    overflow.innerHTML = '';
    lastOverflowCount = 0;
  }

  for (let i = lastOverflowCount; i < overflowAmount; i++) {
    overflow.appendChild(createOverflowCoin(i));
  }

  lastOverflowCount = overflowAmount;

  jarFill.style.height =
    `${Math.min(88, amount / 24 * 88)}%`;

  jar.classList.toggle('jar-ready', Boolean(ready));

  const jarMessage = document.querySelector('#jar-message');

  if (jarMessage) {
    jarMessage.textContent = ready
      ? '¡El recipiente está lleno! El bono está listo.'
      : '¡Las monedas están cayendo! Sigue reuniéndolas.';
  }

  if (addedCoins) {
    playSound('coin');
    jar.classList.remove('jar-coin-impact');
    void jar.offsetWidth;
    jar.classList.add('jar-coin-impact');
  }

  if (
    addedCoins &&
    !ready &&
    amount > 1 &&
    Math.random() < 0.28
  ) {
    fakeHammerStrike();
  }
}

/* MARTILLAZO FALSO */

function cancelFakeHammer() {
  fakeHammerToken++;

  fakeHammerRunning = false;

  const hammer = document.querySelector('#jar-hammer');
  const jar = document.querySelector('#bonus-jar');

  hammer?.classList.remove(
    'hammer-windup',
    'hammer-fake-stop',
    'hammer-strike'
  );

  jar?.classList.remove(
    'jar-cracking',
    'jar-near-miss',
    'jar-fake-save'
  );
}

async function fakeHammerStrike() {
  if (fakeHammerRunning || bonusReady) return;

  const hammer = document.querySelector('#jar-hammer');
  const jar = document.querySelector('#bonus-jar');

  if (!hammer || !jar) return;

  fakeHammerRunning = true;

  const token = ++fakeHammerToken;

  try {
    hammer.classList.add('hammer-windup');

    await wait(500);

    if (token !== fakeHammerToken || bonusReady) return;

    hammer.classList.remove('hammer-windup');
    hammer.classList.add('hammer-fake-stop');

    jar.classList.add('jar-near-miss');

    playSound('nearMiss');

    await wait(650);

    if (token !== fakeHammerToken || bonusReady) return;

    hammer.classList.remove('hammer-fake-stop');

    jar.classList.remove('jar-near-miss');
    jar.classList.add('jar-fake-save');

    await wait(400);

    jar.classList.remove('jar-fake-save');

  } finally {
    if (token === fakeHammerToken) {
      hammer.classList.remove(
        'hammer-windup',
        'hammer-fake-stop',
        'hammer-strike'
      );

      jar.classList.remove(
        'jar-cracking',
        'jar-near-miss',
        'jar-fake-save'
      );

      fakeHammerRunning = false;
    }
  }
}

/* CONSULTAR ESTADO DEL BONO */

async function loadBonusState() {
  const { data, error } = await supabase.rpc(
    'get_slot_bonus_visual_state'
  );

  if (error) {
    console.error('Error al consultar el bono:', error);
    return;
  }

  const state = Array.isArray(data) ? data[0] : data;

  if (state) {
    renderJar(state.coins, state.is_ready);

    if (state.is_ready) {
      setBonusMode(true);

      const message = document.querySelector('#slot-message');

      if (message) {
        message.textContent =
          '🎁 ¡Tienes un bono pendiente! Actívalo en la máquina.';
      }
    }
  }
}

/* HISTORIAL */

async function loadRecentHistory() {
  const historyList = document.querySelector('#history-list');

  if (!historyList || !currentUser) return;

  const { data, error } = await supabase
    .from('game_history')
    .select('game, bet, payout, created_at, result')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false })
    .limit(6);

  if (error) {
    historyList.textContent =
      'No se pudo cargar el historial.';
    return;
  }

  if (!data?.length) {
    historyList.textContent =
      'Todavía no tienes partidas.';
    return;
  }

  historyList.innerHTML = data.map(item => {
    const date = new Date(item.created_at).toLocaleString(
      'es-MX',
      {
        dateStyle: 'short',
        timeStyle: 'short'
      }
    );

    return `
      <div class="history-item">
        <div>
          <strong>${item.game}</strong>
          <small>${date}</small>
        </div>

        <div class="history-values">
          <span>Apuesta: ${formatCredits(item.bet)}</span>

          <strong class="${
            Number(item.payout) > 0 ? 'history-win' : ''
          }">
            ${
              Number(item.payout) > 0
                ? `+${formatCredits(item.payout)}`
                : 'Sin premio'
            }
          </strong>
        </div>
      </div>
    `;
  }).join('');
}

/* EXPLOSIÓN DE MONEDAS */

function showCoinBurst() {
  const burst = document.querySelector('#coin-burst');

  if (!burst) return;

  burst.innerHTML = '';

  const types = [
    '$', '🪙', '✨', '💎', '🌟', '🟡'
  ];

  for (let i = 0; i < 64; i++) {
    const particle = document.createElement('span');

    particle.textContent = types[i % types.length];
    particle.className = 'burst-coin';

    particle.style.setProperty(
      '--angle',
      `${i * 5.625}deg`
    );

    particle.style.setProperty(
      '--distance',
      `${100 + Math.random() * 190}px`
    );

    particle.style.setProperty(
      '--delay',
      `${Math.random() * 0.35}s`
    );

    burst.appendChild(particle);
  }

  burst.classList.remove('active');
  void burst.offsetWidth;
  burst.classList.add('active');

  playSound('bonus');
}

/* ROMPER EL RECIPIENTE */

async function unlockBonusAnimation() {
  const machine = document.querySelector('.slots-machine');
  const message = document.querySelector('#slot-message');
  const jar = document.querySelector('#bonus-jar');
  const hammer = document.querySelector('#jar-hammer');
  const button = document.querySelector('#spin-button');

  if (!machine || !message || !jar) return;

  cancelFakeHammer();

  if (button) button.disabled = true;

  message.textContent =
    '⚡ ¡ENERGÍA MISTERIOSA DETECTADA! ⚡';

  machine.classList.add(
    'bonus-chaos',
    'bonus-charging'
  );

  jar.classList.add(
    'jar-charging',
    'jar-cracking'
  );

  if (hammer) {
    hammer.classList.add('hammer-windup');
  }

  playSound('bonus');

  await wait(850);

  if (hammer) {
    hammer.classList.remove('hammer-windup');
    hammer.classList.add('hammer-strike');
  }

  message.textContent = '💥 ¡GOLPE DIRECTO!';

  playSound('hammer');

  await wait(180);

  jar.classList.remove(
    'jar-cracking',
    'jar-charging'
  );

  jar.classList.add('jar-shattered');

  if (hammer) {
    hammer.classList.remove('hammer-strike');
  }

  showCoinBurst();

  message.textContent =
    '💥 ¡EL RECIPIENTE HA EXPLOTADO! 💥';

  await wait(1050);

  jar.classList.remove('jar-shattered');
  jar.classList.add('jar-hidden');

  setBonusMode(true);

  machine.classList.add('bonus-reveal');

  message.textContent =
    '✨ ¡LA MÁQUINA SE TRANSFORMÓ! ACTIVA TU BONO.';

  playSound('payout');

  await wait(1250);

  jar.classList.remove(
    'jar-hidden',
    'jar-exploding'
  );

  machine.classList.remove(
    'bonus-chaos',
    'bonus-charging',
    'bonus-reveal'
  );

  if (button) {
    button.disabled = false;
    button.innerHTML =
      '<span>🎁</span> ACTIVAR BONO';
  }
}

/* ANIMACIÓN DE CARRETES Y LUCES */

async function animateReels(reels, finalSymbols, options = {}) {
  const {
    duration = 2800,
    stagger = 320
  } = options;

  const machine = document.querySelector('.slots-machine');
  const windowElement = document.querySelector('#slot-window');

  machine?.classList.add('is-spinning');
  windowElement?.classList.add('is-spinning');

  const tasks = reels.map(async (reel, index) => {
    if (!reel) return;

    const finalSymbol = finalSymbols[index];
    const stopIndex = 22;

    const strip = document.createElement('div');
    strip.className = 'reel-strip';

    const symbols = Array.from(
      { length: stopIndex },
      () => slotSymbols[
        Math.floor(Math.random() * slotSymbols.length)
      ]
    );

    symbols.push(finalSymbol);

    symbols.forEach(symbol => {
      const item = document.createElement('div');

      item.className = 'reel-symbol';
      item.textContent = symbol;

      strip.appendChild(item);
    });

    reel.innerHTML = '';
    reel.appendChild(strip);

    reel.classList.add('spinning');
    reel.classList.remove('reel-stop');

    strip.style.transition = 'none';
    strip.style.transform = 'translateY(0)';

    const symbolHeight = reel.clientHeight;

    strip.offsetHeight;

    await wait(index * stagger);

    const reelDuration = duration + index * 260;

    requestAnimationFrame(() => {
      strip.style.transition =
        `transform ${reelDuration}ms cubic-bezier(.10,.72,.12,1)`;

      strip.style.transform =
        `translateY(-${stopIndex * symbolHeight}px)`;
    });

    await wait(reelDuration);

    reel.classList.remove('spinning');
    reel.classList.add('reel-stop');

    playSound('stop');
  });

  try {
    await Promise.all(tasks);
  } finally {
    machine?.classList.remove('is-spinning');
    windowElement?.classList.remove('is-spinning');
  }
}

/* BOTÓN PRINCIPAL */

async function handleSpin() {
  if (isPlaying) return;

  if (musicEnabled) {
    startCasinoMusic();
  }

  if (bonusReady) {
    await playBonusRound();
  } else {
    await playSlots();
  }
}

/* JUGADA NORMAL */

async function playSlots() {
  if (isPlaying || bonusReady) return;

  const button = document.querySelector('#spin-button');
  const betInput = document.querySelector('#slot-bet');
  const message = document.querySelector('#slot-message');

  if (!button || !betInput || !message) return;

  const bet = Number(betInput.value);

  if (
    !Number.isFinite(bet) ||
    bet < 0.8 ||
    bet > 1000 ||
    Math.round(bet * 100) % 20 !== 0
  ) {
    message.textContent =
      'APUESTA DE 0.80 A 1000, EN INCREMENTOS DE 0.20';

    return;
  }

  if (bet > Number(currentProfile?.balance || 0)) {
    message.textContent =
      'NO TIENES CRÉDITOS SUFICIENTES';

    return;
  }

  isPlaying = true;

  button.disabled = true;
  button.innerHTML = '✨ GIRANDO...';

  message.textContent =
    '¡LOS CARRETES ESTÁN EN MOVIMIENTO!';

  message.classList.remove('win');

  const reels = [1, 2, 3].map(i =>
    document.querySelector(`#reel-${i}`)
  );

  playSound('spin');

  try {
    const { data, error } = await supabase.rpc(
      'play_slots',
      { p_bet: bet }
    );

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;

    if (!result || !Array.isArray(result.symbols)) {
      throw new Error(
        'No se recibió el resultado de la tragamonedas.'
      );
    }

    await animateReels(reels, result.symbols, {
      duration: 2800,
      stagger: 380
    });

    updateBalances(result.new_balance);

    const prize = Number(result.prize);

    if (prize > 0) {
      message.textContent =
        `🎉 ¡GANASTE ${formatCredits(prize)} CRÉDITOS!`;

      message.classList.add('win');

      playSound('win');
    } else {
      message.textContent =
        '😢 SIN PREMIO. ¡INTÉNTALO OTRA VEZ!';

      playSound('lose');
    }

    const {
      data: bonusData,
      error: bonusError
    } = await supabase.rpc(
      'get_slot_bonus_visual_state'
    );

    if (!bonusError) {
      const state = Array.isArray(bonusData)
        ? bonusData[0]
        : bonusData;

      if (state) {
        renderJar(state.coins, state.is_ready);

        if (result.bonus_unlocked || state.is_ready) {
          bonusReady = true;

          await unlockBonusAnimation();
        }
      }
    }

    await loadRecentHistory();

  } catch (error) {
    message.textContent = `ERROR: ${error.message}`;

  } finally {
    isPlaying = false;

    const currentButton =
      document.querySelector('#spin-button');

    if (currentButton) {
      currentButton.disabled = false;

      currentButton.innerHTML = bonusReady
        ? '<span>🎁</span> ACTIVAR BONO'
        : '<span>🎰</span> GIRAR';
    }
  }
}

/* JUGADA DEL BONO */

async function playBonusRound() {
  if (isPlaying || !bonusReady) return;

  const button = document.querySelector('#spin-button');
  const message = document.querySelector('#slot-message');

  if (!button || !message) return;

  isPlaying = true;

  button.disabled = true;
  button.innerHTML = '✨ GIRANDO BONO...';

  message.textContent =
    '¡LOS SEIS CARRETES ESTÁN GIRANDO!';

  message.classList.remove('win');

  const reels = Array.from(
    { length: 6 },
    (_, index) =>
      document.querySelector(`#reel-${index + 1}`)
  );

  playSound('bonus');

  try {
    const { data, error } = await supabase.rpc(
      'play_slots_bonus'
    );

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;

    if (!result || !Array.isArray(result.symbols)) {
      throw new Error(
        'No se recibió el resultado del bono.'
      );
    }

    await animateReels(reels, result.symbols, {
      duration: 3200,
      stagger: 330
    });

    updateBalances(result.new_balance);

    if (Number(result.prize) > 0) {
      message.textContent =
        `🎉 ¡${result.streak} ${result.winning_symbol} ` +
        `CONSECUTIVOS! GANASTE ` +
        `${formatCredits(result.prize)} CRÉDITOS.`;

      message.classList.add('win');

      playSound('payout');
    } else {
      message.textContent =
        'ESTA VEZ NO HUBO PREMIO. ¡SIGUE DISFRUTANDO!';

      playSound('lose');
    }

    bonusReady = false;

    lastJarCoinCount = 0;
    lastOverflowCount = 0;

    renderJar(0, false);

    await wait(1800);

    const machine = document.querySelector('.slots-machine');

    if (machine) {
      machine.classList.add('normal-return');
    }

    setBonusMode(false);

    await wait(650);

    if (machine) {
      machine.classList.remove('normal-return');
    }

    await loadRecentHistory();

  } catch (error) {
    message.textContent = `ERROR: ${error.message}`;

  } finally {
    isPlaying = false;

    const currentButton =
      document.querySelector('#spin-button');

    if (currentButton) {
      currentButton.disabled = false;

      currentButton.innerHTML = bonusReady
        ? '<span>🎁</span> ACTIVAR BONO'
        : '<span>🎰</span> GIRAR';
    }
  }
}

/* INICIO */

async function start() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    renderAuth();
    return;
  }

  currentUser = data.session?.user || null;

  if (currentUser) {
    await renderDashboard();
  } else {
    renderAuth();
  }
}

supabase.auth.onAuthStateChange(event => {
  if (event === 'SIGNED_OUT') {
    stopCasinoMusic();
    cancelFakeHammer();

    currentUser = null;
    currentProfile = null;
    bonusReady = false;

    document.querySelector('#slots-modal')?.remove();

    document.body.classList.remove('game-open');

    renderAuth();
  }
});

start();
