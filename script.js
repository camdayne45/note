/**
 * Manus Notes - Logic Core
 */

// --- State Management ---
let notes = JSON.parse(localStorage.getItem('manus-notes')) || [];
let currentNoteId = null;
let currentFilter = 'all';
let currentTagFilter = null;
let isDarkMode = localStorage.getItem('manus-theme') === 'dark';

// --- DOM Elements ---
const notesGrid = document.getElementById('notes-grid');
const addNoteBtn = document.getElementById('add-note-btn');
const noteModal = document.getElementById('note-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const modalTitle = document.getElementById('modal-title');
const modalContent = document.getElementById('modal-content');
const modalTags = document.getElementById('modal-tags');
const tagInput = document.getElementById('tag-input');
const pinNoteBtn = document.getElementById('pin-note-btn');
const deleteNoteBtn = document.getElementById('delete-note-btn');
const searchInput = document.getElementById('search-input');
const themeToggle = document.getElementById('theme-toggle');
const tagsList = document.getElementById('tags-list');
const navItems = document.querySelectorAll('.nav-item');
const checklistContainer = document.getElementById('checklist-container');
const addChecklistBtn = document.getElementById('add-checklist-btn');
const progressWrapper = document.getElementById('progress-wrapper');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');
const lastSavedSpan = document.getElementById('last-saved');
const sortSelect = document.getElementById('sort-select');

// --- Initialization ---
function init() {
    applyTheme();
    renderNotes();
    renderTags();
    setupEventListeners();
    initPomodoro();
}

// --- Theme Management ---
function applyTheme() {
    document.documentElement.setAttribute('data-theme', isDarkMode ? 'dark' : 'light');
    localStorage.setItem('manus-theme', isDarkMode ? 'dark' : 'light');
}

function toggleTheme() {
    isDarkMode = !isDarkMode;
    applyTheme();
}

// --- Note Operations ---
function createNote() {
    const newNote = {
        id: Date.now().toString(),
        title: '',
        content: '',
        tags: [],
        pinned: false,
        checklist: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    notes.unshift(newNote);
    saveNotes();
    openModal(newNote.id);
}

function saveNotes() {
    localStorage.setItem('manus-notes', JSON.stringify(notes));
}

function deleteNote(id) {
    if (confirm('Bạn có chắc chắn muốn xóa ghi chú này?')) {
        notes = notes.filter(n => n.id !== id);
        saveNotes();
        closeModal();
        renderNotes();
        renderTags();
    }
}

function togglePin(id) {
    const note = notes.find(n => n.id === id);
    if (note) {
        note.pinned = !note.pinned;
        saveNotes();
        updateModalUI(note);
        renderNotes();
    }
}

// --- UI Rendering ---
function renderNotes() {
    let filteredNotes = [...notes];

    // Filter by category
    if (currentFilter === 'pinned') {
        filteredNotes = filteredNotes.filter(n => n.pinned);
    } else if (currentFilter === 'has-checklist') {
        filteredNotes = filteredNotes.filter(n => n.checklist && n.checklist.length > 0);
    }

    // Filter by tag
    if (currentTagFilter) {
        filteredNotes = filteredNotes.filter(n => n.tags.includes(currentTagFilter));
    }

    // Search
    const query = searchInput.value.toLowerCase();
    if (query) {
        filteredNotes = filteredNotes.filter(n => 
            n.title.toLowerCase().includes(query) || 
            n.content.toLowerCase().includes(query) ||
            n.tags.some(t => t.toLowerCase().includes(query))
        );
    }

    // Sort
    const sortBy = sortSelect.value;
    filteredNotes.sort((a, b) => {
        if (sortBy === 'newest') return new Date(b.updatedAt) - new Date(a.updatedAt);
        if (sortBy === 'oldest') return new Date(a.updatedAt) - new Date(b.updatedAt);
        if (sortBy === 'alphabetical') return a.title.localeCompare(b.title);
        return 0;
    });

    // Move pinned to top if in "all" view
    if (currentFilter === 'all' && !currentTagFilter && !query) {
        filteredNotes.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    }

    notesGrid.innerHTML = filteredNotes.length ? '' : '<div class="no-notes" style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-secondary);">Chưa có ghi chú nào...</div>';

    filteredNotes.forEach(note => {
        const card = document.createElement('div');
        card.className = `note-card ${note.pinned ? 'pinned' : ''}`;
        card.innerHTML = `
            <h3>${note.title || 'Ghi chú không tiêu đề'}</h3>
            <p>${stripHtml(note.content) || 'Không có nội dung...'}</p>
            <div class="note-card-footer">
                <div class="note-card-tags">
                    ${note.tags.slice(0, 3).map(t => `<span class="mini-tag">#${t}</span>`).join('')}
                    ${note.tags.length > 3 ? '<span class="mini-tag">...</span>' : ''}
                </div>
                <span>${formatDate(note.updatedAt)}</span>
            </div>
        `;
        card.onclick = () => openModal(note.id);
        notesGrid.appendChild(card);
    });
}

function renderTags() {
    const allTags = new Set();
    notes.forEach(n => n.tags.forEach(t => allTags.add(t)));
    
    tagsList.innerHTML = '';
    allTags.forEach(tag => {
        const pill = document.createElement('span');
        pill.className = `tag-pill ${currentTagFilter === tag ? 'active' : ''}`;
        pill.textContent = `#${tag}`;
        pill.onclick = () => {
            currentTagFilter = (currentTagFilter === tag) ? null : tag;
            renderTags();
            renderNotes();
        };
        tagsList.appendChild(pill);
    });
}

// --- Modal Logic ---
function openModal(id) {
    currentNoteId = id;
    const note = notes.find(n => n.id === id);
    if (!note) return;

    modalTitle.value = note.title;
    modalContent.innerHTML = note.content;
    updateModalUI(note);
    renderModalTags(note);
    renderChecklist(note);
    
    noteModal.classList.add('active');
    modalContent.focus();
}

function closeModal() {
    saveCurrentNoteState();
    noteModal.classList.remove('active');
    currentNoteId = null;
    renderNotes();
    renderTags();
}

function updateModalUI(note) {
    pinNoteBtn.classList.toggle('active', note.pinned);
    lastSavedSpan.textContent = `Cập nhật: ${formatDate(note.updatedAt)}`;
}

function renderModalTags(note) {
    modalTags.innerHTML = '';
    note.tags.forEach(tag => {
        const tagEl = document.createElement('span');
        tagEl.className = 'tag-pill';
        tagEl.innerHTML = `#${tag} <i data-lucide="x" style="width:12px;height:12px;margin-left:4px"></i>`;
        tagEl.onclick = (e) => {
            e.stopPropagation();
            removeTag(tag);
        };
        modalTags.appendChild(tagEl);
    });
    if (window.lucide) lucide.createIcons();
}

function addTag(tag) {
    const note = notes.find(n => n.id === currentNoteId);
    tag = tag.trim().replace(/^#/, '');
    if (tag && note && !note.tags.includes(tag)) {
        note.tags.push(tag);
        renderModalTags(note);
        tagInput.value = '';
        autoSave();
    }
}

function removeTag(tag) {
    const note = notes.find(n => n.id === currentNoteId);
    if (note) {
        note.tags = note.tags.filter(t => t !== tag);
        renderModalTags(note);
        autoSave();
    }
}

// --- Checklist Logic ---
function renderChecklist(note) {
    checklistContainer.innerHTML = '';
    if (note.checklist && note.checklist.length > 0) {
        progressWrapper.style.display = 'flex';
        note.checklist.forEach((item, index) => {
            addChecklistItemDOM(item, index);
        });
        updateProgress();
    } else {
        progressWrapper.style.display = 'none';
    }
}

function addChecklistItemDOM(item, index) {
    const div = document.createElement('div');
    div.className = `checklist-item ${item.completed ? 'completed' : ''}`;
    div.innerHTML = `
        <input type="checkbox" ${item.completed ? 'checked' : ''}>
        <input type="text" value="${item.text}" placeholder="Nội dung công việc...">
        <button class="remove-item" style="background:none;border:none;cursor:pointer;color:var(--text-secondary)"><i data-lucide="trash-2" style="width:14px"></i></button>
    `;

    const checkbox = div.querySelector('input[type="checkbox"]');
    const textInput = div.querySelector('input[type="text"]');
    const removeBtn = div.querySelector('.remove-item');

    checkbox.onchange = () => {
        const note = notes.find(n => n.id === currentNoteId);
        note.checklist[index].completed = checkbox.checked;
        div.classList.toggle('completed', checkbox.checked);
        updateProgress();
        autoSave();
    };

    textInput.oninput = () => {
        const note = notes.find(n => n.id === currentNoteId);
        note.checklist[index].text = textInput.value;
        autoSave();
    };

    removeBtn.onclick = () => {
        const note = notes.find(n => n.id === currentNoteId);
        note.checklist.splice(index, 1);
        renderChecklist(note);
        autoSave();
    };

    checklistContainer.appendChild(div);
    if (window.lucide) lucide.createIcons();
}

function addNewChecklistItem() {
    const note = notes.find(n => n.id === currentNoteId);
    if (note) {
        if (!note.checklist) note.checklist = [];
        note.checklist.push({ text: '', completed: false });
        renderChecklist(note);
        autoSave();
        // Focus on the last added item
        const inputs = checklistContainer.querySelectorAll('input[type="text"]');
        if (inputs.length > 0) inputs[inputs.length - 1].focus();
    }
}

function updateProgress() {
    const note = notes.find(n => n.id === currentNoteId);
    if (note && note.checklist && note.checklist.length > 0) {
        const total = note.checklist.length;
        const completed = note.checklist.filter(i => i.completed).length;
        const percent = Math.round((completed / total) * 100);
        progressFill.style.width = `${percent}%`;
        progressText.textContent = `${percent}% hoàn thành`;
    }
}

// --- Auto Save & Helpers ---
let autoSaveTimeout;
function autoSave() {
    clearTimeout(autoSaveTimeout);
    autoSaveTimeout = setTimeout(() => {
        saveCurrentNoteState();
    }, 1000);
}

function saveCurrentNoteState() {
    if (!currentNoteId) return;
    const note = notes.find(n => n.id === currentNoteId);
    if (note) {
        note.title = modalTitle.value;
        note.content = modalContent.innerHTML;
        note.updatedAt = new Date().toISOString();
        saveNotes();
        lastSavedSpan.textContent = `Đã lưu: ${formatDate(note.updatedAt)}`;
    }
}

function formatDate(isoString) {
    const date = new Date(isoString);
    return date.toLocaleString('vi-VN', { 
        hour: '2-digit', 
        minute: '2-digit', 
        day: '2-digit', 
        month: '2-digit' 
    });
}

function stripHtml(html) {
    const tmp = document.createElement('DIV');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || "";
}

// --- Event Listeners ---
function setupEventListeners() {
    addNoteBtn.onclick = createNote;
    closeModalBtn.onclick = closeModal;
    
    themeToggle.onclick = toggleTheme;

    searchInput.oninput = renderNotes;
    sortSelect.onchange = renderNotes;

    modalTitle.oninput = autoSave;
    modalContent.oninput = autoSave;

    tagInput.onkeydown = (e) => {
        if (e.key === 'Enter') {
            addTag(tagInput.value);
        }
    };

    pinNoteBtn.onclick = () => togglePin(currentNoteId);
    deleteNoteBtn.onclick = () => deleteNote(currentNoteId);
    addChecklistBtn.onclick = addNewChecklistItem;

    // Sidebar navigation
    navItems.forEach(item => {
        item.onclick = () => {
            navItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            currentFilter = item.dataset.filter;
            currentTagFilter = null;
            document.getElementById('current-view-title').textContent = item.textContent.trim();
            renderNotes();
            renderTags();
        };
    });

    // Rich text formatting
    document.querySelectorAll('.format-btn[data-command]').forEach(btn => {
        btn.onclick = () => {
            document.execCommand(btn.dataset.command, false, null);
            modalContent.focus();
        };
    });

    // Close modal on click outside
    window.onclick = (e) => {
        if (e.target === noteModal) closeModal();
    };
}

// --- Pomodoro Timer ---
function initPomodoro() {
    let timeLeft = 25 * 60;
    let timerId = null;
    let isWorkSession = true;

    const display = document.getElementById('timer-display');
    const startPauseBtn = document.getElementById('timer-start-pause');
    const resetBtn = document.getElementById('timer-reset');
    const label = document.getElementById('timer-label');
    const minimizeBtn = document.getElementById('timer-minimize');
    const timerContainer = document.getElementById('pomodoro-timer');

    function updateDisplay() {
        const mins = Math.floor(timeLeft / 60);
        const secs = timeLeft % 60;
        display.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    startPauseBtn.onclick = () => {
        if (timerId) {
            clearInterval(timerId);
            timerId = null;
            startPauseBtn.innerHTML = '<i data-lucide="play"></i>';
        } else {
            timerId = setInterval(() => {
                timeLeft--;
                if (timeLeft < 0) {
                    clearInterval(timerId);
                    timerId = null;
                    isWorkSession = !isWorkSession;
                    timeLeft = isWorkSession ? 25 * 60 : 5 * 60;
                    label.textContent = isWorkSession ? 'Học tập' : 'Nghỉ ngơi';
                    alert(isWorkSession ? 'Bắt đầu phiên học mới!' : 'Đến giờ nghỉ rồi!');
                }
                updateDisplay();
            }, 1000);
            startPauseBtn.innerHTML = '<i data-lucide="pause"></i>';
        }
        if (window.lucide) lucide.createIcons();
    };

    resetBtn.onclick = () => {
        clearInterval(timerId);
        timerId = null;
        isWorkSession = true;
        timeLeft = 25 * 60;
        label.textContent = 'Học tập';
        startPauseBtn.innerHTML = '<i data-lucide="play"></i>';
        updateDisplay();
        if (window.lucide) lucide.createIcons();
    };

    minimizeBtn.onclick = () => {
        timerContainer.classList.toggle('minimized');
        minimizeBtn.innerHTML = timerContainer.classList.contains('minimized') 
            ? '<i data-lucide="maximize-2"></i>' 
            : '<i data-lucide="minus"></i>';
        if (window.lucide) lucide.createIcons();
    };

    updateDisplay();
}

// Run app
init();
