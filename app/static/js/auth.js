document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("auth-form");
    if (!form) {
        return;
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        App.clearAlert();

        const formData = new FormData(form);
        const payload = {
            username: formData.get("username"),
            password: formData.get("password"),
        };

        try {
            await App.apiRequest(`/api/auth/${form.dataset.mode}`, {
                method: "POST",
                body: payload,
            });
            window.location.href = "/dashboard";
        } catch (error) {
            App.showAlert(error.message, "error");
        }
    });
});
