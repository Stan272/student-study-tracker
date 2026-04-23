const sessions = [];

function logSession() {
  const subject = document.getElementById('subject').value.trim();
  const duration = document.getElementById('duration').value.trim();
  const date = document.getElementById('studyDate').value;
  const notes = document.getElementById('studyNotes').value.trim();

  if (!subject || !duration || !date || !notes) {
    alert('Please fill in all fields.');
    return;
  }

  sessions.unshift({
    subject,
    duration: parseInt(duration),
    date,
    notes
  });

  document.getElementById('subject').value = '';
  document.getElementById('duration').value = '';
  document.getElementById('studyDate').value = '';
  document.getElementById('studyNotes').value = '';

  updateStats();
  renderSessions();
}

function updateStats() {
  const totalSessions = sessions.length;
  const totalMinutes = sessions.reduce((sum, s) => sum + s.duration, 0);
  const totalSubjects = new Set(sessions.map(s => s.subject)).size;

  document.getElementById('totalSessions').textContent = totalSessions;
  document.getElementById('totalMinutes').textContent = totalMinutes;
  document.getElementById('totalSubjects').textContent = totalSubjects;
}

function renderSessions() {
  const container = document.getElementById('sessionLog');

  if (sessions.length === 0) {
    container.innerHTML = '<p class="empty">No sessions logged yet. Add your first one above!</p>';
    return;
  }

  container.innerHTML = sessions.map(session => `
    <div class="session-card">
      <h3>${session.subject}</h3>
      <div class="meta">${session.date} · ${session.duration} minutes</div>
      <p>${session.notes}</p>
    </div>
  `).join('');
}

renderSessions();
