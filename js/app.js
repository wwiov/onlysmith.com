/* =========================================
   ONLYSMITH
   APP.JS — MAIN WEBSITE + FIREBASE GALLERY
   PERSISTENT LIKES, FOLLOWERS & PROFILE VIEWS
========================================= */

import {
    auth,
    authReady,
    db
} from "./firebase.js";

import {
    signInAnonymously
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    collection,
    getDocs,
    query,
    where,
    doc,
    getDoc,
    setDoc,
    deleteDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";


document.addEventListener("DOMContentLoaded", function () {

    /* =====================================
       1. AGE VERIFICATION
    ===================================== */

    const ageOverlay = document.getElementById("age-overlay");
    const ageConfirm = document.getElementById("age-confirm");
    const ageExit = document.getElementById("age-exit");

    let ageVerified = false;

    try {
        ageVerified =
            sessionStorage.getItem("onlysmith_age_verified") === "true";
    } catch (error) {
        console.warn("Session storage unavailable.");
    }

    if (ageOverlay && ageVerified) {
        ageOverlay.style.display = "none";
    }

    if (ageConfirm) {
        ageConfirm.addEventListener("click", function () {

            try {
                sessionStorage.setItem(
                    "onlysmith_age_verified",
                    "true"
                );
            } catch (error) {
                console.warn("Could not save age confirmation.");
            }

            if (ageOverlay) {
                ageOverlay.style.display = "none";
            }

        });
    }

    if (ageExit) {
        ageExit.addEventListener("click", function () {

            if (!ageOverlay) return;

            ageOverlay.innerHTML = `
                <div class="age-box">
                    <h2>Access Restricted</h2>
                    <p>
                        You must be at least 18 years old
                        to access this platform.
                    </p>
                    <button id="leave-website">
                        Leave Website
                    </button>
                </div>
            `;

            document.getElementById("leave-website")
                ?.addEventListener("click", function () {
                    window.location.replace("about:blank");
                });

        });
    }


    /* =====================================
       2. MOBILE NAVIGATION
    ===================================== */

    const menuToggle = document.getElementById("menu-toggle");
    const mobileNav = document.getElementById("mobile-nav");

    if (menuToggle && mobileNav) {

        menuToggle.addEventListener("click", function () {

            mobileNav.classList.toggle("show");

            menuToggle.textContent =
                mobileNav.classList.contains("show") ? "✕" : "☰";

        });

        mobileNav.querySelectorAll("a").forEach(function (link) {

            link.addEventListener("click", function () {

                mobileNav.classList.remove("show");
                menuToggle.textContent = "☰";

            });

        });
    }


    /* =====================================
       3. SHARE PROFILE
    ===================================== */

    const shareBtn = document.getElementById("share-btn");

    if (shareBtn) {

        shareBtn.addEventListener("click", async function () {

            const shareData = {
                title: "ONLYSMITH",
                text: "Visit ONLYSMITH's official creator profile.",
                url: window.location.href
            };

            try {

                if (navigator.share) {

                    await navigator.share(shareData);

                } else if (navigator.clipboard) {

                    await navigator.clipboard.writeText(
                        window.location.href
                    );

                    shareBtn.textContent = "✓ Link Copied";

                    setTimeout(function () {
                        shareBtn.textContent = "↗ Share";
                    }, 2000);

                } else {

                    alert(
                        "Please copy the website address from your browser."
                    );

                }

            } catch (error) {

                console.log("Share cancelled or unavailable.");

            }

        });
    }


    /* =====================================
       4. BIOGRAPHY SHOW MORE / LESS
    ===================================== */

    const creatorBio = document.getElementById("creator-bio");
    const readMoreBtn = document.getElementById("read-more");

    if (creatorBio && readMoreBtn) {

        const fullBio = creatorBio.textContent.trim();
        const maxLength = 130;

        let bioExpanded = false;

        if (fullBio.length <= maxLength) {

            readMoreBtn.style.display = "none";

        } else {

            creatorBio.textContent =
                fullBio.substring(0, maxLength) + "...";

            readMoreBtn.addEventListener("click", function () {

                bioExpanded = !bioExpanded;

                if (bioExpanded) {

                    creatorBio.textContent = fullBio;
                    readMoreBtn.textContent = "Show less";

                } else {

                    creatorBio.textContent =
                        fullBio.substring(0, maxLength) + "...";

                    readMoreBtn.textContent = "Show more";

                }

            });
        }
    }


    /* =====================================
       5. FIREBASE ANONYMOUS AUTHENTICATION
    ===================================== */

    async function getVisitor() {

        await authReady;

        if (auth.currentUser) {
            return auth.currentUser;
        }

        const result = await signInAnonymously(auth);

        return result.user;
    }


    /* =====================================
       6. CREATOR INTERACTION ELEMENTS
    ===================================== */

    const followBtn = document.getElementById("follow-btn");

    const followersCount =
        document.getElementById("followers-count");

    const likesCount =
        document.getElementById("likes-count");

    const profileViews =
        document.getElementById("profile-views");


    /* =====================================
       7. COUNT HELPERS
    ===================================== */

    function readStartingCount(element) {

        if (!element) return 0;

        const value = element.textContent
            .replace(/,/g, "")
            .replace(/[^\d]/g, "");

        return Number(value) || 0;
    }

    const startingLikes = readStartingCount(likesCount);
    const startingFollowers = readStartingCount(followersCount);
    const startingViews = readStartingCount(profileViews);


    function displayCount(element, value) {

        if (!element) return;

        element.textContent =
            Math.max(0, value).toLocaleString("en-US");
    }


    /* =====================================
       8. PERSISTENT CREATOR LIKES
    ===================================== */

    let isLiked = false;
    let likeBusy = false;

    function updateLikeButton() {

        if (!likesCount) return;

        displayCount(
            likesCount,
            startingLikes + (isLiked ? 1 : 0)
        );

    }

    async function initializeLikes(user) {

        if (!likesCount) return;

        try {

            const likeRef = doc(
                db,
                "creatorLikes",
                user.uid
            );

            const likeSnapshot = await getDoc(likeRef);

            isLiked = likeSnapshot.exists();

            updateLikeButton();

        } catch (error) {

            console.error("Unable to load like status:", error);

        }
    }


    if (likesCount) {

        const likeButton = document.getElementById("like-btn");

        if (likeButton) {

            likeButton.addEventListener("click", async function () {

                if (likeBusy) return;

                likeBusy = true;
                likeButton.disabled = true;

                try {

                    const user = await getVisitor();

                    const likeRef = doc(
                        db,
                        "creatorLikes",
                        user.uid
                    );

                    const existingLike = await getDoc(likeRef);

                    if (existingLike.exists()) {

                        await deleteDoc(likeRef);

                        isLiked = false;

                    } else {

                        await setDoc(likeRef, {
                            createdAt: serverTimestamp()
                        });

                        isLiked = true;

                    }

                    updateLikeButton();

                    likeButton.textContent =
                        isLiked ? "♥ Liked" : "♡ Like";

                } catch (error) {

                    console.error("Like error:", error);

                    alert(
                        "Unable to update your like. Please try again."
                    );

                } finally {

                    likeBusy = false;
                    likeButton.disabled = false;

                }

            });
        }
    }


    /* =====================================
       9. PERSISTENT FOLLOWERS
    ===================================== */

    let isFollowing = false;
    let followBusy = false;

    function updateFollowButton() {

        if (followBtn) {

            followBtn.textContent =
                isFollowing ? "✓ Following" : "♡ Follow";

            followBtn.style.background =
                isFollowing ? "#252a35" : "#268cff";

        }

        displayCount(
            followersCount,
            startingFollowers + (isFollowing ? 1 : 0)
        );

    }

    async function initializeFollow(user) {

        if (!followBtn || !followersCount) return;

        try {

            const followRef = doc(
                db,
                "creatorFollowers",
                user.uid
            );

            const followSnapshot = await getDoc(followRef);

            isFollowing = followSnapshot.exists();

            updateFollowButton();

        } catch (error) {

            console.error("Unable to load follow status:", error);

        }
    }


    if (followBtn && followersCount) {

        followBtn.addEventListener("click", async function () {

            if (followBusy) return;

            followBusy = true;
            followBtn.disabled = true;

            try {

                const user = await getVisitor();

                const followRef = doc(
                    db,
                    "creatorFollowers",
                    user.uid
                );

                const existingFollow = await getDoc(followRef);

                if (existingFollow.exists()) {

                    await deleteDoc(followRef);

                    isFollowing = false;

                } else {

                    await setDoc(followRef, {
                        createdAt: serverTimestamp()
                    });

                    isFollowing = true;

                }

                updateFollowButton();

            } catch (error) {

                console.error("Follow error:", error);

                alert(
                    "Unable to update your follow status. Please try again."
                );

            } finally {

                followBusy = false;
                followBtn.disabled = false;

            }

        });
    }


    /* =====================================
       10. PERSISTENT PROFILE VIEWS
    ===================================== */

    async function initializeProfileViews(user) {

        if (!profileViews) return;

        try {

            const viewRef = doc(
                db,
                "creatorViews",
                user.uid
            );

            const viewSnapshot = await getDoc(viewRef);

            if (!viewSnapshot.exists()) {

                await setDoc(viewRef, {
                    createdAt: serverTimestamp()
                });

                displayCount(
                    profileViews,
                    startingViews + 1
                );

            } else {

                displayCount(
                    profileViews,
                    startingViews + 1
                );

            }

        } catch (error) {

            console.error("Profile view error:", error);

            displayCount(
                profileViews,
                startingViews
            );

        }
    }


    /* =====================================
       11. INITIALIZE VISITOR INTERACTIONS
    ===================================== */

    async function initializeCreatorInteractions() {

        try {

            const user = await getVisitor();

            await Promise.all([
                initializeLikes(user),
                initializeFollow(user),
                initializeProfileViews(user)
            ]);

            console.log(
                "ONLYSMITH creator interactions initialized."
            );

        } catch (error) {

            console.error(
                "Creator interaction initialization failed:",
                error
            );

        }
    }

    initializeCreatorInteractions();


    /* =====================================
       12. GALLERY ELEMENTS
    ===================================== */

    const photoGallery =
        document.getElementById("home-photo-gallery");

    const videoGallery =
        document.getElementById("home-video-gallery");

    const photoCount =
        document.getElementById("photos-count");

    const videoCount =
        document.getElementById("videos-count");


    /* =====================================
       13. GALLERY HELPERS
    ===================================== */

    function showGalleryMessage(container, message) {

        if (!container) return;

        const paragraph = document.createElement("p");

        paragraph.className = "gallery-loading";
        paragraph.textContent = message;

        container.replaceChildren(paragraph);

    }


    function getNewestFirst(documents) {

        return documents.sort(function (a, b) {

            const dateA = a.createdAt?.toMillis
                ? a.createdAt.toMillis()
                : 0;

            const dateB = b.createdAt?.toMillis
                ? b.createdAt.toMillis()
                : 0;

            return dateB - dateA;

        });

    }


    function createFreeLabel() {

        const label = document.createElement("span");

        label.className = "free-label";
        label.textContent = "FREE";

        return label;

    }


    /* =====================================
       14. LOAD PUBLIC FREE PHOTOS
    ===================================== */

    async function loadPublicPhotos() {

        if (!photoGallery) return;

        showGalleryMessage(
            photoGallery,
            "Loading photos..."
        );

        try {

            const photosQuery = query(
                collection(db, "photos"),
                where("status", "==", "published"),
                where("access", "==", "free")
            );

            const snapshot = await getDocs(photosQuery);

            const photos = [];

            snapshot.forEach(function (documentSnapshot) {

                photos.push(documentSnapshot.data());

            });

            getNewestFirst(photos);

            photoGallery.replaceChildren();

            const latestPhotos = photos.slice(0, 4);

            if (photoCount) {
                photoCount.textContent = photos.length;
            }

            if (latestPhotos.length === 0) {

                showGalleryMessage(
                    photoGallery,
                    "No free photos have been published yet."
                );

                return;

            }

            latestPhotos.forEach(function (photo) {

                if (!photo.imageUrl) return;

                const card = document.createElement("article");

                card.className = "media-card";

                const image = document.createElement("img");

                image.src = photo.imageUrl;
                image.alt = photo.title || "ONLYSMITH photo";
                image.loading = "lazy";

                const title = document.createElement("h3");

                title.textContent =
                    photo.title || "ONLYSMITH Photo";

                const info = document.createElement("div");

                info.className = "media-info";

                const description = document.createElement("span");

                description.textContent =
                    photo.description || "Free photo";

                info.appendChild(description);

                card.append(
                    image,
                    title,
                    info,
                    createFreeLabel()
                );

                photoGallery.appendChild(card);

            });

        } catch (error) {

            console.error("Photo gallery error:", error);

            showGalleryMessage(
                photoGallery,
                "Unable to load photos. Please try again later."
            );

        }

    }


    /* =====================================
       15. LOAD PUBLIC FREE VIDEOS
    ===================================== */

    async function loadPublicVideos() {

        if (!videoGallery) return;

        showGalleryMessage(
            videoGallery,
            "Loading videos..."
        );

        try {

            const videosQuery = query(
                collection(db, "videos"),
                where("status", "==", "published"),
                where("access", "==", "free")
            );

            const snapshot = await getDocs(videosQuery);

            const videos = [];

            snapshot.forEach(function (documentSnapshot) {

                videos.push(documentSnapshot.data());

            });

            getNewestFirst(videos);

            videoGallery.replaceChildren();

            const latestVideos = videos.slice(0, 4);

            if (videoCount) {
                videoCount.textContent = videos.length;
            }

            if (latestVideos.length === 0) {

                showGalleryMessage(
                    videoGallery,
                    "No free videos have been published yet."
                );

                return;

            }

            latestVideos.forEach(function (videoData) {

                if (!videoData.videoUrl) return;

                const card = document.createElement("article");

                card.className = "media-card";

                const video = document.createElement("video");

                video.src = videoData.videoUrl;
                video.controls = true;
                video.playsInline = true;
                video.preload = "metadata";

                if (videoData.thumbnailUrl) {
                    video.poster = videoData.thumbnailUrl;
                }

                video.setAttribute(
                    "aria-label",
                    videoData.title || "ONLYSMITH video"
                );

                const title = document.createElement("h3");

                title.textContent =
                    videoData.title || "ONLYSMITH Video";

                const info = document.createElement("div");

                info.className = "media-info";

                const description = document.createElement("span");

                description.textContent =
                    videoData.description || "Free video";

                info.appendChild(description);

                card.append(
                    video,
                    title,
                    info,
                    createFreeLabel()
                );

                videoGallery.appendChild(card);

            });

        } catch (error) {

            console.error("Video gallery error:", error);

            showGalleryMessage(
                videoGallery,
                "Unable to load videos. Please try again later."
            );

        }

    }


    /* =====================================
       16. INITIALIZE FIREBASE GALLERIES
    ===================================== */

    async function initializePublicGalleries() {

        await Promise.all([
            loadPublicPhotos(),
            loadPublicVideos()
        ]);

        console.log(
            "ONLYSMITH public galleries initialized."
        );

    }

    initializePublicGalleries();


    /* =====================================
       17. WEBSITE INITIALIZATION
    ===================================== */

    console.log(
        "ONLYSMITH website initialized successfully."
    );

});
