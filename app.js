(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const starStr = (n) => "★".repeat(n) + "☆".repeat(5 - n);

  /* ---------------- Recenzije: Supabase ili lokalno ---------------- */
  const cfg = window.LIBRARY_CONFIG || {};
  const useSupabase = Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  const restUrl = useSupabase ? `${cfg.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/${cfg.TABLE || "book_reviews"}` : "";
  const headers = useSupabase ? { apikey: cfg.SUPABASE_ANON_KEY, Authorization: `Bearer ${cfg.SUPABASE_ANON_KEY}`, "Content-Type": "application/json" } : {};
  const LOCAL_KEY = "library-reviews";
  const localAll = () => { try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || {}; } catch { return {}; } };

  const reviews = {
    cache: {},
    async load(bookId) {
      if (!useSupabase) return (this.cache[bookId] = localAll()[bookId] || []);
      const res = await fetch(`${restUrl}?book_id=eq.${bookId}&select=name,stars,text,created_at&order=created_at.desc`, { headers });
      if (!res.ok) throw new Error(await res.text());
      return (this.cache[bookId] = await res.json());
    },
    async add(bookId, r) {
      if (!useSupabase) {
        const all = localAll();
        const row = { ...r, created_at: new Date().toISOString() };
        all[bookId] = [row, ...(all[bookId] || [])];
        localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
        return (this.cache[bookId] = all[bookId]);
      }
      const res = await fetch(restUrl, {
        method: "POST",
        headers: { ...headers, Prefer: "return=representation" },
        body: JSON.stringify({ book_id: bookId, ...r }),
      });
      if (!res.ok) throw new Error(await res.text());
      const [row] = await res.json();
      return (this.cache[bookId] = [row, ...(this.cache[bookId] || [])]);
    },
  };

  /* ---------------- Teksture (SVG šum → drvo, koža, papir) ---------------- */
  const svgUrl = (w, h, inner) =>
    `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${inner}</svg>`)}")`;
  const wood = (fx, fy, w, h, seed, [r, g, b]) => svgUrl(w, h,
    `<filter id='f' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>
      <feTurbulence type='fractalNoise' baseFrequency='${fx} ${fy}' numOctaves='5' seed='${seed}' stitchTiles='stitch'/>
      <feComponentTransfer><feFuncR type='table' tableValues='0 .55 .25 .8 .35 .95 .45 .7 .3 1'/></feComponentTransfer>
      <feColorMatrix values='${r[0]} 0 0 0 ${r[1]}  ${g[0]} 0 0 0 ${g[1]}  ${b[0]} 0 0 0 ${b[1]}  0 0 0 0 1'/>
    </filter><rect width='100%' height='100%' filter='url(#f)'/>`);
  const grain = (freq, oct, w) => svgUrl(w, w,
    `<filter id='n' color-interpolation-filters='sRGB'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${oct}' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#n)'/>`);

  const OAK = [[0.3, 0.36], [0.18, 0.19], [0.1, 0.09]];
  const WALNUT = [[0.26, 0.17], [0.17, 0.1], [0.1, 0.05]];
  const TEX = {
    "--wood-h": wood(0.004, 0.11, 900, 300, 7, OAK),
    "--wood-v": wood(0.11, 0.004, 300, 900, 11, OAK),
    "--wood-back": wood(0.09, 0.003, 400, 900, 4, WALNUT),
    "--wood-table": wood(0.003, 0.06, 1200, 400, 21, WALNUT),
    "--noise": grain(0.9, 3, 220),
    "--mottle": grain(0.025, 4, 500),
    "--fibers": svgUrl(300, 300, `<filter id='p' color-interpolation-filters='sRGB'><feTurbulence type='fractalNoise' baseFrequency='0.02 0.5' numOctaves='3' seed='5'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#p)'/>`),
  };
  Object.entries(TEX).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
  {
    const href = TEX["--wood-h"].slice(5, -2);
    const defs = document.querySelector("svg defs");
    defs.insertAdjacentHTML("beforeend", `<pattern id="woodTex" patternUnits="userSpaceOnUse" width="900" height="300"><image href="${href}" width="900" height="300"/></pattern>`);
  }

  /* ---------------- Police ---------------- */
  function div(cls) { const d = document.createElement("div"); d.className = cls; return d; }

  function candle(w, h) {
    const c = div("candle");
    c.style.setProperty("--cw", w + "px"); c.style.setProperty("--ch", h + "px");
    c.innerHTML = `<i class="halo"></i><i class="flame" style="animation-delay:-${(Math.random() * 2).toFixed(2)}s"></i><i class="wick"></i><i class="wax"></i><i class="dish"></i>`;
    return c;
  }

  const VALANCE = `<svg class="valance" viewBox="0 0 700 64" preserveAspectRatio="none"><path filter="url(#carve)" fill="url(#woodTex)" d="M0 0 H700 V62 C684 62 672 40 644 40 C604 40 592 26 542 26 C472 26 440 17 350 17 C260 17 228 26 158 26 C108 26 96 40 56 40 C28 40 16 62 0 62Z"/></svg>
    <svg class="valance-orn" viewBox="0 0 260 30" width="260" height="30"><g filter="url(#carve)"><use href="#scroll" x="18" y="0" width="100" height="26"/><use href="#scroll" x="18" y="0" width="100" height="26" transform="translate(260 0) scale(-1 1)"/><use href="#rosette" x="117" y="-2" width="26" height="26"/></g></svg>`;

  function lyingStack(items) {
    const d = div("deco deco-stack");
    d.innerHTML = items.map(([c, w, h]) => `<span style="--c:${c};width:${w}px;height:${h}px"><i></i></span>`).join("");
    return d;
  }

  // ---- izgled knjige iz njenog id-a (uvek isti za istu knjigu) ----
  const PALETTE = [
    ["#6a1e2c"], ["#1f3a2c"], ["#1e2a44"], ["#7e2a26"], ["#4a2338"], ["#5a3820"],
    ["#3b5368"], ["#8a4a26"], ["#3f432a"], ["#1c1a18"], ["#2c3e3a"], ["#5e2a1e"],
    ["#d6c49c", "#3a2a20"], ["#a07a2c", "#3a2410"], ["#c9b48a", "#3a2a20"],
  ];
  const rand = (seed) => { let x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); };
  // kraći nazivi na hrbatu za naslove koji ni u dva reda ne staju
  const SHORT_SPINE = {
    "The Life and Adventures of Robinson Crusoe": "Robinson Crusoe",
    "The Extraordinary Adventures of Arsène Lupin": "Arsène Lupin",
    "The strange case of Dr. Jekyll and Mr. Hyde": "Dr. Jekyll and Mr. Hyde",
    "Gulliver's Travels into Several Remote Nations of the World": "Gulliver's Travels",
    "The Interesting Narrative of the Life of Olaudah Equiano": "The Life of Olaudah Equiano",
  };

  function prepare(b) {
    if (b._ok) return b;
    b.spine = SHORT_SPINE[b.spine] || b.spine;
    const [color, text] = PALETTE[Math.floor(rand(b.id) * PALETTE.length)];
    b.color = color; b.text = text;
    b.h = Math.round(196 + rand(b.id + 1) * 50);
    b.w = Math.round(50 + rand(b.id + 2) * 26 + Math.min(b.spine.length, 26) * 0.3);
    b.year = b.years || "";
    let d = b.desc || "A public-domain classic, free to download from Project Gutenberg.";
    if (d.length > 270) { const cut = d.slice(0, 270); const end = cut.lastIndexOf(". "); d = end > 140 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(" ")) + "…"; }
    b.desc = d;
    b._ok = true;
    return b;
  }

  // stil poveza po knjizi
  const STYLES = ["leather", "cloth", "label", "gilt", "leather", "cloth", "paper"];
  const shortAuthor = (a) => (/^(Homer|Aesop|Plato|Virgil|Sophocles|Aristotle|Ovid|Hesiod|Laozi|Valmiki|Epictetus|Plutarch|Arrian|Xenophon|Babur|Aristophanes|Lord Byron|Saint Augustine|Marcus Aurelius|Baroness Orczy|Leonardo da Vinci|Sheridan Le Fanu|Catherine the Great)$/.test(a) ? a : a.split(" ").pop());

  function spineHTML(b, style) {
    const t = esc(b.spine || b.title), a = esc(shortAuthor(b.author)), long = (b.spine || b.title).length > 30 ? " long" : "";
    switch (style) {
      case "leather": return `<i class="hub"></i><span class="sp-label"><span class="sp-title gold${long}">${t}</span></span><i class="hub"></i><span class="sp-author gold">${a}</span><i class="hub"></i>`;
      case "label": return `<i class="rule"></i><span class="sp-paper"><span class="sp-title${long}">${t}</span></span><span class="sp-author gold">${a}</span><i class="rule"></i>`;
      case "gilt": return `<i class="panel"></i><span class="sp-title gold${long}">${t}</span><i class="panel"></i><span class="sp-author gold">${a}</span>`;
      case "paper": return `<span class="sp-title ink${long}">${t}</span><span class="sp-author ink">${a}</span><i class="mark"></i>`;
      default: return `<i class="rule"></i><span class="sp-title gold${long}">${t}</span><i class="rule"></i><span class="sp-author gold">${a}</span><i class="mark"></i>`;
    }
  }

  const card = $("#hoverCard");
  function showCard(b, el) {
    const r = el.getBoundingClientRect();
    card.innerHTML = `<em>${esc(b.title.length > 60 ? b.spine : b.title)}</em><span>${esc(b.author)}${b.year ? " · " + esc(b.year) : ""}</span>`;
    card.style.left = r.left + r.width / 2 + "px";
    card.style.top = r.top - 14 + "px";
    card.classList.add("show");
  }
  function hideCard() { card.classList.remove("show"); }
  window.addEventListener("scroll", hideCard, { passive: true });

  function spineEl(b) {
    const id = b.id;
    let style = STYLES[Math.floor(rand(id + 3) * STYLES.length)];
    if (style === "paper" && !b.text) style = "cloth";
    if (b.text && style === "leather") style = "paper";
    const s = document.createElement("button");
    s.className = `spine s-${style}`;
    s.dataset.id = id;
    s.style.cssText = `--c:${b.color};--h:${b.h}px;--w:${b.w}px`;
    s.setAttribute("aria-label", `${b.title} — ${b.author}`);
    s.innerHTML = spineHTML(b, style);
    s.addEventListener("click", () => { hideCard(); openBook(b, s); });
    s.addEventListener("mouseenter", () => showCard(b, s));
    s.addEventListener("mouseleave", hideCard);
    s.addEventListener("focus", () => showCard(b, s));
    s.addEventListener("blur", hideCard);
    return s;
  }

  const STACKS = [
    [["#1e2a44", 128, 26], ["#6a1e2c", 118, 22], ["#d6c49c", 124, 18], ["#1f3a2c", 112, 24]],
    [["#5a3820", 120, 24], ["#3b5368", 110, 20], ["#7e2a26", 126, 28]],
    [["#a07a2c", 116, 20], ["#1c1a18", 126, 26], ["#4a2338", 108, 22]],
  ];
  const fmt = (n) => n.toLocaleString("en-GB");

  // dekoracija koja popunjava kraj police
  function fillEnd(shelf, free, k) {
    const opts = [];
    if (free >= 150) opts.push(() => [lyingStack(STACKS[k % STACKS.length]), 140]);
    if (free >= 80) opts.push(() => { const g = div("candle-group"); g.append(candle(22, 70), candle(16, 44)); return [g, 80]; });
    if (free >= 50) opts.push(() => [candle(20, 58), 50]);
    if (!opts.length) return;
    shelf.append(div("deco-gap"));
    const [el] = opts[k % opts.length]();
    shelf.append(el);
  }

  function renderShelves() {
    const root = $("#shelves");
    root.querySelectorAll(".shelf, .board").forEach((e) => e.remove());
    const inner = root.clientWidth - 108 - 22;       // minus stubovi i unutrašnji razmak
    let first = true, k = 0;

    GENRES.forEach((g) => {
      const books = CATALOG.filter((b) => b.genre === g.key).map(prepare);
      if (!books.length) return;
      let shelf, used, startOfGenre = true;
      const newShelf = () => {
        shelf = div(first ? "shelf first" : "shelf");
        if (first) { shelf.insertAdjacentHTML("afterbegin", VALANCE); first = false; }
        if (startOfGenre) { shelf.id = "g-" + g.key; startOfGenre = false; }
        used = 0;
        const board = div("board");
        root.append(shelf, board);
        return board;
      };
      let board = newShelf();
      board.innerHTML = `<span class="plate">${esc(g.name)}</span>`;
      books.forEach((b) => {
        if (used + b.w + 1 > inner) { fillEnd(shelf, inner - used, k++); newShelf(); }
        shelf.append(spineEl(b));
        used += b.w + 1;
      });
      // kartica "više na Gutenbergu"
      const a = document.createElement("a");
      a.className = "more-card";
      a.href = `https://www.gutenberg.org/ebooks/search/?query=${encodeURIComponent(g.query)}&sort_order=downloads`;
      a.target = "_blank"; a.rel = "noopener";
      a.innerHTML = `<small>Browse more</small><b>${esc(g.name)}</b><span>on Project Gutenberg →</span>`;
      if (used + 114 > inner) newShelf();
      shelf.append(a); used += 114;
      fillEnd(shelf, inner - used, k++);
    });
  }

  function renderNav() {
    const nav = $("#genreNav");
    const total = CATALOG.length;
    nav.innerHTML = `<a class="nav-brand" href="#top">The Gilded Spine</a><span class="nav-count">${fmt(total)} free books</span>` +
      GENRES.filter((g) => CATALOG.some((b) => b.genre === g.key))
        .map((g) => `<a href="#g-${g.key}">${esc(g.name)}</a>`).join("") +
      `<div class="search" role="search"><input id="searchBox" type="search" placeholder="Search title or author…" autocomplete="off" aria-label="Search books" aria-controls="searchList"><ul id="searchList" class="search-list" role="listbox" hidden></ul></div>`;
    nav.addEventListener("click", (e) => {
      const a = e.target.closest("a"); if (!a) return;
      e.preventDefault();
      if (a.classList.contains("nav-brand")) return window.scrollTo({ top: 0, behavior: "smooth" });
      const el = document.querySelector(a.getAttribute("href"));
      window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 90, behavior: "smooth" });
    });
  }

  /* ---------------- Pretraga ---------------- */
  const norm = (x) => String(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const genreName = Object.fromEntries(GENRES.map((g) => [g.key, g.name]));
  const INDEX = CATALOG.map((b) => ({ b, t: norm(b.title), a: norm(b.author), all: norm(`${b.title} ${b.spine} ${b.author} ${genreName[b.genre]}`) }));

  function findBooks(q) {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return INDEX.filter((x) => words.every((w) => x.all.includes(w)))
      .map((x) => ({ b: x.b, score: (x.t.startsWith(words[0]) ? 0 : x.t.includes(words.join(" ")) ? 1 : x.a.includes(words[0]) ? 2 : 3) }))
      .sort((p, q2) => p.score - q2.score)
      .slice(0, 8).map((x) => x.b);
  }

  function setupSearch() {
    const box = $("#searchBox"), list = $("#searchList");
    let hits = [], sel = 0;
    const show = () => {
      hits = findBooks(box.value); sel = 0;
      if (!box.value.trim()) { list.hidden = true; return; }
      list.innerHTML = hits.length
        ? hits.map((b, i) => `<li role="option" data-i="${i}" class="${i === sel ? "on" : ""}" style="--c:${b.color}"><span class="sr-swatch"></span><span class="sr-t">${esc(b.spine || b.title)}</span><span class="sr-a">${esc(b.author)} · ${esc(genreName[b.genre])}</span></li>`).join("")
        : `<li class="sr-none">No book matches “${esc(box.value.trim())}”</li>`;
      list.hidden = false;
    };
    const mark = () => list.querySelectorAll("li[data-i]").forEach((li) => li.classList.toggle("on", +li.dataset.i === sel));
    const pick = (b) => {
      list.hidden = true; box.blur();
      const sp = document.querySelector(`.spine[data-id="${b.id}"]`);
      if (!sp) return;
      window.scrollTo({ top: sp.getBoundingClientRect().top + scrollY - innerHeight / 2 + sp.offsetHeight / 2, behavior: "smooth" });
      sp.classList.remove("found"); void sp.offsetWidth; sp.classList.add("found");
      setTimeout(() => { sp.classList.remove("found"); openBook(b, sp); }, 1100);
    };
    box.addEventListener("input", show);
    box.addEventListener("focus", () => box.value.trim() && show());
    box.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && hits.length) { sel = (sel + 1) % hits.length; mark(); e.preventDefault(); }
      else if (e.key === "ArrowUp" && hits.length) { sel = (sel - 1 + hits.length) % hits.length; mark(); e.preventDefault(); }
      else if (e.key === "Enter" && hits[sel]) pick(hits[sel]);
      else if (e.key === "Escape") { box.value = ""; list.hidden = true; box.blur(); }
    });
    list.addEventListener("mousedown", (e) => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); pick(hits[+li.dataset.i]); } });
    box.addEventListener("blur", () => setTimeout(() => (list.hidden = true), 120));
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !current && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") { e.preventDefault(); box.focus(); }
    });
  }

  let lastW = 0;
  addEventListener("resize", () => {
    clearTimeout(renderShelves.t);
    renderShelves.t = setTimeout(() => { const w = $("#shelves").clientWidth; if (w !== lastW) { lastW = w; renderShelves(); } }, 200);
  });

  /* ---------------- Stranice knjige ---------------- */
  const coverPage = (b) => ({
    cls: b.text ? "cover light" : "cover",
    html: `<div class="cover-frame">
      <div class="cover-orn">✦ ✦ ✦</div>
      <h2 class="cover-title ${b.title.length > 22 ? "long" : ""}">${esc(b.title)}</h2>
      <div class="cover-rule">❦</div>
      <p class="cover-author">${esc(b.author)}</p>
      <div class="cover-year">${esc(b.year)}</div>
    </div>`,
  });

  function descPage(b, list, num) {
    const avg = list.length ? list.reduce((s, r) => s + r.stars, 0) / list.length : 0;
    const foot = list.length
      ? `<span class="stars">${starStr(Math.round(avg))}</span> ${avg.toFixed(1)} · ${list.length} ${list.length === 1 ? "review" : "reviews"}`
      : "No reviews yet — turn the page ›";
    return {
      cls: "paper",
      html: `<div class="page-inner">
        <h3 class="pg-head">About the book</h3>
        <p class="pg-meta">${esc(b.author)} · ${esc(b.year)}</p>
        <p class="pg-text${/^[A-Za-z]/.test(b.desc) ? " dropcap" : ""}">${esc(b.desc)}</p>
        <div class="pg-foot">${foot}</div>
        <span class="pg-num">${num}</span>
      </div>`,
    };
  }

  function reviewsPage(chunk, num, state) {
    let body;
    if (state === "loading") body = `<div class="empty"><p>Loading reviews…</p></div>`;
    else if (state === "error") body = `<div class="empty"><p>Couldn’t load reviews.</p></div>`;
    else if (!chunk.length) body = `<div class="empty"><p>No one has left a review yet.<br>Be the first!</p><button class="btn small" data-action="review">✎ Write a review</button></div>`;
    else body = chunk.map((r) => `
      <div class="review">
        <div class="rv-top"><span class="rv-name">${esc(r.name)}</span><span class="stars">${starStr(r.stars)}</span></div>
        <p class="rv-text">${esc(r.text)}</p>
        <span class="rv-date">${new Date(r.created_at).toLocaleDateString("en-GB")}</span>
      </div>`).join("");
    return { cls: "paper", html: `<div class="page-inner"><h3 class="pg-head">Readers’ reviews</h3>${body}<span class="pg-num">${num}</span></div>` };
  }

  const endPage = () => ({ cls: "paper", html: `<div class="page-inner end-page"><h3 class="pg-head">The End</h3><p>Thank you for browsing.<br>Happy reading!</p></div>` });
  const backCover = () => ({ cls: "cover backcover", html: `<span>The Gilded Spine</span>` });

  // raspoređuje recenzije po stranicama prema stvarnoj visini, da se nijedna ne odseče
  function paginateReviews(list) {
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-9999px;top:0;width:var(--W);height:var(--H);visibility:hidden";
    host.innerHTML = `<div class="face paper" style="position:absolute;inset:0"><div class="page-inner"><h3 class="pg-head">Readers’ reviews</h3><div class="rv-box"></div><span class="pg-num">0</span></div></div>`;
    document.body.append(host);
    const box = host.querySelector(".rv-box"), limit = () => host.querySelector(".pg-num").getBoundingClientRect().top - 6;
    const chunks = [];
    let cur = [];
    for (const r of list) {
      box.innerHTML = reviewsPage([...cur, r], 0, "ok").html.match(/<div class="review">[\s\S]*/)[0].replace(/<span class="pg-num">.*$/, "");
      const last = box.lastElementChild;
      if (cur.length && last && last.getBoundingClientRect().bottom > limit()) { chunks.push(cur); cur = [r]; }
      else cur.push(r);
    }
    if (cur.length) chunks.push(cur);
    host.remove();
    return chunks;
  }

  function buildPages(b, list, state) {
    const pages = [coverPage(b), descPage(b, list, 1)];
    if (state !== "ok" || !list.length) pages.push(reviewsPage([], 2, state));
    else for (const chunk of paginateReviews(list)) pages.push(reviewsPage(chunk, pages.length, "ok"));
    if (pages.length % 2 === 0) pages.push(endPage());
    pages.push(backCover());
    return pages;
  }

  /* ---------------- Knjiga: listanje ---------------- */
  const bookEl = $("#book");
  const overlay = $("#overlay");
  let current = null; // { book, spine }
  let leaves = [];
  let flipped = 0;

  function renderBook(pages) {
    bookEl.innerHTML = "";
    leaves = [];
    for (let i = 0; i < pages.length / 2; i++) {
      const leaf = div("leaf");
      const front = pages[2 * i], back = pages[2 * i + 1];
      leaf.innerHTML = `<div class="face front ${front.cls}">${front.html}</div><div class="face back ${back.cls}">${back.html}</div>`;
      leaf.addEventListener("click", (e) => {
        const act = e.target.closest("[data-action]");
        if (act) { e.stopPropagation(); return openForm(); }
        i < flipped ? go(i) : go(i + 1);
      });
      bookEl.append(leaf);
      leaves.push(leaf);
    }
    flipped = Math.min(flipped, leaves.length);
    leaves.forEach((l, i) => l.classList.toggle("flipped", i < flipped));
    layout(true);
  }

  function layout(instant) {
    const n = leaves.length;
    leaves.forEach((l, i) => {
      const z = i < flipped ? i + 1 : n - i;
      if (instant) l.style.zIndex = z;
    });
    bookEl.classList.toggle("open", flipped > 0 && flipped < n);
    bookEl.classList.toggle("end", flipped === n);
    $("#prevBtn").disabled = flipped === 0;
    $("#nextBtn").disabled = flipped === n;
    $("#pageInfo").textContent = flipped === 0 ? "cover" : flipped === n ? "end" : `${flipped} / ${n - 1}`;
  }

  function go(target) {
    target = Math.max(0, Math.min(leaves.length, target));
    if (target === flipped) return;
    const forward = target > flipped;
    const moving = forward ? leaves.slice(flipped, target) : leaves.slice(target, flipped).reverse();
    moving.forEach((leaf, k) => {
      setTimeout(() => {
        leaf.style.zIndex = leaves.length + 10 + k;
        leaf.classList.toggle("flipped", forward);
      }, k * 160);
    });
    flipped = target;
    layout(false);
    clearTimeout(go.t);
    go.t = setTimeout(() => layout(true), moving.length * 160 + 900);
  }

  async function openBook(b, spine) {
    current = { book: b, spine };
    spine.classList.add("out");
    flipped = 0;
    bookEl.style.setProperty("--c", b.color);
    bookEl.style.setProperty("--t", b.text || "#f6ecd6");
    const gut = `https://www.gutenberg.org/ebooks/${b.id}`;
    $("#downloadBtn").href = `${gut}.epub3.images`;
    $("#formats").innerHTML = `<a href="${gut}.epub3.images" target="_blank" rel="noopener">EPUB</a><a href="${gut}.kf8.images" target="_blank" rel="noopener">Kindle</a><a href="${gut}.txt.utf-8" target="_blank" rel="noopener">TXT</a><a href="${gut}" target="_blank" rel="noopener">more</a>`;

    const cached = reviews.cache[b.id];
    renderBook(buildPages(b, cached || [], cached ? "ok" : "loading"));
    overlay.classList.add("show");
    overlay.setAttribute("aria-hidden", "false");
    try {
      const list = await reviews.load(b.id);
      if (current && current.book === b) renderBook(buildPages(b, list, "ok"));
    } catch (err) {
      console.error(err);
      if (current && current.book === b) renderBook(buildPages(b, [], "error"));
    }
  }

  function closeBook() {
    if (!current) return;
    closeForm();
    overlay.classList.remove("show");
    overlay.setAttribute("aria-hidden", "true");
    current.spine.classList.remove("out");
    current.spine.focus({ preventScroll: true });
    current = null;
  }

  /* ---------------- Forma za recenziju ---------------- */
  const form = $("#reviewForm");
  const starsBox = $("#starsInput");
  let rating = 5;
  for (let i = 1; i <= 5; i++) {
    const s = document.createElement("button");
    s.type = "button"; s.textContent = "★"; s.dataset.v = i;
    s.setAttribute("aria-label", `${i} of 5`);
    s.addEventListener("click", () => setRating(i));
    starsBox.append(s);
  }
  function setRating(v) { rating = v; [...starsBox.children].forEach((s, i) => s.classList.toggle("on", i < v)); }

  function openForm() {
    if (!current) return;
    $("#rfBook").textContent = `${current.book.title} — ${current.book.author}`;
    $("#rfError").hidden = true;
    form.reset(); setRating(5);
    form.hidden = false;
    form.name.focus();
  }
  function closeForm() { form.hidden = true; }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = current.book;
    const data = { name: form.name.value.trim(), stars: rating, text: form.text.value.trim() };
    if (!data.name || !data.text) return;
    const btn = form.querySelector("[type=submit]");
    btn.disabled = true;
    try {
      const list = await reviews.add(b.id, data);
      closeForm();
      flipped = 0;
      renderBook(buildPages(b, list, "ok"));
      setTimeout(() => go(1), 150); // otvori na stranici sa recenzijama
    } catch (err) {
      console.error(err);
      $("#rfError").textContent = "Saving failed. Please try again.";
      $("#rfError").hidden = false;
    } finally {
      btn.disabled = false;
    }
  });

  /* ---------------- Događaji ---------------- */
  $("#rfCancel").addEventListener("click", closeForm);
  $("#reviewBtn").addEventListener("click", openForm);
  $("#closeBtn").addEventListener("click", closeBook);
  $("#prevBtn").addEventListener("click", () => go(flipped - 1));
  $("#nextBtn").addEventListener("click", () => go(flipped + 1));
  overlay.addEventListener("click", (e) => { if (e.target === overlay || e.target.classList.contains("stage")) closeBook(); });
  document.addEventListener("keydown", (e) => {
    if (!current) return;
    if (e.key === "Escape") return form.hidden ? closeBook() : closeForm();
    if (!form.hidden) return;
    if (e.key === "ArrowRight") go(flipped + 1);
    if (e.key === "ArrowLeft") go(flipped - 1);
  });

  renderNav();
  setupSearch();
  renderShelves();
  lastW = $("#shelves").clientWidth;

  /* ---------------- Prašina u svetlu ---------------- */
  (function dust() {
    const cv = $("#dust"), ctx = cv.getContext("2d");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let W, H, motes;
    const resize = () => {
      W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio;
      motes = Array.from({ length: 70 }, () => ({
        x: W / 2 + (Math.random() - .5) * W * .55, y: Math.random() * H * .85,
        r: (Math.random() * 1.3 + .4) * devicePixelRatio, vx: (Math.random() - .5) * .12, vy: -(Math.random() * .1 + .02),
        p: Math.random() * 6.28, s: Math.random() * .01 + .004,
      }));
    };
    resize(); addEventListener("resize", resize);
    (function tick() {
      ctx.clearRect(0, 0, W, H);
      for (const m of motes) {
        m.p += m.s; m.x += m.vx + Math.sin(m.p) * .15; m.y += m.vy;
        if (m.y < -10) { m.y = H * .85; m.x = W / 2 + (Math.random() - .5) * W * .55; }
        const inLight = Math.max(0, 1 - Math.abs(m.x - W / 2) / (W * .32)) * Math.max(0, 1 - m.y / (H * .95));
        ctx.globalAlpha = (.25 + .45 * (Math.sin(m.p * 1.7) * .5 + .5)) * inLight;
        ctx.fillStyle = "#ffe2b0";
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.283); ctx.fill();
      }
      requestAnimationFrame(tick);
    })();
  })();
})();
