/* Apoyo Familias — confirmaciones y protección contra doble envío. */
(function () {
  'use strict';

  document.querySelectorAll('form[data-confirm]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      var message = form.getAttribute('data-confirm') || '¿Continuar?';
      if (!window.confirm(message)) {
        event.preventDefault();
        return;
      }
      var button = form.querySelector('button[type="submit"]');
      if (button) {
        button.disabled = true;
        button.dataset.originalText = button.textContent;
        button.textContent = 'Guardando…';
      }
    });
  });
})();
