const el = (id) => document.getElementById(id);
const node = (type, text) => {
  const item = document.createElement(type);
  item.textContent = text ?? "";
  return item;
};
const label = {
  pending: "Pendiente",
  reset: "Pendiente",
  stale: "Regenerar",
  approve: "Aprobada",
  changes: "Cambios",
  alternative: "Alternativa",
  comment: "Comentario",
};
const img = (scene) => {
  const image = node("img");
  image.src = "/frames/" + scene.image;
  image.alt = scene.title;
  return image;
};
let board,
  selected = 0;
const drafts = new Map();
function draw() {
  const current = board.versions.at(-1);
  const scene = board.panels[selected];
  el("title").textContent = current.title;
  el("progress").textContent =
    "V" +
    board.versions.length +
    "  ·  " +
    board.panels.filter((p) => p.status === "approve").length +
    " de " +
    board.panels.length +
    " aprobadas  ·  " +
    (board.ready ? "Lista para cotizar" : "Cotización bloqueada");
  el("scenes").replaceChildren(
    ...board.panels.map((s, i) => {
      const b = node("button"),
        state = node("span", label[s.status]);
      state.className = s.status;
      b.setAttribute("aria-pressed", i === selected);
      b.append(img(s), node("strong", i + 1 + " · " + s.id), state);
      b.onclick = () => {
        drafts.set(selected, el("comment").value);
        selected = i;
        el("comment").value = drafts.get(i) ?? "";
        el("message").textContent = "";
        draw();
      };
      return b;
    }),
  );
  const version = board.versions[Number(el("compare").value)];
  const before = version?.scenes.find((s) => s.id === scene.id);
  el("frames").replaceChildren();
  function frame(s, name) {
    const fig = node("figure");
    fig.append(img(s), node("figcaption", name + " · f" + s.frame));
    el("frames").append(fig);
  }
  if (before) frame(before, "Anterior");
  frame(scene, "Actual");
  el("diff").textContent =
    scene.status === "stale"
      ? "El montaje cambió. Regenera el storyboard antes de revisar."
      : !version
        ? ""
        : !before
          ? "Escena nueva."
          : before.key === scene.key
            ? "Escena sin cambios."
            : "Versión anterior · " +
              before.title +
              " " +
              before.copy +
              " · " +
              before.visual;
  el("heading").textContent = scene.title;
  el("copy").textContent = scene.copy;
  el("time").textContent =
    scene.id.toUpperCase() +
    " · f" +
    scene.start +
    "–" +
    scene.end +
    " · " +
    ((scene.end - scene.start + 1) / current.fps).toFixed(2) +
    " s";
  el("state").textContent = label[scene.status];
  el("state").className = "tag " + scene.status;
  el("details").replaceChildren(
    ...[
      ["Intención", scene.intent],
      ["Imagen", scene.visual],
      ["Movimiento", scene.movement],
      ["Sonido", scene.sound],
    ].map(([name, value]) => {
      const p = node("p");
      p.append(node("b", name + " · "), value);
      return p;
    }),
  );
  el("history").replaceChildren(
    node("b", "Historial de la escena"),
    ...scene.events
      .slice()
      .reverse()
      .map((event) => {
        const a = node("article");
        a.append(
          node(
            "small",
            new Date(event.at).toLocaleString("es-CL") +
              " · " +
              event.by +
              " · " +
              label[event.action] +
              (event.key === scene.key ? "" : " · versión anterior"),
          ),
          node("p", event.text),
        );
        return a;
      }),
  );
  document
    .querySelectorAll("[data-action]")
    .forEach(
      (b) =>
        (b.disabled =
          scene.status === "stale" ||
          (b.dataset.action === "reset" && scene.status !== "approve")),
    );
}
async function send(action) {
  const panel = board.panels[selected];
  const body = {
    scene: panel.id,
    by: el("by").value.trim(),
    text: el("comment").value.trim(),
    action,
    revision: board.revision,
  };
  if (!body.by || (!body.text && !["approve", "reset"].includes(action))) {
    el("message").textContent = "Completa tu nombre y el comentario requerido.";
    return;
  }
  if (
    ["approve", "reset"].includes(action) &&
    !window.confirm(
      (action === "approve" ? "Aprobar " : "Retirar aprobación de ") +
        panel.id +
        " para esta versión creativa?",
    )
  )
    return;
  document.querySelectorAll("button").forEach((b) => (b.disabled = true));
  try {
    const res = await fetch("/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    board = data;
    drafts.delete(selected);
    el("comment").value = "";
    el("message").textContent = "Decisión guardada en este equipo.";
  } catch (error) {
    el("message").textContent =
      error.message || "Error de conexión. Actualiza la página.";
  } finally {
    draw();
  }
}
document
  .querySelectorAll("[data-action]")
  .forEach((b) => (b.onclick = () => send(b.dataset.action)));
el("compare").onchange = draw;
fetch("/state")
  .then((r) => r.json())
  .then((data) => {
    board = data;
    el("compare").add(new Option("Solo la actual", "-1"));
    board.versions
      .slice(0, -1)
      .forEach((v, i) =>
        el("compare").add(
          new Option(
            "V" + (i + 1) + " · " + new Date(v.at).toLocaleString("es-CL"),
            i,
          ),
        ),
      );
    draw();
  })
  .catch(() => {
    el("message").textContent = "Revisa el manifest y regenera los fotogramas.";
  });
