const state = {
  sessions: [],
  goals: {
    weeklyMinutes: 300,
    dailyMinutes: 60
  },
  filters: {
    search: '',
    subject: '',
    sort: 'newest'
  }
};

const elements = {
  sessionForm: document.getElementById('sessionForm'),
  goalsForm: document.getElementById('goalsForm'),
  sessionId: document.getElementById('sessionId'),
  subject: document.getElementById('subject'),
  duration: document.getElementById('duration'),
  studyDate: document.getElementById('studyDate'),
  mood: document.getElementById('mood'),
  studyNotes: document.getElementById('studyNotes'),
  saveButton: document.getElementById('saveButton'),
  cancelEditButton: document.getElementById('cancelEditButton'),
  formTitle: document.getElementById('formTitle'),
  formMessage: document.getElementById('formMessage'),
  sessionLog: document.getElementById('sessionLog'),
  searchInput: document.getElementById('searchInput'),
  subjectFilter: document.getElementById('subjectFilter'),
  sortSelect: document.getElementById('sortSelect'),
  totalSessions: document.getElementById('totalSessions'),
  totalMinutes: document.getElementById('totalMinutes'),
  totalSubjects: document.getElementById('totalSubjects'),
  currentStreak: document.getElementById('currentStreak'),
  todayMinutes: document.getElementById('todayMinutes'),
  dailyGoal: document.getElementById('dailyGoal'),
  weeklyGoal: document.getElementById('weeklyGoal'),
  dailyProgressText: document.getElementById('dailyProgressText'),
  weeklyProgressText: document.getElementById('weeklyProgressText'),
  dailyProgressBar: document.getElementById('dailyProgressBar'),
  weeklyProgressBar: document.getElementById('weeklyProgressBar'),
  topSubject: document.getElementById('topSubject'),
  averageSession: document.getElementById('averageSession'),
  weekMinutes: document.getElementById('weekMinutes'),
  bestDay: document.getElementById('bestDay'),
  subjectBreakdown: document.getElementById('subjectBreakdown')
};

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function startOfWeek(date = new Date()) {
  const copy = new Date(date);
  const day = copy.getDay() || 7;
  copy.setHours(0, 0, 0, 0);
  copy.setDate(copy.getDate() - day + 1);
  return copy;
}

function formatMinutes(minutes) {
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining ? `${hours}h ${remaining}m` : `${hours}h`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error || 'Something went wrong.');
  }

  return payload;
}

async function loadState() {
  try {
    const data = await apiRequest('/api/state');
    state.sessions = data.sessions || [];
    state.goals = data.goals || state.goals;
    elements.studyDate.value = todayISO();
    render();
  } catch (error) {
    showMessage(error.message, true);
  }
}

function getFilteredSessions() {
  const search = state.filters.search.toLowerCase();

  return [...state.sessions]
    .filter((session) => {
      const matchesSubject = !state.filters.subject || session.subject === state.filters.subject;
      const matchesSearch = !search
        || session.subject.toLowerCase().includes(search)
        || session.notes.toLowerCase().includes(search);
      return matchesSubject && matchesSearch;
    })
    .sort((a, b) => {
      if (state.filters.sort === 'oldest') {
        return a.date.localeCompare(b.date);
      }

      if (state.filters.sort === 'longest') {
        return b.duration - a.duration;
      }

      return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
    });
}

function getSubjectTotals() {
  return state.sessions.reduce((totals, session) => {
    totals[session.subject] = (totals[session.subject] || 0) + session.duration;
    return totals;
  }, {});
}

function calculateStreak() {
  const studiedDates = new Set(state.sessions.map((session) => session.date));
  let streak = 0;
  const cursor = new Date();

  while (studiedDates.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

function renderStats() {
  const totalMinutes = state.sessions.reduce((sum, session) => sum + session.duration, 0);
  const subjects = new Set(state.sessions.map((session) => session.subject));
  const today = todayISO();
  const todayMinutes = state.sessions
    .filter((session) => session.date === today)
    .reduce((sum, session) => sum + session.duration, 0);

  elements.totalSessions.textContent = state.sessions.length;
  elements.totalMinutes.textContent = totalMinutes;
  elements.totalSubjects.textContent = subjects.size;
  elements.currentStreak.textContent = calculateStreak();
  elements.todayMinutes.textContent = todayMinutes;
}

function renderGoals() {
  const today = todayISO();
  const weekStart = startOfWeek();
  const dailyMinutes = state.sessions
    .filter((session) => session.date === today)
    .reduce((sum, session) => sum + session.duration, 0);
  const weeklyMinutes = state.sessions
    .filter((session) => new Date(`${session.date}T00:00:00`) >= weekStart)
    .reduce((sum, session) => sum + session.duration, 0);
  const dailyGoal = state.goals.dailyMinutes || 0;
  const weeklyGoal = state.goals.weeklyMinutes || 0;

  elements.dailyGoal.value = dailyGoal;
  elements.weeklyGoal.value = weeklyGoal;
  elements.dailyProgressText.textContent = `${dailyMinutes} / ${dailyGoal} min`;
  elements.weeklyProgressText.textContent = `${weeklyMinutes} / ${weeklyGoal} min`;
  elements.dailyProgressBar.style.width = `${Math.min(100, dailyGoal ? (dailyMinutes / dailyGoal) * 100 : 0)}%`;
  elements.weeklyProgressBar.style.width = `${Math.min(100, weeklyGoal ? (weeklyMinutes / weeklyGoal) * 100 : 0)}%`;
  elements.weekMinutes.textContent = formatMinutes(weeklyMinutes);
}

function renderSubjectFilter() {
  const currentValue = elements.subjectFilter.value;
  const subjects = [...new Set(state.sessions.map((session) => session.subject))].sort();

  elements.subjectFilter.innerHTML = '<option value="">All subjects</option>';
  subjects.forEach((subject) => {
    const option = document.createElement('option');
    option.value = subject;
    option.textContent = subject;
    elements.subjectFilter.appendChild(option);
  });

  elements.subjectFilter.value = subjects.includes(currentValue) ? currentValue : '';
  state.filters.subject = elements.subjectFilter.value;
}

function renderSessions() {
  const sessions = getFilteredSessions();

  if (!sessions.length) {
    elements.sessionLog.innerHTML = '<p class="empty">No matching sessions yet.</p>';
    return;
  }

  elements.sessionLog.innerHTML = sessions.map((session) => `
    <article class="session-card">
      <div>
        <h3>${escapeHtml(session.subject)}</h3>
        <div class="meta">${escapeHtml(session.date)} · ${formatMinutes(session.duration)} · ${escapeHtml(session.mood)}</div>
        <p>${escapeHtml(session.notes)}</p>
      </div>
      <div class="session-actions">
        <button type="button" data-action="edit" data-id="${session.id}">Edit</button>
        <button type="button" class="danger" data-action="delete" data-id="${session.id}">Delete</button>
      </div>
    </article>
  `).join('');
}

function renderInsights() {
  const totalMinutes = state.sessions.reduce((sum, session) => sum + session.duration, 0);
  const subjectTotals = getSubjectTotals();
  const sortedSubjects = Object.entries(subjectTotals).sort((a, b) => b[1] - a[1]);
  const dayTotals = state.sessions.reduce((totals, session) => {
    totals[session.date] = (totals[session.date] || 0) + session.duration;
    return totals;
  }, {});
  const bestDay = Object.entries(dayTotals).sort((a, b) => b[1] - a[1])[0];

  elements.topSubject.textContent = sortedSubjects.length
    ? `${sortedSubjects[0][0]} (${formatMinutes(sortedSubjects[0][1])})`
    : 'No data';
  elements.averageSession.textContent = state.sessions.length
    ? formatMinutes(Math.round(totalMinutes / state.sessions.length))
    : '0 min';
  elements.bestDay.textContent = bestDay ? `${bestDay[0]} (${formatMinutes(bestDay[1])})` : 'No data';

  if (!sortedSubjects.length) {
    elements.subjectBreakdown.innerHTML = '<p class="empty">No subject data yet.</p>';
    return;
  }

  elements.subjectBreakdown.innerHTML = sortedSubjects.map(([subject, minutes]) => {
    const width = totalMinutes ? Math.round((minutes / totalMinutes) * 100) : 0;
    return `
      <div class="subject-row">
        <div class="progress-label">
          <span>${escapeHtml(subject)}</span>
          <strong>${formatMinutes(minutes)}</strong>
        </div>
        <div class="progress-track small"><span style="width: ${width}%"></span></div>
      </div>
    `;
  }).join('');
}

function render() {
  renderStats();
  renderGoals();
  renderSubjectFilter();
  renderSessions();
  renderInsights();
}

function getFormPayload() {
  return {
    subject: elements.subject.value,
    duration: Number(elements.duration.value),
    date: elements.studyDate.value,
    mood: elements.mood.value,
    notes: elements.studyNotes.value
  };
}

function resetSessionForm() {
  elements.sessionId.value = '';
  elements.sessionForm.reset();
  elements.studyDate.value = todayISO();
  elements.formTitle.textContent = 'Log a Session';
  elements.saveButton.textContent = 'Save Session';
  elements.cancelEditButton.classList.add('hidden');
}

function showMessage(message, isError = false) {
  elements.formMessage.textContent = message;
  elements.formMessage.className = isError ? 'error' : 'success';

  window.setTimeout(() => {
    elements.formMessage.textContent = '';
    elements.formMessage.className = '';
  }, 3500);
}

async function saveSession(event) {
  event.preventDefault();
  elements.saveButton.disabled = true;

  try {
    const id = elements.sessionId.value;
    const payload = getFormPayload();

    if (id) {
      const updated = await apiRequest(`/api/sessions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      state.sessions = state.sessions.map((session) => session.id === id ? updated : session);
      showMessage('Session updated.');
    } else {
      const created = await apiRequest('/api/sessions', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      state.sessions.unshift(created);
      showMessage('Session saved.');
    }

    resetSessionForm();
    render();
  } catch (error) {
    showMessage(error.message, true);
  } finally {
    elements.saveButton.disabled = false;
  }
}

function startEdit(id) {
  const session = state.sessions.find((item) => item.id === id);

  if (!session) {
    return;
  }

  elements.sessionId.value = session.id;
  elements.subject.value = session.subject;
  elements.duration.value = session.duration;
  elements.studyDate.value = session.date;
  elements.mood.value = session.mood;
  elements.studyNotes.value = session.notes;
  elements.formTitle.textContent = 'Edit Session';
  elements.saveButton.textContent = 'Update Session';
  elements.cancelEditButton.classList.remove('hidden');
  elements.sessionForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function deleteSession(id) {
  const session = state.sessions.find((item) => item.id === id);

  if (!session || !confirm(`Delete ${session.subject} from ${session.date}?`)) {
    return;
  }

  try {
    await apiRequest(`/api/sessions/${id}`, { method: 'DELETE' });
    state.sessions = state.sessions.filter((item) => item.id !== id);
    render();
  } catch (error) {
    showMessage(error.message, true);
  }
}

async function saveGoals(event) {
  event.preventDefault();

  try {
    const goals = await apiRequest('/api/goals', {
      method: 'PUT',
      body: JSON.stringify({
        dailyMinutes: Number(elements.dailyGoal.value),
        weeklyMinutes: Number(elements.weeklyGoal.value)
      })
    });
    state.goals = goals;
    renderGoals();
  } catch (error) {
    showMessage(error.message, true);
  }
}

elements.sessionForm.addEventListener('submit', saveSession);
elements.goalsForm.addEventListener('submit', saveGoals);
elements.cancelEditButton.addEventListener('click', resetSessionForm);
elements.searchInput.addEventListener('input', (event) => {
  state.filters.search = event.target.value;
  renderSessions();
});
elements.subjectFilter.addEventListener('change', (event) => {
  state.filters.subject = event.target.value;
  renderSessions();
});
elements.sortSelect.addEventListener('change', (event) => {
  state.filters.sort = event.target.value;
  renderSessions();
});
elements.sessionLog.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');

  if (!button) {
    return;
  }

  if (button.dataset.action === 'edit') {
    startEdit(button.dataset.id);
  }

  if (button.dataset.action === 'delete') {
    deleteSession(button.dataset.id);
  }
});

loadState();
