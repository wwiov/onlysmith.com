/* =========================================
   ONLYSMITH
   MEMBERSHIP-PAYMENT.JS
   MONTHLY MEMBERSHIP PAYMENT SUBMISSION
   CORRECTED VERSION
========================================= */

document.addEventListener("DOMContentLoaded", () => {

    /* =====================================
       1. CONFIGURATION
    ===================================== */

    const WORKER_URL =
        "https://onlysmith-secure-media.servicescompany456.workers.dev";

    const MEMBERSHIP_ENDPOINT =
        `${WORKER_URL}/membership/submit`;

    // Must match the wallet address in membership-payment.html
    const EXPECTED_WALLET =
        "bc1qhr8skx7t7xsfu76caewcae68af8g396kn2xtyy";


    /* =====================================
       2. HTML ELEMENTS
    ===================================== */

    const paymentForm =
        document.getElementById("membership-payment-form");

    const emailInput =
        document.getElementById("customer-email");

    const txidInput =
        document.getElementById("payment-txid");

    const confirmationInput =
        document.getElementById("payment-confirmation");

    const walletInput =
        document.getElementById("btc-wallet");

    const copyWalletButton =
        document.getElementById("copy-wallet");

    const submitButton =
        document.getElementById("submit-membership-payment");

    const messageBox =
        document.getElementById("membership-payment-message");


    /* =====================================
       3. CHECK REQUIRED ELEMENTS
    ===================================== */

    if (
        !paymentForm ||
        !emailInput ||
        !txidInput ||
        !confirmationInput ||
        !walletInput ||
        !copyWalletButton ||
        !submitButton ||
        !messageBox
    ) {
        console.error(
            "ONLYSMITH: Required membership payment HTML elements are missing."
        );
        return;
    }


    /* =====================================
       4. MESSAGE HANDLERS
    ===================================== */

    function showMessage(message, type = "error") {

        messageBox.textContent = message;

        messageBox.className =
            `membership-payment-message ${type}`;

        messageBox.style.display = "block";
    }

    function clearMessage() {

        messageBox.textContent = "";

        messageBox.className =
            "membership-payment-message";

        messageBox.style.display = "none";
    }


    /* =====================================
       5. WALLET VALIDATION
    ===================================== */

    function isWalletConfigured() {

        const walletAddress =
            walletInput.value.trim();

        return (
            walletAddress.length > 0 &&
            walletAddress === EXPECTED_WALLET
        );
    }


    /* =====================================
       6. COPY WALLET ADDRESS
    ===================================== */

    copyWalletButton.addEventListener("click", async () => {

        const walletAddress =
            walletInput.value.trim();

        if (!isWalletConfigured()) {

            showMessage(
                "The Bitcoin wallet address is missing or does not match the configured address.",
                "error"
            );

            return;
        }

        try {

            if (
                navigator.clipboard &&
                window.isSecureContext
            ) {

                await navigator.clipboard.writeText(walletAddress);

            } else {

                const temporaryInput =
                    document.createElement("textarea");

                temporaryInput.value = walletAddress;

                temporaryInput.style.position = "fixed";
                temporaryInput.style.opacity = "0";

                document.body.appendChild(temporaryInput);

                temporaryInput.select();

                const copied =
                    document.execCommand("copy");

                temporaryInput.remove();

                if (!copied) {
                    throw new Error("Clipboard copy failed.");
                }
            }

            const originalText =
                copyWalletButton.textContent;

            copyWalletButton.textContent = "Copied!";

            setTimeout(() => {
                copyWalletButton.textContent = originalText;
            }, 2000);

        } catch (error) {

            console.error("Wallet copy error:", error);

            showMessage(
                "Unable to copy automatically. Please copy the address manually.",
                "error"
            );
        }
    });


    /* =====================================
       7. EMAIL VALIDATION
    ===================================== */

    function isValidEmail(email) {

        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }


    /* =====================================
       8. BITCOIN TXID VALIDATION
    ===================================== */

/* =====================================
   8. PAYMENT REFERENCE VALIDATION
   ADMIN WILL VERIFY THE TXID MANUALLY
===================================== */

function isValidTransactionID(txid) {
    return txid.length > 0 && txid.length <= 200;
}


    /* =====================================
       9. READ SERVER RESPONSE
    ===================================== */

    async function readServerResponse(response) {

        const responseText =
            await response.text();

        let result;

        try {

            result = JSON.parse(responseText);

        } catch (error) {

            console.error(
                "Non-JSON Worker response:",
                responseText.slice(0, 500)
            );

            throw new Error(
                `Unexpected server response (HTTP ${response.status}).`
            );
        }

        if (!response.ok || !result.success) {

            throw new Error(
                result.message ||
                `Payment submission failed (HTTP ${response.status}).`
            );
        }

        return result;
    }


    /* =====================================
       10. SUBMIT PAYMENT
    ===================================== */

    paymentForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        if (submitButton.disabled) {
            return;
        }

        clearMessage();

        const email =
            emailInput.value.trim().toLowerCase();

        const txid =
            txidInput.value.trim();


        // Validate email
        if (!isValidEmail(email)) {

            showMessage(
                "Please enter a valid email address.",
                "error"
            );

            emailInput.focus();
            return;
        }


        // Validate transaction ID
        if (!isValidTransactionID(txid)) {

            showMessage(
                "Please enter your Bitcoin transaction reference.",
                "error"
            );

            txidInput.focus();
            return;
        }


        // Validate confirmation
        if (!confirmationInput.checked) {

            showMessage(
                "Please confirm that you have sent your Bitcoin payment.",
                "error"
            );

            confirmationInput.focus();
            return;
        }


        // Validate wallet
        if (!isWalletConfigured()) {

            showMessage(
                "The Bitcoin wallet address is missing or incorrectly configured.",
                "error"
            );

            return;
        }


        /* =================================
           11. PAYMENT REQUEST
        ================================= */

        const paymentData = {
            email: email,
            txid: txid,
            membershipPlan: "monthly",
            paymentMethod: "bitcoin"
        };


        /* =================================
           12. SEND TO CLOUDFLARE WORKER
        ================================= */

        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";
        submitButton.setAttribute("aria-busy", "true");

        try {

            const response = await fetch(
                MEMBERSHIP_ENDPOINT,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(paymentData)
                }
            );

            const result =
                await readServerResponse(response);


            /* =================================
               13. SUCCESS
            ================================= */

            showMessage(
                result.message ||
                "Your membership payment details have been submitted and are awaiting admin verification.",
                "success"
            );

            paymentForm.reset();

        } catch (error) {

            console.error(
                "Membership submission error:",
                error
            );

            showMessage(
                error.message ||
                "Unable to submit your payment details. Please try again.",
                "error"
            );

        } finally {

            submitButton.disabled = false;

            submitButton.textContent =
                "Submit Payment Details";

            submitButton.removeAttribute("aria-busy");
        }
    });


    /* =====================================
       14. CLEAR MESSAGES WHEN EDITING
    ===================================== */

    emailInput.addEventListener("input", clearMessage);
    txidInput.addEventListener("input", clearMessage);

    confirmationInput.addEventListener(
        "change",
        clearMessage
    );


    /* =====================================
       15. INITIALIZE
    ===================================== */

    clearMessage();

    console.log(
        "ONLYSMITH membership payment JavaScript loaded successfully."
    );

});
