/* Apoyo Familias — pasos que se pueden marcar
   Solo en las "Guía práctica" y las "Rutina" (los artículos son para leer, no para ir tachando).
   Lo marcado se guarda en este dispositivo (localStorage), no se envía a ningún lado. */
(function () {
  'use strict';

  var tarjeta = document.querySelector('.container .card.p-4');
  if (!tarjeta) return;
  var etiqueta = tarjeta.querySelector('.badge.bg-secondary');
  var tipo = etiqueta ? etiqueta.textContent.trim() : '';
  if (tipo !== 'Guía práctica' && tipo !== 'Rutina') return;

  // El contenido de la guía vive en .guide-content; ahí están los pasos.
  var contenido = tarjeta.querySelector('.guide-content') || tarjeta;

  // Los pasos vienen escritos de dos formas: lista numerada <ol> o párrafos <p>.
  var pasos = [];
  var regla = null;
  var ol = contenido.querySelector('ol.list-group');
  if (ol) {
    pasos = Array.prototype.slice.call(ol.children).filter(function (el) { return el.tagName === 'LI'; });
    regla = contenido.querySelector('hr');
  } else {
    var reglas = contenido.querySelectorAll('hr');
    regla = reglas.length ? reglas[reglas.length - 1] : null;
    if (regla) {
      var n = regla.nextElementSibling;
      while (n) { if (n.tagName === 'P') pasos.push(n); n = n.nextElementSibling; }
    } else {
      Array.prototype.forEach.call(contenido.children, function (el) {
        if (el.tagName === 'P') pasos.push(el);
      });
    }
  }
  if (pasos.length < 2) return;

  var clave = 'af-pasos:' + (location.pathname.split('/').pop() || 'guia').replace(/\.html$/, '');

  function leer() {
    try { var v = JSON.parse(localStorage.getItem(clave) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  function guardar(lista) {
    try { if (lista.length) localStorage.setItem(clave, JSON.stringify(lista)); else localStorage.removeItem(clave); }
    catch (e) { /* si el navegador no deja guardar, igual funciona durante la visita */ }
  }

  /* ----- Cada paso se convierte en una casilla con su texto ----- */
  var tic = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">' +
            '<path d="M3.5 8.5l3 3 6-7" pathLength="1" fill="none" stroke="currentColor" stroke-width="2.2" ' +
            'stroke-linecap="round" stroke-linejoin="round"/></svg>';
  pasos.forEach(function (el) {
    var contenido = el.innerHTML;
    el.classList.add('paso-fila');
    el.innerHTML = '<label class="paso"><input type="checkbox" class="paso-check">' +
                   '<span class="paso-marca" aria-hidden="true">' + tic + '</span>' +
                   '<span class="paso-texto">' + contenido + '</span></label>';
  });
  var casillas = pasos.map(function (el) { return el.querySelector('.paso-check'); });

  /* ----- Panel de avance, justo debajo de la línea ----- */
  var panel = document.createElement('div');
  panel.className = 'pasos-panel';
  panel.innerHTML =
    '<div class="pasos-cabecera">' +
      '<strong id="pasos-conteo" role="status" aria-live="polite"></strong>' +
      '<button type="button" class="btn btn-link btn-sm p-0" id="pasos-reiniciar" hidden>Empezar de nuevo</button>' +
    '</div>' +
    '<div class="pasos-barra" aria-hidden="true"><span></span></div>' +
    '<p class="pasos-ayuda small mb-0">Marca cada paso a medida que lo vayas haciendo. Se guarda en este dispositivo.</p>' +
    '<p class="pasos-listo mb-0" hidden>¡Listo! Completaste todos los pasos. 💛</p>';
  if (regla) {
    regla.insertAdjacentElement('afterend', panel);
  } else {
    var ancla = pasos[0].parentElement === contenido ? pasos[0] : ol || pasos[0];
    contenido.insertBefore(panel, ancla);
  }

  var conteo = panel.querySelector('#pasos-conteo');
  var relleno = panel.querySelector('.pasos-barra span');
  var reiniciar = panel.querySelector('#pasos-reiniciar');
  var listo = panel.querySelector('.pasos-listo');

  function actualizar() {
    var hechos = casillas.filter(function (c) { return c.checked; }).length;
    var total = casillas.length;
    conteo.textContent = hechos + ' de ' + total + ' pasos';
    relleno.style.transform = 'scaleX(' + (hechos / total) + ')';
    reiniciar.hidden = hechos === 0;
    var completo = hechos === total;
    panel.classList.toggle('completo', completo);
    listo.hidden = !completo;
    casillas.forEach(function (c, i) { pasos[i].classList.toggle('hecho', c.checked); });
    guardar(casillas.map(function (c, i) { return c.checked ? i : -1; }).filter(function (i) { return i >= 0; }));
  }

  // Estado guardado de una visita anterior
  leer().forEach(function (i) { if (casillas[i]) casillas[i].checked = true; });
  actualizar();

  casillas.forEach(function (c, i) {
    c.addEventListener('change', function () {
      var marca = pasos[i].querySelector('.paso-marca');
      if (c.checked) {            // pequeño "pop" solo al marcar (no al restaurar lo guardado)
        marca.classList.remove('pop'); void marca.offsetWidth; marca.classList.add('pop');
      }
      actualizar();
    });
  });
  tarjeta.addEventListener('animationend', function (e) {
    if (e.target.classList && e.target.classList.contains('paso-marca')) e.target.classList.remove('pop');
  }, true);

  reiniciar.addEventListener('click', function () {
    casillas.forEach(function (c) { c.checked = false; });
    actualizar();
  });
})();
