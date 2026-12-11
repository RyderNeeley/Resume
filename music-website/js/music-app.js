const moodSelect = document.getElementById("mood");
const artistSelect = document.getElementById("artist");
const musicForm = document.getElementById("music-form");
const findButton = musicForm.querySelector('button[type="submit"]');
const surpriseButton = document.getElementById("surprise-button");
const formMessage = document.getElementById("form-message");
const catalogStatus = document.getElementById("catalog-status");
const emptyState = document.getElementById("empty-state");
const recommendationCard = document.getElementById("recommendation-card");
const recommendationAnnouncement = document.getElementById("recommendation-announcement");
const artistArtwork = document.getElementById("artist-artwork");
const artistArtworkWrap = document.querySelector(".artist-artwork-wrap");
const artistInitials = document.getElementById("artist-initials");
const moodTag = document.getElementById("mood-tag");
const artistTag = document.getElementById("artist-tag");
const recommendationType = document.getElementById("recommendation-type");
const recommendationTitle = document.getElementById("recommendation-title");
const recommendationArtist = document.getElementById("recommendation-artist");
const recommendationAlbum = document.getElementById("recommendation-album");
const recommendationReason = document.getElementById("recommendation-reason");
const listenLink = document.getElementById("listen-link");

const artistCatalog = {
    "Trippie Redd": { id: 1203172438 },
    "Andrew Garden": { id: 1496865925 },
    Bazzi: { id: 800263205 },
    "The Kid LAROI": { id: 1435848034 },
    "Lil Yachty": { id: 1080733657 }
};

const moodDescriptions = {
    Happy: "A fresh listen to keep a brighter moment going.",
    Sad: "Take a moment for a more reflective listen.",
    Relaxed: "Settle in with a track from an artist you already enjoy.",
    Energetic: "Try a new pick to bring some extra momentum.",
    Nostalgic: "Revisit a familiar artist through another song in their catalog.",
    Confident: "Put on a track from your chosen artist and set your own tone.",
    Romantic: "Let this pick be part of a softer, more personal moment.",
    Focused: "Try a new track while you settle into your next task.",
    Motivated: "Use this new-to-you pick as a soundtrack for what’s ahead.",
    Dreamy: "Take a little space to explore another song from the catalog.",
    Heartbroken: "Make room for a reflective listen from an artist you know.",
    Hopeful: "Try this track as a fresh start for the next part of your day.",
    Playful: "Add a new song from your chosen artist to the mix.",
    Angry: "Give yourself a moment with a track from an artist you connect with.",
    Party: "Try this pick as another song to add to your party rotation.",
    Sleepy: "Wind down with a track from your chosen artist."
};

const appleLookupUrl = "https://itunes.apple.com/lookup";
const catalogCache = new Map();
let lastTrackId = "";

function chooseRandom(items) {
    return items[Math.floor(Math.random() * items.length)];
}

function getArtistInitials(name) {
    const parts = name.split(/[\s,]+/).filter(Boolean);
    if (parts.length === 1) {
        return parts[0].slice(0, 2).toUpperCase();
    }
    return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function setCatalogStatus(message, isError) {
    catalogStatus.textContent = message;
    catalogStatus.classList.toggle("is-error", Boolean(isError));
}

function setFormMessage(message) {
    formMessage.textContent = message;
}

function requestAppleJsonp(url) {
    return new Promise((resolve, reject) => {
        const callbackName = `musicCatalogCallback${Date.now()}${Math.random().toString(36).slice(2)}`;
        const script = document.createElement("script");
        const requestUrl = new URL(url);
        let isComplete = false;

        function finish(error, payload) {
            if (isComplete) {
                return;
            }
            isComplete = true;
            window.clearTimeout(timeoutId);
            delete window[callbackName];
            script.remove();
            if (error) {
                reject(error);
            } else {
                resolve(payload);
            }
        }

        const timeoutId = window.setTimeout(() => {
            finish(new Error("Apple’s music catalog took too long to respond. Please try again."));
        }, 15000);

        window[callbackName] = (payload) => finish(null, payload);
        requestUrl.searchParams.set("callback", callbackName);
        script.async = true;
        script.src = requestUrl.toString();
        script.onerror = () => {
            finish(new Error("Could not load songs from Apple’s music catalog. Check your connection and try again."));
        };
        document.head.appendChild(script);
    });
}

async function loadArtistTracks(artistName) {
    if (catalogCache.has(artistName)) {
        return catalogCache.get(artistName);
    }

    const artist = artistCatalog[artistName];
    if (!artist) {
        throw new Error("Choose one of the five listed artists.");
    }

    const url = new URL(appleLookupUrl);
    url.searchParams.set("id", String(artist.id));
    url.searchParams.set("entity", "song");
    url.searchParams.set("limit", "200");
    url.searchParams.set("country", "US");

    const response = await requestAppleJsonp(url.toString());
    if (!response || !Array.isArray(response.results)) {
        throw new Error("Apple’s music catalog returned an unreadable song list.");
    }

    const tracks = response.results.filter((item) =>
        item.kind === "song" && item.trackId && item.trackName
    );
    const uniqueTracks = Array.from(
        new Map(tracks.map((track) => [track.trackId, track])).values()
    );
    if (uniqueTracks.length === 0) {
        throw new Error(`No songs were found for ${artistName} in Apple’s catalog.`);
    }

    catalogCache.set(artistName, uniqueTracks);
    return uniqueTracks;
}

function getTrackAlbumLabel(track) {
    const album = track.collectionName || "Single";
    const releaseYear = track.releaseDate
        ? new Date(track.releaseDate).getFullYear()
        : null;
    return releaseYear && !Number.isNaN(releaseYear)
        ? `${album} · ${releaseYear}`
        : album;
}

function isFeaturedTrack(track, artist) {
    const creditedArtists = String(track.artistName || "").toLocaleLowerCase();
    const trackTitle = String(track.trackName || "").toLocaleLowerCase();
    const artistName = artist.toLocaleLowerCase();
    return !creditedArtists.includes(artistName) && trackTitle.includes(artistName);
}

function displayRecommendation(mood, artist, track, trackCount) {
    artistArtworkWrap.classList.add("no-image");
    artistArtwork.removeAttribute("src");
    artistArtwork.alt = "";
    artistInitials.textContent = getArtistInitials(artist);

    moodTag.textContent = mood;
    artistTag.textContent = artist;
    recommendationType.textContent = `${trackCount} TRACKS LOADED`;
    recommendationTitle.textContent = track.trackName;
    recommendationArtist.textContent = isFeaturedTrack(track, artist)
        ? `Featured on ${track.artistName}`
        : `by ${track.artistName || artist}`;
    recommendationAlbum.textContent = getTrackAlbumLabel(track);
    const artistCredit = isFeaturedTrack(track, artist)
        ? `This track features ${artist} with ${track.artistName}.`
        : `This track is credited to ${track.artistName || artist}.`;
    recommendationReason.textContent =
        `You chose ${mood.toLowerCase()}. ${moodDescriptions[mood]} ${artistCredit}`;
    listenLink.href =
        `https://open.spotify.com/search/${encodeURIComponent(`${artist} ${track.trackName}`)}`;
    recommendationAnnouncement.textContent =
        `${track.trackName} by ${track.artistName || artist}, from ${getTrackAlbumLabel(track)}. ${recommendationReason.textContent}`;
    lastTrackId = String(track.trackId);
    emptyState.hidden = true;
    recommendationCard.hidden = false;
}

async function makeRecommendation(surprise) {
    if (surprise) {
        if (!moodSelect.value) {
            moodSelect.value = chooseRandom(Array.from(moodSelect.options)
                .map((option) => option.value)
                .filter(Boolean));
        }
        if (!artistSelect.value) {
            artistSelect.value = chooseRandom(Object.keys(artistCatalog));
        }
    }

    const mood = moodSelect.value;
    const artist = artistSelect.value;
    if (!mood || !artist) {
        setFormMessage("Choose a mood and one of the five artists to get a recommendation.");
        return;
    }

    setFormMessage("");
    findButton.disabled = true;
    surpriseButton.disabled = true;
    moodSelect.disabled = true;
    artistSelect.disabled = true;
    setCatalogStatus(`Loading ${artist} songs from Apple’s catalog…`);
    try {
        const tracks = await loadArtistTracks(artist);
        const choices = surprise
            ? tracks.filter((track) => String(track.trackId) !== lastTrackId)
            : tracks;
        if (choices.length === 0) {
            throw new Error("There are no different songs left to surprise you with.");
        }

        displayRecommendation(mood, artist, chooseRandom(choices), tracks.length);
        setCatalogStatus(`Loaded ${tracks.length} tracks for ${artist} from Apple’s available catalog (up to 200).`);
    } catch (error) {
        setFormMessage(error.message);
        setCatalogStatus("The song catalog could not be loaded.", true);
    } finally {
        findButton.disabled = false;
        surpriseButton.disabled = false;
        moodSelect.disabled = false;
        artistSelect.disabled = false;
    }
}

musicForm.addEventListener("submit", (event) => {
    event.preventDefault();
    makeRecommendation(false);
});

surpriseButton.addEventListener("click", () => {
    makeRecommendation(true);
});

moodSelect.addEventListener("change", () => {
    setFormMessage("");
});

artistSelect.addEventListener("change", () => {
    setFormMessage("");
    lastTrackId = "";
    if (artistSelect.value) {
        setCatalogStatus("Song catalogs load when you request a recommendation.");
    }
});

artistArtwork.addEventListener("error", () => {
    artistArtworkWrap.classList.add("no-image");
});

setCatalogStatus("Choose a mood and artist; songs load from Apple’s catalog when requested. No sign-in or API key is required.");
