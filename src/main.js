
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
            autocomplete="current-password"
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
    showMessage('');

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
          showMessage(
            'Cuenta creada. Ahora inicia sesión con tu teléfono y contraseña.',
            'success'
          );
          changeMode('login');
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

      <section id="game-area"></section>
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
    numberElement.textContent =
      `Error al cargar el perfil: ${error.message}`;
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
  const gameArea = document.querySelector('#game-area');

  gameArea.innerHTML = `
    <section class="slots-card">
      <button id="close-slots" class="close-game">
        ✕ Cerrar juego
      </button>

      <h2>🎰 TRAGAMONEDAS</h2>
      <p>¡Consigue tres símbolos iguales!</p>

      <div class="slot-machine">
        <div class="slot-reel" id="reel-1">❔</div>
        <div class="slot-reel" id="reel-2">❔</div>
        <div class="slot-reel" id="reel-3">❔</div>
      </div>

      <div class="slot-rules">
        <p>🎉 Tres iguales: premio de 10 veces tu apuesta</p>
        <p>✨ Dos iguales: premio de 2 veces tu apuesta</p>
      </div>

      <label for="slot-bet">Tu apuesta en créditos</label>
      <input
        id="slot-bet"
        type="number"
        min="1"
        max="1000"
        step="1"
        value="100"
      />

      <button id="spin-button" class="spin-button">
        GIRAR 🎰
      </button>

      <div id="slot-message" class="slot-message">
        ¡Mucha suerte!
      </div>

      <p class="slot-balance">
        Saldo: <strong id="slot-balance">
          ${formatCredits(currentProfile?.balance)}
        </strong> créditos
      </p>
    </section>
  `;

  document.querySelector('#close-slots')
    .addEventListener('click', () => {
      gameArea.innerHTML = '';
    });

  document.querySelector('#spin-button')
    .addEventListener('click', playSlots);

  gameArea.scrollIntoView({
  behavior: 'smooth',
  block: 'start'
});
}

async function playSlots() {
  const button = document.querySelector('#spin-button');
  const betInput = document.querySelector('#slot-bet');
  const message = document.querySelector('#slot-message');

  const bet = Number(betInput.value);

  if (!Number.isInteger(bet) || bet < 1 || bet > 1000) {
    message.textContent =
      'La apuesta debe ser de 1 a 1000 créditos.';
    return;
  }

  if (bet > Number(currentProfile?.balance || 0)) {
    message.textContent = 'No tienes créditos suficientes.';
    return;
  }

  button.disabled = true;
  button.textContent = 'GIRANDO...';
  message.textContent = '¡Buena suerte!';

  try {
    const { data, error } = await supabase.rpc('play_slots', {
      p_bet: bet
    });

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;

    if (!result) {
      throw new Error('No se recibió el resultado del juego.');
    }

    const symbols = result.symbols;
    const prize = Number(result.prize);
    const newBalance = Number(result.new_balance);

    document.querySelector('#reel-1').textContent = symbols[0];
    document.querySelector('#reel-2').textContent = symbols[1];
    document.querySelector('#reel-3').textContent = symbols[2];

    currentProfile.balance = newBalance;

    document.querySelector('#balance-value').textContent =
      `${formatCredits(newBalance)} créditos`;

    document.querySelector('#slot-balance').textContent =
      formatCredits(newBalance);

    if (prize > 0) {
      message.textContent =
        `🎉 ¡FELICIDADES! Ganaste ${formatCredits(prize)} créditos.`;
    } else {
      message.textContent =
        'Esta vez no hubo premio. ¡Inténtalo de nuevo!';
    }
  } catch (error) {
    message.textContent =
      `Error: ${error.message || 'No se pudo jugar.'}`;
  } finally {
    const currentButton = document.querySelector('#spin-button');

    if (currentButton) {
      currentButton.disabled = false;
      currentButton.textContent = 'GIRAR 🎰';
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

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT') {
    currentUser = null;
    currentProfile = null;
    renderAuth();
  }
});

start();
