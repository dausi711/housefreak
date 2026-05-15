const tracksRoot = document.getElementById("tracks-root");
const filterBar = document.getElementById("filter-bar");
const sortSelect = document.getElementById("sort-select");
const resultsMeta = document.getElementById("results-meta");

const tagLabels = {
  "housefreak-picks": "Housefreak Picks",
  "best-house-tracks": "Best House Tracks",
  "electro-house-2006": "Electro House",
  "deep-house-2006": "Deep House",
  "summer-house-2006": "Summer House"
};

let allTracks = [];
let currentFilter = "all";
let currentSort = "curated";
const dataUrl = new URL("../data/tracks-2006.json", window.location.href);

async function loadTracks() {
  if (!tracksRoot) {
    return;
  }

  try {
    const response = await fetch(dataUrl);

    if (!response.ok) {
      throw new Error("Could not load track data.");
    }

    const data = await response.json();
    prepareTracks(data);
    bindControls();
    renderTracks();
  } catch (error) {
    renderMessage(
      "The 2006 archive could not be loaded right now. Please try again later."
    );
    console.error(error);
  }
}

function prepareTracks(data) {
  if (!data || !Array.isArray(data.tracks)) {
    renderMessage("No tracks are available for this year yet.");
    return;
  }

  allTracks = data.tracks.map((track, index) => ({
    ...track,
    year: track.year || data.year || "",
    tags: Array.isArray(track.tags) ? track.tags : [],
    embed: track.embed !== false,
    needsReview: Boolean(track.needsReview),
    curatedIndex: index
  }));

  tracksRoot.setAttribute("aria-busy", "false");
}

function bindControls() {
  if (filterBar) {
    filterBar.addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter]");

      if (!button) {
        return;
      }

      currentFilter = button.dataset.filter || "all";

      filterBar.querySelectorAll("[data-filter]").forEach((chip) => {
        chip.classList.toggle("is-active", chip === button);
      });

      renderTracks();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", (event) => {
      currentSort = event.target.value || "curated";
      renderTracks();
    });
  }
}

function renderTracks() {
  if (!tracksRoot) {
    return;
  }

  tracksRoot.innerHTML = "";

  const visibleTracks = getVisibleTracks();

  if (resultsMeta) {
    const filterName = getFilterName(currentFilter);
    const countLabel = `${visibleTracks.length} track${visibleTracks.length === 1 ? "" : "s"}`;
    resultsMeta.textContent =
      currentFilter === "all" ? `${countLabel} shown.` : `${countLabel} in ${filterName}.`;
  }

  if (visibleTracks.length === 0) {
    renderMessage("No tracks match this selection right now.");
    return;
  }

  visibleTracks.forEach((track) => {
    tracksRoot.appendChild(createTrackCard(track));
  });
}

function getVisibleTracks() {
  let visibleTracks =
    currentFilter === "all"
      ? [...allTracks]
      : allTracks.filter((track) => track.tags.includes(currentFilter));

  if (currentSort === "artist") {
    visibleTracks.sort((a, b) => a.artist.localeCompare(b.artist));
  } else {
    visibleTracks.sort((a, b) => a.curatedIndex - b.curatedIndex);
  }

  return visibleTracks;
}

function getFilterName(filterId) {
  return tagLabels[filterId] || "this selection";
}

function createTrackCard(track) {
  const card = document.createElement("article");
  card.className = "track-card";

  const artist = track.artist || "Unknown Artist";
  const title = track.title || "Untitled Track";
  const description = track.description || "No description available yet.";
  const trackYear = track.year || "";
  const mediaUrls = getTrackMediaUrls(track);

  const meta = document.createElement("div");
  meta.className = "track-meta";
  meta.appendChild(createPill(trackYear));

  track.tags.forEach((tag) => {
    const label = tagLabels[tag];

    if (label) {
      meta.appendChild(createPill(label));
    }
  });

  const titleBlock = document.createElement("div");
  titleBlock.innerHTML = `
    <h3>${artist} – ${title}</h3>
    <p>${description}</p>
  `;

  card.append(meta, titleBlock);

  if (mediaUrls) {
    const media = document.createElement("div");
    media.className = "track-media";
    renderEmbeddedMedia(media, {
      artist,
      title,
      embedUrl: mediaUrls.embedUrl,
      watchUrl: mediaUrls.watchUrl
    });
    card.appendChild(media);
  }

  return card;
}

function renderEmbeddedMedia(media, options) {
  const { artist, title, embedUrl, watchUrl } = options;

  if (!embedUrl) {
    return;
  }

  const frame = document.createElement("iframe");
  frame.className = "video-frame";
  frame.src = embedUrl;
  frame.title = `${artist} - ${title}`;
  frame.loading = "lazy";
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  frame.allow =
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
  frame.allowFullscreen = true;
  frame.addEventListener("error", () => {
    media.remove();
  });
  media.appendChild(frame);

  if (watchUrl) {
    const link = document.createElement("a");
    link.className = "video-link";
    link.href = watchUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Watch on YouTube";
    media.appendChild(link);
  }
}

function createPill(text) {
  const pill = document.createElement("span");
  pill.className = "pill";
  pill.textContent = text;
  return pill;
}

function getTrackMediaUrls(track) {
  if (!track || track.embed !== true) {
    return null;
  }

  const embedUrl = getYouTubeEmbedUrl(track.youtube || "");

  if (!embedUrl) {
    return null;
  }

  return {
    embedUrl,
    watchUrl: getYouTubeWatchUrl(track.youtube || "")
  };
}

function getYouTubeEmbedUrl(url) {
  const videoId = getYouTubeVideoId(url);
  return videoId ? `https://www.youtube-nocookie.com/embed/${videoId}` : "";
}

function getYouTubeWatchUrl(url) {
  const videoId = getYouTubeVideoId(url);
  return videoId ? `https://www.youtube.com/watch?v=${videoId}` : "";
}

function getYouTubeVideoId(url) {
  if (!url) {
    return "";
  }

  try {
    const parsedUrl = new URL(url);
    let videoId = "";

    if (parsedUrl.hostname.includes("youtu.be")) {
      videoId = parsedUrl.pathname.replace("/", "");
    } else {
      videoId = parsedUrl.searchParams.get("v") || "";
    }

    return videoId;
  } catch {
    return "";
  }
}

function renderMessage(message) {
  tracksRoot.innerHTML = `
    <div class="track-card track-card-placeholder">
      <p>${message}</p>
    </div>
  `;
  tracksRoot.setAttribute("aria-busy", "false");
}

loadTracks();
