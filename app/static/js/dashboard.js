document.addEventListener("DOMContentLoaded", async () => {
    try {
        const data = await App.apiRequest("/api/stats/dashboard");
        renderStats(data.stats);
        renderProjects(data.recent_projects || []);
        renderSprints(data.recent_sprints || []);
    } catch (error) {
        App.showAlert(error.message, "error");
    }
});

function renderStats(stats) {
    const statsGrid = document.getElementById("stats-grid");
    const cards = [
        { label: "Проекты", value: stats.projects_total },
        { label: "Все задачи", value: stats.tasks_total },
        { label: "К выполнению", value: stats.tasks_by_status.todo },
        { label: "В работе", value: stats.tasks_by_status["in progress"] },
        { label: "Готово", value: stats.tasks_by_status.done },
        { label: "Спринты", value: stats.sprints_total },
        { label: "Готово в спринтах", value: stats.sprint_task_stats.completed },
        { label: "Осталось в спринтах", value: stats.sprint_task_stats.incomplete },
    ];

    statsGrid.innerHTML = cards
        .map(
            (card) => `
                <article class="stat-card">
                    <span class="muted-text">${App.escapeHtml(card.label)}</span>
                    <strong>${card.value}</strong>
                </article>
            `
        )
        .join("");
}

function renderProjects(projects) {
    const container = document.getElementById("recent-projects");
    if (!projects.length) {
        container.innerHTML = App.renderEmptyState("Проектов пока нет. Создайте первый проект на странице проектов.");
        return;
    }

    container.innerHTML = projects
        .map(
            (project) => `
                <article class="resource-card">
                    <h3>${App.escapeHtml(project.title)}</h3>
                    <p class="meta-text">${App.escapeHtml(project.description || "Без описания")}</p>
                    <footer>
                        <span class="badge">Задачи: ${project.task_counts.total}</span>
                        <a class="text-link" href="/projects/${project.id}">Открыть проект</a>
                    </footer>
                </article>
            `
        )
        .join("");
}

function renderSprints(sprints) {
    const container = document.getElementById("recent-sprints");
    if (!sprints.length) {
        container.innerHTML = App.renderEmptyState("Спринтов пока нет. Создайте спринт внутри любого проекта.");
        return;
    }

    container.innerHTML = sprints
        .map(
            (sprint) => `
                <article class="resource-card">
                    <h3>${App.escapeHtml(sprint.title)}</h3>
                    <p class="meta-text">${App.formatDate(sprint.start_date)} - ${App.formatDate(sprint.end_date)}</p>
                    <footer>
                        <span class="badge">Готово: ${sprint.stats.done_tasks}/${sprint.stats.total_tasks}</span>
                    </footer>
                </article>
            `
        )
        .join("");
}
