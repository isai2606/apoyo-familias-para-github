/* Apoyo Familias — filtros que se aplican al cambiar un select.
   El formulario sigue funcionando sin JavaScript con el botón "Filtrar". */
(function () {
  'use strict';

  document.querySelectorAll('form[data-filters]').forEach(function (form) {
    form.querySelectorAll('select').forEach(function (select) {
      select.addEventListener('change', function () {
        if (typeof form.requestSubmit === 'function') form.requestSubmit();
        else form.submit();
      });
    });
  });
})();
