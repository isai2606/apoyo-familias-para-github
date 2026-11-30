/* Apoyo Familias — capa de demostración estática.
 *
 * Esta demo no tiene backend. Este archivo:
 *   1. Abre un menú flotante para recorrer todas las pantallas exportadas.
 *   2. Resuelve en el navegador los filtros de guías, beneficios y directorios.
 *   3. Intercepta los formularios: ingreso y registro simulan entrar al
 *      dashboard; el resto muestra un aviso de "demo visual".
 */
(function () {
  'use strict';

  var FLASH_KEY = 'apoyoDemoFlash';
  var SEEN_KEY = 'apoyoDemoSeen';
  var path = window.location.pathname.replace(/\/+$/, '') || '/';

  function clean(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function deaccent(value) {
    return clean(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function field(form, name) {
    var el = form.querySelector('[name="' + name + '"]');
    return el ? String(el.value || '').trim() : '';
  }

  function setFlash(message) {
    try {
      window.sessionStorage.setItem(FLASH_KEY, message);
    } catch (error) {
      /* almacenamiento bloqueado: el aviso simplemente no se conserva */
    }
  }

  function readFlash() {
    try {
      var message = window.sessionStorage.getItem(FLASH_KEY);
      if (message) window.sessionStorage.removeItem(FLASH_KEY);
      return message;
    } catch (error) {
      return null;
    }
  }

  function showNotice(message) {
    // motion.js reemplaza alert() por un aviso suave; si no está, se usa alert.
    window.alert('Demo visual: ' + message);
  }

  /* ------------------------------------------------------------------ */
  /* menú flotante                                                       */
  /* ------------------------------------------------------------------ */

  var fab = document.querySelector('[data-demo-menu]');
  var toggle = document.getElementById('demo-menu-toggle');
  var panel = document.getElementById('demo-menu-panel');

  function setOpen(open) {
    if (!toggle || !panel) return;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    fab.classList.toggle('is-open', open);
    if (open) {
      var first = panel.querySelector('a');
      if (first) window.setTimeout(function () { first.focus(); }, 40);
    }
  }

  if (toggle && panel) {
    toggle.addEventListener('click', function () {
      setOpen(panel.hidden);
    });

    document.addEventListener('click', function (event) {
      if (!fab.contains(event.target)) setOpen(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') setOpen(false);
    });

    var bestMatch = '';
    panel.querySelectorAll('[data-demo-nav]').forEach(function (link) {
      var target = link.getAttribute('data-demo-nav');
      var matches = target === '/' ? path === '/' : path === target || path.indexOf(target + '/') === 0;
      if (matches && target.length > bestMatch.length) bestMatch = target;
    });
    panel.querySelectorAll('[data-demo-nav]').forEach(function (link) {
      if (link.getAttribute('data-demo-nav') === bestMatch) {
        link.classList.add('is-active');
        link.setAttribute('aria-current', 'page');
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* filtros de guías                                                    */
  /* ------------------------------------------------------------------ */

  function ensureGuideClear(form) {
    var status = document.querySelector('.results-bar') || document.querySelector('.guias-estado');
    if (!status) return null;
    var clear = document.getElementById('demo-guias-clear');
    if (!clear) {
      clear = document.createElement('button');
      clear.type = 'button';
      clear.id = 'demo-guias-clear';
      clear.className = 'btn btn-link btn-sm p-0';
      clear.textContent = 'Limpiar filtros';
      clear.addEventListener('click', function () {
        form.querySelectorAll('select').forEach(function (select) { select.value = ''; });
        var search = form.querySelector('[name="q"]');
        if (search) search.value = '';
        applyGuides(form);
      });
      status.appendChild(clear);
    }
    return clear;
  }

  function applyGuides(form) {
    var items = Array.prototype.slice.call(document.querySelectorAll('.guia-item'));
    var diagnosis = deaccent(field(form, 'diagnostico'));
    var situation = deaccent(field(form, 'situacion'));
    var type = deaccent(field(form, 'tipo'));
    var search = deaccent(field(form, 'q'));
    var shown = 0;

    items.forEach(function (item) {
      var dx = deaccent(item.getAttribute('data-dx'));
      var situations = String(item.getAttribute('data-sit') || '')
        .split('|')
        .map(deaccent);
      var itemType = deaccent(item.getAttribute('data-tipo'));
      var text = deaccent(item.textContent);

      var ok =
        (!diagnosis || dx === diagnosis) &&
        (!situation || situations.indexOf(situation) !== -1) &&
        (!type || itemType === type) &&
        (!search || text.indexOf(search) !== -1);

      item.hidden = !ok;
      if (ok) shown += 1;
    });

    var count = document.getElementById('guias-conteo');
    if (count) count.textContent = 'Mostrando ' + shown + ' de ' + items.length + ' guías';

    var clear = ensureGuideClear(form);
    var active = Boolean(diagnosis || situation || type || search);
    if (clear) clear.hidden = !active;

    var empty = document.getElementById('demo-guias-vacio');
    var list = document.getElementById('guias-lista');
    if (!empty && list) {
      empty = document.createElement('div');
      empty.id = 'demo-guias-vacio';
      empty.className = 'card p-4 text-center mt-3';
      empty.innerHTML =
        '<div class="fs-3 mb-1" aria-hidden="true">∅</div>' +
        '<strong>No encontramos guías con esos filtros</strong>' +
        '<p class="text-muted mb-3">Prueba quitando alguno, o buscando con otras palabras.</p>' +
        '<div><button class="btn btn-primary btn-sm" type="button" id="demo-guias-reset">Ver todas las guías</button></div>';
      list.parentNode.insertBefore(empty, list.nextSibling);
      var reset = document.getElementById('demo-guias-reset');
      if (reset) {
        reset.addEventListener('click', function () {
          form.querySelectorAll('select').forEach(function (select) { select.value = ''; });
          var search = form.querySelector('[name="q"]');
          if (search) search.value = '';
          applyGuides(form);
          form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    }
    if (empty) empty.hidden = shown !== 0;
  }

  /* ------------------------------------------------------------------ */
  /* filtros de beneficios                                               */
  /* ------------------------------------------------------------------ */

  function applyBenefits(form) {
    var scope = deaccent(field(form, 'alcance'));
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-demo-scope]'));
    var shown = 0;

    cards.forEach(function (card) {
      var ok = !scope || deaccent(card.getAttribute('data-demo-scope')) === scope;
      card.hidden = !ok;
      if (ok) shown += 1;
    });

    var status = Array.prototype.slice.call(form.querySelectorAll('.filter-note, small')).find(function (small) {
      return /mostrando/i.test(small.textContent) && /registros/i.test(small.textContent);
    });
    if (status) {
      status.textContent = status.textContent.replace(
        /Mostrando\s+\d+\s+de\s+\d+\s+registros/i,
        'Mostrando ' + shown + ' de ' + cards.length + ' registros',
      );
    }
  }

  /* ------------------------------------------------------------------ */
  /* filtros de red de apoyo y hospitales                                */
  /* ------------------------------------------------------------------ */

  function matchText(card, search) {
    if (!search) return true;
    return String(card.getAttribute('data-demo-search') || '').indexOf(search) !== -1;
  }

  function matchCommune(card, commune) {
    if (!commune) return true;
    return deaccent(card.getAttribute('data-demo-commune')) === commune;
  }

  function matchAttention(card, attention) {
    if (!attention) return true;
    var value = deaccent(card.getAttribute('data-demo-attention'));
    return value === attention || value === 'publico y privado';
  }

  function matchDependency(card, dependency) {
    if (!dependency) return true;
    return deaccent(card.getAttribute('data-demo-dependency')) === dependency;
  }

  function updateSectionCount(section, shown) {
    if (!section) return;
    var paragraph = Array.prototype.slice.call(section.querySelectorAll('p')).find(function (item) {
      return /encontrado/i.test(item.textContent);
    });
    if (paragraph) {
      paragraph.textContent = paragraph.textContent.replace(/^\s*\d+/, String(shown));
    }
  }

  function ensureEmptyState(parent, id, message) {
    if (!parent) return null;
    var empty = document.getElementById(id);
    if (!empty) {
      empty = document.createElement('div');
      empty.id = id;
      empty.className = 'card p-4 text-center text-muted demo-empty';
      empty.innerHTML = message;
      parent.appendChild(empty);
    }
    return empty;
  }

  function updateTopBadge(shownSpecialists, shownSchools) {
    var badge = document.querySelector('.page-head-meta');
    if (!badge) return;
    badge.textContent =
      shownSpecialists + (shownSpecialists === 1 ? ' especialista' : ' especialistas') +
      ' · ' +
      shownSchools + (shownSchools === 1 ? ' colegio' : ' colegios');
  }

  function applyRed(form) {
    var commune = deaccent(field(form, 'comuna'));
    var attention = deaccent(field(form, 'atencion'));
    var dependency = deaccent(field(form, 'dependencia'));
    var search = deaccent(field(form, 'q'));

    var specialists = Array.prototype.slice.call(
      document.querySelectorAll('#especialistas [data-demo-kind="specialist"]'),
    );
    var schools = Array.prototype.slice.call(
      document.querySelectorAll('#colegios [data-demo-kind="school"]'),
    );

    var shownSpecialists = 0;
    specialists.forEach(function (card) {
      var ok =
        matchCommune(card, commune) &&
        matchAttention(card, attention) &&
        matchText(card, search);
      card.hidden = !ok;
      if (ok) shownSpecialists += 1;
    });

    var shownSchools = 0;
    schools.forEach(function (card) {
      var ok =
        matchCommune(card, commune) &&
        matchDependency(card, dependency) &&
        matchText(card, search);
      card.hidden = !ok;
      if (ok) shownSchools += 1;
    });

    updateSectionCount(document.getElementById('especialistas'), shownSpecialists);
    updateSectionCount(document.getElementById('colegios'), shownSchools);
    updateTopBadge(shownSpecialists, shownSchools);

    var specEmpty = ensureEmptyState(
      document.getElementById('especialistas'),
      'demo-especialistas-vacio',
      'No encontramos especialistas con esos filtros. <a href="/red-apoyo#especialistas">Ver todos</a>.',
    );
    if (specEmpty) specEmpty.hidden = shownSpecialists !== 0;

    var schoolEmpty = ensureEmptyState(
      document.getElementById('colegios'),
      'demo-colegios-vacio',
      'No encontramos colegios con esos filtros. <a href="/red-apoyo#colegios">Ver todos</a>.',
    );
    if (schoolEmpty) schoolEmpty.hidden = shownSchools !== 0;
  }

  function updateHospitalBadge(shown) {
    var badge = document.querySelector('.page-head-meta');
    if (badge) badge.textContent = shown + (shown === 1 ? ' recinto' : ' recintos');
  }

  function applyHospitals(form) {
    var commune = deaccent(field(form, 'comuna'));
    var attention = deaccent(field(form, 'atencion'));
    var search = deaccent(field(form, 'q'));
    var cards = Array.prototype.slice.call(
      document.querySelectorAll('[data-demo-kind="hospital"]'),
    );
    var shown = 0;

    cards.forEach(function (card) {
      var ok =
        matchCommune(card, commune) &&
        matchAttention(card, attention) &&
        matchText(card, search);
      card.hidden = !ok;
      if (ok) shown += 1;
    });

    updateHospitalBadge(shown);

    var resultCount = document.querySelector('.results-count');
    if (resultCount) {
      resultCount.textContent = shown + (shown === 1 ? ' recinto encontrado' : ' recintos encontrados');
    }

    var parent = cards.length ? cards[0].parentNode : null;
    var empty = ensureEmptyState(
      parent,
      'demo-hospitales-vacio',
      'No encontramos recintos con esos filtros. <a href="/hospitales">Ver todos</a>.',
    );
    if (empty) empty.hidden = shown !== 0;
  }

  /* ------------------------------------------------------------------ */
  /* formularios                                                         */
  /* ------------------------------------------------------------------ */

  function filterType(form) {
    var action = String(form.getAttribute('action') || '').split('?')[0];
    if (form.getAttribute('data-filters') === 'guias' || action === '/guias') return 'guias';
    if (action === '/beneficios') return 'beneficios';
    if (action === '/red-apoyo') return 'red';
    if (action === '/hospitales') return 'hospitales';
    return null;
  }

  function applyFilter(type, form) {
    if (type === 'guias') applyGuides(form);
    else if (type === 'beneficios') applyBenefits(form);
    else if (type === 'red') applyRed(form);
    else if (type === 'hospitales') applyHospitals(form);
  }

  function enterDemo(form, target, message) {
    var button = form.querySelector('button[type="submit"]');
    if (button) {
      button.disabled = true;
      button.textContent = target === '/dashboard' ? 'Entrando…' : 'Abriendo…';
    }
    setFlash(message);
    window.setTimeout(function () {
      window.location.href = target;
    }, 320);
  }

  function handlePost(action) {
    if (action === '/logout') {
      setFlash('saliste de la demo. Puedes volver a entrar desde el menú Demo.');
      window.location.href = '/';
      return;
    }

    if (action === '/login') {
      enterDemo(
        document.querySelector('form[action="/login"]') || document.createElement('form'),
        '/dashboard',
        'ingresaste con la cuenta de familia de ejemplo. Este dashboard es visual: no hay sesión real.',
      );
      return;
    }

    if (action === '/register') {
      enterDemo(
        document.querySelector('form[action="/register"]') || document.createElement('form'),
        '/dashboard',
        'cuenta creada solo para la demo visual. Te mostramos el dashboard de ejemplo.',
      );
      return;
    }

    if (action.indexOf('/admin') === 0) {
      showNotice('las acciones de administración no modifican datos en esta demo.');
      return;
    }

    if (action.indexOf('/comentarios') !== -1) {
      showNotice('los comentarios no se publican en esta demo.');
      return;
    }

    if (action.indexOf('/dashboard') === 0) {
      showNotice('las fichas, hitos y controles no se guardan en esta demo.');
      return;
    }

    if (action.indexOf('/red-apoyo') === 0 || action.indexOf('/hospitales') === 0) {
      showNotice('los aportes a la red de apoyo son visuales y no se guardan en esta demo.');
      return;
    }

    showNotice('este formulario es parte del recorrido visual y no guarda cambios.');
  }

  document.addEventListener(
    'submit',
    function (event) {
      var form = event.target;
      if (!form || form.tagName !== 'FORM') return;

      var method = String(form.getAttribute('method') || 'get').toLowerCase();
      var action = String(form.getAttribute('action') || window.location.pathname).split('?')[0];

      if (method === 'post') {
        event.preventDefault();
        event.stopImmediatePropagation();
        handlePost(action);
        return;
      }

      var type = filterType(form);
      if (type) {
        event.preventDefault();
        event.stopImmediatePropagation();
        applyFilter(type, form);
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      showNotice('esta acción es visual y no envía datos.');
    },
    true,
  );

  // Los selects y búsquedas aplican el filtro al instante. filters.js ya
  // envía el formulario al cambiar; la captura de submit lo evita y filtra.
  document.querySelectorAll('form').forEach(function (form) {
    var type = filterType(form);
    if (!type) return;
    var handler = function () { applyFilter(type, form); };
    form.querySelectorAll('select, input[type="search"]').forEach(function (control) {
      control.addEventListener('change', handler);
      control.addEventListener('input', handler);
    });
  });

  /* ------------------------------------------------------------------ */
  /* mensajes de bienvenida                                              */
  /* ------------------------------------------------------------------ */

  var flash = readFlash();
  if (flash) {
    window.setTimeout(function () { showNotice(flash); }, 450);
  } else if (path === '/') {
    var seen = false;
    try {
      seen = window.sessionStorage.getItem(SEEN_KEY) === '1';
      window.sessionStorage.setItem(SEEN_KEY, '1');
    } catch (error) {
      /* sin almacenamiento, se muestra igual */
    }
    if (!seen) {
      window.setTimeout(function () {
        showNotice('usa el botón Demo para recorrer todas las pantallas. Los formularios y filtros no guardan cambios.');
      }, 900);
    }
  }
})();
