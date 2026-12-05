/* =========================================
   ONLYSMITH
   PHOTOS.JS — FREE + PREMIUM GALLERY
========================================= */

import { db } from "./firebase.js";

import {
    collection,
    getDocs,
    query,
    where,
    orderBy,
    limit
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";


/* =========================================
   1. HTML ELEMENTS
========================================= */

const photosGrid = document.getElementById("photos-grid");
const photoCount = document.getElementById("photo-count");
const photosEmpty = document.getElementById("photos-empty");

const filterButtons = document.querySelectorAll(".photo-filter");

const photoViewer = document.getElementById("photo-viewer");
const photoViewerImage = document.getElementById("photo-viewer-image");
const photoViewerTitle = document.getElementById("photo-viewer-title");
const photoViewerClose = document.getElementById("photo-viewer-close");

const photosYear = document.getElementById("photos-year");


/* =========================================
   2. SETTINGS
========================================= */

const FREE_PHOTO_LIMIT = 3;
const PREMIUM_PREVIEW_LIMIT = 10;

let freePhotos = [];
let premiumPreviews = [];

let currentFilter = "all";


/* =========================================
   3. COPYRIGHT YEAR
========================================= */

if (photosYear) {
    photosYear.textContent = new Date().getFullYear();
}


/* =========================================
   4. CREATE ELEMENT
========================================= */

function createElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined && text !== null) {
        element.textContent = String(text);
    }

    return element;
}


/* =========================================
   5. LOADING
========================================= */

function showLoading() {

    if (!photosGrid) return;

    photosGrid.replaceChildren();

    if (photosEmpty) {
        photosEmpty.hidden = true;
    }

    photosGrid.appendChild(
        createElement(
            "div",
            "photos-loading",
            "Loading ONLYSMITH photos..."
        )
    );
}


/* =========================================
   6. EMPTY STATE
========================================= */

function showEmptyState(message) {

    if (photosGrid) {
        photosGrid.replaceChildren();
    }

    if (photosEmpty) {

        photosEmpty.hidden = false;

        const heading = photosEmpty.querySelector("h3");
        const paragraph = photosEmpty.querySelector("p");

        if (heading) {
            heading.textContent = "No Photos Available Yet";
        }

        if (paragraph) {
            paragraph.textContent = message;
        }
    }
}


/* =========================================
   7. FREE PHOTO CARD
========================================= */

function createFreePhotoCard(photo) {

    const card = createElement(
        "article",
        "photo-card free-photo"
    );

    const imageWrapper = createElement(
        "div",
        "photo-card-image"
    );

    const image = document.createElement("img");

    image.src = photo.imageUrl;
    image.alt = photo.title || "ONLYSMITH photo";
    image.loading = "lazy";
    image.decoding = "async";

    image.addEventListener("error", () => {
        imageWrapper.replaceChildren();

        imageWrapper.appendChild(
            createElement(
                "p",
                "photos-loading",
                "Unable to load this photo."
            )
        );
    });

    const label = createElement(
        "span",
        "photo-access-label free",
        "FREE"
    );

    imageWrapper.append(image, label);

    const info = createElement(
        "div",
        "photo-card-info"
    );

    const title = createElement(
        "h3",
        "",
        photo.title || "Untitled Photo"
    );

    const description = createElement(
        "p",
        "",
        photo.description || "ONLYSMITH photo collection."
    );

    const footer = createElement(
        "div",
        "photo-card-footer"
    );

    const price = createElement(
        "span",
        "photo-price",
        "Free"
    );

    const viewButton = createElement(
        "button",
        "photo-view-button",
        "View Photo"
    );

    viewButton.type = "button";

    viewButton.addEventListener("click", () => {
        openPhotoViewer(photo);
    });

    footer.append(price, viewButton);

    info.append(title, description, footer);

    card.append(imageWrapper, info);

    return card;
}


/* =========================================
   8. PREMIUM PREVIEW CARD
========================================= */

function createPremiumPreviewCard(photo) {

    const card = createElement(
        "article",
        "photo-card locked premium-photo"
    );

    const imageWrapper = createElement(
        "div",
        "photo-card-image"
    );

    // This is the separate preview URL,
    // never the original premium image URL.

    if (photo.previewUrl) {

        const image = document.createElement("img");

        image.src = photo.previewUrl;
        image.alt = "Premium photo preview";
        image.loading = "lazy";
        image.decoding = "async";

        image.className = "premium-preview-image";

        image.addEventListener("error", () => {
            imageWrapper.replaceChildren();

            imageWrapper.appendChild(
                createElement(
                    "p",
                    "photos-loading",
                    "Preview unavailable."
                )
            );
        });

        imageWrapper.appendChild(image);
    }

    const label = createElement(
        "span",
        "photo-access-label paid",
        "PREMIUM"
    );

    const overlay = createElement(
        "div",
        "photo-lock-overlay"
    );

    const lockIcon = createElement(
        "div",
        "photo-lock-icon",
        "🔒"
    );

    const heading = createElement(
        "strong",
        "",
        "Premium Photo"
    );

    const description = createElement(
        "span",
        "",
        "Unlock to view the original photo"
    );

    overlay.append(lockIcon, heading, description);

    imageWrapper.append(label, overlay);

    const info = createElement(
        "div",
        "photo-card-info"
    );

    const title = createElement(
        "h3",
        "",
        photo.title || "Exclusive Photo"
    );

    const text = createElement(
        "p",
        "",
        photo.description || "Available with premium access."
    );

    const footer = createElement(
        "div",
        "photo-card-footer"
    );

    const price = createElement(
        "span",
        "photo-price",
        `$${Number(photo.price || 0).toFixed(2)}`
    );

    const unlockButton = createElement(
        "button",
        "photo-unlock-button",
        "Unlock Access"
    );

    unlockButton.type = "button";

    // unlockButton.addEventListener("click", () => {
        // window.location.href = "membership.html";
    // });

    unlockButton.addEventListener("click", () => {
    window.location.href = "unlock.html";
   });

    footer.append(price, unlockButton);

    info.append(title, text, footer);

    card.append(imageWrapper, info);

    return card;
}


/* =========================================
   9. PHOTO VIEWER
========================================= */

function openPhotoViewer(photo) {

    if (!photoViewer || !photoViewerImage) return;

    // Only free photos can enter this viewer.
    photoViewerImage.src = photo.imageUrl;

    photoViewerImage.alt =
        photo.title || "ONLYSMITH photo";

    if (photoViewerTitle) {
        photoViewerTitle.textContent =
            photo.title || "ONLYSMITH Photo";
    }

    photoViewer.hidden = false;

    document.body.style.overflow = "hidden";
}


function closePhotoViewer() {

    if (!photoViewer) return;

    photoViewer.hidden = true;

    if (photoViewerImage) {
        photoViewerImage.removeAttribute("src");
    }

    document.body.style.overflow = "";
}


if (photoViewerClose) {

    photoViewerClose.addEventListener(
        "click",
        closePhotoViewer
    );
}


if (photoViewer) {

    photoViewer.addEventListener("click", event => {

        if (event.target === photoViewer) {
            closePhotoViewer();
        }

    });
}


document.addEventListener("keydown", event => {

    if (
        event.key === "Escape" &&
        photoViewer &&
        !photoViewer.hidden
    ) {
        closePhotoViewer();
    }

});


/* =========================================
   10. RENDER GALLERY
========================================= */

function renderGallery() {

    if (!photosGrid) return;

    photosGrid.replaceChildren();

    if (photosEmpty) {
        photosEmpty.hidden = true;
    }

    const showFree =
        currentFilter === "all" ||
        currentFilter === "free";

    const showPremium =
        currentFilter === "all" ||
        currentFilter === "paid";

    let visibleCount = 0;

    if (showFree) {

        freePhotos.forEach(photo => {

            photosGrid.appendChild(
                createFreePhotoCard(photo)
            );

            visibleCount++;
        });

    }

    if (showPremium) {

        premiumPreviews.forEach(photo => {

            photosGrid.appendChild(
                createPremiumPreviewCard(photo)
            );

            visibleCount++;
        });

    }

    if (photoCount) {
        photoCount.textContent =
            freePhotos.length + premiumPreviews.length;
    }

    if (visibleCount === 0) {

        const message =
            currentFilter === "free"
                ? "No free photos have been published yet."
                : currentFilter === "paid"
                    ? "No premium previews have been published yet."
                    : "New photos will appear here when they are published.";

        showEmptyState(message);
    }

}


/* =========================================
   11. PHOTO FILTER BUTTONS
========================================= */

filterButtons.forEach(button => {

    button.addEventListener("click", () => {

        filterButtons.forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        currentFilter = button.dataset.filter;

        renderGallery();
    });

});


/* =========================================
   12. LOAD FREE PHOTOS
========================================= */

async function loadFreePhotos() {

    const photosRef = collection(db, "photos");

    const photosQuery = query(
        photosRef,
        where("status", "==", "published"),
        where("access", "==", "free"),
        orderBy("createdAt", "desc"),
        limit(FREE_PHOTO_LIMIT)
    );

    const snapshot = await getDocs(photosQuery);

    return snapshot.docs.map(documentSnapshot => ({
        id: documentSnapshot.id,
        ...documentSnapshot.data()
    }));
}


/* =========================================
   13. LOAD PREMIUM PREVIEWS
========================================= */

async function loadPremiumPreviews() {

    const previewsRef = collection(
        db,
        "photoPreviews"
    );

    const previewsQuery = query(
        previewsRef,
        where("status", "==", "published"),
        orderBy("createdAt", "desc"),
        limit(PREMIUM_PREVIEW_LIMIT)
    );

    const snapshot = await getDocs(previewsQuery);

    return snapshot.docs.map(documentSnapshot => ({
        id: documentSnapshot.id,
        ...documentSnapshot.data()
    }));
}


/* =========================================
   14. LOAD COMPLETE GALLERY
========================================= */

async function loadPhotos() {

    if (!photosGrid) return;

    showLoading();

    try {

        // Load both collections independently.
        // This allows us to identify which query fails.

        const freeResult = await loadFreePhotos();

        freePhotos = freeResult;

        console.log(
            "ONLYSMITH free photos loaded:",
            freePhotos.length
        );

        const premiumResult = await loadPremiumPreviews();

        premiumPreviews = premiumResult;

        console.log(
            "ONLYSMITH premium previews loaded:",
            premiumPreviews.length
        );

        renderGallery();

    } catch (error) {

        console.error(
            "ONLYSMITH gallery loading error:",
            error
        );

        photosGrid.replaceChildren();

        if (photosEmpty) {
            photosEmpty.hidden = false;

            const heading = photosEmpty.querySelector("h3");
            const paragraph = photosEmpty.querySelector("p");

            if (heading) {
                heading.textContent = "Unable to Load Gallery";
            }

            if (paragraph) {
                paragraph.textContent =
                    error.code === "permission-denied"
                        ? "Gallery access was denied. Please check Firestore security rules."
                        : "Unable to load photos. Please refresh the page.";
            }
        }

    }

}


/* =========================================
   15. INITIALIZE GALLERY
========================================= */

loadPhotos();


/* =========================================
   16. PAGE CLEANUP
========================================= */

window.addEventListener("pagehide", () => {

    document.body.style.overflow = "";

});



