/* Apoyo Familias — movimiento con calma.
   Si el JavaScript falla, el sitio sigue funcionando: todo lo de aquí es un extra. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. Avisos suaves en vez de alert() ---------- */
  var avisoEl = document.createElement('div');
  avisoEl.className = 'toast-soft';
  avisoEl.setAttribute('role', 'status');
  avisoEl.setAttribute('aria-live', 'polite');
  document.body.appendChild(avisoEl);
  var avisoTimer;
  window.alert = function (mensaje) {
    clearTimeout(avisoTimer);
    avisoEl.classList.remove('show');
    avisoEl.textContent = String(mensaje);
    void avisoEl.offsetWidth;
    avisoEl.classList.add('show');
    avisoTimer = setTimeout(function () { avisoEl.classList.remove('show'); }, 4200);
  };

  /* ---------- 2. Barra de lectura con los colores del infinito ---------- */
  var barra = document.createElement('div');
  barra.className = 'read-progress';
  barra.setAttribute('aria-hidden', 'true');
  document.body.appendChild(barra);
  var pendiente = false;
  function actualizarBarra() {
    pendiente = false;
    var largo = document.documentElement.scrollHeight - window.innerHeight;
    if (largo < window.innerHeight * 0.4) { barra.classList.remove('on'); return; }
    var avance = Math.min(1, Math.max(0, window.scrollY / largo));
    barra.classList.toggle('on', window.scrollY > 24);
    barra.style.transform = 'scaleX(' + avance + ')';
  }
  window.addEventListener('scroll', function () {
    if (!pendiente) { pendiente = true; requestAnimationFrame(actualizarBarra); }
  }, { passive: true });
  window.addEventListener('resize', actualizarBarra);
  actualizarBarra();

  /* ---------- 3. Números que suben al llegar a "En números" ---------- */
  var cifras = document.querySelectorAll('.stat-card h2');
  if (cifras.length && !reduce && 'IntersectionObserver' in window) {
    var finales = [];
    var observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        observador.unobserve(en.target);
        contar(en.target);
      });
    }, { threshold: 0.6 });

    cifras.forEach(function (el, i) {
      var m = el.textContent.trim().match(/^(\d+)(.*)$/);
      if (!m) return;
      finales.push([el, el.textContent]);
      el.dataset.meta = m[1];
      el.dataset.resto = m[2];
      el.dataset.pos = i;
      el.textContent = '0' + m[2];
      observador.observe(el);
    });

    window.addEventListener('beforeprint', function () {
      finales.forEach(function (par) { par[0].textContent = par[1]; });
    });
  }

  function contar(el) {
    var meta = parseInt(el.dataset.meta, 10);
    var resto = el.dataset.resto;
    var inicio = performance.now() + (el.dataset.pos % 4) * 90;
    var duracion = 900;
    function paso(ahora) {
      var p = Math.min(1, Math.max(0, (ahora - inicio) / duracion));
      var suave = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(meta * suave) + resto;
      if (p < 1) requestAnimationFrame(paso);
    }
    requestAnimationFrame(paso);
  }

  /* ---------- 4. Cerrar los avisos flash después de un rato ---------- */
  document.querySelectorAll('.alert-dismissible').forEach(function (alerta) {
    setTimeout(function () {
      if (!alerta.isConnected) return;
      alerta.classList.remove('show');
      setTimeout(function () { alerta.remove(); }, 250);
    }, 7000);
  });
})();
