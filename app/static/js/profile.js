document.addEventListener("DOMContentLoaded", async () => {
    try {
        const data = await App.apiRequest("/api/profile");
        renderProfile(data.user);
        renderStats(data.stats);
    } catch (error) {
        App.showAlert(error.message, "error");
    }
});

function renderProfile(user) {
    const container = document.getElementById("profile-card");
    container.innerHTML = `
        <article class="resource-card">
            <h3>${App.escapeHtml(user.username)}</h3>
            <p class="meta-text">Роль: ${App.escapeHtml(App.roleLabel(user.role))}</p>
            <p class="meta-text">Используйте панель и страницы проектов для управления задачами и нагрузкой спринтов.</p>
        </article>
    `;
}

function renderStats(stats) {
    const container = document.getElementById("profile-stats");
    const cards = [
        { label: "Проекты", value: stats.projects_total },
        { label: "Задачи", value: stats.tasks_total },
        { label: "К выполнению", value: stats.tasks_by_status.todo },
        { label: "В работе", value: stats.tasks_by_status["in progress"] },
        { label: "Готово", value: stats.tasks_by_status.done },
        { label: "Спринты", value: stats.sprints_total },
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
