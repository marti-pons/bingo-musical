// Llegeix una llista pública de Spotify, YouTube (Music) o Apple Music a partir de l'enllaç de compartir.
// Els navegadors no poden llegir aquestes webs directament (CORS): es demanen a través d'un lector públic,
// que només rep l'adreça de la llista. Si un lector falla, es prova el següent.
const Playlist = (() => {
  const jina = u => fetch("https://r.jina.ai/" + u, { headers: { "X-Return-Format": "html" }, signal: AbortSignal.timeout(45000) });
  const READERS = [
    jina,
    u => new Promise(r => setTimeout(r, 1500)).then(() => jina(u)), // sovint el segon intent ja va bé
    u => fetch("https://api.allorigins.win/raw?url=" + encodeURIComponent(u), { signal: AbortSignal.timeout(25000) }),
  ];
  const MAX = 200;
  const fail = m => Object.assign(new Error(m), { friendly: true });

  // --- enllaços ---
  function identify(text) {
    const uri = text.match(/spotify:(playlist|album):(\w{22})/);
    if (uri) return { kind: "spotify", url: `https://open.spotify.com/embed/${uri[1]}/${uri[2]}` };
    const raw = text.match(/https?:\/\/\S+/)?.[0] || (/^[\w.-]+\.\w+\/\S+$/.test(text.trim()) ? "https://" + text.trim() : "");
    let u; try { u = new URL(raw) } catch { throw fail("Això no sembla un enllaç. Enganxa el que et dona «Comparteix».") }
    const host = u.hostname.replace(/^(www|m)\./, "");
    if (host === "open.spotify.com") {
      const m = u.pathname.match(/\/(playlist|album)\/(\w{22})/);
      if (!m) throw fail("Aquest enllaç de Spotify no és d'una llista ni d'un àlbum.");
      return { kind: "spotify", url: `https://open.spotify.com/embed/${m[1]}/${m[2]}` };
    }
    if (host === "spotify.link" || host === "spoti.fi" || host === "spotify.app.link") return { kind: "short", url: u.origin + u.pathname };
    if (host === "youtube.com" || host === "music.youtube.com" || host === "youtu.be") {
      const id = (u.searchParams.get("list") || "").replace(/^VL/, "");
      if (!/^[\w-]{10,}$/.test(id)) throw fail("Aquest enllaç de YouTube no és d'una llista.");
      if (/^RD(?!CLAK)/.test(id)) throw fail("Les ràdios i mescles automàtiques de YouTube no es poden llegir. Desa-la com a llista i comparteix-la.");
      return { kind: "youtube", url: "https://www.youtube.com/playlist?list=" + id };
    }
    if (host === "music.apple.com") {
      if (!/\/(playlist|album)\//.test(u.pathname)) throw fail("Aquest enllaç d'Apple Music no és d'una llista ni d'un àlbum.");
      return { kind: "apple", url: u.origin + u.pathname };
    }
    throw fail("Només puc llegir llistes de Spotify, YouTube, YouTube Music i Apple Music. També pots escriure les cançons a mà.");
  }

  // --- neteja: en una casella del bingo no hi caben «(Official Video)» ni «Remastered 2011» ---
  const NOISE = "feat|ft|featuring|official|oficial|video ?clip|v[ií]deo|audio|[àá]udio|lyrics?|letra|lletra|visuali[sz]er|remaster\\w*|hd|hq|4k|m\\/?v|radio edit|single version|album version|live (?:at|from|in)|en (?:directo|vivo|directe|viu)";
  const PAREN = new RegExp(`\\s*[(\\[](?:(?:with|amb|con|from|de la pel)\\b|[^)\\]]*(?<![\\p{L}\\d])(?:${NOISE})(?![\\p{L}\\d]))[^)\\]]*[)\\]]`, "giu");
  const TAIL = new RegExp(`\\s+[-–|]\\s+(?:from\\s+["“]|[^-–|]*(?<![\\p{L}\\d])(?:${NOISE}|mono|stereo)(?![\\p{L}\\d])).*$`, "iu");
  const tidy = s => String(s || "").replace(/[\u00a0\s]+/g, " ").trim();
  const cleanTitle = s => { const t = tidy(s), c = tidy(t.replace(PAREN, "").replace(TAIL, "").replace(/\s+(?:feat|ft)\.\s.*$/i, "")); return (c || t).slice(0, 80) };
  const cleanArtist = s => tidy(s).replace(/ - Topic$/, "").replace(/\s*VEVO$/, "").split(/\s*,\s*/).slice(0, 3).join(", ").slice(0, 60);
  const plain = s => s.normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
  // A YouTube el títol sol ser «Artista - Cançó»; de vegades és al revés, i ho diu el nom del canal
  function fromVideo(title, channel) {
    const ch = cleanArtist(channel), t = tidy(title).replace(PAREN, ""), m = t.match(/^(.+?)\s+[-–—|]\s+(.+)$/); // separa abans de netejar el final
    if (!m) return [cleanTitle(title), ch];
    const c = plain(ch), a = plain(m[1]), b = plain(m[2]);
    const swapped = c && !(a.includes(c) || c.includes(a)) && (b.includes(c) || c.includes(b));
    return swapped ? [cleanTitle(m[1]), cleanArtist(m[2])] : [cleanTitle(m[2]), cleanArtist(m[1])];
  }
  function finish(songs) {
    const seen = new Set();
    return songs.filter(([t, a]) => { const k = plain(t + a); return t && k && !seen.has(k) && seen.add(k) }).slice(0, MAX);
  }

  // --- lectura de cada web ---
  function* find(o, key) {
    if (!o || typeof o !== "object") return;
    if (!Array.isArray(o) && key in o) yield o[key];
    for (const v of Object.values(o)) yield* find(v, key);
  }
  const PARSE = {
    spotify(doc) {
      const e = [...find(JSON.parse(doc.getElementById("__NEXT_DATA__").textContent), "entity")].find(e => Array.isArray(e?.trackList));
      return { title: e.name || e.title, songs: e.trackList.map(t => [cleanTitle(t.title), cleanArtist(t.subtitle)]) };
    },
    youtube(doc) {
      const s = [...doc.scripts].map(s => s.textContent).find(s => /ytInitialData\s*=\s*\{/.test(s));
      const d = JSON.parse(s.slice(s.indexOf("{", s.indexOf("ytInitialData")), s.lastIndexOf("}") + 1));
      const songs = [...find(d, "lockupViewModel")].filter(v => v?.contentType === "LOCKUP_CONTENT_TYPE_VIDEO").map(v => {
        const m = v.metadata?.lockupMetadataViewModel;
        return [m?.title?.content, m?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content];
      });
      for (const v of find(d, "playlistVideoRenderer")) songs.push([v?.title?.runs?.[0]?.text, v?.shortBylineText?.runs?.[0]?.text]);
      return { title: doc.title.replace(/ - YouTube( Music)?$/, ""), songs: songs.filter(([t]) => t && !/^\[.*\]$/.test(t)).map(([t, c]) => fromVideo(t, c)) };
    },
    apple(doc) {
      const data = doc.getElementById("serialized-server-data"), songs = [], text = (e, k) => e?.querySelector(`[data-testid="${k}"]`)?.textContent;
      // Segons el moment, la pàgina arriba amb les dades incrustades o ja dibuixada
      if (data) for (const items of find(JSON.parse(data.textContent), "items")) if (Array.isArray(items)) for (const i of items)
        if (i?.title && i.artistName && String(i.id).startsWith("track-lockup")) songs.push([cleanTitle(i.title), cleanArtist(i.artistName)]);
      if (!songs.length) for (const row of doc.querySelectorAll('[data-testid="track-list-item"]'))
        songs.push([cleanTitle(text(row, "track-title")), cleanArtist(text(row, "track-title-by-line") || text(doc, "product-subtitles"))]);
      return { title: doc.title.replace(/\u200e/g, "").replace(/ - (?:Playlist|Album|Llista|Lista|Àlbum|Álbum)\b.*$/i, "").replace(/ (?:on|a|en) Apple Music$/i, ""), songs };
    },
  };

  async function load(text) {
    let src = identify(text);
    for (const read of READERS) {
      try {
        const r = await read(src.url); if (!r.ok) continue;
        const html = await r.text();
        if (src.kind === "short") {
          const m = html.match(/open\.spotify\.com\/(?:[\w-]+\/)?(playlist|album)\/(\w{22})/); if (!m) continue;
          return load(`https://open.spotify.com/${m[1]}/${m[2]}`);
        }
        const p = PARSE[src.kind](new DOMParser().parseFromString(html, "text/html")), songs = finish(p.songs);
        if (songs.length) return { title: tidy(p.title).slice(0, 40), songs, cut: p.songs.length >= 100 };
      } catch (e) { if (e.friendly) throw e }
    }
    throw fail("No he pogut llegir la llista. Comprova que sigui pública i torna-ho a provar, o escriu les cançons a mà.");
  }
  // Una cançó per línia: «Títol - Artista»
  const fromText = text => finish(text.split(/\r?\n/).map(l => { const [t, ...a] = l.replace(/^\s*\d+[.)]\s+/, "").split(/\s+[-–—]\s+|\t/); return [tidy(t).slice(0, 80), cleanArtist(a.join(", "))] }));
  return { load, fromText, identify, cleanTitle, fromVideo };
})();
