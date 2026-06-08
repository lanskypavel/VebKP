const overviewState = {
    projects: [],
    tasks: [],
    sprints: [],
};

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("project-filter").addEventListener("change", renderOverview);
    document.getElementById("status-filter").addEventListener("change", renderOverview);
    loadOverview();
});

async function loadOverview() {
    try {
        const data = await App.apiRequest("/api/tasks-sprints");
        overviewState.projects = data.projects || [];
        overviewState.tasks = data.tasks || [];
        overviewState.sprints = data.sprints || [];
        renderProjectFilter();
        renderOverview();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

function renderProjectFilter() {
    const select = document.getElementById("project-filter");
    const options = overviewState.projects
        .map((project) => `<option value="${project.id}">${App.escapeHtml(project.title)}</option>`)
        .join("");
    select.innerHTML = `<option value="">Все проекты</option>${options}`;
}

function renderOverview() {
    const projectId = document.getElementById("project-filter").value;
    const status = document.getElementById("status-filter").value;

    const tasks = overviewState.tasks.filter((task) => {
        const matchesProject = !projectId || String(task.project_id) === projectId;
        const matchesStatus = !status || task.status === status;
        return matchesProject && matchesStatus;
    });

    const sprints = overviewState.sprints.filter((sprint) => {
        return !projectId || String(sprint.project_id) === projectId;
    });

    renderTotals(tasks, sprints);
    renderTasks(tasks);
    renderSprints(sprints);
}

function renderTotals(tasks, sprints) {
    const doneTasks = tasks.filter((task) => task.status === "done").length;
    const activeSprints = sprints.filter((sprint) => isSprintActive(sprint)).length;

    document.getElementById("overview-totals").innerHTML = `
        <span class="badge">Задачи: ${tasks.length}</span>
        <span class="badge done">Готово: ${doneTasks}</span>
        <span class="badge">Спринты: ${sprints.length}</span>
        <span class="badge in-progress">Активные: ${activeSprints}</span>
    `;
}

function renderTasks(tasks) {
    const container = document.getElementById("overview-task-list");
    if (!tasks.length) {
        container.innerHTML = App.renderEmptyState("Задач по выбранным фильтрам нет.");
        return;
    }

    container.innerHTML = tasks
        .map(
            (task) => `
                <article class="task-card">
                    <h3>${App.escapeHtml(task.title)}</h3>
                    <p class="meta-text">${App.escapeHtml(task.description || "Без описания")}</p>
                    <div class="status-row">
                        <span class="badge ${App.badgeClass(task.status)}">${App.escapeHtml(App.statusLabel(task.status))}</span>
                        <span class="badge">Проект: ${App.escapeHtml(task.project_title || "Неизвестно")}</span>
                        <span class="badge">Спринт: ${App.escapeHtml(task.sprint_title || "Бэклог")}</span>
                    </div>
                    ${App.renderTaskAttachments(task, { showUpload: false, showDelete: false })}
                    <footer>
                        <a class="text-link" href="/projects/${task.project_id}">Открыть проект</a>
                    </footer>
                </article>
            `
        )
        .join("");
}

function renderSprints(sprints) {
    const container = document.getElementById("overview-sprint-list");
    if (!sprints.length) {
        container.innerHTML = App.renderEmptyState("Спринтов по выбранному проекту нет.");
        return;
    }

    container.innerHTML = sprints
        .map(
            (sprint) => `
                <article class="resource-card">
                    <h3>${App.escapeHtml(sprint.title)}</h3>
                    <p class="meta-text">${App.formatDate(sprint.start_date)} - ${App.formatDate(sprint.end_date)}</p>
                    <div class="status-row">
                        <span class="badge">Проект: ${App.escapeHtml(sprint.project_title || "Неизвестно")}</span>
                        <span class="badge">Задачи: ${sprint.stats.total_tasks}</span>
                        <span class="badge done">Готово: ${sprint.stats.done_tasks}</span>
                        <span class="badge ${isSprintActive(sprint) ? "in-progress" : ""}">${isSprintActive(sprint) ? "Активен" : "План"}</span>
                    </div>
                    <footer>
                        <a class="text-link" href="/projects/${sprint.project_id}/sprints/${sprint.id}">Открыть спринт</a>
                    </footer>
                </article>
            `
        )
        .join("");
}

function isSprintActive(sprint) {
    const today = new Date();
    const start = new Date(sprint.start_date);
    const end = new Date(sprint.end_date);
    today.setHours(0, 0, 0, 0);
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);
    return start <= today && today <= end;
}
