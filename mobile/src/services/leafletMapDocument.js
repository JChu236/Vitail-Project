export const LEAFLET_MAP_DOCUMENT = `
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html,body,#map{width:100%;height:100%;margin:0;padding:0;background:#DDD9D0}
    .leaflet-control-attribution{font-size:9px}
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      var VERSION = 1;
      var current = null;
      var marker = null;
      var map = null;
      var route = null;
      var geolocationWatchId = null;

      function post(type, payload, requestId) {
        var message = JSON.stringify({
          version: VERSION,
          direction: 'map-to-native',
          type: type,
          requestId: requestId || null,
          payload: payload || {}
        });
        if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(message);
        else if (window.parent !== window) window.parent.postMessage(message, '*');
      }

      function valid(point) {
        return point && Number.isFinite(point.latitude) && Number.isFinite(point.longitude)
          && Math.abs(point.latitude) <= 90 && Math.abs(point.longitude) <= 180;
      }

      function stopGeolocation() {
        if (geolocationWatchId !== null && navigator.geolocation) {
          navigator.geolocation.clearWatch(geolocationWatchId);
        }
        geolocationWatchId = null;
      }

      function startGeolocation() {
        if (geolocationWatchId !== null) return;
        if (!navigator.geolocation) {
          post('GEO_ERROR', { message: 'WebView geolocation is not available.' });
          return;
        }
        geolocationWatchId = navigator.geolocation.watchPosition(function (fix) {
          post('POSITION', {
            point: {
              latitude: fix.coords.latitude,
              longitude: fix.coords.longitude,
              accuracy: fix.coords.accuracy,
              speed: fix.coords.speed,
              timestamp: fix.timestamp || Date.now()
            }
          });
        }, function (error) {
          post('GEO_ERROR', {
            code: error && error.code,
            message: error && error.message || 'Unable to get WebView location.'
          });
        }, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
      }

      function receive(command) {
        if (!command || command.version !== VERSION || command.direction !== 'native-to-map') {
          post('ERROR', { reason: 'invalid-command' }, command && command.requestId);
          return;
        }
        try {
          if (command.type === 'SET_POSITION') {
            var point = command.payload && command.payload.point;
            if (!valid(point)) throw new Error('invalid-position');
            current = [point.latitude, point.longitude];
            if (!marker) {
              marker = L.circleMarker(current, {
                radius: 9, color: '#FFFFFF', weight: 3,
                fillColor: '#0F4C81', fillOpacity: 1
              }).addTo(map);
            } else marker.setLatLng(current);
            if (command.payload.center) map.setView(current, Math.max(map.getZoom(), 16));
          } else if (command.type === 'SET_PATH') {
            var points = Array.isArray(command.payload && command.payload.points)
              ? command.payload.points.filter(valid).map(function (p) { return [p.latitude, p.longitude]; })
              : [];
            route.setLatLngs(points);
          } else if (command.type === 'CENTER_USER') {
            if (current) map.setView(current, Math.max(map.getZoom(), 16));
          } else if (command.type === 'SET_MODE') {
            document.body.dataset.mode = String(command.payload && command.payload.mode || 'idle');
          } else if (command.type === 'SET_GEOLOCATION') {
            if (command.payload && command.payload.enabled) startGeolocation();
            else stopGeolocation();
          } else throw new Error('unknown-command');
          post('ACK', { commandType: command.type }, command.requestId);
        } catch (error) {
          post('ERROR', { reason: error && error.message || 'command-failed' }, command.requestId);
        }
      }

      window.VitailMap = { receive: receive };
      window.addEventListener('message', function (event) { receive(event.data); });

      try {
        map = L.map('map', { zoomControl: true }).setView([0, 0], 2);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);
        route = L.polyline([], { color: '#CD533B', weight: 5, opacity: 0.9 }).addTo(map);
        setTimeout(function () {
          map.invalidateSize();
          post('READY', { leafletVersion: L.version });
        }, 0);
      } catch (error) {
        post('ERROR', { reason: error && error.message || 'map-start-failed' });
      }
    })();
  </script>
</body>
</html>`;
