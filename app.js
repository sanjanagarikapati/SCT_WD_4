/* ==========================================================================
   AeroTask Main Logic
   ========================================================================== */

// --- Default Data for First-Time Users ---
const defaultLists = [
    { id: 'general', name: 'General', icon: 'layers' },
    { id: 'personal', name: 'Personal', icon: 'user' },
    { id: 'work', name: 'Work', icon: 'briefcase' }
];

const defaultTasks = [
    {
        id: 'task-1',
        title: 'Design high-fidelity wireframes',
        description: 'Complete the layout structure and glassmorphism elements for TaskSphere app dashboard.',
        dueDate: getOffsetDateString(0), // Today
        dueTime: '17:00',
        priority: 'high',
        listId: 'work',
        completed: false,
        createdAt: Date.now() - 3600000 * 4
    },
    {
        id: 'task-2',
        title: 'Review project specifications',
        description: 'Sync with development team regarding API schema integrations and database schemas.',
        dueDate: getOffsetDateString(0), // Today
        dueTime: '10:00',
        priority: 'medium',
        listId: 'work',
        completed: true,
        createdAt: Date.now() - 3600000 * 24
    },
    {
        id: 'task-3',
        title: 'Grocery shopping',
        description: 'Pick up fresh vegetables, olive oil, almond milk, and whole grains.',
        dueDate: getOffsetDateString(1), // Tomorrow
        dueTime: '18:30',
        priority: 'low',
        listId: 'personal',
        completed: false,
        createdAt: Date.now() - 3600000 * 2
    },
    {
        id: 'task-4',
        title: 'Submit quarterly tax returns',
        description: 'Review ledger sheets and verify deductibles before submitting the final tax forms.',
        dueDate: getOffsetDateString(-1), // Yesterday (Overdue sample)
        dueTime: '12:00',
        priority: 'high',
        listId: 'general',
        completed: false,
        createdAt: Date.now() - 3600000 * 48
    }
];

// Helper to get formatted dates relative to today
function getOffsetDateString(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().split('T')[0];
}

// --- App State System ---
let state = {
    tasks: JSON.parse(localStorage.getItem('aerotask_tasks')) || defaultTasks,
    lists: JSON.parse(localStorage.getItem('aerotask_lists')) || defaultLists,
    activeFilter: 'all', // 'all', 'today', 'upcoming', 'completed', 'overdue' or a listId
    sortBy: 'dueDate',
    searchQuery: '',
    theme: localStorage.getItem('aerotask_theme') || 'dark'
};

// --- DOM Cache Elements ---
const el = {
    sidebar: document.querySelector('.sidebar'),
    sidebarClose: document.getElementById('sidebar-close-btn'),
    sidebarToggle: document.getElementById('sidebar-toggle-btn'),
    themeToggle: document.getElementById('theme-toggle-btn'),
    
    // Filters & Lists
    navItems: document.querySelectorAll('.nav-item'),
    customListsContainer: document.getElementById('custom-lists-container'),
    addListForm: document.getElementById('add-list-form'),
    newListInput: document.getElementById('new-list-input'),
    
    // Header & Tools
    searchInput: document.getElementById('search-input'),
    sortSelect: document.getElementById('sort-select'),
    currentListTitle: document.getElementById('current-list-title'),
    currentListDesc: document.getElementById('current-list-desc'),
    
    // Task Display Area
    tasksContainer: document.getElementById('tasks-container'),
    emptyState: document.getElementById('empty-state'),
    addTaskTrigger: document.getElementById('add-task-trigger-btn'),
    
    // Modal & Form elements
    taskModal: document.getElementById('task-modal'),
    modalTitle: document.getElementById('modal-title'),
    modalClose: document.getElementById('modal-close-btn'),
    taskForm: document.getElementById('task-form'),
    taskId: document.getElementById('task-id'),
    taskTitleInput: document.getElementById('task-title-input'),
    taskDescInput: document.getElementById('task-desc-input'),
    taskDateInput: document.getElementById('task-date-input'),
    taskTimeInput: document.getElementById('task-time-input'),
    taskListSelect: document.getElementById('task-list-select'),
    taskCancel: document.getElementById('task-cancel-btn'),
    taskSave: document.getElementById('task-save-btn'),
    
    // Badges & Stats
    badgeAll: document.getElementById('badge-all'),
    badgeToday: document.getElementById('badge-today'),
    badgeUpcoming: document.getElementById('badge-upcoming'),
    badgeCompleted: document.getElementById('badge-completed'),
    badgeOverdue: document.getElementById('badge-overdue'),
    completionPercentage: document.getElementById('completion-percentage'),
    progressRingBar: document.querySelector('.progress-ring-bar'),
    statsSummary: document.getElementById('stats-summary')
};

// --- Application Launch ---
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initEventListeners();
    populateListDropdowns();
    renderCustomLists();
    renderTasks();
    updateStats();
});

// --- Theme Management ---
function initTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
}

function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem('aerotask_theme', state.theme);
}

// --- LocalStorage Sync ---
function saveState() {
    localStorage.setItem('aerotask_tasks', JSON.stringify(state.tasks));
    localStorage.setItem('aerotask_lists', JSON.stringify(state.lists));
}

// --- Event Listeners Setup ---
function initEventListeners() {
    // Theme toggle
    el.themeToggle.addEventListener('click', toggleTheme);
    
    // Sidebar responsive commands
    el.sidebarToggle.addEventListener('click', () => el.sidebar.classList.add('open'));
    el.sidebarClose.addEventListener('click', () => el.sidebar.classList.remove('open'));
    
    // Main filters handlers
    el.navItems.forEach(item => {
        item.addEventListener('click', () => {
            el.navItems.forEach(n => n.classList.remove('active'));
            document.querySelectorAll('.custom-list-item').forEach(n => n.classList.remove('active'));
            item.classList.add('active');
            
            state.activeFilter = item.getAttribute('data-filter');
            el.sidebar.classList.remove('open');
            renderTasks();
        });
    });

    // Custom List creation form
    el.addListForm.addEventListener('submit', handleAddList);
    
    // Task triggers & modal actions
    el.addTaskTrigger.addEventListener('click', () => openTaskModal());
    el.modalClose.addEventListener('click', closeTaskModal);
    el.taskCancel.addEventListener('click', closeTaskModal);
    el.taskForm.addEventListener('submit', handleTaskSubmit);
    
    // Modal Overlay click to close
    el.taskModal.addEventListener('click', (e) => {
        if (e.target === el.taskModal) closeTaskModal();
    });

    // Filter controls
    el.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value.toLowerCase().trim();
        renderTasks();
    });
    el.sortSelect.addEventListener('change', (e) => {
        state.sortBy = e.target.value;
        renderTasks();
    });

    // Task actions delegation inside the container
    el.tasksContainer.addEventListener('click', handleTaskActionClick);
}

// --- List Dropdown Injections ---
function populateListDropdowns() {
    el.taskListSelect.innerHTML = '';
    state.lists.forEach(list => {
        const option = document.createElement('option');
        option.value = list.id;
        option.textContent = list.name;
        el.taskListSelect.appendChild(option);
    });
}

// --- Custom Lists Rendering ---
function renderCustomLists() {
    el.customListsContainer.innerHTML = '';
    
    // Render custom lists (skip the default system lists which are handled by primary navigation buttons)
    const customLists = state.lists.filter(list => list.id !== 'general' && list.id !== 'personal' && list.id !== 'work');
    
    // We also support active states on default lists in the custom list container if selected
    state.lists.forEach(list => {
        const isDefault = ['general', 'personal', 'work'].includes(list.id);
        const count = state.tasks.filter(t => t.listId === list.id && !t.completed).length;
        
        const li = document.createElement('li');
        li.className = `nav-item custom-list-item ${state.activeFilter === list.id ? 'active' : ''}`;
        li.setAttribute('data-list-id', list.id);
        
        let iconName = 'list';
        if (list.id === 'general') iconName = 'layers';
        else if (list.id === 'personal') iconName = 'user';
        else if (list.id === 'work') iconName = 'briefcase';
        
        li.innerHTML = `
            <i data-lucide="${iconName}" class="nav-icon"></i>
            <span>${list.name}</span>
            <span class="badge">${count}</span>
            ${!isDefault ? `
                <button class="delete-list-btn icon-btn-inline" data-list-id="${list.id}" aria-label="Delete list">
                    <i data-lucide="trash-2"></i>
                </button>
            ` : ''}
        `;
        
        // Navigation click
        li.addEventListener('click', (e) => {
            if (e.target.closest('.delete-list-btn')) {
                handleDeleteList(list.id, e);
                return;
            }
            
            el.navItems.forEach(n => n.classList.remove('active'));
            document.querySelectorAll('.custom-list-item').forEach(n => n.classList.remove('active'));
            li.classList.add('active');
            
            state.activeFilter = list.id;
            el.sidebar.classList.remove('open');
            renderTasks();
        });
        
        el.customListsContainer.appendChild(li);
    });
    
    lucide.createIcons();
}

// --- List Form Handlers ---
function handleAddList(e) {
    e.preventDefault();
    const name = el.newListInput.value.trim();
    if (!name) return;
    
    // Duplicate check
    const exists = state.lists.some(l => l.name.toLowerCase() === name.toLowerCase());
    if (exists) {
        alert('A list with this name already exists.');
        return;
    }
    
    const id = 'list-' + Date.now();
    state.lists.push({ id, name, icon: 'list' });
    
    saveState();
    populateListDropdowns();
    renderCustomLists();
    el.newListInput.value = '';
    
    // Select the new list instantly
    state.activeFilter = id;
    renderTasks();
    
    // Align active classes
    el.navItems.forEach(n => n.classList.remove('active'));
    setTimeout(() => {
        const item = document.querySelector(`[data-list-id="${id}"]`);
        if (item) item.classList.add('active');
    }, 50);
}

function handleDeleteList(listId, e) {
    e.stopPropagation();
    
    if (confirm('Are you sure you want to delete this list? Tasks within this list will be re-assigned to "General".')) {
        // Remove list
        state.lists = state.lists.filter(l => l.id !== listId);
        
        // Re-assign tasks
        state.tasks = state.tasks.map(t => {
            if (t.listId === listId) {
                return { ...t, listId: 'general' };
            }
            return t;
        });
        
        // If the active filter was the deleted list, reset to 'all'
        if (state.activeFilter === listId) {
            state.activeFilter = 'all';
            el.navItems[0].classList.add('active');
        }
        
        saveState();
        populateListDropdowns();
        renderCustomLists();
        renderTasks();
        updateStats();
    }
}

// --- Task Rendering Pipeline ---
function renderTasks() {
    el.tasksContainer.innerHTML = '';
    
    // Update headers based on view
    updateHeaderLabels();
    
    // 1. Filtering
    let filteredTasks = state.tasks;
    
    // Filter by list/view selection
    if (state.activeFilter === 'today') {
        const todayStr = getOffsetDateString(0);
        filteredTasks = state.tasks.filter(t => t.dueDate === todayStr && !t.completed);
    } else if (state.activeFilter === 'upcoming') {
        const todayStr = getOffsetDateString(0);
        filteredTasks = state.tasks.filter(t => t.dueDate > todayStr && !t.completed);
    } else if (state.activeFilter === 'completed') {
        filteredTasks = state.tasks.filter(t => t.completed);
    } else if (state.activeFilter === 'overdue') {
        filteredTasks = state.tasks.filter(t => isTaskOverdue(t));
    } else if (state.activeFilter !== 'all') {
        // It's a custom list filter
        filteredTasks = state.tasks.filter(t => t.listId === state.activeFilter);
    }
    
    // Filter by search text query
    if (state.searchQuery) {
        filteredTasks = filteredTasks.filter(t => 
            t.title.toLowerCase().includes(state.searchQuery) || 
            (t.description && t.description.toLowerCase().includes(state.searchQuery))
        );
    }
    
    // 2. Sorting
    const priorityWeight = { high: 3, medium: 2, low: 1 };
    
    filteredTasks.sort((a, b) => {
        if (state.sortBy === 'dueDate') {
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            
            const dateA = a.dueDate + (a.dueTime || '23:59');
            const dateB = b.dueDate + (b.dueTime || '23:59');
            return dateA.localeCompare(dateB);
        } else if (state.sortBy === 'priority') {
            return priorityWeight[b.priority] - priorityWeight[a.priority];
        } else if (state.sortBy === 'title') {
            return a.title.localeCompare(b.title);
        } else if (state.sortBy === 'createdAt') {
            return b.createdAt - a.createdAt;
        }
        return 0;
    });
    
    // 3. Render
    if (filteredTasks.length === 0) {
        el.emptyState.classList.remove('hidden');
    } else {
        el.emptyState.classList.add('hidden');
        
        filteredTasks.forEach(task => {
            const listObj = state.lists.find(l => l.id === task.listId) || { name: 'General' };
            const isOverdue = isTaskOverdue(task);
            
            // Build date visual indicators
            let dateText = '';
            let dateClass = '';
            
            if (task.dueDate) {
                const todayStr = getOffsetDateString(0);
                const tomorrowStr = getOffsetDateString(1);
                const yesterdayStr = getOffsetDateString(-1);
                
                let timeStr = task.dueTime ? ` at ${formatTime(task.dueTime)}` : '';
                
                if (task.dueDate === todayStr) {
                    dateText = `Today${timeStr}`;
                    dateClass = task.completed ? '' : 'due-today';
                } else if (task.dueDate === tomorrowStr) {
                    dateText = `Tomorrow${timeStr}`;
                } else if (task.dueDate === yesterdayStr) {
                    dateText = `Yesterday${timeStr}`;
                    dateClass = task.completed ? '' : 'due-overdue';
                } else {
                    dateText = `${formatDisplayDate(task.dueDate)}${timeStr}`;
                }
                
                if (isOverdue) {
                    dateText = `Overdue: ${dateText}`;
                    dateClass = 'due-overdue';
                }
            }
            
            const card = document.createElement('div');
            card.className = `task-card ${task.completed ? 'completed' : ''}`;
            card.setAttribute('data-id', task.id);
            
            card.innerHTML = `
                <label class="checkbox-container">
                    <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''}>
                    <span class="checkmark">
                        <i data-lucide="check"></i>
                    </span>
                </label>
                
                <div class="task-content">
                    <div class="task-title-row">
                        <span class="task-title">${escapeHTML(task.title)}</span>
                    </div>
                    ${task.description ? `<p class="task-desc">${escapeHTML(task.description)}</p>` : ''}
                    
                    <div class="task-meta-row">
                        ${dateText ? `
                            <span class="meta-item ${dateClass}">
                                <i data-lucide="calendar" class="meta-icon"></i>
                                <span>${dateText}</span>
                            </span>
                        ` : ''}
                        
                        <span class="prio-badge prio-${task.priority}">
                            ${task.priority}
                        </span>
                        
                        <span class="list-tag">
                            ${escapeHTML(listObj.name)}
                        </span>
                    </div>
                </div>
                
                <div class="task-actions">
                    <button class="task-action-btn edit" title="Edit task">
                        <i data-lucide="edit-3"></i>
                    </button>
                    <button class="task-action-btn delete" title="Delete task">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            `;
            
            el.tasksContainer.appendChild(card);
        });
    }
    
    lucide.createIcons();
}

// --- Date Checking Utilities ---
function isTaskOverdue(task) {
    if (task.completed || !task.dueDate) return false;
    
    const now = new Date();
    const taskDue = new Date(task.dueDate + 'T' + (task.dueTime || '23:59') + ':00');
    return taskDue < now;
}

function formatDisplayDate(dateStr) {
    const [year, month, day] = dateStr.split('-');
    const dateObj = new Date(year, month - 1, day);
    return dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(timeStr) {
    const [hour, min] = timeStr.split(':');
    const h = parseInt(hour, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const displayHour = h % 12 || 12;
    return `${displayHour}:${min} ${ampm}`;
}

function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
}

// --- UI Title Settings ---
function updateHeaderLabels() {
    let title = 'All Tasks';
    let desc = 'Manage your workspace priorities';
    
    if (state.activeFilter === 'today') {
        title = 'Today\'s Agenda';
        desc = 'Important duties for today';
    } else if (state.activeFilter === 'upcoming') {
        title = 'Upcoming Schedule';
        desc = 'Tasks scheduled for future days';
    } else if (state.activeFilter === 'completed') {
        title = 'Archived Milestones';
        desc = 'List of your finished items';
    } else if (state.activeFilter === 'overdue') {
        title = 'Overdue Action Items';
        desc = 'Attention needed: past due dates';
    } else {
        const found = state.lists.find(l => l.id === state.activeFilter);
        if (found) {
            title = found.name;
            desc = `Viewing tasks from "${found.name}" category`;
        }
    }
    
    el.currentListTitle.textContent = title;
    el.currentListDesc.textContent = desc;
}

// --- Statistics Calculation ---
function updateStats() {
    const total = state.tasks.length;
    const completed = state.tasks.filter(t => t.completed).length;
    const active = total - completed;
    
    // Sidebar active badges update
    el.badgeAll.textContent = state.tasks.length;
    el.badgeToday.textContent = state.tasks.filter(t => t.dueDate === getOffsetDateString(0) && !t.completed).length;
    el.badgeUpcoming.textContent = state.tasks.filter(t => t.dueDate > getOffsetDateString(0) && !t.completed).length;
    el.badgeCompleted.textContent = completed;
    
    const overdueCount = state.tasks.filter(t => isTaskOverdue(t)).length;
    el.badgeOverdue.textContent = overdueCount;
    if (overdueCount > 0) {
        el.badgeOverdue.classList.remove('hidden');
    } else {
        el.badgeOverdue.classList.add('hidden');
    }

    // Circular Progress math
    let pct = 0;
    if (total > 0) {
        pct = Math.round((completed / total) * 100);
    }
    
    el.completionPercentage.textContent = `${pct}%`;
    
    // Circumference of r=50 circle: 314.159
    const circumference = 314.159;
    const strokeDashoffset = circumference - (pct / 100) * circumference;
    el.progressRingBar.style.strokeDashoffset = strokeDashoffset;
    
    // Stats Summary Text
    if (total === 0) {
        el.statsSummary.textContent = 'Create your first task to start tracking.';
    } else if (pct === 100) {
        el.statsSummary.textContent = 'Fantastic! All tasks completed today.';
    } else {
        el.statsSummary.textContent = `Completed ${completed} of ${total} tasks. Keep up the great momentum!`;
    }
    
    // Re-render custom lists badges
    renderCustomLists();
}

// --- Task Modal Handlers ---
function openTaskModal(task = null) {
    if (task) {
        el.modalTitle.textContent = 'Edit Task';
        el.taskId.value = task.id;
        el.taskTitleInput.value = task.title;
        el.taskDescInput.value = task.description || '';
        el.taskDateInput.value = task.dueDate || '';
        el.taskTimeInput.value = task.dueTime || '';
        el.taskListSelect.value = task.listId;
        
        // Select radio button
        document.getElementById(`prio-${task.priority}`).checked = true;
    } else {
        el.modalTitle.textContent = 'Create Task';
        el.taskForm.reset();
        el.taskId.value = '';
        
        // Set list dropdown to currently active list if it matches an actual list
        const isValidList = state.lists.some(l => l.id === state.activeFilter);
        el.taskListSelect.value = isValidList ? state.activeFilter : 'general';
        document.getElementById('prio-low').checked = true;
    }
    
    el.taskModal.classList.remove('hidden');
    setTimeout(() => el.taskTitleInput.focus(), 150);
}

function closeTaskModal() {
    el.taskModal.classList.add('hidden');
}

function handleTaskSubmit(e) {
    e.preventDefault();
    
    const id = el.taskId.value;
    const title = el.taskTitleInput.value.trim();
    const description = el.taskDescInput.value.trim();
    const dueDate = el.taskDateInput.value;
    const dueTime = el.taskTimeInput.value;
    const listId = el.taskListSelect.value;
    const priority = document.querySelector('input[name="priority"]:checked').value;
    
    if (!title) return;
    
    if (id) {
        // Edit flow
        state.tasks = state.tasks.map(t => {
            if (t.id === id) {
                return {
                    ...t,
                    title,
                    description,
                    dueDate,
                    dueTime,
                    listId,
                    priority
                };
            }
            return t;
        });
    } else {
        // Create flow
        const newTask = {
            id: 'task-' + Date.now(),
            title,
            description,
            dueDate,
            dueTime,
            listId,
            priority,
            completed: false,
            createdAt: Date.now()
        };
        state.tasks.push(newTask);
    }
    
    saveState();
    closeTaskModal();
    renderTasks();
    updateStats();
}

// --- Task Cards Delegation Handlers ---
function handleTaskActionClick(e) {
    const card = e.target.closest('.task-card');
    if (!card) return;
    
    const id = card.getAttribute('data-id');
    
    // Checkbox completed toggle
    if (e.target.closest('.task-checkbox')) {
        toggleTaskComplete(id);
        return;
    }
    
    // Edit task button
    if (e.target.closest('.task-action-btn.edit')) {
        const task = state.tasks.find(t => t.id === id);
        if (task) openTaskModal(task);
        return;
    }
    
    // Delete task button
    if (e.target.closest('.task-action-btn.delete')) {
        deleteTask(id);
        return;
    }
}

function toggleTaskComplete(id) {
    state.tasks = state.tasks.map(t => {
        if (t.id === id) {
            return { ...t, completed: !t.completed };
        }
        return t;
    });
    
    saveState();
    
    // Animate check toggle state visually first, then re-render after a short delay
    const card = document.querySelector(`.task-card[data-id="${id}"]`);
    if (card) {
        card.classList.toggle('completed');
    }
    
    setTimeout(() => {
        renderTasks();
        updateStats();
    }, 150);
}

function deleteTask(id) {
    // Add slide out animation before removing
    const card = document.querySelector(`.task-card[data-id="${id}"]`);
    if (card) {
        card.style.transform = 'translateX(50px)';
        card.style.opacity = '0';
        
        setTimeout(() => {
            state.tasks = state.tasks.filter(t => t.id !== id);
            saveState();
            renderTasks();
            updateStats();
        }, 250);
    } else {
        state.tasks = state.tasks.filter(t => t.id !== id);
        saveState();
        renderTasks();
        updateStats();
    }
}
