/* =========================================
   ONLYSMITH
   VIDEOS.JS — CONNECTED TO ADMIN FIRESTORE
   Firebase + Cloudinary
========================================= */

import { db } from "./firebase.js";

import {
    collection,
    getDocs
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";


document.addEventListener("DOMContentLoaded", () => {

    /* =====================================
       1. HTML ELEMENTS
    ===================================== */

    const videosGrid = document.getElementById("videos-grid");
    const videosEmpty = document.getElementById("videos-empty");
    const videoCount = document.getElementById("video-count");

    const videoViewer = document.getElementById("video-viewer");
    const videoPlayer = document.getElementById("video-player");
    const videoViewerTitle = document.getElementById("video-viewer-title");
    const videoViewerDescription = document.getElementById("video-viewer-description");
    const videoViewerClose = document.getElementById("video-viewer-close");

    const yearElement = document.getElementById("videos-year");

    /* =====================================
       2. SETTINGS
    ===================================== */

    const VIDEOS_COLLECTION = "videos";

    let allVideos = [];
    let currentFilter = "all";

    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }

    /* =====================================
       3. HELPER FUNCTIONS
    ===================================== */

    function safeText(value, fallback = "") {
        if (typeof value !== "string") {
            return fallback;
        }

        return value.trim() || fallback;
    }

    function validUrl(value) {
        if (typeof value !== "string" || !value.trim()) {
            return false;
        }

        try {
            const url = new URL(value);

            return (
                url.protocol === "https:" ||
                url.protocol === "http:"
            );

        } catch {
            return false;
        }
    }

    function showMessage(message) {
        if (!videosEmpty) return;

        videosEmpty.textContent = message;
        videosEmpty.style.display = "block";
    }

    function hideMessage() {
        if (!videosEmpty) return;

        videosEmpty.style.display = "none";
    }

    /* =====================================
       4. LOAD VIDEOS FROM FIRESTORE
    ===================================== */

    async function loadVideos() {

        if (!videosGrid) {
            console.error("ONLYSMITH: videos-grid element not found.");
            return;
        }

        videosGrid.replaceChildren();

        showMessage("Loading videos...");

        try {

            console.log("ONLYSMITH: Loading videos from Firestore...");

            const snapshot = await getDocs(
                collection(db, VIDEOS_COLLECTION)
            );

            allVideos = snapshot.docs

                .map(documentSnapshot => ({
                    id: documentSnapshot.id,
                    ...documentSnapshot.data()
                }))

                .filter(video => {
                    return video.status === "published";
                })

                .sort((a, b) => {

                    const dateA = a.createdAt?.toMillis
                        ? a.createdAt.toMillis()
                        : 0;

                    const dateB = b.createdAt?.toMillis
                        ? b.createdAt.toMillis()
                        : 0;

                    return dateB - dateA;
                });

            console.log(
                "ONLYSMITH: Published videos found:",
                allVideos.length
            );

            if (videoCount) {
                videoCount.textContent = allVideos.length;
            }

            if (allVideos.length === 0) {

                showMessage(
                    "No published videos available yet."
                );

                return;
            }

            hideMessage();

            renderVideos();

        } catch (error) {

            console.error(
                "ONLYSMITH: Video loading error:",
                error
            );

            showMessage(
                "Unable to load videos. Please refresh the page."
            );
        }
    }

    /* =====================================
       5. CREATE VIDEO CARD
    ===================================== */

    function createVideoCard(video) {

        const card = document.createElement("article");

        card.className = "video-card";

        const isPremium = video.access === "paid";

        const title = safeText(
            video.title,
            "Untitled Video"
        );

        const description = safeText(
            video.description,
            "Watch this video from ONLYSMITH."
        );

        /* VIDEO THUMBNAIL */

        const thumbnail = document.createElement("div");

        thumbnail.className = "video-card-thumbnail";

        if (validUrl(video.thumbnailUrl)) {

            const image = document.createElement("img");

            image.src = video.thumbnailUrl;
            image.alt = title;
            image.loading = "lazy";

            image.onerror = () => {
                image.style.display = "none";
                thumbnail.classList.add(
                    "video-thumbnail-placeholder"
                );
            };

            thumbnail.appendChild(image);

        } else {

            thumbnail.classList.add(
                "video-thumbnail-placeholder"
            );
        }

        /* ACCESS LABEL */

        const accessLabel = document.createElement("span");

        accessLabel.className = isPremium
            ? "video-access-label paid"
            : "video-access-label free";

        accessLabel.textContent = isPremium
            ? "PREMIUM"
            : "FREE";

        thumbnail.appendChild(accessLabel);

        /* VIDEO INFORMATION */

        const info = document.createElement("div");

        info.className = "video-card-info";

        const heading = document.createElement("h3");

        heading.textContent = title;

        const paragraph = document.createElement("p");

        paragraph.textContent = description;

        const footer = document.createElement("div");

        footer.className = "video-card-footer";

        const button = document.createElement("button");

        button.type = "button";

        /* =================================
           6. PREMIUM VIDEO
        ================================= */

        if (isPremium) {

            card.classList.add("premium-video");

            button.className = "video-unlock-button";

            button.textContent = "Unlock Video";

            button.addEventListener("click", () => {

                console.log(
                    "ONLYSMITH: Premium video selected:",
                    video.id
                );

                const params = new URLSearchParams({
                    collection: VIDEOS_COLLECTION,
                    assetId: video.id
                });

                window.location.href =
                    `unlock.html?${params.toString()}`;
            });

            // Premium original video URLs are never loaded here.

        } else {

            /* =================================
               7. FREE VIDEO
            ================================= */

            button.className = "video-watch-button";

            button.textContent = "Watch Video";

            if (!validUrl(video.videoUrl)) {

                button.disabled = true;

                button.textContent = "Video Unavailable";

            } else {

                button.addEventListener("click", () => {

                    console.log(
                        "WATCH VIDEO BUTTON CLICKED"
                    );

                    console.log(
                        "Selected video:",
                        video
                    );

                    openVideo(video);
                });
            }
        }

        footer.appendChild(button);

        info.appendChild(heading);
        info.appendChild(paragraph);
        info.appendChild(footer);

        card.appendChild(thumbnail);
        card.appendChild(info);

        return card;
    }

    /* =====================================
       8. RENDER VIDEOS
    ===================================== */

    function renderVideos() {

        if (!videosGrid) return;

        videosGrid.replaceChildren();

        const filteredVideos = allVideos.filter(video => {

            if (currentFilter === "free") {
                return video.access === "free";
            }

            if (currentFilter === "paid") {
                return video.access === "paid";
            }

            return (
                video.access === "free" ||
                video.access === "paid"
            );
        });

        if (filteredVideos.length === 0) {

            showMessage(
                "No videos found in this category."
            );

            return;
        }

        hideMessage();

        filteredVideos.forEach(video => {

            const card = createVideoCard(video);

            videosGrid.appendChild(card);
        });
    }

    /* =====================================
       9. FILTER BUTTONS
    ===================================== */

    const filterButtons = document.querySelectorAll(
        ".video-filter"
    );

    filterButtons.forEach(button => {

        button.addEventListener("click", () => {

            filterButtons.forEach(item => {
                item.classList.remove("active");
            });

            button.classList.add("active");

            currentFilter =
                button.dataset.filter || "all";

            renderVideos();
        });
    });

    /* =====================================
       10. OPEN FREE VIDEO
    ===================================== */

    function openVideo(video) {

        console.log("ONLYSMITH: Opening video...", video.id);

        if (!videoViewer || !videoPlayer) {

            console.error(
                "Video viewer or video player element is missing."
            );

            alert(
                "The video player could not be found on this page."
            );

            return;
        }

        if (!validUrl(video.videoUrl)) {

            alert(
                "This video is currently unavailable."
            );

            return;
        }

        // Only free videos can play directly.
        if (video.access !== "free") {

            alert(
                "This video requires premium access."
            );

            return;
        }

        if (videoViewerTitle) {

            videoViewerTitle.textContent =
                safeText(
                    video.title,
                    "ONLYSMITH Video"
                );
        }

        if (videoViewerDescription) {

            videoViewerDescription.textContent =
                safeText(video.description);
        }

        videoPlayer.pause();

        videoPlayer.src = video.videoUrl;

        videoPlayer.load();

        videoViewer.classList.add("active");

        videoViewer.setAttribute(
            "aria-hidden",
            "false"
        );

        document.body.style.overflow = "hidden";

        const playPromise = videoPlayer.play();

        if (playPromise) {

            playPromise.catch(error => {

                console.warn(
                    "ONLYSMITH: Video playback could not start:",
                    error
                );

            });
        }
    }

    /* =====================================
       11. CLOSE VIDEO VIEWER
    ===================================== */

    function closeVideo() {

        if (!videoViewer || !videoPlayer) return;

        videoPlayer.pause();

        videoPlayer.removeAttribute("src");

        videoPlayer.load();

        videoViewer.classList.remove("active");

        videoViewer.setAttribute(
            "aria-hidden",
            "true"
        );

        document.body.style.overflow = "";
    }

    if (videoViewerClose) {

        videoViewerClose.addEventListener(
            "click",
            closeVideo
        );
    }

    if (videoViewer) {

        videoViewer.addEventListener("click", event => {

            if (event.target === videoViewer) {
                closeVideo();
            }
        });
    }

    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {
            closeVideo();
        }
    });

    /* =====================================
       12. START VIDEOS PAGE
    ===================================== */

    loadVideos();

});
