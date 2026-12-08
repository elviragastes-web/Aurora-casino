
import { createClient } from '@supabase/supabase-js';
import './style.css';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const app = document.querySelector('#app');

let currentUser = null;
let currentProfile = null;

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

const slotSymbols = ['🍒', '🍋', '🍇', '🔔', '💎', '7️⃣'];

function phoneToEmail(phone) {
  const digits = phone.replace(/\D/g, '');
  return `phone-${digits}@aurora.invalid`;
}

function formatCredits(value) {
  return Number(value || 0).toLocaleString('es-MX');
}

function showMessage(message, type = 'error') {
  const box = document.querySelector('#auth-message');
  if (!box) return;

  box.textContent = message;
  box.className = `message ${type}`;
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
          <input
            id="phone"
            type="tel"
            placeholder="Tu número de teléfono"
            autocomplete="tel"
            required
          />

          <label>Contraseña</label>
          <input
            id="password"
            type="password"
            placeholder="Tu contraseña"
            required
          />

          <div id="confirm-container" hidden>
            <label>Confirmar contraseña</label>
            <input
              id="confirm-password"
              type="password"
              placeholder="Repite tu contraseña"
            />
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

  form.addEventListener('submit', async (event) => {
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
        <p class="section-description">
          Elige tu juego favorito
        </p>

        <div class="games-grid">
          ${games.map((game) => `
            <article class="game-card">
              <div class="game-icon">${game.icon}</div>
              <h3>${game.name}</h3>
              <p>${game.description}</p>

              <button
                class="game-button"
                data-game="${game.name}"
                ${game.name === 'Tragamonedas' ? '' : 'disabled'}
              >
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
      renderAuth();
    });

  document.querySelectorAll('.game-button').forEach((button) => {
    button.addEventListener('click', () => {
      if (button.dataset.game === 'Tragamonedas') {
        renderSlots();
      }
    });
  });

  await loadProfile();
}

async function loadProfile() {
  const balanceElement = document.querySelector('#balance-value');
  const numberElement = document.querySelector('#user-number');

  if (!currentUser) return;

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

function renderSlots() {
  if (document.querySelector('#slots-modal')) return;

  document.body.classList.add('game-open');

  document.body.insertAdjacentHTML('beforeend', `
    <div id="slots-modal" class="slots-modal">
      <div class="slots-backdrop"></div>

      <section class="slots-machine">
        <button id="close-slots" class="close-game" aria-label="Cerrar">
          ✕
        </button>

        <div class="machine-lights">
          <span>✦</span><span>✦</span><span>✦</span>
          <span>✦</span><span>✦</span><span>✦</span>
          <span>✦</span><span>✦</span><span>✦</span>
        </div>

        <div class="slots-heading">
          <div class="slots-crown">👑</div>
          <h2>AURORA <span>SLOTS</span></h2>
          <p>¡LA SUERTE ESTÁ DE TU LADO!</p>
        </div>

        <div class="jackpot-display">
          ✨ TRIPLE JACKPOT ✨
        </div>

        <div class="slot-window">
          <div class="slot-reel" id="reel-1">🍒</div>
          <div class="slot-reel" id="reel-2">💎</div>
          <div class="slot-reel" id="reel-3">7️⃣</div>
        </div>

        <div class="slot-result" id="slot-message">
          ¡PREPÁRATE PARA GANAR!
        </div>

        <div class="slot-rules">
          <div>💎 Tres iguales: <strong>10x</strong></div>
          <div>🍒 Dos iguales: <strong>2x</strong></div>
        </div>

        <div class="slot-controls">
          <label for="slot-bet">APUESTA EN CRÉDITOS</label>

          <div class="bet-control">
            <button id="bet-minus" type="button">−</button>
            <input
              id="slot-bet"
              type="number"
              min="1"
              max="1000"
              step="1"
              value="100"
            />
            <button id="bet-plus" type="button">+</button>
          </div>

          <button id="spin-button" class="spin-button">
            <span>🎰</span> GIRAR
          </button>
        </div>

        <div class="slot-balance">
          <span>SALDO DISPONIBLE</span>
          <strong id="slot-balance">
            ${formatCredits(currentProfile?.balance)}
          </strong>
          <small>CRÉDITOS VIRTUALES</small>
        </div>

        <div class="machine-footer">
          AURORA CASINO · JUEGO DE ENTRETENIMIENTO
        </div>
      </section>
    </div>
  `);

  const closeModal = () => {
    document.querySelector('#slots-modal')?.remove();
    document.body.classList.remove('game-open');
  };

  document.querySelector('#close-slots')
    .addEventListener('click', closeModal);

  document.querySelector('.slots-backdrop')
    .addEventListener('click', closeModal);

  document.querySelector('#bet-minus')
    .addEventListener('click', () => {
      const input = document.querySelector('#slot-bet');
      input.value = Math.max(1, Number(input.value || 1) - 10);
    });

  document.querySelector('#bet-plus')
    .addEventListener('click', () => {
      const input = document.querySelector('#slot-bet');
      input.value = Math.min(1000, Number(input.value || 1) + 10);
    });

  document.querySelector('#spin-button')
    .addEventListener('click', playSlots);
}

async function playSlots() {
  const button = document.querySelector('#spin-button');
  const betInput = document.querySelector('#slot-bet');
  const message = document.querySelector('#slot-message');

  if (!button || !betInput || !message) return;

  const bet = Number(betInput.value);

  if (!Number.isInteger(bet) || bet < 1 || bet > 1000) {
    message.textContent = 'APUESTA ENTRE 1 Y 1000 CRÉDITOS';
    return;
  }

  if (bet > Number(currentProfile?.balance || 0)) {
    message.textContent = 'NO TIENES CRÉDITOS SUFICIENTES';
    return;
  }

  button.disabled = true;
  button.innerHTML = '✨ GIRANDO...';
  message.textContent = '¡QUE COMIENCE LA SUERTE!';

  const reels = [
    document.querySelector('#reel-1'),
    document.querySelector('#reel-2'),
    document.querySelector('#reel-3')
  ];

  const timers = reels.map((reel) => {
    reel.classList.add('spinning');

    return setInterval(() => {
      reel.textContent =
        slotSymbols[Math.floor(Math.random() * slotSymbols.length)];
    }, 80);
  });

  try {
    const { data, error } = await supabase.rpc('play_slots', {
      p_bet: bet
    });

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;

    if (!result || !Array.isArray(result.symbols)) {
      throw new Error('No se recibió el resultado de la tragamonedas.');
    }

    await new Promise(resolve => setTimeout(resolve, 1200));

    timers.forEach(clearInterval);

    reels.forEach((reel, index) => {
      reel.classList.remove('spinning');
      reel.textContent = result.symbols[index];
    });

    const prize = Number(result.prize);
    const newBalance = Number(result.new_balance);

    currentProfile.balance = newBalance;

    const dashboardBalance = document.querySelector('#balance-value');

    if (dashboardBalance) {
      dashboardBalance.textContent =
        `${formatCredits(newBalance)} créditos`;
    }

    document.querySelector('#slot-balance').textContent =
      formatCredits(newBalance);

    if (prize > 0) {
      message.textContent =
        `🎉 ¡GANASTE ${formatCredits(prize)} CRÉDITOS!`;
      message.classList.add('win');
    } else {
      message.textContent = '😢 SIN PREMIO. ¡INTÉNTALO OTRA VEZ!';
      message.classList.remove('win');
    }
  } catch (error) {
    timers.forEach(clearInterval);
    reels.forEach(reel => reel.classList.remove('spinning'));

    message.textContent = `ERROR: ${error.message}`;
  } finally {
    const currentButton = document.querySelector('#spin-button');

    if (currentButton) {
      currentButton.disabled = false;
      currentButton.innerHTML = '<span>🎰</span> GIRAR';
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

supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') {
    currentUser = null;
    currentProfile = null;
    document.querySelector('#slots-modal')?.remove();
    document.body.classList.remove('game-open');
    renderAuth();
  }
});

start();
