document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("project-form");
    form.addEventListener("submit", handleProjectCreate);
    loadProjects();
});

async function loadProjects() {
    try {
        const data = await App.apiRequest("/api/projects");
        renderProjects(data.projects || []);
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

async function handleProjectCreate(event) {
    event.preventDefault();
    App.clearAlert();

    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = {
        title: formData.get("title"),
        description: formData.get("description"),
    };

    try {
        await App.apiRequest("/api/projects", {
            method: "POST",
            body: payload,
        });
        form.reset();
        App.showAlert("Проект создан.");
        await loadProjects();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

function renderProjects(projects) {
    const container = document.getElementById("projects-list");
    if (!projects.length) {
        container.innerHTML = App.renderEmptyState("Проектов пока нет.");
        return;
    }

    container.innerHTML = projects
        .map(
            (project) => `
                <article class="resource-card">
                    <h3>${App.escapeHtml(project.title)}</h3>
                    <p class="meta-text">${App.escapeHtml(project.description || "Без описания")}</p>
                    <div class="status-row">
                        <span class="badge">Задачи: ${project.task_counts.total}</span>
                        <span class="badge">Спринты: ${project.sprint_stats.total_sprints}</span>
                        <span class="badge">Владелец: ${App.escapeHtml(project.owner_username || "Неизвестно")}</span>
                    </div>
                    <footer>
                        <a class="text-link" href="/projects/${project.id}">Открыть детали</a>
                        <button type="button" class="danger-button" data-delete-project="${project.id}">Удалить</button>
                    </footer>
                </article>
            `
        )
        .join("");

    container.querySelectorAll("[data-delete-project]").forEach((button) => {
        button.addEventListener("click", async () => {
            const projectId = button.dataset.deleteProject;
            const confirmed = window.confirm("Удалить этот проект со всеми задачами и спринтами?");
            if (!confirmed) {
                return;
            }

            try {
                await App.apiRequest(`/api/projects/${projectId}`, { method: "DELETE" });
                App.showAlert("Проект удален.");
                await loadProjects();
            } catch (error) {
                App.showAlert(error.message, "error");
            }
        });
    });
}
