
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

const slotSymbols = ['🍒', '🍋', '🍇', '🔔', '💎', '7️⃣', '🪙', '🏆'];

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

function playSound(type = 'spin') {
  try {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    audioContext ||= new AudioContextClass();

    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }

    const sounds = {
      spin: [180, 230, 290, 350, 420],
      stop: [420, 300],
      win: [523, 659, 784, 1046],
      lose: [300, 240],
      bonus: [330, 440, 660, 880, 1100, 1320]
    };

    const notes = sounds[type] || sounds.spin;

    notes.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const start = audioContext.currentTime + index * 0.12;

      oscillator.type = type === 'spin' ? 'sawtooth' : 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);

      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.22);
    });
  } catch (error) {
    console.warn('No se pudo reproducir el sonido:', error);
  }
}

function renderAuth() {
  document.body.classList.remove('game-open');

  app.innerHTML = `
    <main class="auth-container">
      <section class="auth-card">
        <div class="logo">✦</div>
        <h1>AURORA <span>CASINO</span></h1>
        <p class="subtitle">Tu experiencia de entretenimiento</p>

        <div class="auth-tabs">
          <button id="login-tab" class="tab active">Iniciar sesión</button>
          <button id="register-tab" class="tab">Crear cuenta</button>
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
          options: { data: { phone: digits } }
        });

        if (error) throw error;

        if (data.session) {
          currentUser = data.user;
          await renderDashboard();
        } else {
          changeMode('login');
          showMessage('Cuenta creada. Ahora inicia sesión.', 'success');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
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

async function renderDashboard() {
  if (!currentUser) return;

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
      await supabase.auth.signOut();
      currentUser = null;
      currentProfile = null;
      bonusReady = false;
      renderAuth();
    });

  document.querySelectorAll('.game-button').forEach(button => {
    button.addEventListener('click', () => {
      if (button.dataset.game === 'Tragamonedas') renderSlots();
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
  balanceElement.textContent = `${formatCredits(data.balance)} créditos`;
  numberElement.textContent = `Usuario: ${data.user_number}`;
}

function updateBalances(balance) {
  if (currentProfile) currentProfile.balance = Number(balance);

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

// Crea los carretes dentro de la misma ventana.
// En modo normal crea 3; en modo bono crea 6.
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
  if (betInput) betInput.disabled = bonusReady;

  document.querySelectorAll('.bet-control button, .quick-bet')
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

function renderSlots() {
  if (document.querySelector('#slots-modal')) return;

  document.body.classList.add('game-open');
  bonusReady = false;

  app.insertAdjacentHTML('beforeend', '');

  document.body.insertAdjacentHTML('beforeend', `
    <div id="slots-modal" class="slots-modal">
      <div class="slots-backdrop"></div>

      <section class="slots-machine">
        <button id="close-slots" class="close-game" aria-label="Cerrar">✕</button>

        <div class="machine-lights">
          ${Array.from({ length: 12 }, () => '<span>✦</span>').join('')}
        </div>

        <div class="slots-heading">
          <div class="slots-crown">👑</div>
          <h2>AURORA <span>SLOTS</span></h2>
          <p>¡LA SUERTE ESTÁ DE TU LADO!</p>
        </div>

        <div class="jackpot-display" id="machine-mode-title">
          ✨ TRIPLE JACKPOT ✨
        </div>

        <div class="bonus-area">
          <p class="bonus-title">✨ RECIPIENTE MISTERIOSO ✨</p>

          <div id="bonus-jar" class="bonus-jar">
            <div class="jar-glass">
              <div id="jar-fill" class="jar-fill"></div>
              <div id="jar-coins" class="jar-coins"></div>
              <div class="jar-shine"></div>
              <div class="jar-crack"></div>
            </div>
            <div class="jar-neck"></div>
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
          <label for="slot-bet">APUESTA EN CRÉDITOS</label>

          <div class="bet-control">
            <button id="bet-minus" type="button">−</button>
            <input id="slot-bet" type="number"
              min="0.80" max="1000" step="0.20" value="0.80" />
            <button id="bet-plus" type="button">+</button>
          </div>

          <div class="quick-bets">
            ${[10, 50, 100, 250, 500].map(value => `
              <button type="button" class="quick-bet"
                data-bet="${value}">${value}</button>
            `).join('')}
          </div>

          <button id="spin-button" class="spin-button">
            <span>🎰</span> GIRAR
          </button>
        </div>

        <section class="recent-history">
          <h3>📜 Últimas partidas</h3>
          <div id="history-list">Cargando historial...</div>
        </section>

        <div class="slot-balance">
          <span>SALDO DISPONIBLE</span>
          <strong id="slot-balance">
            ${formatCredits(currentProfile?.balance)}
          </strong>
          <small>CRÉDITOS VIRTUALES</small>
        </div>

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

  document.querySelector('#bet-minus').addEventListener('click', () => {
    const input = document.querySelector('#slot-bet');
    input.value = Math.max(
      0.8,
      Number(input.value || 0.8) - 0.2
    ).toFixed(2);
  });

  document.querySelector('#bet-plus').addEventListener('click', () => {
    const input = document.querySelector('#slot-bet');
    input.value = Math.min(
      1000,
      Number(input.value || 0.8) + 0.2
    ).toFixed(2);
  });

  document.querySelectorAll('.quick-bet').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelector('#slot-bet').value = button.dataset.bet;
    });
  });

  // El mismo botón decide si gira normal o activa el bono.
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

  loadBonusState();
  loadRecentHistory();
}

function renderJar(coins, ready) {
  const jarCoins = document.querySelector('#jar-coins');
  const jarFill = document.querySelector('#jar-fill');
  const jar = document.querySelector('#bonus-jar');

  if (!jarCoins || !jarFill || !jar) return;

  const amount = Math.max(0, Math.min(24, Number(coins || 0)));

  jarCoins.innerHTML = '';

  for (let i = 0; i < amount; i++) {
    const coin = document.createElement('span');
    coin.className = 'jar-coin';
    coin.textContent = '🪙';
    coin.style.setProperty('--coin-index', i);
    jarCoins.appendChild(coin);
  }

  jarFill.style.height =
    `${Math.min(90, amount / 24 * 90)}%`;

  jar.classList.toggle('jar-ready', Boolean(ready));

  const jarMessage = document.querySelector('#jar-message');

  if (jarMessage) {
    jarMessage.textContent = ready
      ? '¡El recipiente está lleno! Activa el bono en la máquina.'
      : 'Las monedas especiales llenan el recipiente...';
  }
}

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
    historyList.textContent = 'No se pudo cargar el historial.';
    return;
  }

  if (!data?.length) {
    historyList.textContent = 'Todavía no tienes partidas.';
    return;
  }

  historyList.innerHTML = data.map(item => {
    const date = new Date(item.created_at).toLocaleString('es-MX', {
      dateStyle: 'short',
      timeStyle: 'short'
    });

    return `
      <div class="history-item">
        <div>
          <strong>${item.game}</strong>
          <small>${date}</small>
        </div>
        <div class="history-values">
          <span>Apuesta: ${formatCredits(item.bet)}</span>
          <strong class="${Number(item.payout) > 0 ? 'history-win' : ''}">
            ${Number(item.payout) > 0
              ? `+${formatCredits(item.payout)}`
              : 'Sin premio'}
          </strong>
        </div>
      </div>
    `;
  }).join('');
}

function showCoinBurst() {
  const burst = document.querySelector('#coin-burst');
  const jar = document.querySelector('#bonus-jar');

  if (!burst || !jar) return;

  burst.innerHTML = '';

  const types = ['🪙', '🏆', '✨', '💎', '🌟'];

  for (let i = 0; i < 48; i++) {
    const particle = document.createElement('span');
    particle.textContent = types[i % types.length];
    particle.className = 'burst-coin';

    particle.style.setProperty('--angle', `${i * 7.5}deg`);
    particle.style.setProperty(
      '--distance',
      `${90 + Math.random() * 160}px`
    );
    particle.style.setProperty(
      '--delay',
      `${Math.random() * 0.3}s`
    );

    burst.appendChild(particle);
  }

  jar.classList.add('jar-exploding');
  burst.classList.add('active');

  playSound('bonus');

  setTimeout(() => {
    jar.classList.remove('jar-exploding');
    burst.classList.remove('active');
    burst.innerHTML = '';
  }, 2300);
}

// La máquina se transforma en el mismo lugar.
// No aparece otro panel ni otro botón.
async function unlockBonusAnimation() {
  const machine = document.querySelector('.slots-machine');
  const message = document.querySelector('#slot-message');
  const jar = document.querySelector('#bonus-jar');

  if (!machine || !message || !jar) return;

  const button = document.querySelector('#spin-button');
  if (button) button.disabled = true;

  message.textContent = '⚡ ¡ENERGÍA MISTERIOSA DETECTADA! ⚡';

  machine.classList.add('bonus-chaos');
  jar.classList.add('jar-cracking');

  playSound('bonus');
  await wait(650);

  showCoinBurst();
  jar.classList.add('jar-shattered');

  message.textContent = '💥 ¡EL RECIPIENTE HA EXPLOTADO! 💥';

  await wait(1150);

  jar.classList.remove('jar-cracking');
  jar.classList.remove('jar-shattered');

  // La misma ventana pasa de 3 a 6 carretes.
  setBonusMode(true);

  machine.classList.add('bonus-reveal');

  message.textContent =
    '✨ ¡LA MÁQUINA SE TRANSFORMÓ! ACTIVA TU BONO.';

  await wait(1300);

  machine.classList.remove('bonus-chaos');
  machine.classList.remove('bonus-reveal');

  if (button) {
    button.disabled = false;
    button.innerHTML = '<span>🎁</span> ACTIVAR BONO';
  }
}

// Anima los símbolos desplazándose verticalmente.
// El resultado final siempre es el que entrega Supabase.
async function animateReels(reels, finalSymbols, options = {}) {
  const {
    duration = 2800,
    stagger = 320
  } = options;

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

  await Promise.all(tasks);
}

async function handleSpin() {
  if (isPlaying) return;

  if (bonusReady) {
    await playBonusRound();
  } else {
    await playSlots();
  }
}

async function playSlots() {
  if (isPlaying || bonusReady) return;

  const button = document.querySelector('#spin-button');
  const betInput = document.querySelector('#slot-bet');
  const message = document.querySelector('#slot-message');

  if (!button || !betInput || !message) return;

  const bet = Number(betInput.value);

  if (!Number.isFinite(bet) || bet < 0.8 || bet > 1000 ||
      Math.round(bet * 100) % 20 !== 0) {
    message.textContent =
      'APUESTA DE 0.80 A 1000, EN INCREMENTOS DE 0.20';
    return;
  }

  if (bet > Number(currentProfile?.balance || 0)) {
    message.textContent = 'NO TIENES CRÉDITOS SUFICIENTES';
    return;
  }

  isPlaying = true;
  button.disabled = true;
  button.innerHTML = '✨ GIRANDO...';

  message.textContent = '¡LOS CARRETES ESTÁN EN MOVIMIENTO!';
  message.classList.remove('win');

  const reels = [1, 2, 3].map(i =>
    document.querySelector(`#reel-${i}`)
  );

  playSound('spin');

  try {
    const { data, error } = await supabase.rpc('play_slots', {
      p_bet: bet
    });

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;

    if (!result || !Array.isArray(result.symbols)) {
      throw new Error('No se recibió el resultado de la tragamonedas.');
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
      message.textContent = '😢 SIN PREMIO. ¡INTÉNTALO OTRA VEZ!';
      playSound('lose');
    }

    const { data: bonusData, error: bonusError } =
      await supabase.rpc('get_slot_bonus_visual_state');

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

    const currentButton = document.querySelector('#spin-button');

    if (currentButton) {
      currentButton.disabled = false;
      currentButton.innerHTML = bonusReady
        ? '<span>🎁</span> ACTIVAR BONO'
        : '<span>🎰</span> GIRAR';
    }
  }
}

async function playBonusRound() {
  if (isPlaying || !bonusReady) return;

  const button = document.querySelector('#spin-button');
  const message = document.querySelector('#slot-message');

  if (!button || !message) return;

  isPlaying = true;
  button.disabled = true;
  button.innerHTML = '✨ GIRANDO BONO...';

  message.textContent = '¡LOS SEIS CARRETES ESTÁN GIRANDO!';
  message.classList.remove('win');

  const reels = Array.from(
    { length: 6 },
    (_, index) => document.querySelector(`#reel-${index + 1}`)
  );

  playSound('bonus');

  try {
    const { data, error } = await supabase.rpc('play_slots_bonus');

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;

    if (!result || !Array.isArray(result.symbols)) {
      throw new Error('No se recibió el resultado del bono.');
    }

    await animateReels(reels, result.symbols, {
      duration: 3200,
      stagger: 330
    });

    updateBalances(result.new_balance);

    if (Number(result.prize) > 0) {
      message.textContent =
        `🎉 ¡${result.streak} ${result.winning_symbol} ` +
        `CONSECUTIVOS! GANASTE ${formatCredits(result.prize)} CRÉDITOS.`;

      message.classList.add('win');
      playSound('win');
    } else {
      message.textContent =
        'ESTA VEZ NO HUBO PREMIO. ¡SIGUE DISFRUTANDO!';
      playSound('lose');
    }

    // El bono ya fue consumido por Supabase.
    bonusReady = false;
    renderJar(0, false);

    await wait(1800);

    const machine = document.querySelector('.slots-machine');
    if (machine) machine.classList.add('normal-return');

    setBonusMode(false);

    await wait(650);

    if (machine) machine.classList.remove('normal-return');

    await loadRecentHistory();

  } catch (error) {
    message.textContent = `ERROR: ${error.message}`;

  } finally {
    isPlaying = false;

    const currentButton = document.querySelector('#spin-button');

    if (currentButton) {
      currentButton.disabled = false;
      currentButton.innerHTML = bonusReady
        ? '<span>🎁</span> ACTIVAR BONO'
        : '<span>🎰</span> GIRAR';
    }
  }
}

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
    currentUser = null;
    currentProfile = null;
    bonusReady = false;

    document.querySelector('#slots-modal')?.remove();
    document.body.classList.remove('game-open');

    renderAuth();
  }
});

start();
