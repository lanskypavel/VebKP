const sprintState = {
    sprint: null,
    project: null,
    tasks: [],
    backlogTasks: [],
};

document.addEventListener("DOMContentLoaded", () => {
    document
        .getElementById("sprint-update-form")
        .addEventListener("submit", handleSprintUpdate);
    document
        .getElementById("delete-sprint-button")
        .addEventListener("click", handleSprintDelete);
    loadSprint();
});

async function loadSprint() {
    try {
        const data = await App.apiRequest(`/api/sprints/${window.SPRINT_PAGE_CONFIG.sprintId}`);
        sprintState.sprint = data.sprint;
        sprintState.project = data.project;
        sprintState.tasks = data.tasks || [];
        sprintState.backlogTasks = data.backlog_tasks || [];

        renderSprintHeader();
        renderSprintForm();
        renderSprintStats();
        renderSprintTasks();
        renderBacklog();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

function renderSprintHeader() {
    document.getElementById("sprint-title").textContent = sprintState.sprint.title;
    document.getElementById("sprint-subtitle").innerHTML = `
        Проект: <a class="text-link" href="/projects/${sprintState.project.id}">${App.escapeHtml(sprintState.project.title)}</a>
        . Даты: ${App.formatDate(sprintState.sprint.start_date)} - ${App.formatDate(sprintState.sprint.end_date)}
    `;
}

function renderSprintForm() {
    const form = document.getElementById("sprint-update-form");
    form.elements.title.value = sprintState.sprint.title;
    form.elements.start_date.value = sprintState.sprint.start_date;
    form.elements.end_date.value = sprintState.sprint.end_date;
}

function renderSprintStats() {
    const container = document.getElementById("sprint-stats");
    const cards = [
        { label: "Всего задач", value: sprintState.sprint.stats.total_tasks },
        { label: "Готово", value: sprintState.sprint.stats.done_tasks },
        { label: "Открыто", value: sprintState.sprint.stats.open_tasks },
    ];

    container.innerHTML = cards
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

function renderSprintTasks() {
    const container = document.getElementById("sprint-task-list");
    if (!sprintState.tasks.length) {
        container.innerHTML = App.renderEmptyState("В этом спринте пока нет задач.");
        return;
    }

    container.innerHTML = sprintState.tasks
        .map(
            (task) => `
                <article class="task-card">
                    <h3>${App.escapeHtml(task.title)}</h3>
                    <p class="meta-text">${App.escapeHtml(task.description || "Без описания")}</p>
                    <div class="inline-grid">
                        <label>
                            Статус
                            <select data-sprint-task-status="${task.id}">
                                <option value="todo" ${task.status === "todo" ? "selected" : ""}>К выполнению</option>
                                <option value="in progress" ${task.status === "in progress" ? "selected" : ""}>В работе</option>
                                <option value="done" ${task.status === "done" ? "selected" : ""}>Готово</option>
                            </select>
                        </label>
                    </div>
                    ${App.renderTaskAttachments(task)}
                    <footer>
                        <span class="badge ${App.badgeClass(task.status)}">${App.escapeHtml(App.statusLabel(task.status))}</span>
                        <div class="button-row">
                            <button type="button" class="secondary-button" data-save-sprint-task="${task.id}">Обновить статус</button>
                            <button type="button" class="danger-button" data-remove-sprint-task="${task.id}">Убрать</button>
                        </div>
                    </footer>
                </article>
            `
        )
        .join("");

    container.querySelectorAll("[data-save-sprint-task]").forEach((button) => {
        button.addEventListener("click", () => handleTaskStatusUpdate(Number(button.dataset.saveSprintTask)));
    });

    container.querySelectorAll("[data-remove-sprint-task]").forEach((button) => {
        button.addEventListener("click", () => handleTaskRemove(Number(button.dataset.removeSprintTask)));
    });

    App.bindTaskAttachmentControls(container, loadSprint);
}

function renderBacklog() {
    const container = document.getElementById("backlog-list");
    const backlogOnly = sprintState.backlogTasks.filter((task) => task.sprint_id !== sprintState.sprint.id);

    if (!backlogOnly.length) {
        container.innerHTML = App.renderEmptyState("Бэклог пуст. Создайте больше задач на странице проекта.");
        return;
    }

    container.innerHTML = backlogOnly
        .map(
            (task) => `
                <article class="resource-card">
                    <h3>${App.escapeHtml(task.title)}</h3>
                    <p class="meta-text">${App.escapeHtml(task.description || "Без описания")}</p>
                    <footer>
                        <span class="badge ${App.badgeClass(task.status)}">${App.escapeHtml(App.statusLabel(task.status))}</span>
                        <button type="button" class="primary-button" data-add-backlog-task="${task.id}">Добавить в спринт</button>
                    </footer>
                </article>
            `
        )
        .join("");

    container.querySelectorAll("[data-add-backlog-task]").forEach((button) => {
        button.addEventListener("click", () => handleTaskAdd(Number(button.dataset.addBacklogTask)));
    });
}

async function handleSprintUpdate(event) {
    event.preventDefault();
    const form = event.currentTarget;

    try {
        await App.apiRequest(`/api/sprints/${sprintState.sprint.id}`, {
            method: "PUT",
            body: {
                title: form.elements.title.value,
                start_date: form.elements.start_date.value,
                end_date: form.elements.end_date.value,
            },
        });
        App.showAlert("Спринт обновлен.");
        await loadSprint();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

async function handleSprintDelete() {
    const confirmed = window.confirm("Удалить этот спринт? Его задачи вернутся в бэклог проекта.");
    if (!confirmed) {
        return;
    }

    try {
        await App.apiRequest(`/api/sprints/${sprintState.sprint.id}`, { method: "DELETE" });
        window.location.href = `/projects/${window.SPRINT_PAGE_CONFIG.projectId}`;
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

async function handleTaskAdd(taskId) {
    try {
        await App.apiRequest(`/api/sprints/${sprintState.sprint.id}/tasks`, {
            method: "POST",
            body: { task_id: taskId },
        });
        App.showAlert("Задача добавлена в спринт.");
        await loadSprint();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

async function handleTaskRemove(taskId) {
    try {
        await App.apiRequest(`/api/sprints/${sprintState.sprint.id}/tasks/${taskId}`, {
            method: "DELETE",
        });
        App.showAlert("Задача убрана из спринта.");
        await loadSprint();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

async function handleTaskStatusUpdate(taskId) {
    const task = sprintState.tasks.find((item) => item.id === taskId);
    const status = document.querySelector(`[data-sprint-task-status="${taskId}"]`).value;

    try {
        await App.apiRequest(`/api/tasks/${taskId}`, {
            method: "PUT",
            body: {
                title: task.title,
                description: task.description,
                status,
            },
        });
        App.showAlert("Статус задачи обновлен.");
        await loadSprint();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}
