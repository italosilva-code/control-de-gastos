// API de Control de gastos (Cloudflare Workers + D1).
// Los archivos de /public se sirven solos; aquí solo vive /api/*.

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });

async function pinValido(request, env) {
  if (!env.APP_PIN) return false; // sin PIN configurado, nada entra
  const dado = request.headers.get('x-pin') || '';
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(dado)),
    crypto.subtle.digest('SHA-256', enc.encode(String(env.APP_PIN)))
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}

const aGasto = (r) => ({ id: r.id, fecha: r.fecha, monto: r.monto_cent / 100, cat: r.cat, nota: r.nota });

// Valida los datos de un gasto. "catPermitida" deja conservar una categoría ya archivada al editar.
async function validar(b, env, catPermitida = null) {
  const cent = Math.round(Number(b && b.monto) * 100);
  const fecha = b && typeof b.fecha === 'string' ? b.fecha : '';
  const nota = b && typeof b.nota === 'string' ? b.nota.trim().slice(0, 200) : '';
  if (!Number.isFinite(cent) || cent <= 0 || cent > 100000000) return { error: 'Monto inválido' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(Date.parse(fecha))) return { error: 'Fecha inválida' };
  const cat = await env.DB.prepare('SELECT id FROM categorias WHERE id = ? AND (archivada = 0 OR id = ?)')
    .bind(b.cat, catPermitida).first();
  if (!cat) return { error: 'Categoría inválida' };
  return { cent, fecha, nota, cat: b.cat };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return new Response('No encontrado', { status: 404 });

    if (!(await pinValido(request, env))) return json({ error: 'PIN incorrecto' }, 401);

    try {
      // Todo lo que la app necesita al abrir
      if (url.pathname === '/api/datos' && request.method === 'GET') {
        const [cats, gastos] = await Promise.all([
          env.DB.prepare('SELECT id, nombre, color, archivada FROM categorias ORDER BY orden, nombre').all(),
          env.DB.prepare('SELECT id, fecha, monto_cent, cat, nota FROM gastos ORDER BY fecha DESC, id DESC').all()
        ]);
        return json({ categorias: cats.results, gastos: gastos.results.map(aGasto) });
      }

      if (url.pathname === '/api/gastos' && request.method === 'POST') {
        const v = await validar(await request.json().catch(() => null), env);
        if (v.error) return json({ error: v.error }, 400);
        const r = await env.DB.prepare(
          'INSERT INTO gastos (fecha, monto_cent, cat, nota) VALUES (?, ?, ?, ?) RETURNING id, fecha, monto_cent, cat, nota'
        ).bind(v.fecha, v.cent, v.cat, v.nota).first();
        return json(aGasto(r), 201);
      }

      const m = url.pathname.match(/^\/api\/gastos\/(\d+)$/);
      if (m && request.method === 'PUT') {
        const id = Number(m[1]);
        const actual = await env.DB.prepare('SELECT cat FROM gastos WHERE id = ?').bind(id).first();
        if (!actual) return json({ error: 'No encontrado' }, 404);
        const v = await validar(await request.json().catch(() => null), env, actual.cat);
        if (v.error) return json({ error: v.error }, 400);
        const r = await env.DB.prepare(
          'UPDATE gastos SET fecha = ?, monto_cent = ?, cat = ?, nota = ? WHERE id = ? RETURNING id, fecha, monto_cent, cat, nota'
        ).bind(v.fecha, v.cent, v.cat, v.nota, id).first();
        return json(aGasto(r), 200);
      }

      if (m && request.method === 'DELETE') {
        await env.DB.prepare('DELETE FROM gastos WHERE id = ?').bind(Number(m[1])).run();
        return json({ ok: true });
      }

      // Exportar todo a CSV (respaldo)
      if (url.pathname === '/api/exportar.csv' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT g.fecha, g.monto_cent, c.nombre AS categoria, g.nota FROM gastos g JOIN categorias c ON c.id = g.cat ORDER BY g.fecha DESC, g.id DESC'
        ).all();
        const q = (t) => '"' + String(t).replace(/"/g, '""') + '"';
        const filas = results.map((r) => [r.fecha, (r.monto_cent / 100).toFixed(2), q(r.categoria), q(r.nota)].join(','));
        return new Response('fecha,monto,categoria,nota\n' + filas.join('\n'), {
          headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="gastos.csv"' }
        });
      }

      return json({ error: 'No encontrado' }, 404);
    } catch (e) {
      return json({ error: 'Error del servidor' }, 500);
    }
  }
};
