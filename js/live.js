/* =========================================
   ONLYSMITH
   LIVE.JS — COMPLETE LIVE MANAGEMENT
   FIREBASE + FIRESTORE
========================================= */

import { auth, authReady, db } from "./firebase.js";

import {
    collection,
    getDocs,
    doc,
    setDoc,
    onSnapshot,
    serverTimestamp,
    deleteField
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
    onAuthStateChanged,
    getIdTokenResult
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";


document.addEventListener("DOMContentLoaded", async () => {

    // =====================================
    // 1. HTML ELEMENTS
    // =====================================

    const videoSelect = document.getElementById("live-video-select");
    const videoPreview = document.getElementById("live-video-preview");

    const startButton = document.getElementById("start-live-btn");
    const stopButton = document.getElementById("stop-live-btn");

    const statusDot = document.getElementById("live-status-dot");
    const statusText = document.getElementById("live-status-text");

    const currentTitle = document.getElementById("live-current-title");
    const currentState = document.getElementById("live-current-state");

    const message = document.getElementById("live-message");


    // =====================================
    // 2. FIRESTORE REFERENCES
    // =====================================

    const VIDEOS_COLLECTION = "videos";
    const LIVE_COLLECTION = "liveBroadcasts";
    const LIVE_DOCUMENT = "current";

    const liveRef = doc(
        db,
        LIVE_COLLECTION,
        LIVE_DOCUMENT
    );


    // =====================================
    // 3. VARIABLES
    // =====================================

    let allVideos = [];
    let isLive = false;
    let currentUser = null;
    let isAdmin = false;
    let isProcessing = false;
    let broadcastUnsubscribe = null;


    // =====================================
    // 4. HELPER FUNCTIONS
    // =====================================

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


    function showMessage(text, type = "") {

        if (!message) return;

        message.textContent = text;
        message.className = type;
    }


    // =====================================
    // 5. ADMIN AUTHENTICATION
    // =====================================

    async function verifyAdmin() {

        await authReady;

        currentUser = await new Promise(resolve => {

            const unsubscribe = onAuthStateChanged(
                auth,
                user => {
                    unsubscribe();
                    resolve(user);
                }
            );

        });

        if (!currentUser) {

            showMessage(
                "Please log in as administrator.",
                "error"
            );

            return false;
        }

        try {

            const tokenResult = await getIdTokenResult(
                currentUser,
                true
            );

            isAdmin = tokenResult.claims.admin === true;

            if (!isAdmin) {

                showMessage(
                    "Access denied. Administrator privileges required.",
                    "error"
                );

                return false;
            }

            console.log("ONLYSMITH administrator verified.");

            return true;

        } catch (error) {

            console.error("Admin verification error:", error);

            showMessage(
                "Unable to verify administrator.",
                "error"
            );

            return false;
        }
    }


    // =====================================
    // 6. LOAD PUBLISHED FREE VIDEOS
    // =====================================

    async function loadVideos() {

        if (!videoSelect) return;

        videoSelect.innerHTML = `
            <option value="">Loading videos...</option>
        `;

        try {

            const snapshot = await getDocs(
                collection(db, VIDEOS_COLLECTION)
            );

            allVideos = snapshot.docs

                .map(item => ({
                    id: item.id,
                    ...item.data()
                }))

                .filter(video => (
                    video.status === "published" &&
                    video.access === "free" &&
                    validUrl(video.videoUrl)
                ))

                .sort((a, b) => {

                    const dateA = a.createdAt?.toMillis
                        ? a.createdAt.toMillis()
                        : 0;

                    const dateB = b.createdAt?.toMillis
                        ? b.createdAt.toMillis()
                        : 0;

                    return dateB - dateA;
                });


            videoSelect.innerHTML = `
                <option value="">Choose a published video</option>
            `;

            if (allVideos.length === 0) {

                videoSelect.options[0].textContent =
                    "No published free videos available";

                showMessage(
                    "Upload and publish a free video first.",
                    "error"
                );

                updateButtons();

                return;
            }


            allVideos.forEach(video => {

                const option = document.createElement("option");

                option.value = video.id;

                option.textContent = safeText(
                    video.title,
                    "Untitled Video"
                );

                videoSelect.appendChild(option);

            });


            showMessage(
                `${allVideos.length} published videos available.`
            );

            console.log(
                "ONLYSMITH videos loaded:",
                allVideos.length
            );

        } catch (error) {

            console.error("Video loading error:", error);

            videoSelect.innerHTML = `
                <option value="">Unable to load videos</option>
            `;

            showMessage(
                "Unable to load videos from Firestore.",
                "error"
            );
        }
    }


    // =====================================
    // 7. VIDEO PREVIEW
    // =====================================

    function previewVideo(video) {

        if (!videoPreview) return;

        videoPreview.replaceChildren();

        if (!video) {

            const placeholder = document.createElement("p");

            placeholder.textContent =
                "Select a video to preview it here.";

            videoPreview.appendChild(placeholder);

            return;
        }

        const player = document.createElement("video");

        player.src = video.videoUrl;
        player.controls = true;
        player.muted = true;
        player.playsInline = true;
        player.preload = "metadata";

        player.style.width = "100%";
        player.style.maxHeight = "420px";

        player.addEventListener("error", () => {

            showMessage(
                "Unable to preview this video.",
                "error"
            );

        });

        videoPreview.appendChild(player);
    }


    // =====================================
    // 8. VIDEO SELECTION
    // =====================================

    if (videoSelect) {

        videoSelect.addEventListener("change", () => {

            const selectedVideo = allVideos.find(
                video => video.id === videoSelect.value
            );

            previewVideo(selectedVideo);

            updateButtons();

        });
    }


    // =====================================
    // 9. UPDATE BROADCAST STATUS
    // =====================================

    function updateStatus(data) {

        isLive = data?.isLive === true;

        if (isLive) {

            statusDot?.classList.add("online");

            if (statusText) {
                statusText.textContent =
                    "Broadcast Status: LIVE";
            }

            if (currentTitle) {
                currentTitle.textContent =
                    safeText(data.title, "ONLYSMITH Live");
            }

            if (currentState) {
                currentState.textContent = "LIVE";
            }

        } else {

            statusDot?.classList.remove("online");

            if (statusText) {
                statusText.textContent =
                    "Broadcast Status: Offline";
            }

            if (currentTitle) {
                currentTitle.textContent =
                    "No active broadcast";
            }

            if (currentState) {
                currentState.textContent = "Offline";
            }
        }

        updateButtons();
    }


    // =====================================
    // 10. UPDATE BUTTON STATES
    // =====================================

    function updateButtons() {

        const selectedVideo = videoSelect?.value;

        if (startButton) {

            startButton.disabled = (
                !isAdmin ||
                isProcessing ||
                isLive ||
                !selectedVideo
            );
        }

        if (stopButton) {

            stopButton.disabled = (
                !isAdmin ||
                isProcessing ||
                !isLive
            );
        }
    }


    // =====================================
    // 11. START LIVE BROADCAST
    // =====================================

    async function startLive() {

        if (!isAdmin || isProcessing) return;

        const selectedVideo = allVideos.find(
            video => video.id === videoSelect?.value
        );

        if (!selectedVideo) {

            showMessage(
                "Please select a valid video.",
                "error"
            );

            return;
        }

        if (
            selectedVideo.status !== "published" ||
            selectedVideo.access !== "free" ||
            !validUrl(selectedVideo.videoUrl)
        ) {

            showMessage(
                "This video is not eligible for broadcasting.",
                "error"
            );

            return;
        }

        const confirmation = confirm(
            `Are you sure you want to start broadcasting "${selectedVideo.title}"?`
        );

        if (!confirmation) return;

        isProcessing = true;

        updateButtons();

        showMessage("Starting your broadcast...");

        try {

            await setDoc(liveRef, {

                isLive: true,

                videoId: selectedVideo.id,

                title: safeText(
                    selectedVideo.title,
                    "ONLYSMITH Live"
                ),

                description: safeText(
                    selectedVideo.description
                ),

                videoUrl: selectedVideo.videoUrl,

                thumbnailUrl: safeText(
                    selectedVideo.thumbnailUrl
                ),

                startedAt: serverTimestamp(),

                updatedAt: serverTimestamp(),

                startedBy: currentUser.uid

            });

            console.log("ONLYSMITH broadcast started.");

            showMessage(
                "Your broadcast is now LIVE!",
                "success"
            );

        } catch (error) {

            console.error("Start broadcast error:", error);

            showMessage(
                "Unable to start broadcast. Check Firestore permissions.",
                "error"
            );

        } finally {

            isProcessing = false;

            updateButtons();
        }
    }


    // =====================================
    // 12. STOP LIVE BROADCAST
    // =====================================

    async function stopLive() {

        if (!isAdmin || isProcessing || !isLive) {
            return;
        }

        const confirmation = confirm(
            "Are you sure you want to stop the live broadcast?"
        );

        if (!confirmation) return;

        isProcessing = true;

        updateButtons();

        showMessage("Stopping your broadcast...");

        try {

            await setDoc(liveRef, {

                isLive: false,

                // Clear active broadcast information.
                videoId: deleteField(),
                title: deleteField(),
                description: deleteField(),
                videoUrl: deleteField(),
                thumbnailUrl: deleteField(),

                updatedAt: serverTimestamp(),
                endedAt: serverTimestamp(),
                endedBy: currentUser.uid

            }, { merge: true });


            console.log("ONLYSMITH broadcast stopped.");

            showMessage(
                "Your live broadcast has ended.",
                "success"
            );

        } catch (error) {

            console.error("Stop broadcast error:", error);

            showMessage(
                "Unable to stop broadcast. Check Firestore permissions.",
                "error"
            );

        } finally {

            isProcessing = false;

            updateButtons();
        }
    }


    // =====================================
    // 13. BUTTON EVENTS
    // =====================================

    startButton?.addEventListener("click", startLive);

    stopButton?.addEventListener("click", stopLive);


    // =====================================
    // 14. REALTIME BROADCAST LISTENER
    // =====================================

    function listenForBroadcast() {

        if (broadcastUnsubscribe) {
            broadcastUnsubscribe();
        }

        broadcastUnsubscribe = onSnapshot(

            liveRef,

            snapshot => {

                if (snapshot.exists()) {
                    updateStatus(snapshot.data());
                } else {
                    updateStatus(null);
                }

            },

            error => {

                console.error(
                    "Broadcast listener error:",
                    error
                );

                showMessage(
                    "Unable to synchronize broadcast status.",
                    "error"
                );
            }
        );
    }


    // =====================================
    // 15. INITIALIZE LIVE MANAGEMENT
    // =====================================

    try {

        const verified = await verifyAdmin();

        if (!verified) {

            if (videoSelect) videoSelect.disabled = true;

            if (startButton) startButton.disabled = true;

            if (stopButton) stopButton.disabled = true;

            return;
        }

        await loadVideos();

        listenForBroadcast();

        updateButtons();

        console.log(
            "ONLYSMITH live management initialized successfully."
        );

    } catch (error) {

        console.error(
            "Live management initialization error:",
            error
        );

        showMessage(
            "Live management could not initialize.",
            "error"
        );
    }

});

