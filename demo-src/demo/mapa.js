/* Mapa de la red de apoyo (demo estática).
 * Requiere Leaflet (/vendor/leaflet/leaflet.js) cargado antes.
 * Las ubicaciones son referenciales y de ejemplo: no son direcciones verificadas.
 * El exportador reemplaza el mapa del sitio por este archivo (ver export-static-demo.js). */
(function () {
  var cont = document.getElementById('mapa');
  if (!cont || typeof L === 'undefined') return;

  // Estilo móvil + leyenda con filtros (se crean aquí para no depender del HTML exportado)
  var st = document.createElement('style');
  st.textContent = '@media (max-width:576px){#mapa{height:480px !important}}';
  document.head.appendChild(st);

  var cab = document.querySelector('.mapa-header');
  if (cab && !document.getElementById('mapa-leyenda')) {
    var leg = document.createElement('div');
    leg.id = 'mapa-leyenda';
    leg.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px 16px;margin-top:10px;font-size:.88rem;';
    [['Especialista', '#C65D3B', 'Especialistas'], ['Colegio PIE', '#4F7A5A', 'Colegios PIE'], ['Centro de salud', '#2F5FB3', 'Hospitales y centros']].forEach(function (c) {
      var l = document.createElement('label');
      l.style.cssText = 'display:inline-flex;align-items:center;gap:6px;cursor:pointer;';
      l.innerHTML = '<input type="checkbox" data-capa="' + c[0] + '" checked>' +
        '<span style="width:12px;height:12px;border-radius:50%;background:' + c[1] + ';display:inline-block"></span>' +
        c[2] + ' <span data-n="' + c[0] + '" style="color:#6b675d"></span>';
      leg.appendChild(l);
    });
    cab.appendChild(leg);
  }

  var mapa = L.map("mapa").setView([-33.600, -70.600], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
      maxZoom: 19
    }).addTo(mapa);

    // Ubicaciones referenciales de ejemplo (demo). Cada punto tiene su propia coordenada.
    var puntos = [
      // Especialistas (personas)
      {lat: -33.5932, lng: -70.5838, nombre: 'Dr. Esteban Cárdenas', tipo: 'Especialista', comuna: 'Puente Alto', donde: 'Hospital Sótero del Río'},
      {lat: -33.5885, lng: -70.6390, nombre: 'Dra. Carolina Muñoz', tipo: 'Especialista', comuna: 'La Pintana', donde: 'Hospital Padre Hurtado'},
      {lat: -33.5912, lng: -70.6268, nombre: 'Fga. Bárbara Salinas', tipo: 'Especialista', comuna: 'La Pintana', donde: 'CESFAM La Pintana'},
      {lat: -33.6150, lng: -70.5712, nombre: 'Klgo. Matías Fuentes', tipo: 'Especialista', comuna: 'Puente Alto', donde: 'Hospital Padre Hurtado, Clínica Los Alerces'},
      {lat: -33.5778, lng: -70.6355, nombre: 'Ps. Daniela Rojas', tipo: 'Especialista', comuna: 'La Pintana', donde: 'CESFAM La Pintana'},
      {lat: -33.6228, lng: -70.5845, nombre: 'Ps. Rodrigo Vergara', tipo: 'Especialista', comuna: 'Puente Alto', donde: 'CESFAM Puente Alto Sur'},
      {lat: -33.5965, lng: -70.6410, nombre: 'TO Francisca Herrera', tipo: 'Especialista', comuna: 'La Pintana', donde: 'Centro Neurodesarrollo Vida Plena'},
      // Colegios con PIE
      {lat: -33.5820, lng: -70.6445, nombre: 'Colegio Nuevo Amanecer', tipo: 'Colegio PIE', comuna: 'La Pintana'},
      {lat: -33.5895, lng: -70.6205, nombre: 'Escuela Básica Arco Iris', tipo: 'Colegio PIE', comuna: 'La Pintana'},
      {lat: -33.6085, lng: -70.5640, nombre: 'Escuela Básica Cordillera', tipo: 'Colegio PIE', comuna: 'Puente Alto'},
      {lat: -33.6290, lng: -70.5730, nombre: 'Liceo Bicentenario Los Aromos', tipo: 'Colegio PIE', comuna: 'Puente Alto'},
      {lat: -33.5925, lng: -70.5905, nombre: 'Colegio San Rafael', tipo: 'Colegio PIE', comuna: 'Puente Alto'},
      {lat: -33.6010, lng: -70.6330, nombre: 'Escuela Especial Los Alerces', tipo: 'Colegio PIE', comuna: 'La Pintana'},
      // Hospitales, CESFAM y centros
      {lat: -33.5840, lng: -70.6345, nombre: 'CESFAM La Pintana', tipo: 'Centro de salud', comuna: 'La Pintana'},
      {lat: -33.6200, lng: -70.5800, nombre: 'CESFAM Puente Alto Sur', tipo: 'Centro de salud', comuna: 'Puente Alto'},
      {lat: -33.5430, lng: -70.6420, nombre: 'Hospital Padre Hurtado', tipo: 'Centro de salud', comuna: 'San Ramón'},
      {lat: -33.5980, lng: -70.5760, nombre: 'Hospital Sótero del Río', tipo: 'Centro de salud', comuna: 'Puente Alto'},
      {lat: -33.5940, lng: -70.6290, nombre: 'Centro Neurodesarrollo Vida Plena', tipo: 'Centro de salud', comuna: 'La Pintana'},
      {lat: -33.6050, lng: -70.5800, nombre: 'Clínica Los Alerces', tipo: 'Centro de salud', comuna: 'Puente Alto'}
    ];

    var colores = {'Especialista': '#C65D3B', 'Colegio PIE': '#4F7A5A', 'Centro de salud': '#2F5FB3'};
    var capas = {};
    Object.keys(colores).forEach(function(k) { capas[k] = L.layerGroup().addTo(mapa); });

    puntos.forEach(function(p) {
      var esc = function(s) { return String(s).replace(/[&<>"]/g, function(c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
      var html = "<b>" + esc(p.nombre) + "</b><br>" + esc(p.tipo) + " · " + esc(p.comuna) +
                 (p.donde ? "<br><small>Atiende en " + esc(p.donde) + "</small>" : "");
      L.circleMarker([p.lat, p.lng], {
        radius: p.tipo === 'Centro de salud' ? 10 : 8,
        color: '#ffffff', weight: 2, fillColor: colores[p.tipo], fillOpacity: 0.95
      }).bindPopup(html).bindTooltip(esc(p.nombre)).addTo(capas[p.tipo]);
    });

    // Encuadrar todos los puntos
    mapa.fitBounds(L.latLngBounds(puntos.map(function(p) { return [p.lat, p.lng]; })), {padding: [30, 30]});

    // Contadores y filtros por tipo
    document.querySelectorAll('#mapa-leyenda [data-n]').forEach(function(el) {
      var k = el.getAttribute('data-n');
      el.textContent = '(' + puntos.filter(function(p) { return p.tipo === k; }).length + ')';
    });
    document.querySelectorAll('#mapa-leyenda input[data-capa]').forEach(function(cb) {
      cb.addEventListener('change', function() {
        var capa = capas[cb.getAttribute('data-capa')];
        if (cb.checked) { mapa.addLayer(capa); } else { mapa.removeLayer(capa); }
      });
    });
})();
