/* FEVAL GO · lectura de facturas electrónicas de Disvet (PDF de "Impresión Facturas").
   Cada página es una factura; se lee solo la mitad izquierda (la derecha es la copia cedible).
   Se lee por posición (x, y) de cada texto, no por columnas de caracteres. */
(function (G) {
  const num = s => Number(String(s).replace(/\./g, '').replace(',', '.'));
  const near = (a, b, t) => Math.abs(a - b) <= t;

  function facturaDePagina(items, ancho) {
    const L = items.filter(i => i.x < ancho / 2 && String(i.s).trim()).map(i => ({ s: String(i.s).trim(), x: i.x, y: i.y }));
    const nf = L.find(i => /^N[º°o]\s*\d+$/.test(i.s));
    if (!nf) return null;
    const fol = Number(nf.s.replace(/\D/g, ''));
    const pat = L.find(i => i.s === 'Patente');
    if (!pat) return { fol, error: 'sin cabecera' };
    const y0 = pat.y, PASO = 7.88;
    const fila = (x1, x2, k) => L.filter(i => i.x >= x1 && i.x < x2 && near(i.y, y0 - k * PASO, 2.2)).sort((a, b) => a.x - b.x).map(i => i.s).join(' ');
    const izq = k => fila(95, 330, k), med = k => fila(330, 400, k), der = k => fila(440, 600, k);
    const loc = (izq(7).split(/\s+/)[1] || '1');
    const pedRow = L.filter(i => i.x < 60 && i.y < y0 - 60 && i.y > y0 - 100).sort((a, b) => b.y - a.y)[0];
    const ped = pedRow ? pedRow.s : '';
    const forma = pedRow ? L.filter(i => i.x >= 330 && i.x < 600 && near(i.y, pedRow.y, 3)).map(i => i.s).join(' ') : '';
    const fin = L.filter(i => /de [A-ZÁÉÍÓÚ]+ de 20\d\d/.test(i.s) && i.y < y0 - 20).sort((a, b) => b.y - a.y)[0];
    const yFin = fin ? fin.y : 0, yIni = pedRow ? pedRow.y - 3 : y0 - 90;
    const codes = L.filter(i => i.x < 95 && /^\d+\s+\d+$/.test(i.s) && i.y < yIni && i.y > yFin).sort((a, b) => b.y - a.y);
    const descs = L.filter(i => i.x >= 90 && i.x < 285 && i.y < yIni + 4 && i.y > yFin);
    const items2 = codes.map(c => {
      const col = (x1, x2) => { const it = L.find(i => i.x >= x1 && i.x < x2 && near(i.y, c.y, 1.6)); return it ? it.s : ''; };
      return { c, cod: c.s.split(/\s+/)[0], cant: num(col(280, 322)), um: col(322, 375), precio: num(col(375, 425) || 0), dcto: num(col(425, 462) || 0), total: num(col(462, 520) || 0), d: [] };
    });
    descs.forEach(d => { let best = null, bd = 99; items2.forEach(it => { const dd = Math.abs(it.c.y - d.y); if (dd < bd) { bd = dd; best = it; } }); if (best && bd <= 6.5) best.d.push(d); });
    const prods = items2.map(it => ({ cod: it.cod, desc: it.d.sort((a, b) => b.y - a.y || a.x - b.x).map(d => d.s).join(' ').replace(/\s+/g, ' ').trim(), cant: it.cant, um: it.um, precio: it.precio, dcto: it.dcto, total: it.total }));
    const tots = L.filter(i => i.x > 430 && /^[\d.]+$/.test(i.s) && i.y < yFin && i.y > yFin - 90).sort((a, b) => b.y - a.y);
    const kgIt = L.filter(i => i.x > 300 && i.x < 420 && /^\d+,\d+$/.test(i.s) && i.y < yFin - 60).sort((a, b) => b.y - a.y)[0];
    return {
      fol, cod: med(0), pat: der(0), cli: izq(1).replace(/\.$/, '').trim(), rec: med(1), dir: izq(2), com: izq(3).split('/')[0].trim(),
      fped: med(4), rut: izq(5).replace(/\s+/g, ''), terr: med(5), loc, ped, forma,
      neto: tots.length ? num(tots[0].s) : null, tot: tots.length ? num(tots[tots.length - 1].s) : null,
      kg: kgIt ? num(kgIt.s) : 0, prods
    };
  }

  async function leerPdf(pdfjs, data) {
    const doc = await pdfjs.getDocument({ data, disableFontFace: true, isEvalSupported: false }).promise;
    const out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const pg = await doc.getPage(p), vp = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent();
      const f = facturaDePagina(tc.items.map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5] })), vp.width);
      if (f) out.push(f);
    }
    return out;
  }
  G.FacturasPDF = { facturaDePagina, leerPdf };
})(typeof window !== 'undefined' ? window : globalThis);
