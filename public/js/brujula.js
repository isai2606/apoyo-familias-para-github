/* =========================================================================
   APOYO FAMILIAS — BRÚJULA
   Comportamiento progresivo. Si este archivo falla, el sitio sigue leyéndose.
   ========================================================================= */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* -----------------------------------------------------------------------
     1. Navegación móvil
     ----------------------------------------------------------------------- */
  var head = document.querySelector('[data-site-head]');
  var menuToggle = document.querySelector('[data-menu-toggle]');
  var menu = document.getElementById('menu-principal');

  function setMenu(open) {
    if (!head || !menuToggle) return;
    head.setAttribute('data-menu-open', open ? 'true' : 'false');
    menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    document.body.classList.toggle('menu-open', open);
    if (open && menu) {
      var first = menu.querySelector('a, button, input, select');
      if (first) window.setTimeout(function () { first.focus(); }, 60);
    }
  }

  if (menuToggle) {
    setMenu(false);
    menuToggle.addEventListener('click', function () {
      setMenu(head && head.getAttribute('data-menu-open') !== 'true');
    });

    if (menu) {
      menu.addEventListener('click', function (event) {
        if (event.target.closest('a')) setMenu(false);
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && head && head.getAttribute('data-menu-open') === 'true') {
        setMenu(false);
        menuToggle.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 980 && head && head.getAttribute('data-menu-open') === 'true') {
        setMenu(false);
      }
    });
  }

  /* -----------------------------------------------------------------------
     2. Filtros que se aplican solos
     ----------------------------------------------------------------------- */
  document.querySelectorAll('form[data-filters]').forEach(function (form) {
    form.querySelectorAll('select').forEach(function (select) {
      select.addEventListener('change', function () {
        if (typeof form.requestSubmit === 'function') form.requestSubmit();
        else form.submit();
      });
    });
  });

  /* -----------------------------------------------------------------------
     3. Avisos: cerrar y desaparecer
     ----------------------------------------------------------------------- */
  document.querySelectorAll('[data-flash]').forEach(function (flash) {
    var close = flash.querySelector('[data-flash-close]');
    function dismiss() {
      flash.style.opacity = '0';
      flash.style.transform = 'translateY(-6px)';
      window.setTimeout(function () { flash.remove(); }, 220);
    }
    if (close) close.addEventListener('click', dismiss);
    window.setTimeout(dismiss, 9000);
  });

  /* -----------------------------------------------------------------------
     4. Formularios: confirmación y doble envío
     ----------------------------------------------------------------------- */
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
        button.textContent = 'Guardando…';
      }
    });
  });

  document.querySelectorAll('form[data-submit-once]').forEach(function (form) {
    form.addEventListener('submit', function () {
      var button = form.querySelector('button[type="submit"]');
      if (button) {
        button.disabled = true;
        button.dataset.sent = 'true';
      }
    });
  });

  /* -----------------------------------------------------------------------
     5. Pasos de una guía práctica o rutina
     ----------------------------------------------------------------------- */
  function initSteps() {
    var root = document.querySelector('[data-steps]');
    if (!root) return;

    var type = root.getAttribute('data-guide-type') || '';
    if (type !== 'Guía práctica' && type !== 'Rutina') return;

    var content = root.querySelector('.prose') || root;
    var list = content.querySelector('ol.list-group') || content.querySelector('ol');
    var steps = [];
    var anchor = null;

    if (list) {
      steps = Array.prototype.slice.call(list.children).filter(function (el) {
        return el.tagName === 'LI';
      });
      anchor = list;
    } else {
      var rules = content.querySelectorAll('hr');
      var rule = rules.length ? rules[rules.length - 1] : null;
      if (rule) {
        var node = rule.nextElementSibling;
        while (node) {
          if (node.tagName === 'P') steps.push(node);
          node = node.nextElementSibling;
        }
        anchor = rule.nextElementSibling;
      } else {
        Array.prototype.forEach.call(content.children, function (el) {
          if (el.tagName === 'P') steps.push(el);
        });
        anchor = steps[0] || null;
      }
    }

    if (steps.length < 2) return;

    var slug = root.getAttribute('data-guide-slug') || 'guia';
    var storageKey = 'af-brujula-pasos:' + slug;
    var checkIcon =
      '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" ' +
      'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    function read() {
      try {
        var value = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
        return Array.isArray(value) ? value : [];
      } catch (error) {
        return [];
      }
    }

    function save(done) {
      try {
        if (done.length) window.localStorage.setItem(storageKey, JSON.stringify(done));
        else window.localStorage.removeItem(storageKey);
      } catch (error) {
        /* Si el navegador no permite guardar, la visita sigue funcionando. */
      }
    }

    var checkboxes = steps.map(function (step) {
      var original = step.innerHTML;
      step.classList.add('step-row', 'paso-fila');
      step.innerHTML =
        '<label class="step">' +
        '<input type="checkbox" class="step-check">' +
        '<span class="step-mark" aria-hidden="true">' + checkIcon + '</span>' +
        '<span class="step-text">' + original + '</span>' +
        '</label>';
      return step.querySelector('.step-check');
    });

    var panel = document.createElement('div');
    panel.className = 'steps-panel';
    panel.innerHTML =
      '<div class="steps-panel__head">' +
      '<strong class="steps-count" role="status" aria-live="polite"></strong>' +
      '<button type="button" class="steps-reset" hidden>Empezar de nuevo</button>' +
      '</div>' +
      '<div class="steps-bar" aria-hidden="true"><span></span></div>' +
      '<p class="steps-help">Marca cada paso a medida que lo vayas haciendo. Se guarda solo en este dispositivo.</p>' +
      '<p class="steps-ready" hidden>Listo. Completaste todos los pasos.</p>';

    if (anchor) anchor.parentNode.insertBefore(panel, anchor);
    else content.insertBefore(panel, content.firstChild);

    var count = panel.querySelector('.steps-count');
    var bar = panel.querySelector('.steps-bar span');
    var reset = panel.querySelector('.steps-reset');
    var ready = panel.querySelector('.steps-ready');

    function update(animate) {
      var done = 0;
      checkboxes.forEach(function (checkbox, index) {
        var step = steps[index];
        if (checkbox.checked) {
          done += 1;
          step.classList.add('is-done');
        } else {
          step.classList.remove('is-done');
        }
      });
      count.textContent = done + ' de ' + checkboxes.length + ' pasos';
      bar.style.transform = 'scaleX(' + (checkboxes.length ? done / checkboxes.length : 0) + ')';
      reset.hidden = done === 0;
      ready.hidden = done !== checkboxes.length;
      panel.classList.toggle('is-complete', done === checkboxes.length);
      save(
        checkboxes
          .map(function (checkbox, index) { return checkbox.checked ? index : -1; })
          .filter(function (index) { return index >= 0; }),
      );
      if (animate && !reduceMotion) {
        var checked = checkboxes[done - 1];
        if (checked) {
          var mark = checked.parentElement.querySelector('.step-mark');
          if (mark) {
            mark.classList.remove('pop');
            void mark.offsetWidth;
            mark.classList.add('pop');
          }
        }
      }
    }

    read().forEach(function (index) {
      if (checkboxes[index]) checkboxes[index].checked = true;
    });
    update(false);

    checkboxes.forEach(function (checkbox) {
      checkbox.addEventListener('change', function () { update(true); });
    });

    reset.addEventListener('click', function () {
      checkboxes.forEach(function (checkbox) { checkbox.checked = false; });
      update(false);
    });
  }

  initSteps();

  /* -----------------------------------------------------------------------
     6. Mapa de la red de apoyo
     ----------------------------------------------------------------------- */
  var PIN_COLORS = {
    Especialista: '#1d44d8',
    Colegio: '#ef5334',
    Centro: '#0c6b58',
    'Centro de salud': '#0c6b58',
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initMaps() {
    if (!window.L) return;

    var maps = [];

    document.querySelectorAll('[data-map]').forEach(function (element) {
      var raw = element.getAttribute('data-map-points') || '[]';
      var points = [];
      try {
        points = JSON.parse(raw);
      } catch (error) {
        points = [];
      }

      var map = window.L.map(element, {
        scrollWheelZoom: false,
        zoomControl: true,
        attributionControl: true,
      });

      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      var markers = {};

      points.forEach(function (point) {
        if (!Number.isFinite(Number(point.lat)) || !Number.isFinite(Number(point.lng))) return;
        var color = PIN_COLORS[point.kind] || '#1d44d8';
        var icon = window.L.divIcon({
          className: 'map-pin-shell',
          html: '<span class="map-pin" style="--pin:' + color + '"></span>',
          iconSize: [24, 24],
          iconAnchor: [12, 12],
          popupAnchor: [0, -13],
        });

        var marker = window.L.marker([Number(point.lat), Number(point.lng)], {
          icon: icon,
          title: point.name,
          alt: point.name,
          riseOnHover: true,
        }).addTo(map);

        var phone = point.phone
          ? '<span class="map-popup__meta">' + escapeHtml(point.phone) + '</span>'
          : '';
        var link = point.url
          ? '<a class="map-popup__link" href="' + escapeHtml(point.url) + '">Ver ficha</a>'
          : '';

        marker.bindPopup(
          '<span class="map-popup__kind">' + escapeHtml(point.kind) + '</span>' +
            '<span class="map-popup__name">' + escapeHtml(point.name) + '</span>' +
            '<span class="map-popup__meta">' + escapeHtml(point.detail || '') + '</span>' +
            '<span class="map-popup__meta">' + escapeHtml(point.commune || '') + '</span>' +
            phone +
            link,
          { closeButton: true, maxWidth: 250 },
        );

        if (point.id) markers[point.id] = marker;
      });

      if (points.length === 1) {
        map.setView([points[0].lat, points[0].lng], 14);
      } else if (points.length > 1) {
        var bounds = window.L.latLngBounds(points.map(function (point) {
          return [point.lat, point.lng];
        }));
        map.fitBounds(bounds, { padding: [34, 34], maxZoom: 14 });
      } else {
        map.setView([-33.47, -70.63], 11);
      }

      map.on('click', function () {
        map.scrollWheelZoom.enable();
      });

      maps.push({ element: element, map: map, markers: markers });
    });

    window.apoyoMaps = maps;

    document.querySelectorAll('[data-map-focus]').forEach(function (button) {
      button.addEventListener('click', function () {
        var id = button.getAttribute('data-map-focus');
        var target = maps.find(function (entry) { return entry.markers[id]; });
        if (!target) return;
        var marker = target.markers[id];
        target.element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        window.setTimeout(function () {
          target.map.flyTo(marker.getLatLng(), 15, { duration: reduceMotion ? 0 : 0.7 });
          marker.openPopup();
        }, reduceMotion ? 0 : 280);
      });
    });

    var hash = window.location.hash.replace('#', '');
    if (hash) {
      maps.forEach(function (entry) {
        var marker = entry.markers[hash];
        if (marker) {
          window.setTimeout(function () {
            entry.map.flyTo(marker.getLatLng(), 15, { duration: 0 });
            marker.openPopup();
          }, 450);
        }
      });
    }
  }

  initMaps();

  /* -----------------------------------------------------------------------
     7. Aparición suave al desplazarse
     ----------------------------------------------------------------------- */
  var revealItems = document.querySelectorAll('[data-reveal]');
  if (revealItems.length) {
    if (reduceMotion || !('IntersectionObserver' in window)) {
      revealItems.forEach(function (item) { item.classList.add('is-in'); });
    } else {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          });
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
      );
      revealItems.forEach(function (item) { observer.observe(item); });
    }
  }

  /* -----------------------------------------------------------------------
     8. Marca de JavaScript activo (para animaciones)
     ----------------------------------------------------------------------- */
  document.documentElement.classList.add('js');
})();
