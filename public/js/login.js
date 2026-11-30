/* Apoyo Familias — pantalla de ingreso. */
(function () {
  'use strict';

  var form = document.querySelector('form[action="/login"]');
  var fill = document.getElementById('demo-fill');

  if (fill) {
    fill.addEventListener('click', function () {
      if (!form) return;
      var email = form.querySelector('#email');
      var password = form.querySelector('#password');
      if (email) email.value = fill.getAttribute('data-email') || '';
      if (password) password.value = fill.getAttribute('data-password') || '';
      if (email) email.focus();
    });
  }

  if (form) {
    form.addEventListener('submit', function () {
      var button = form.querySelector('button[type="submit"]');
      if (button) {
        button.disabled = true;
        button.textContent = 'Entrando…';
      }
    });
  }
})();
