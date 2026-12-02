
const form = document.getElementById("accessForm");
const taskInput = document.getElementById("task");
const durationInput = document.getElementById("duration");
const grantButton = document.getElementById("grantButton");
const message = document.getElementById("message");

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const task = taskInput.value.trim();
    const durationMinutes = Number(durationInput.value);

    if (!task) {
        message.textContent = "Please describe the task you intend to do.";
        taskInput.focus();
        return;
    }

    if (
        !Number.isInteger(durationMinutes) ||
        durationMinutes < 5 ||
        durationMinutes > 60
    ) {
        message.textContent = "Choose a valid duration between 5 and 60 minutes.";
        return;
    }

    const params = new URLSearchParams(window.location.search);
    const domain = params.get("domain");

    if (!domain) {
        message.textContent = "The website domain is missing. Close this page and try again.";
        return;
    }

    grantButton.disabled = true;
    message.style.color = "#a6e3a1";
    message.textContent = "Requesting temporary access...";

    try {
        const response = await chrome.runtime.sendMessage({
            type: "REQUEST_SOFT_ACCESS",
            domain,
            task,
            durationMinutes
        });

        if (!response || !response.success) {
            throw new Error(
                response?.error || "The extension could not process your request."
            );
        }

        message.textContent = "Access approved. Opening your website...";

        if (response.url) {
            window.location.replace(response.url);
        } else {
            message.textContent = "Access was granted, but the destination URL is missing.";
            grantButton.disabled = false;
        }
    } catch (error) {
        message.style.color = "#f38ba8";
        message.textContent = error.message || "Could not request access.";
        grantButton.disabled = false;
    }
});
