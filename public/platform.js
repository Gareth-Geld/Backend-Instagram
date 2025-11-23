(function () {
  const BACKEND_URL = "https://backend-insta-9jzf.onrender.com";

  // Base styles
  const style = document.createElement("style");
  style.innerHTML = `
/* ===============================
   Instagram Feed Styles with Variables
   (based on your EmbedFeed CSS, with two small fixes:
   - overlay gets a z-index so it sits above media
   - media elements get a lower z-index and position to avoid covering the overlay
   - overlay uses pointer-events: none so it doesn't block anchor clicks)
   =============================== */

:root { --color-bg: #0b1116; --color-bg-overlay: rgba(0,0,0,0.55); --color-text: #fff; --btn-bg:#0ea5a3; --button-hovercolour:#0c8a89; --button-text:#fff; --button-radius:6px; --button-padding:10px; --button-fontsize:16px; --shadow-card:0 6px 18px rgba(0,0,0,0.18); --radius-card:12px; --transition-fast:0.22s ease; --transition-med:0.28s ease; --font-size-md:14px; --font-family:"Arial",sans-serif; --gap-grid:14px; }

/* grid */
.instagram-feed-grid { display: grid; gap: var(--gap-grid); }
.layout-grid-2 { grid-template-columns: repeat(2, 1fr); }
.layout-grid-3 { grid-template-columns: repeat(3, 1fr); }
.layout-grid-4 { grid-template-columns: repeat(4, 1fr); }
.layout-masonry { grid-template-columns: repeat(3, 1fr); }
@media (max-width:1200px){ .layout-grid-4{ grid-template-columns: repeat(3,1fr); } }
@media (max-width:900px){ .layout-grid-4,.layout-grid-3{ grid-template-columns: repeat(2,1fr); } }
@media (max-width:600px){ .layout-grid-2,.layout-grid-3,.layout-grid-4{ grid-template-columns: 1fr; } }

/* post card */
.post-card { position: relative; overflow: hidden; border-radius: var(--radius-card); background: var(--color-bg); color: var(--color-text); box-shadow: var(--shadow-card); font-family: var(--font-family); }
.post-card a.media-link { display:block; position:relative; aspect-ratio:1/1; }
.post-card .media, .post-card img, .post-card video { width:100%; height:100%; object-fit:cover; display:block; transition: transform var(--transition-med); position: relative; z-index: 1; }
.post-card video{ background:#000; }

/* hover zoom */
.post-card:hover img, .post-card:hover video { transform: scale(1.03); }

/* overlay & caption */
.post-card .overlay { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background: var(--color-bg-overlay); opacity:0; transition: opacity var(--transition-fast); padding:12px; text-align:center; z-index: 20; pointer-events: none; }
.post-card:hover .overlay { opacity:1; }
.post-card .caption { font-size: var(--font-size-md); line-height:1.4; max-height:70%; overflow:auto; color: var(--color-text); }

/* caption below */
.caption-below { padding:10px 12px; background: linear-gradient(180deg, rgba(255,255,255,0.01), rgba(255,255,255,0.02)); color: var(--color-text); font-family: var(--font-family); }

/* text-left row */
.text-left-row { display:flex; gap:12px; align-items:flex-start; padding:12px; }
.text-left-row .media { width:46%; aspect-ratio:1/1; flex:0 0 46%; border-radius:8px; overflow:hidden; }
.text-left-row .text-block { flex:1; display:flex; flex-direction:column; gap:8px; }

/* load more */
.load-more-wrapper { text-align:center; margin:20px 0; }
.load-more-btn { font-family: var(--font-family); padding: var(--btn-padding) 20px; font-size: var(--btn-fontsize); background: var(--btn-bg); color: var(--btn-text); border:none; border-radius: var(--btn-radius); cursor:pointer; transition: background .2s ease; }
.load-more-btn:hover { background: var(--btn-hover-bg); }

/* small helpers */
.remove-btn { position:absolute; top:6px; right:6px; width:28px; height:28px; border:none; border-radius:50%; background: rgba(0,0,0,0.6); color:var(--color-text); cursor:pointer; z-index:30; }
.post-menu { position:absolute; top:36px; right:6px; background:#222; border-radius:8px; padding:4px; z-index:40; }

/* This is the header*/
.ig-header {
  display: flex;
  justify-content: center;
  padding: 16px;
  background: var(--color-bg, #111);
  color:  black;
  font-family: var(--font-family, Arial, sans-serif);
}

.ig-header-content {
  display: flex;
  align-items: center;
  gap: 40px;
  width: 100%;
  max-width: 900px;
}

.ig-header-avatar {
  width: 100px;
  height: 100px;
  border-radius: 50%;
}

.ig-header-info {
  flex: 1;
}

.ig-header-handle {
  font-weight: bold;
  font-size: 16px;
}

.ig-header-stats {
  font-size: 14px;
  opacity: 0.8;
}

.follow-btn {
 font-family: var(--font-family); 
 padding: var(--btn-padding) 20px; 
 font-size: var(--btn-fontsize); 
 background: var(--btn-bg); 
 color: var(--btn-text); 
 border:none; 
 border-radius: var(--btn-radius); cursor:pointer; 
 transition: background .2s ease; 
}
 .follow-btn:hover {
  background: var(--btn-hover-bg);    
}

  `;

  document.head.appendChild(style);

  async function initWidgets() {
    const widgets = document.querySelectorAll(".my-insta-widget");

    for (const widget of widgets) {
      const configId = widget.dataset.configId;
      if (!configId) continue;

      try {
        const res = await fetch(`${BACKEND_URL}/api/embed-config/${configId}`);
        if (!res.ok) throw new Error("Failed to fetch config");
        const { account, settings, posts: allPosts } = await res.json();

        applyStyles(widget, settings);
        renderHeader(account, widget, settings.showHeader, settings);
        renderPosts(widget, allPosts, settings);
      } catch (err) {
        console.error(err);
        widget.innerHTML =
          '<p style="color:red;">Failed to load Instagram feed.</p>';
      }
    }
  }

  function applyStyles(widget, settings) {
    widget.style.setProperty("--gap-grid", settings.postGap || "16px");
    widget.style.setProperty("--radius-card", settings.borderRadius || "12px");
    widget.style.setProperty("--color-bg", settings.bgColor || "#111");
    widget.style.setProperty("--color-text", settings.textColor || "#fff");
    widget.style.setProperty("--btn-bg", settings.buttonColor || "#0095f6");
    widget.style.setProperty(
      "--btn-hover-bg",
      settings.buttonHoverColor || "#0077cc"
    );
    widget.style.setProperty("--btn-text", settings.buttonTextColor || "#fff");
    widget.style.setProperty("--btn-radius", settings.buttonRadius || "6px");
    widget.style.setProperty(
      "--btn-padding",
      settings.buttonPadding ? `${settings.buttonPadding}px 20px` : "10px 20px"
    );
    widget.style.setProperty(
      "--btn-fontsize",
      settings.buttonFontSize ? `${settings.buttonFontSize}px` : "14px"
    );
    widget.style.setProperty(
      "--font-family",
      settings.font || "Arial, sans-serif"
    );

    const match = settings.layout?.match(/\d+/);
    widget.dataset.columns = match ? parseInt(match[0], 10) : 4;
  }

  function renderHeader(account, widget, showHeader, settings) {
    if (!account || !showHeader) return;

    const header = document.createElement("div");
    header.className = "ig-header";

    header.innerHTML = `
    <div class="ig-header-content">
      <img
        src="${account.profile_picture_url}"
        alt="${account.username}"
        class="ig-header-avatar"
      />
      <div class="ig-header-info">
        <div class="ig-header-handle">@${account.username}</div>
        <div class="ig-header-stats">
          <span>${Number(
      account.followers_count
    ).toLocaleString()} followers</span>
          <span>${Number(account.media_count).toLocaleString()} posts</span>
        </div>
      </div>
      <a
        href="https://www.instagram.com/${account.username}"
        target="_blank"
        rel="noopener noreferrer"
        class="follow-btn"
      >
        Follow
      </a>
    </div>
  `;

    widget.prepend(header);
  }

  function renderPosts(widget, posts, settings) {
    const columns = widget.dataset.columns ? parseInt(widget.dataset.columns, 10) : 4;
    const rows = settings.rows || 2;

    // Calculate posts per page based on rows × columns
    const postsPerPage = rows * columns;
    let visibleCount = postsPerPage;

    function render() {
      let grid = widget.querySelector(".instagram-feed-grid");
      if (!grid) {
        grid = document.createElement("div");
        grid.className = "instagram-feed-grid";

        // Apply layout class from settings
        if (settings.layout === "grid-2") grid.classList.add("layout-grid-2");
        else if (settings.layout === "grid-3")
          grid.classList.add("layout-grid-3");
        else if (settings.layout === "grid-4")
          grid.classList.add("layout-grid-4");
        else if (settings.layout === "masonry")
          grid.classList.add("layout-masonry");
        else grid.classList.add("layout-grid-3"); // fallback

        widget.appendChild(grid);
      }
      grid.innerHTML = "";

      posts.slice(0, visibleCount).forEach((post) => {
        const card = document.createElement("div");
        card.className = "post-card";

        const mediaHtml =
          post.media_type === "VIDEO"
            ? `<video src="${post.media_url}" controls></video>`
            : `<img src="${post.media_url}" alt="${post.caption || ""}" />`;

        let overlayHtml = "";
        if (settings.showCaption === "hover" && post.caption) {
          overlayHtml = `
          <div class="overlay">
            <p class="caption">${post.caption}</p>
          </div>
        `;
        }

        let captionBelowHtml = "";
        if (settings.showCaption === "below" && post.caption) {
          captionBelowHtml = `
          <div class="caption-below">
            <p>${post.caption}</p>
          </div>
        `;
        }

        if (settings.layout === "text-left") {
          card.innerHTML = `
          <div class="text-left-row">
            <div class="media">${mediaHtml}</div>
            <div class="text-block">
              <p class="post-snippet">${post.caption || ""}</p>
              <a href="${post.permalink
            }" target="_blank" class="post-link">View on IG</a>
            </div>
          </div>
        `;
        } else if (settings.layout === "text-below") {
          card.innerHTML = `
          <a href="${post.permalink}" target="_blank" class="media-link">${mediaHtml}</a>
          ${captionBelowHtml}
        `;
        } else {
          // Default grid layout
          card.innerHTML = `
          <a href="${post.permalink}" target="_blank" class="media-link">
            ${mediaHtml}
          </a>
          ${overlayHtml}
          ${captionBelowHtml}
        `;
        }

        grid.appendChild(card);
      });

      // Load more button
      let btn = widget.querySelector(".load-more-btn");
      if (visibleCount < posts.length) {
        if (!btn) {
          btn = document.createElement("button");
          btn.className = "load-more-btn";
          btn.innerText = "Load More";

          btn.addEventListener("click", () => {
            visibleCount += postsPerPage;
            render();
          });

          const wrapper = document.createElement("div");
          wrapper.className = "load-more-wrapper";
          wrapper.appendChild(btn);
          widget.appendChild(wrapper);
        }
      } else if (btn) btn.parentElement.remove();
    }

    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initWidgets);
  } else {
    initWidgets();
  }
})();
