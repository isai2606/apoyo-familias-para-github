/* Apoyo Familias — validación de ingreso y creación de cuenta. */
(function () {
  'use strict';

  var form = document.querySelector('form.auth-form[data-auth]');
  if (!form) return;

  var mode = form.getAttribute('data-auth');
  var summary = form.querySelector('[data-auth-summary]');
  var submitButton = form.querySelector('button[type="submit"]');
  var fields = Array.prototype.slice.call(form.querySelectorAll('[data-validate]'));
  var attempted = false;

  function byteLength(text) {
    if (typeof window.TextEncoder === 'function') {
      return new window.TextEncoder().encode(text).length;
    }
    return text.length;
  }

  function passwordValue() {
    var input = form.querySelector('[data-validate="password"]');
    return input ? input.value : '';
  }

  var rules = {
    name: function (value) {
      var text = value.trim();
      if (text.length < 2) return 'Ingresa tu nombre (mínimo 2 caracteres).';
      if (text.length > 80) return 'El nombre no puede superar los 80 caracteres.';
      return '';
    },
    email: function (value) {
      var text = value.trim();
      if (!text) return 'Ingresa tu correo.';
      if (text.length > 254) return 'El correo es demasiado largo.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text)) {
        return 'Escribe un correo válido, por ejemplo nombre@correo.cl.';
      }
      return '';
    },
    commune: function (value) {
      if (value.trim().length > 80) return 'La comuna no puede superar los 80 caracteres.';
      return '';
    },
    password: function (value) {
      if (!value) return 'Ingresa una contraseña.';
      if (mode === 'register' && value.length < 8) return 'Usa al menos 8 caracteres.';
      if (value.length > 72 || byteLength(value) > 72) {
        return 'La contraseña no puede superar los 72 caracteres.';
      }
      return '';
    },
    confirm: function (value) {
      if (!value) return 'Repite la contraseña.';
      if (value !== passwordValue()) return 'Las contraseñas no coinciden.';
      return '';
    },
  };

  function errorElement(input) {
    var ids = (input.getAttribute('aria-describedby') || '').split(' ');
    return ids[0] ? document.getElementById(ids[0]) : null;
  }

  function paint(input, message) {
    var target = errorElement(input);
    if (target) target.textContent = message;
    input.classList.toggle('input--invalid', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function validate(input) {
    var rule = rules[input.getAttribute('data-validate')];
    if (!rule) return '';
    var message = rule(input.value);
    paint(input, message);
    return message;
  }

  function showSummary(messages) {
    if (!summary) return;
    summary.textContent = '';
    var title = document.createElement('strong');
    title.textContent = 'Revisa estos datos:';
    summary.appendChild(title);
    var list = document.createElement('ul');
    messages.forEach(function (message) {
      var item = document.createElement('li');
      item.textContent = message;
      list.appendChild(item);
    });
    summary.appendChild(list);
    summary.hidden = false;
  }

  function clearSummary() {
    if (!summary) return;
    summary.textContent = '';
    summary.hidden = true;
  }

  function refreshSummary() {
    var messages = [];
    fields.forEach(function (input) {
      var target = errorElement(input);
      var message = target ? target.textContent.trim() : '';
      if (message && messages.indexOf(message) === -1) messages.push(message);
    });
    if (messages.length) showSummary(messages);
    else clearSummary();
  }

  fields.forEach(function (input) {
    input.addEventListener('blur', function () {
      if (!attempted) return;
      validate(input);
      refreshSummary();
    });
    input.addEventListener('input', function () {
      if (!attempted) return;
      validate(input);
      if (input.getAttribute('data-validate') === 'password') {
        var confirm = form.querySelector('[data-validate="confirm"]');
        if (confirm && confirm.value) validate(confirm);
      }
      refreshSummary();
    });
  });

  form.addEventListener('submit', function (event) {
    attempted = true;
    var firstInvalid = null;
    var messages = [];

    fields.forEach(function (input) {
      var message = validate(input);
      if (!message) return;
      if (!firstInvalid) firstInvalid = input;
      if (messages.indexOf(message) === -1) messages.push(message);
    });

    if (firstInvalid) {
      event.preventDefault();
      showSummary(messages);
      firstInvalid.focus();
      return;
    }

    clearSummary();
    if (submitButton && !submitButton.disabled) {
      submitButton.disabled = true;
      submitButton.textContent = mode === 'register' ? 'Creando cuenta…' : 'Entrando…';
    }
  });

  // Si el navegador restaura la página desde la caché (botón Atrás), reactiva el botón.
  window.addEventListener('pageshow', function () {
    if (!submitButton) return;
    submitButton.disabled = false;
    submitButton.textContent = mode === 'register' ? 'Crear mi cuenta' : 'Entrar a mi espacio';
  });
})();
