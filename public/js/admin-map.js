/* Apoyo Familias — mapa del panel de gestión.
   Permite fijar la ubicación exacta de un aporte haciendo clic o arrastrando el pin. */
(function () {
  'use strict';

  var element = document.querySelector('[data-admin-map]');
  if (!element || !window.L) return;

  var latInput = document.querySelector('[data-admin-lat]');
  var lngInput = document.querySelector('[data-admin-lng]');
  var status = document.querySelector('[data-admin-map-status]');

  function toNumber(value) {
    var parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  var lat = toNumber(element.getAttribute('data-lat'));
  var lng = toNumber(element.getAttribute('data-lng'));
  var fallbackLat = toNumber(element.getAttribute('data-fallback-lat'));
  var fallbackLng = toNumber(element.getAttribute('data-fallback-lng'));
  if (fallbackLat === null) fallbackLat = -33.4489;
  if (fallbackLng === null) fallbackLng = -70.6693;

  var hasPoint = lat !== null && lng !== null;

  var map = window.L.map(element, {
    scrollWheelZoom: true,
    zoomControl: true,
  });

  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);

  map.setView(hasPoint ? [lat, lng] : [fallbackLat, fallbackLng], hasPoint ? 16 : 13);

  var marker = window.L.marker(hasPoint ? [lat, lng] : [fallbackLat, fallbackLng], {
    draggable: true,
    title: 'Ubicación del lugar',
    alt: 'Ubicación del lugar',
  }).addTo(map);

  function setPoint(nextLat, nextLng, fromMarker) {
    var fixedLat = Number(nextLat.toFixed(6));
    var fixedLng = Number(nextLng.toFixed(6));

    if (latInput) latInput.value = fixedLat;
    if (lngInput) lngInput.value = fixedLng;

    if (status) {
      status.textContent =
        'Ubicación fijada: ' + fixedLat + ', ' + fixedLng + '. Puedes ajustarla o guardar.';
    }

    if (!fromMarker) marker.setLatLng([fixedLat, fixedLng]);
  }

  marker.on('dragend', function () {
    var point = marker.getLatLng();
    setPoint(point.lat, point.lng, true);
  });

  map.on('click', function (event) {
    setPoint(event.latlng.lat, event.latlng.lng, false);
  });
})();
