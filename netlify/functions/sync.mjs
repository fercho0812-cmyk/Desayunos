import { getStore } from "@netlify/blobs";

// Sincroniza recetas, calendario e ingredientes entre los dispositivos de la familia.
// Requiere la variable de entorno CODIGO_FAMILIAR en Netlify.
export const config = { path: "/api/sync" };

const J = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const ID = /^[\w-]{1,80}$/;

export default async (req) => {
  const codigo = (globalThis.Netlify && Netlify.env.get("CODIGO_FAMILIAR")) || process.env.CODIGO_FAMILIAR;
  if (!codigo) return J({ error: "Falta configurar CODIGO_FAMILIAR en Netlify" }, 503);
  let enviado = "";
  try { enviado = decodeURIComponent(req.headers.get("x-codigo") || ""); } catch (e) {}
  if (enviado !== codigo) return J({ error: "Código familiar incorrecto" }, 401);

  const s = getStore({ name: "recetas", consistency: "strong" });
  const op = new URL(req.url).searchParams.get("op");
  const leer = async (k) => (await s.get(k, { type: "json" })) || null;

  if (req.method === "GET" && op === "index") {
    const [recetas, plan, ings] = await Promise.all([leer("idx"), leer("plan"), leer("ings")]);
    return J({ recetas: recetas || {}, plan: plan || {}, ings });
  }
  if (req.method !== "POST") return J({ error: "Operación no válida" }, 400);
  const b = await req.json().catch(() => ({}));

  if (op === "get") {
    const out = [];
    for (const id of (b.ids || []).slice(0, 50)) {
      if (!ID.test(id)) continue;
      const r = await leer("r/" + id);
      if (r) out.push(r);
    }
    return J({ recetas: out });
  }

  if (op === "put") {
    if (Array.isArray(b.recetas) && b.recetas.length) {
      const idx = (await leer("idx")) || {};
      let cambio = false;
      for (const r of b.recetas) {
        if (!r || !ID.test(r.id || "")) continue;
        const u = +r.u || 0, cur = idx[r.id];
        if (cur && cur.u >= u) continue;
        if (r.del) { idx[r.id] = { u, del: 1 }; await s.delete("r/" + r.id); }
        else { await s.setJSON("r/" + r.id, r); idx[r.id] = { u }; }
        cambio = true;
      }
      if (cambio) await s.setJSON("idx", idx);
    }
    if (b.plan && Object.keys(b.plan).length) {
      const p = (await leer("plan")) || {};
      for (const [k, e] of Object.entries(b.plan)) if (e && (!p[k] || p[k].u < e.u)) p[k] = { v: e.v || null, u: +e.u || 0 };
      await s.setJSON("plan", p);
    }
    if (b.ings && Array.isArray(b.ings.data)) {
      const g = await leer("ings");
      if (!g || g.u < b.ings.u) await s.setJSON("ings", { data: b.ings.data, u: +b.ings.u || 0 });
    }
    return J({ ok: true });
  }
  return J({ error: "Operación no válida" }, 400);
};
