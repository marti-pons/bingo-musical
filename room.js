// Partides privades sense servidor propi. Tot surt de l'enllaç, a la part de després de «#», que el navegador no envia mai:
//   #<secret (16 bytes) + empremta de la clau pública de l'organitzador (16 bytes)>
// Del secret surten el nom de la sala i la clau que xifra els missatges. L'empremta permet comprovar que els canvis
// de partida els ha signat l'organitzador. L'enllaç d'organitzador hi afegeix «.<clau privada><clau pública>».
const Room = (() => {
  const EC = { name: "ECDSA", namedCurve: "P-256" }, SG = { name: "ECDSA", hash: "SHA-256" };
  const enc = s => new TextEncoder().encode(s);
  const to64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const from64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt());
  const join = (...a) => new Uint8Array(a.flatMap(u => [...u]));
  const sha = async u => new Uint8Array(await crypto.subtle.digest("SHA-256", u));
  const base = () => location.href.split("#")[0];

  function parse(hash) {
    const m = hash.match(/^#([\w-]{43})(?:\.([\w-]{43}[\w-]{87}))?$/);
    return m && { link: m[1], admin: m[2] || null };
  }
  async function open(link) {
    const u = from64(link), secret = u.slice(0, 16), print = to64(u.slice(16));
    return {
      id: "bm" + Array.from((await sha(join(enc("room"), secret))).slice(0, 10), b => b.toString(16).padStart(2, "0")).join(""),
      key: await crypto.subtle.importKey("raw", await sha(join(enc("key"), secret)), "AES-GCM", false, ["encrypt", "decrypt"]),
      owns: async pub => typeof pub === "string" && to64((await sha(from64(pub))).slice(0, 16)) === print,
    };
  }
  async function create() {
    const k = await crypto.subtle.generateKey(EC, true, ["sign", "verify"]);
    const pub = new Uint8Array(await crypto.subtle.exportKey("raw", k.publicKey)), { d } = await crypto.subtle.exportKey("jwk", k.privateKey);
    return { link: to64(join(crypto.getRandomValues(new Uint8Array(16)), (await sha(pub)).slice(0, 16))), admin: d + to64(pub) };
  }
  const signer = admin => {
    const d = admin.slice(0, 43), p = from64(admin.slice(43));
    return crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", d, x: to64(p.slice(1, 33)), y: to64(p.slice(33)) }, EC, false, ["sign"]);
  };
  // Un estat de partida signat: b contingut, s signatura, p clau pública
  async function sign(admin, obj) {
    const b = JSON.stringify(obj);
    return { b, s: to64(new Uint8Array(await crypto.subtle.sign(SG, await signer(admin), enc(b)))), p: admin.slice(43) };
  }
  async function verify(room, o) {
    if (typeof o?.b !== "string" || typeof o.s !== "string" || !await room.owns(o.p)) return null;
    const k = await crypto.subtle.importKey("raw", from64(o.p), EC, false, ["verify"]);
    return await crypto.subtle.verify(SG, k, from64(o.s), enc(o.b)) ? JSON.parse(o.b) : null;
  }

  // Últimes partides d'aquest mòbil; en oblidar-ne una també se n'esborren les dades
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
  const games = () => read("bm-games") || [];
  function remember(g) {
    const l = [g, ...games().filter(x => x.id !== g.id)];
    l.slice(10).forEach(x => { for (const k of Object.keys(localStorage)) if (k.startsWith(x.id)) localStorage.removeItem(k); try { indexedDB.deleteDatabase(x.id) } catch {} });
    write("bm-games", l.slice(0, 10));
  }
  return { parse, open, create, sign, verify, games, remember, read, write, base };
})();
