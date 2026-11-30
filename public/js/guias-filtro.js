/* Apoyo Familias — filtros de guías.
   Los selects se aplican al cambiar; la búsqueda se envía con Enter o con la lupa. */
(function () {
  'use strict';

  var form = document.querySelector('form[data-filters="guias"]');
  if (!form) return;

  form.querySelectorAll('select').forEach(function (select) {
    select.addEventListener('change', function () {
      if (typeof form.requestSubmit === 'function') form.requestSubmit();
      else form.submit();
    });
  });
})();
