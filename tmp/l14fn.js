

// TEMPORAL (Claude 12-12) carga lunes 14
var LUNES_B64 = "__B64__";
function TEMP_cargaLunes() {
  var P = JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(LUNES_B64), 'application/x-gzip')).getDataAsString('UTF-8'));
  var ss = SpreadsheetApp.openById(CFG.REPARTO_ID), F = '2026-12-14';
  var shC = ss.getSheetByName('REP_CARGA'), shP = ss.getSheetByName('REP_PARADAS'), shPe = ss.getSheetByName('REP_PEDIDOS'), shD = ss.getSheetByName('REP_DETALLE');
  var vC = shC.getDataRange().getDisplayValues(), vP = shP.getDataRange().getDisplayValues();
  if (vC.some(function (r) { return r[0] === F; }) || vP.some(function (r) { return r[0] === F; })) { Logger.log('YA HAY DATOS DEL 14-12: no hago nada'); return; }
  var hayPed = {}; shPe.getDataRange().getDisplayValues().forEach(function (r) { hayPed[String(r[0]).trim()] = 1; });
  var hayDet = {}; shD.getRange(1, 1, shD.getLastRow(), 1).getDisplayValues().forEach(function (r) { hayDet[String(r[0]).trim()] = 1; });
  // 1) REP_CARGA
  shC.getRange(shC.getLastRow() + 1, 1, P.carga.length, 15).setValues(P.carga);
  // 2) REP_PEDIDOS y REP_DETALLE (sin repetir facturas que ya estén)
  var pe = P.peds.filter(function (r) { return !hayPed[r[0]]; }), de = P.det.filter(function (r) { return !hayDet[r[0]]; });
  if (pe.length) shPe.getRange(shPe.getLastRow() + 1, 1, pe.length, 4).setValues(pe);
  if (de.length) shD.getRange(shD.getLastRow() + 1, 1, de.length, 6).setValues(de);
  // 3) REP_PARADAS del 14 (misma lógica que Preparar día)
  var key = function (s) { return String(s || '').replace(/[^0-9kK]/g, '').toUpperCase(); };
  var nums = function (s) { return (String(s || '').match(/\d+/g) || []); };
  var nrm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, ''); };
  var M = tablaReparto_(ss, 'REP_MAESTRA'), porRut = {};
  M.forEach(function (m) { var k = key(m.RUT); (porRut[k] = porRut[k] || []).push(m); });
  var V = {}; ss.getSheetByName('REP_VENDEDORES').getDataRange().getDisplayValues().slice(1).forEach(function (r) { var k = String(r[0]).replace(/\D/g, ''); if (k) V[k] = { n: String(r[1]).trim(), tel: String(r[2]).trim() }; });
  var PED = {}; P.peds.forEach(function (r) { PED[r[0]] = { rut: r[1], terr: (String(r[2]).match(/\((\d+)\)/) || [])[1] || '', vend: String(r[2]).replace(/^\(\d+\)\s*-\s*/, ''), monto: r[3] }; });
  var COLS = vP[0], filas = [], sinGeo = 0, revisar = 0;
  P.carga.forEach(function (c) {
    var PS = String(c[4]).split(/\s*,\s*/), P0 = PED[PS[0]] || {}, cand = porRut[key(c[8])] || [], m = null;
    if (cand.length === 1) m = cand[0];
    else if (cand.length > 1) { var dn = nums(c[10]), best = -1; cand.forEach(function (x) { var sc = 2 * nums(x.Direccion).filter(function (n) { return dn.indexOf(n) >= 0; }).length + (nrm(x.Comuna).slice(0, 8) === nrm(c[11]).slice(0, 8) ? 1 : 0) + (x.Lat ? 1 : 0); if (sc > best) { best = sc; m = x; } }); }
    var geoC = c[12] !== '' && c[13] !== '', lat = geoC ? c[12] : '', lng = geoC ? c[13] : '';
    var rev = /por revisar/.test(c[7]);
    if (!lat) sinGeo++; if (rev) revisar++;
    var o = { Fecha: c[0], Vehiculo: c[1], Parada: c[2], Llega: c[3], Pedido: c[4], Ruta: c[5], Kg: c[6], Quiebre: 'NO', Supermercado: /^smk/i.test(c[5]) ? 'SI' : 'NO',
      RUT: c[8], Cliente: m ? m.Nombre : c[9], Fantasia: m ? m.Fantasia : '', Direccion: c[10], Comuna: c[11], Referencia: m ? m.Referencia : '', Telefono: m ? m.Telefono : '',
      RecepDesde: m ? m.RecepDesde : '', RecepHasta: m ? m.RecepHasta : '', FormaPago: m ? m.FormaPago : '', Lat: lat, Lng: lng,
      GeoEstado: rev ? 'REVISAR' : (lat ? 'OK' : 'SIN GEO'), Obs: rev ? 'Ubicación por revisar: navegar por dirección' : '',
      Monto: PS.reduce(function (a, k) { return a + ((PED[k] || {}).monto || 0); }, 0), Territorio: P0.terr || '', Vendedor: (V[P0.terr] || {}).n || P0.vend || '', VendTel: (V[P0.terr] || {}).tel || '', CodRuta: c[14] };
    filas.push(COLS.map(function (h) { return o[h] === undefined || o[h] === null ? '' : o[h]; }));
  });
  var r0 = shP.getLastRow() + 1, rg = shP.getRange(r0, 1, filas.length, COLS.length);
  rg.setNumberFormat('@');
  shP.getRange(r0, COLS.indexOf('Kg') + 1, filas.length, 1).setNumberFormat('0.0');
  shP.getRange(r0, COLS.indexOf('Lat') + 1, filas.length, 2).setNumberFormat('0.000000');
  rg.setValues(filas);
  // 4) nombres de las rutas para el lunes
  var shK = ss.getSheetByName('REP_CONFIG'), vK = shK.getDataRange().getValues(), ant = '';
  for (var i = 0; i < vK.length; i++) if (String(vK[i][0]).trim() === 'NOMBRES_RUTAS') { ant = vK[i][1]; shK.getRange(i + 1, 2).setValue(P.nombres); }
  SpreadsheetApp.flush();
  Logger.log('OK carga=' + P.carga.length + ' paradas=' + filas.length + ' pedidos=' + pe.length + '/' + P.peds.length + ' detalle=' + de.length + '/' + P.det.length + ' sinGeo=' + sinGeo + ' revisar=' + revisar);
  Logger.log('NOMBRES_RUTAS antes: ' + ant);
}
