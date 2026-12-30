// Pantalla inicial: tria les cançons i crea una partida
if (!Room.parse(location.hash)) {
  const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const MIN = 12;
  let songs = [];
  $("home").hidden = false;
  if (location.hash.length > 1) $("herr").textContent = "Aquest enllaç de partida no és complet. Demana que te'l tornin a enviar.";

  const draw = () => {
    const n = songs.length;
    $("hreview").hidden = !n;
    $("hcount").textContent = n < MIN ? `${n} cançons. En calen ${MIN} com a mínim.` : n < MIN * 2 ? `${n} cançons. Amb tan poques, les butlletes s'assemblaran força.` : `${n} cançons`;
    $("hcreate").disabled = n < MIN;
    $("hsongs").innerHTML = songs.map(([t, a], i) => `<div class="song"><span><b>${esc(t)}</b><small>${esc(a)}</small></span><button type="button" data-del="${i}" aria-label="Treu ${esc(t)}">×</button></div>`).join("");
  };
  const use = (title, list, note = "") => { songs = list; $("htitle").value = title || "Bingo musical"; $("hnote").textContent = note; draw(); $("hreview").scrollIntoView({ block: "start" }) };

  $("hform").onsubmit = async e => {
    e.preventDefault(); const b = $("hload"); if (b.disabled) return;
    b.disabled = true; b.textContent = "Llegint la llista…"; $("herr").textContent = "";
    try { const p = await Playlist.load($("hlink").value); use(p.title, p.songs, p.cut ? "De les llistes llargues només se'n poden llegir unes 100 cançons." : "") }
    catch (x) { $("herr").textContent = x.friendly ? x.message : "No he pogut llegir la llista. Torna-ho a provar." }
    b.disabled = false; b.textContent = "Carrega la llista";
  };
  $("htextgo").onclick = () => { const l = Playlist.fromText($("htext").value); $("herr").textContent = l.length ? "" : "Escriu almenys una cançó."; if (l.length) use("Bingo musical", l) };
  $("hsongs").onclick = e => { const b = e.target.closest("[data-del]"); if (b) { songs.splice(+b.dataset.del, 1); draw() } };
  $("hcreate").onclick = async () => {
    $("hcreate").disabled = true;
    try {
      const g = await Room.create(), room = await Room.open(g.link), title = $("htitle").value.trim() || "Bingo musical";
      const round = { q: 1, n: 1, rows: 3, cols: 5, gaps: 1, mix: false, on: false, stop: true, chat: false, ban: [], wins: [], rej: {}, title, songs };
      Room.write(room.id + "round", { ...round, raw: await Room.sign(g.admin, round) });
      Room.write(room.id + "admin", g.admin);
      Room.remember({ id: room.id, link: g.link, title, admin: true, t: Date.now() });
      location.hash = g.link;
    } catch { $("herr").textContent = "No s'ha pogut crear la partida en aquest navegador."; $("hcreate").disabled = false }
  };
  const past = Room.games();
  $("hpast").hidden = !past.length;
  $("hgames").innerHTML = past.map(g => `<a class="p" href="#${esc(g.link)}"><div><strong>${esc(g.title)}</strong><em>${new Date(g.t).toLocaleDateString("ca", { day: "numeric", month: "long" })}${g.admin ? ", organitzes tu" : ""}</em></div></a>`).join("");
}
addEventListener("hashchange", () => location.reload());
