/* =========================================
   ONLYSMITH ADMIN DASHBOARD
   ADMIN.JS — PROTECTED MEDIA UPLOADS
   Firebase + Cloudflare Worker + Cloudinary
========================================= */

import { auth, authReady, db } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    addDoc,
    collection,
    getDocs,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";


/* =========================================
   1. CONFIGURATION
========================================= */

const UPLOAD_WORKER_URL =
    "https://onlysmith-secure-media.servicescompany456.workers.dev/upload";

const MAX_PHOTO_SIZE = 8 * 1024 * 1024;
const MAX_VIDEO_SIZE = 20 * 1024 * 1024;


/* =========================================
   2. CLOUDINARY DESTINATION FOLDERS
========================================= */

const UPLOAD_FOLDERS = {
    photos: "onlysmith/photos",
    photoPreviews: "onlysmith/photo-previews",
    videos: "onlysmith/videos",
    videoThumbnails: "onlysmith/video-thumbnails"
};


/* =========================================
   3. GET HTML ELEMENTS
========================================= */

const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menu-toggle");
const logoutBtn = document.getElementById("logout-btn");

const dashboardDate = document.getElementById("dashboard-date");
const currentYear = document.getElementById("current-year");

const adminName = document.querySelector(".admin-profile h4");
const adminStatus = document.querySelector(".admin-status");

const photoForm = document.getElementById("photo-upload-form");
const videoForm = document.getElementById("video-upload-form");

const photoFileInput = document.getElementById("photo-file");
const photoPreviewInput = document.getElementById("photo-preview-file");

const videoFileInput = document.getElementById("video-file");
const thumbnailInput = document.getElementById("video-thumbnail");

const photoGallery = document.getElementById("photo-gallery-admin");
const videoGallery = document.getElementById("video-gallery-admin");

const photoStatus = document.getElementById("photo-upload-status");
const videoStatus = document.getElementById("video-upload-status");


/* =========================================
   4. ADMIN SESSION
========================================= */

let verifiedAdmin = false;
let authenticationHandled = false;


/* =========================================
   5. DASHBOARD DATE
========================================= */

function updateDashboardDate() {

    if (!dashboardDate) return;

    dashboardDate.textContent = new Date().toLocaleDateString(
        "en-US",
        {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        }
    );

}

updateDashboardDate();


/* =========================================
   6. COPYRIGHT YEAR
========================================= */

if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
}


/* =========================================
   7. MOBILE SIDEBAR
========================================= */

if (menuToggle && sidebar) {

    menuToggle.addEventListener("click", () => {
        sidebar.classList.toggle("open");
    });

}


/* =========================================
   8. SIDEBAR NAVIGATION
========================================= */

const navigationLinks = document.querySelectorAll(".nav-link");

navigationLinks.forEach(link => {

    link.addEventListener("click", () => {

        navigationLinks.forEach(item => {
            item.classList.remove("active");
        });

        link.classList.add("active");

        if (sidebar) {
            sidebar.classList.remove("open");
        }

    });

});


/* =========================================
   9. QUICK ACTION BUTTONS
========================================= */

const quickActionButtons = document.querySelectorAll(
    ".action-button[data-target]"
);

quickActionButtons.forEach(button => {

    button.addEventListener("click", () => {

        const targetId = button.dataset.target;
        const targetSection = document.getElementById(targetId);

        if (targetSection) {

            targetSection.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        }

    });

});


/* =========================================
   10. ADMIN AUTHENTICATION
========================================= */

async function checkAdminAccess(user) {

    if (!user) {

        verifiedAdmin = false;

        window.location.replace("admin-login.html");
        return;

    }

    try {

        const tokenResult = await user.getIdTokenResult(true);

        if (tokenResult.claims.admin !== true) {

            verifiedAdmin = false;

            console.error(
                "Administrator permission not found."
            );

            await signOut(auth);

            window.location.replace("admin-login.html");
            return;

        }

        verifiedAdmin = true;

        console.log(
            "ONLYSMITH Admin Dashboard: Access granted."
        );

        if (adminName) {
            adminName.textContent =
                user.email || "Administrator";
        }

        if (adminStatus) {
            adminStatus.textContent = "● Admin Verified";
        }

        await loadPhotos();
        await loadVideos();

        await loadPendingMemberships();
        await loadActiveMemberships();

    } catch (error) {

        verifiedAdmin = false;

        console.error(
            "Admin authentication error:",
            error
        );

        try {
            await signOut(auth);
        } catch (signOutError) {
            console.error(
                "Sign-out error:",
                signOutError
            );
        }

        window.location.replace("admin-login.html");

    }

}


/* =========================================
   11. INITIALIZE ADMIN DASHBOARD
========================================= */

async function initializeAdminDashboard() {

    try {

        await authReady;

        onAuthStateChanged(auth, async user => {

            if (authenticationHandled) return;

            authenticationHandled = true;

            await checkAdminAccess(user);

        });

    } catch (error) {

        console.error(
            "Dashboard initialization failed:",
            error
        );

        window.location.replace("admin-login.html");

    }

}

initializeAdminDashboard();


/* =========================================
   12. STATUS MESSAGES
========================================= */

function showStatus(element, message, success = false) {

    if (!element) return;

    element.textContent = message;

    element.style.color = success
        ? "#22c55e"
        : "#f87171";

}


/* =========================================
   13. FILE VALIDATION
========================================= */

function validateImage(file) {

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!file || !allowedTypes.includes(file.type)) {

        throw new Error(
            "Choose a JPG, PNG or WEBP image."
        );

    }

    if (file.size > MAX_PHOTO_SIZE) {

        throw new Error(
            "Image is too large. Maximum size is 8 MB."
        );

    }

}


function validateVideo(file) {

    if (!file || file.type !== "video/mp4") {

        throw new Error(
            "Please choose an MP4 video."
        );

    }

    if (file.size > MAX_VIDEO_SIZE) {

        throw new Error(
            "Video is too large. Maximum size is 20 MB."
        );

    }

}


/* =========================================
   14. SECURE CLOUDFLARE UPLOAD
========================================= */

async function uploadToCloudflare(
    file,
    resourceType,
    folder,
    deliveryType,
    statusElement
) {

    if (!verifiedAdmin || !auth.currentUser) {

        throw new Error(
            "Administrator access required."
        );

    }

    if (!["image", "video"].includes(resourceType)) {

        throw new Error(
            "Invalid upload resource type."
        );

    }

    if (!Object.values(UPLOAD_FOLDERS).includes(folder)) {

        throw new Error(
            "Invalid upload destination."
        );

    }

    if (!["upload", "authenticated"].includes(deliveryType)) {

        throw new Error(
            "Invalid media delivery type."
        );

    }

    // Preview and thumbnail folders must remain public.
    if (
        (
            folder === UPLOAD_FOLDERS.photoPreviews ||
            folder === UPLOAD_FOLDERS.videoThumbnails
        ) &&
        deliveryType !== "upload"
    ) {

        throw new Error(
            "Preview images and thumbnails must be public."
        );

    }

    showStatus(
        statusElement,
        "Preparing secure upload..."
    );

    // Obtain a fresh Firebase administrator token.
    const idToken = await auth.currentUser.getIdToken(true);

    const formData = new FormData();

    formData.append("file", file);
    formData.append("resource_type", resourceType);
    formData.append("folder", folder);
    formData.append("delivery_type", deliveryType);

    showStatus(
        statusElement,
        "Connecting to secure upload server..."
    );

    const response = await fetch(
        UPLOAD_WORKER_URL,
        {
            method: "POST",

            headers: {
                "Authorization": `Bearer ${idToken}`
            },

            body: formData
        }
    );

    let result;

    try {

        result = await response.json();

    } catch {

        throw new Error(
            "The upload server returned an invalid response."
        );

    }

    if (
        !response.ok ||
        result.success !== true ||
        !result.file
    ) {

        throw new Error(
            result.message || "Secure upload failed."
        );

    }

    if (
        !result.file.secure_url ||
        !result.file.public_id
    ) {

        throw new Error(
            "Upload completed without valid file information."
        );

    }

    // Confirm the Worker returned the requested delivery type.
    if (result.file.delivery_type !== deliveryType) {

        throw new Error(
            "Cloudinary returned an unexpected delivery type."
        );

    }

    return result.file;

}


/* =========================================
   15. CONTENT PRICE VALIDATION
========================================= */

function getContentPrice(access, priceValue) {

    const price = Number(priceValue);

    if (!Number.isFinite(price) || price < 0) {

        throw new Error(
            "Enter a valid content price."
        );

    }

    if (access === "free") {
        return 0;
    }

    if (access === "paid" && price <= 0) {

        throw new Error(
            "Paid content must have a price greater than zero."
        );

    }

    if (!["free", "paid"].includes(access)) {

        throw new Error(
            "Select a valid content access type."
        );

    }

    return Number(price.toFixed(2));

}


/* =========================================
   16. PHOTO UPLOAD + PREMIUM PREVIEW
========================================= */

if (photoForm) {

    photoForm.addEventListener("submit", async event => {

        event.preventDefault();

        if (!verifiedAdmin) {

            showStatus(
                photoStatus,
                "Administrator access required."
            );

            return;

        }

        const submitButton = photoForm.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) {
            submitButton.disabled = true;
        }

        try {

            const originalFile = photoFileInput?.files[0];
            const previewFile = photoPreviewInput?.files[0];

            const title = document.getElementById(
                "photo-title"
            ).value.trim();

            const description = document.getElementById(
                "photo-description"
            ).value.trim();

            const access = document.getElementById(
                "photo-access"
            ).value;

            const price = getContentPrice(
                access,
                document.getElementById("photo-price").value
            );

            if (!title) {

                throw new Error(
                    "Enter a photo title."
                );

            }

            validateImage(originalFile);

            // Premium photos require a separate preview.
            if (access === "paid") {

                if (!previewFile) {

                    throw new Error(
                        "Please select a separate premium preview image."
                    );

                }

                validateImage(previewFile);

                if (
                    originalFile.name === previewFile.name &&
                    originalFile.size === previewFile.size
                ) {

                    throw new Error(
                        "Choose a separate preview image, not the original file."
                    );

                }

            }

            /*
               FREE ORIGINAL:
               Public upload.

               PREMIUM ORIGINAL:
               Authenticated upload.
            */

            const originalDeliveryType =
                access === "paid"
                    ? "authenticated"
                    : "upload";

            showStatus(
                photoStatus,
                access === "paid"
                    ? "Uploading protected premium original..."
                    : "Uploading free photo..."
            );

            const uploadedOriginal = await uploadToCloudflare(
                originalFile,
                "image",
                UPLOAD_FOLDERS.photos,
                originalDeliveryType,
                photoStatus
            );

            if (!verifiedAdmin) {

                throw new Error(
                    "Administrator session expired."
                );

            }

            let uploadedPreview = null;

            // Premium preview remains public.
            if (access === "paid") {

                showStatus(
                    photoStatus,
                    "Uploading public premium preview..."
                );

                uploadedPreview = await uploadToCloudflare(
                    previewFile,
                    "image",
                    UPLOAD_FOLDERS.photoPreviews,
                    "upload",
                    photoStatus
                );

            }

            if (!verifiedAdmin) {

                throw new Error(
                    "Administrator session expired."
                );

            }

            showStatus(
                photoStatus,
                "Saving photo information..."
            );

            // Save original photo metadata.
            const photoDocument = await addDoc(
                collection(db, "photos"),
                {
                    title,
                    description,
                    access,
                    price,
                    currency: "USD",

                    imageUrl: uploadedOriginal.secure_url,
                    publicId: uploadedOriginal.public_id,
                    resourceType: "image",
                    deliveryType: uploadedOriginal.delivery_type,

                    format: uploadedOriginal.format,
                    bytes: uploadedOriginal.bytes,

                    status: "published",
                    createdAt: serverTimestamp()
                }
            );

            // Save public preview metadata separately.
            if (access === "paid" && uploadedPreview) {

                showStatus(
                    photoStatus,
                    "Saving premium preview information..."
                );

                await addDoc(
                    collection(db, "photoPreviews"),
                    {
                        photoId: photoDocument.id,

                        title,
                        description,
                        price,
                        currency: "USD",

                        previewUrl: uploadedPreview.secure_url,

                        status: "published",
                        createdAt: serverTimestamp()
                    }
                );

            }

            photoForm.reset();

            const priceInput = document.getElementById(
                "photo-price"
            );

            if (priceInput) {
                priceInput.value = "0";
            }

            showStatus(
                photoStatus,
                access === "paid"
                    ? "Premium original protected and preview published successfully!"
                    : "Free photo uploaded and saved successfully!",
                true
            );

            console.log(
                "Photo saved:",
                photoDocument.id,
                "Delivery:",
                uploadedOriginal.delivery_type
            );

            await loadPhotos();

        } catch (error) {

            console.error(
                "Photo upload error:",
                error
            );

            showStatus(
                photoStatus,
                error.message
            );

        } finally {

            if (submitButton) {
                submitButton.disabled = false;
            }

        }

    });

}


/* =========================================
   17. VIDEO UPLOAD
========================================= */

if (videoForm) {

    videoForm.addEventListener("submit", async event => {

        event.preventDefault();

        if (!verifiedAdmin) {

            showStatus(
                videoStatus,
                "Administrator access required."
            );

            return;

        }

        const submitButton = videoForm.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) {
            submitButton.disabled = true;
        }

        try {

            const videoFile = videoFileInput?.files[0];
            const thumbnailFile = thumbnailInput?.files[0];

            const title = document.getElementById(
                "video-title"
            ).value.trim();

            const description = document.getElementById(
                "video-description"
            ).value.trim();

            const access = document.getElementById(
                "video-access"
            ).value;

            const price = getContentPrice(
                access,
                document.getElementById("video-price").value
            );

            if (!title) {

                throw new Error(
                    "Enter a video title."
                );

            }

            validateVideo(videoFile);

            if (thumbnailFile) {
                validateImage(thumbnailFile);
            }

            /*
               FREE VIDEO:
               Public upload.

               PREMIUM VIDEO:
               Authenticated upload.
            */

            const videoDeliveryType =
                access === "paid"
                    ? "authenticated"
                    : "upload";

            showStatus(
                videoStatus,
                access === "paid"
                    ? "Uploading protected premium video..."
                    : "Uploading free video..."
            );

            const uploadedVideo = await uploadToCloudflare(
                videoFile,
                "video",
                UPLOAD_FOLDERS.videos,
                videoDeliveryType,
                videoStatus
            );

            if (!verifiedAdmin) {

                throw new Error(
                    "Administrator session expired."
                );

            }

            let thumbnailUrl = "";
            let thumbnailPublicId = "";

            // Thumbnails remain public for gallery previews.
            if (thumbnailFile) {

                showStatus(
                    videoStatus,
                    "Uploading public video thumbnail..."
                );

                const uploadedThumbnail = await uploadToCloudflare(
                    thumbnailFile,
                    "image",
                    UPLOAD_FOLDERS.videoThumbnails,
                    "upload",
                    videoStatus
                );

                thumbnailUrl = uploadedThumbnail.secure_url;
                thumbnailPublicId = uploadedThumbnail.public_id;

            }

            if (!verifiedAdmin) {

                throw new Error(
                    "Administrator session expired."
                );

            }

            showStatus(
                videoStatus,
                "Saving video information..."
            );

            const videoDocument = await addDoc(
                collection(db, "videos"),
                {
                    title,
                    description,
                    access,
                    price,
                    currency: "USD",

                    videoUrl: uploadedVideo.secure_url,
                    videoPublicId: uploadedVideo.public_id,
                    videoDeliveryType: uploadedVideo.delivery_type,

                    thumbnailUrl,
                    thumbnailPublicId,

                    resourceType: "video",
                    format: uploadedVideo.format,
                    bytes: uploadedVideo.bytes,
                    duration: uploadedVideo.duration || 0,

                    status: "published",
                    createdAt: serverTimestamp()
                }
            );

            videoForm.reset();

            const videoPriceInput = document.getElementById(
                "video-price"
            );

            if (videoPriceInput) {
                videoPriceInput.value = "0";
            }

            showStatus(
                videoStatus,
                access === "paid"
                    ? "Premium video protected and saved successfully!"
                    : "Free video uploaded and saved successfully!",
                true
            );

            console.log(
                "Video saved:",
                videoDocument.id,
                "Delivery:",
                uploadedVideo.delivery_type
            );

            await loadVideos();

        } catch (error) {

            console.error(
                "Video upload error:",
                error
            );

            showStatus(
                videoStatus,
                error.message
            );

        } finally {

            if (submitButton) {
                submitButton.disabled = false;
            }

        }

    });

}


/* =========================================
   18. DISPLAY SAVED PHOTOS
========================================= */

async function loadPhotos() {

    if (!photoGallery || !verifiedAdmin) return;

    try {

        const snapshot = await getDocs(
            collection(db, "photos")
        );

        photoGallery.replaceChildren();

        if (snapshot.empty) {

            photoGallery.textContent =
                "No photos uploaded yet.";

            return;

        }

        snapshot.forEach(documentSnapshot => {

            const photo = documentSnapshot.data();

            const card = document.createElement("div");

            card.className = "admin-media-card";

            // Public free images can be displayed directly.
            if (photo.access === "free") {

                const image = document.createElement("img");

                image.src = photo.imageUrl;
                image.alt = photo.title || "ONLYSMITH photo";
                image.loading = "lazy";

                card.appendChild(image);

            } else {

                // Do not request an authenticated URL directly.
                const protectedLabel = document.createElement("div");

                protectedLabel.className =
                    "admin-protected-media";

                protectedLabel.textContent =
                    "🔒 Protected premium original";

                card.appendChild(protectedLabel);

            }

            const title = document.createElement("h4");

            title.textContent =
                photo.title || "Untitled photo";

            const access = document.createElement("p");

            access.textContent =
                photo.access === "paid"
                    ? `Premium · $${Number(photo.price).toFixed(2)}`
                    : "Free";

            card.append(title, access);

            photoGallery.appendChild(card);

        });

    } catch (error) {

        console.error(
            "Could not load photos:",
            error
        );

        photoGallery.textContent =
            "Unable to load photos.";

    }

}


/* =========================================
   19. DISPLAY SAVED VIDEOS
========================================= */

async function loadVideos() {

    if (!videoGallery || !verifiedAdmin) return;

    try {

        const snapshot = await getDocs(
            collection(db, "videos")
        );

        videoGallery.replaceChildren();

        if (snapshot.empty) {

            videoGallery.textContent =
                "No videos uploaded yet.";

            return;

        }

        snapshot.forEach(documentSnapshot => {

            const video = documentSnapshot.data();

            const card = document.createElement("div");

            card.className = "admin-media-card";

            if (video.thumbnailUrl) {

                const image = document.createElement("img");

                image.src = video.thumbnailUrl;
                image.alt =
                    video.title || "ONLYSMITH video thumbnail";

                image.loading = "lazy";

                card.appendChild(image);

            } else if (video.access === "paid") {

                const protectedLabel =
                    document.createElement("div");

                protectedLabel.className =
                    "admin-protected-media";

                protectedLabel.textContent =
                    "🔒 Protected premium video";

                card.appendChild(protectedLabel);

            } else if (video.videoUrl) {

                const preview = document.createElement("video");

                preview.src = video.videoUrl;
                preview.controls = true;
                preview.preload = "metadata";

                card.appendChild(preview);

            }

            const title = document.createElement("h4");

            title.textContent =
                video.title || "Untitled video";

            const access = document.createElement("p");

            access.textContent =
                video.access === "paid"
                    ? `Premium · $${Number(video.price).toFixed(2)}`
                    : "Free";

            card.append(title, access);

            videoGallery.appendChild(card);

        });

    } catch (error) {

        console.error(
            "Could not load videos:",
            error
        );

        videoGallery.textContent =
            "Unable to load videos.";

    }

}


/* =========================================
   21. MEMBERSHIP MANAGEMENT
   CLOUDFLARE WORKER + FIREBASE ADMIN
========================================= */

const MEMBERSHIP_WORKER_URL =
    "https://onlysmith-secure-media.servicescompany456.workers.dev";

const pendingMembershipsList = document.getElementById(
    "pending-memberships-list"
);

const activeMembershipsList = document.getElementById(
    "active-memberships-list"
);

const membershipAdminMessage = document.getElementById(
    "membership-admin-message"
);

const refreshMembershipsButton = document.getElementById(
    "refresh-memberships"
);

const refreshPendingButton = document.getElementById(
    "refresh-pending-memberships"
);

const refreshActiveButton = document.getElementById(
    "refresh-active-memberships"
);


/* =========================================
   MEMBERSHIP MESSAGE
========================================= */

function showMembershipMessage(message, success = false) {

    if (!membershipAdminMessage) return;

    membershipAdminMessage.textContent = message;

    membershipAdminMessage.className = success
        ? "admin-message success"
        : "admin-message error";

    membershipAdminMessage.style.display = "block";

}


/* =========================================
   MEMBERSHIP API REQUEST
========================================= */

async function membershipApiRequest(path, method = "GET", body = null) {

    if (!verifiedAdmin || !auth.currentUser) {
        throw new Error("Administrator access required.");
    }

    const idToken = await auth.currentUser.getIdToken(true);

    const options = {
        method,
        headers: {
            "Authorization": `Bearer ${idToken}`,
            "Content-Type": "application/json"
        }
    };

    if (body) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(
        `${MEMBERSHIP_WORKER_URL}${path}`,
        options
    );

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error("The membership server returned an invalid response.");
    }

    if (!response.ok || result.success !== true) {
        throw new Error(
            result.message || "Membership request failed."
        );
    }

    return result;

}


/* =========================================
   RESEND EMAIL TEST BUTTON
========================================= */

const resendTestEmailInput = document.getElementById(
    "resend-test-email"
);

const resendTestButton = document.getElementById(
    "send-resend-test"
);

const resendTestMessage = document.getElementById(
    "resend-test-message"
);

if (resendTestButton) {

    resendTestButton.addEventListener("click", async () => {

        if (!verifiedAdmin) {
            showStatus(
                resendTestMessage,
                "Administrator access required."
            );
            return;
        }

        const email = resendTestEmailInput?.value.trim();

        if (!email) {
            showStatus(
                resendTestMessage,
                "Please enter your email address."
            );
            return;
        }

        resendTestButton.disabled = true;
        resendTestButton.textContent = "Sending...";

        try {

            const result = await membershipApiRequest(
                "/email-test",
                "POST",
                { email }
            );

            showStatus(
                resendTestMessage,
                result.message || "Test email sent successfully!",
                true
            );

        } catch (error) {

            console.error("Resend test error:", error);

            showStatus(
                resendTestMessage,
                error.message || "Email test failed."
            );

        } finally {

            resendTestButton.disabled = false;
            resendTestButton.textContent = "Send Test Email";

        }

    });

}


/* =========================================
   SAFE HTML HELPERS
========================================= */

function escapeMembershipHtml(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];

    });

}


function formatMembershipDate(timestamp) {

    if (!timestamp) return "Not available";

    const date = new Date(Number(timestamp) * 1000);

    if (Number.isNaN(date.getTime())) {
        return "Invalid date";
    }

    return date.toLocaleString();

}


function formatRemainingTime(timestamp) {

    const now = Math.floor(Date.now() / 1000);
    const remaining = Number(timestamp) - now;

    if (remaining <= 0) {
        return "Expired";
    }

    const days = Math.floor(remaining / 86400);
    const hours = Math.floor((remaining % 86400) / 3600);

    if (days > 0) {
        return `${days} day(s), ${hours} hour(s)`;
    }

    const minutes = Math.floor((remaining % 3600) / 60);

    return `${hours} hour(s), ${minutes} minute(s)`;

}


/* =========================================
   22. LOAD PENDING MEMBERSHIP PAYMENTS
========================================= */

async function loadPendingMemberships() {

    if (!pendingMembershipsList || !verifiedAdmin) return;

    pendingMembershipsList.innerHTML = `
        <tr>
            <td colspan="8">Loading pending payments...</td>
        </tr>
    `;

    try {

        const result = await membershipApiRequest(
            "/admin/memberships/pending"
        );

        const payments = result.payments || [];

        pendingMembershipsList.replaceChildren();

        if (payments.length === 0) {

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 8;
            cell.textContent = "No pending membership payments.";

            row.appendChild(cell);
            pendingMembershipsList.appendChild(row);

            return;

        }

        payments.forEach(payment => {

            const row = document.createElement("tr");

            const values = [
                payment.customer_email || "Not available",
                "Monthly",
                `${payment.currency || "USD"} ${Number(payment.amount || 0).toFixed(2)}`,
                payment.payment_method || "Bitcoin",
                payment.payment_txid || "Not available",
                formatMembershipDate(payment.created_at),
                "Pending"
            ];

            values.forEach((value, index) => {

                const cell = document.createElement("td");

                if (index === 4) {
                    cell.className = "transaction-id";
                }

                cell.textContent = value;

                row.appendChild(cell);

            });

            const actionCell = document.createElement("td");
            actionCell.className = "membership-actions";

            const approveButton = document.createElement("button");

            approveButton.type = "button";
            approveButton.className = "membership-approve";
            approveButton.textContent = "Approve";
            approveButton.dataset.action = "approve";
            approveButton.dataset.purchaseId = payment.id;

            const rejectButton = document.createElement("button");

            rejectButton.type = "button";
            rejectButton.className = "membership-reject";
            rejectButton.textContent = "Reject";
            rejectButton.dataset.action = "reject";
            rejectButton.dataset.purchaseId = payment.id;

            actionCell.append(approveButton, rejectButton);
            row.appendChild(actionCell);

            pendingMembershipsList.appendChild(row);

        });

    } catch (error) {

        console.error("Pending memberships error:", error);

        pendingMembershipsList.innerHTML = `
            <tr>
                <td colspan="8">Unable to load pending payments.</td>
            </tr>
        `;

        showMembershipMessage(error.message);

    }

}


/* =========================================
   23. LOAD ACTIVE MEMBERSHIPS
========================================= */

async function loadActiveMemberships() {

    if (!activeMembershipsList || !verifiedAdmin) return;

    activeMembershipsList.innerHTML = `
        <tr>
            <td colspan="6">Loading active memberships...</td>
        </tr>
    `;

    try {

        const result = await membershipApiRequest(
            "/admin/memberships/active"
        );

        const memberships = result.memberships || [];

        activeMembershipsList.replaceChildren();

        if (memberships.length === 0) {

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 6;
            cell.textContent = "No active memberships found.";

            row.appendChild(cell);
            activeMembershipsList.appendChild(row);

            return;

        }

        memberships.forEach(membership => {

            const row = document.createElement("tr");

            const values = [
                membership.customer_email || "Not available",
                membership.id || "Not available",
                membership.status || "Active",
                formatMembershipDate(membership.started_at),
                formatMembershipDate(membership.expires_at),
                formatRemainingTime(membership.expires_at)
            ];

            values.forEach(value => {

                const cell = document.createElement("td");
                cell.textContent = value;

                row.appendChild(cell);

            });

            activeMembershipsList.appendChild(row);

        });

    } catch (error) {

        console.error("Active memberships error:", error);

        activeMembershipsList.innerHTML = `
            <tr>
                <td colspan="6">Unable to load active memberships.</td>
            </tr>
        `;

        showMembershipMessage(error.message);

    }

}


/* =========================================
   24. APPROVE OR REJECT MEMBERSHIP
========================================= */

if (pendingMembershipsList) {

    pendingMembershipsList.addEventListener("click", async event => {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        if (!verifiedAdmin) {
            showMembershipMessage("Administrator access required.");
            return;
        }

        const purchaseId = button.dataset.purchaseId;
        const action = button.dataset.action;

        if (!purchaseId) {
            showMembershipMessage("Membership payment ID is missing.");
            return;
        }

        if (!["approve", "reject"].includes(action)) return;

        const confirmationMessage = action === "approve"
            ? "Have you independently verified this Bitcoin transaction, including the receiving address, amount and confirmations? Only approve if the payment is genuinely received."
            : "Are you sure you want to reject this membership payment?";

        if (!window.confirm(confirmationMessage)) return;

        const originalText = button.textContent;

        button.disabled = true;
        button.textContent = "Please wait...";

        try {

            const endpoint = action === "approve"
                ? "/admin/memberships/approve"
                : "/admin/memberships/reject";

            const result = await membershipApiRequest(
                endpoint,
                "POST",
                { purchaseId }
            );

            showMembershipMessage(
                result.message || "Membership updated successfully.",
                true
            );

            await loadPendingMemberships();
            await loadActiveMemberships();

        } catch (error) {

            console.error("Membership action error:", error);

            showMembershipMessage(error.message);

            button.disabled = false;
            button.textContent = originalText;

        }

    });

}


/* =========================================
   25. REFRESH BUTTONS
========================================= */

if (refreshPendingButton) {

    refreshPendingButton.addEventListener("click", async () => {
        await loadPendingMemberships();
    });

}


if (refreshActiveButton) {

    refreshActiveButton.addEventListener("click", async () => {
        await loadActiveMemberships();
    });

}


if (refreshMembershipsButton) {

    refreshMembershipsButton.addEventListener("click", async () => {

        await loadPendingMemberships();
        await loadActiveMemberships();

        showMembershipMessage(
            "Membership lists refreshed.",
            true
        );

    });

}



/* =========================================
   20. ADMIN LOGOUT
========================================= */

if (logoutBtn) {

    logoutBtn.addEventListener("click", async () => {

        const confirmLogout = window.confirm(
            "Are you sure you want to sign out?"
        );

        if (!confirmLogout) return;

        try {

            verifiedAdmin = false;

            await signOut(auth);

            window.location.replace("admin-login.html");

        } catch (error) {

            console.error(
                "Logout failed:",
                error
            );

            alert(
                "Unable to sign out. Please try again."
            );

        }

    });

}




