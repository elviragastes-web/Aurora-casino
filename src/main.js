
import { createClient } from '@supabase/supabase-js';
import './style.css';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const app = document.querySelector('#app');

const games = [
  { name: 'Ruleta', icon: '🎡', description: 'La suerte gira contigo' },
  { name: 'Blackjack', icon: '🃏', description: 'Acércate a 21' },
  { name: 'Tragamonedas', icon: '🎰', description: 'Prueba tu fortuna' },
  { name: 'Dados', icon: '🎲', description: 'Lanza y gana' },
  { name: 'Baccarat', icon: '♦️', description: 'Un clásico del casino' },
  { name: 'Poker', icon: '♠️', description: 'Pon a prueba tu estrategia' },
  { name: 'Crash', icon: '🚀', description: '¿Cuándo retirarás?' },
  { name: 'Plinko', icon: '🔴', description: 'Deja caer la bola' },
  { name: 'Mines', icon: '💎', description: 'Encuentra los diamantes' },
  { name: 'Keno', icon: '🍀', description: 'Elige tus números' }
];

function phoneToEmail(phone) {
  return `phone-${phone.replace(/\D/g, '')}@aurora.invalid`;
}

function renderAuth(message = '') {
  app.innerHTML = `
    <main class="page">
      <header class="header">
        <div class="logo">✦ AURORA</div>
        <div class="subtitle">VIRTUAL CASINO</div>
      </header>

      <section class="auth-card">
        <div class="aurora-icon">✧</div>
        <h1>Bienvenido</h1>
        <p class="description">
          Entra o crea tu cuenta para comenzar a jugar.
        </p>

        <div class="tabs">
          <button id="login-tab" class="tab active">Iniciar sesión</button>
          <button id="register-tab" class="tab">Registrarme</button>
        </div>

        <form id="auth-form">
          <label for="phone">Número de teléfono</label>
          <input id="phone" type="tel"
            placeholder="+52 5512345678" required>

          <label for="password">Contraseña</label>
          <input id="password" type="password"
            placeholder="Tu contraseña" minlength="6" required>

          <div id="confirm-field" class="hidden">
            <label for="confirm-password">Confirmar contraseña</label>
            <input id="confirm-password" type="password"
              placeholder="Repite tu contraseña" minlength="6">
          </div>

          <button class="primary-button" type="submit" id="submit-button">
            Iniciar sesión
          </button>
        </form>

        <p id="message" class="message">${message}</p>
        <p class="security-note">
          Acceso con teléfono y contraseña. Sin códigos SMS.
        </p>
      </section>
      <footer>Aurora Casino · Créditos virtuales</footer>
    </main>
  `;

  let mode = 'login';

  const loginTab = document.querySelector('#login-tab');
  const registerTab = document.querySelector('#register-tab');
  const form = document.querySelector('#auth-form');
  const confirmField = document.querySelector('#confirm-field');
  const confirmInput = document.querySelector('#confirm-password');
  const submitButton = document.querySelector('#submit-button');
  const messageElement = document.querySelector('#message');

  function setMode(next) {
    mode = next;
    loginTab.classList.toggle('active', mode === 'login');
    registerTab.classList.toggle('active', mode === 'register');
    confirmField.classList.toggle('hidden', mode !== 'register');
    confirmInput.required = mode === 'register';
    submitButton.textContent =
      mode === 'login' ? 'Iniciar sesión' : 'Crear mi cuenta';
    messageElement.textContent = '';
  }

  loginTab.onclick = () => setMode('login');
  registerTab.onclick = () => setMode('register');

  form.onsubmit = async (event) => {
    event.preventDefault();

    const phone = document.querySelector('#phone').value.trim();
    const password = document.querySelector('#password').value;
    const confirmation = confirmInput.value;

    if (!/^\+[1-9]\d{7,14}$/.test(phone.replace(/[\s()-]/g, ''))) {
      messageElement.textContent =
        'Escribe tu teléfono con código de país. Ejemplo: +52...';
      return;
    }

    if (password.length < 6) {
      messageElement.textContent =
        'La contraseña debe tener al menos 6 caracteres.';
      return;
    }

    if (mode === 'register' && password !== confirmation) {
      messageElement.textContent = 'Las contraseñas no coinciden.';
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Procesando...';

    try {
      const email = phoneToEmail(phone);

      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password
        });

        if (error) throw error;

        if (data.session) {
          await renderDashboard(data.session.user);
        } else {
          messageElement.textContent =
            'Cuenta creada, pero no se inició sesión. Revisa la configuración de Supabase.';
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;
        await renderDashboard(data.user);
      }
    } catch (error) {
      messageElement.textContent = error.message;
    } finally {
      if (document.querySelector('#submit-button')) {
        submitButton.disabled = false;
        submitButton.textContent =
          mode === 'login' ? 'Iniciar sesión' : 'Crear mi cuenta';
      }
    }
  };
}

async function renderDashboard(user) {
  app.innerHTML = `
    <main class="dashboard">
      <header class="dash-header">
        <div>
          <div class="logo">✦ AURORA</div>
          <div class="subtitle">VIRTUAL CASINO</div>
        </div>
        <button id="logout-button" class="logout-button">Salir</button>
      </header>

      <section class="welcome">
        <p>BIENVENIDO A AURORA</p>
        <h1>La diversión comienza aquí</h1>
        <span>Descubre nuestros juegos de entretenimiento</span>
      </section>

      <section class="balance-card">
        <p>SALDO DISPONIBLE</p>
        <div id="balance" class="balance-number">Cargando...</div>
        <span>CRÉDITOS VIRTUALES</span>
        <div id="user-number" class="user-number"></div>
      </section>

      <section class="games-section">
        <div class="section-heading">
          <div>
            <h2>Juegos del casino</h2>
            <p>Elige tu próximo juego favorito</p>
          </div>
          <span class="games-count">10 JUEGOS</span>
        </div>

        <div class="games-grid">
          ${games.map((game, index) => `
            <article class="game-card">
              <div class="game-number">${String(index + 1).padStart(2, '0')}</div>
              <div class="game-icon">${game.icon}</div>
              <h3>${game.name}</h3>
              <p>${game.description}</p>
              <button class="game-button" disabled>
                Próximamente
              </button>
            </article>
          `).join('')}
        </div>
      </section>

      <div id="profile-error" class="profile-error hidden"></div>

      <footer class="dash-footer">
        Aurora Casino · Entretenimiento con créditos virtuales
      </footer>
    </main>
  `;

  document.querySelector('#logout-button').onclick = async () => {
    await supabase.auth.signOut();
    renderAuth();
  };

  const { data, error } = await supabase
    .from('profiles')
    .select('user_number, balance, status')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    document.querySelector('#balance').textContent = 'No disponible';
    document.querySelector('#profile-error').classList.remove('hidden');
    document.querySelector('#profile-error').textContent =
      `Error al cargar el perfil: ${error.message} (Código: ${error.code || 'sin código'})`;
    return;
  }

  if (!data) {
    document.querySelector('#balance').textContent = 'No disponible';
    document.querySelector('#profile-error').classList.remove('hidden');
    document.querySelector('#profile-error').textContent =
      'No encontramos un perfil asociado a esta cuenta. Hay que revisar el registro en Supabase.';
    return;
  }

  if (data.status === 'blocked') {
    await supabase.auth.signOut();
    renderAuth('Tu cuenta está bloqueada.');
    return;
  }

  document.querySelector('#balance').textContent =
    Number(data.balance).toLocaleString('es-MX');

  document.querySelector('#user-number').textContent =
    `USUARIO ${data.user_number}`;
}

async function start() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    renderAuth('No se pudo consultar tu sesión. Intenta nuevamente.');
    return;
  }

  if (data.session) {
    await renderDashboard(data.session.user);
  } else {
    renderAuth();
  }
}

start();
