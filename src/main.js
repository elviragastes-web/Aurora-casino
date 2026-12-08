
import { createClient } from '@supabase/supabase-js';
import './style.css';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const app = document.querySelector('#app');

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

function phoneToEmail(phone) {
  const digits = phone.replace(/\D/g, '');
  return `phone-${digits}@aurora.invalid`;
}

function render() {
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
          <button id="login-tab" class="tab active">
            Iniciar sesión
          </button>
          <button id="register-tab" class="tab">
            Registrarme
          </button>
        </div>

        <form id="auth-form">
          <label for="phone">Número de teléfono</label>
          <input
            id="phone"
            type="tel"
            placeholder="+52 5512345678"
            autocomplete="tel"
            required
          >

          <label for="password">Contraseña</label>
          <input
            id="password"
            type="password"
            placeholder="Tu contraseña"
            minlength="6"
            autocomplete="current-password"
            required
          >

          <div id="confirm-field" class="hidden">
            <label for="confirm-password">
              Confirmar contraseña
            </label>
            <input
              id="confirm-password"
              type="password"
              placeholder="Repite tu contraseña"
              minlength="6"
            >
          </div>

          <button class="primary-button" type="submit" id="submit-button">
            Iniciar sesión
          </button>
        </form>

        <p id="message" class="message"></p>

        <p class="security-note">
          Acceso con teléfono y contraseña. Sin códigos SMS.
        </p>
      </section>

      <footer>
        Aurora Casino · Entretenimiento con créditos virtuales
      </footer>
    </main>
  `;

  let mode = 'login';

  const loginTab = document.querySelector('#login-tab');
  const registerTab = document.querySelector('#register-tab');
  const form = document.querySelector('#auth-form');
  const confirmField = document.querySelector('#confirm-field');
  const confirmInput = document.querySelector('#confirm-password');
  const submitButton = document.querySelector('#submit-button');
  const message = document.querySelector('#message');

  function setMode(nextMode) {
    mode = nextMode;

    loginTab.classList.toggle('active', mode === 'login');
    registerTab.classList.toggle('active', mode === 'register');
    confirmField.classList.toggle('hidden', mode !== 'register');
    confirmInput.required = mode === 'register';

    submitButton.textContent =
      mode === 'login' ? 'Iniciar sesión' : 'Crear mi cuenta';

    message.textContent = '';
  }

  loginTab.addEventListener('click', () => setMode('login'));
  registerTab.addEventListener('click', () => setMode('register'));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const phone = document.querySelector('#phone').value.trim();
    const password = document.querySelector('#password').value;
    const confirmation = confirmInput.value;

    if (!/^\+[1-9]\d{7,14}$/.test(phone.replace(/[\s()-]/g, ''))) {
      message.textContent =
        'Escribe tu teléfono con código de país. Ejemplo: +52...';
      return;
    }

    if (password.length < 6) {
      message.textContent =
        'La contraseña debe tener al menos 6 caracteres.';
      return;
    }

    if (mode === 'register' && password !== confirmation) {
      message.textContent = 'Las contraseñas no coinciden.';
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Procesando...';
    message.textContent = '';

    try {
      const email = phoneToEmail(phone);

      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password
        });

        if (error) throw error;

        if (data.session) {
          message.textContent = '¡Cuenta creada correctamente!';
        } else {
          message.textContent =
            'La cuenta se creó, pero no se inició sesión. Revisa la configuración de Supabase.';
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;

        message.textContent = '¡Inicio de sesión correcto!';
      }
    } catch (error) {
      message.textContent = error.message;
    } finally {
      submitButton.disabled = false;
      submitButton.textContent =
        mode === 'login' ? 'Iniciar sesión' : 'Crear mi cuenta';
    }
  });
}

render();
