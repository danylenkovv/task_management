class ApiClient {
    constructor(baseUrl) {
        this.baseUrl = baseUrl;
        this.authToken = localStorage.getItem('auth_token') || null;
        this.csrfToken = null;
    }

    async getCsrfToken() {
        if (!this.csrfToken) {
            try {
                await fetch(`${this.baseUrl.replace('/api', '')}/sanctum/csrf-cookie`, {
                    method: 'GET',
                    credentials: 'include',
                });
                const response = await fetch(`${this.baseUrl}/csrf`, {
                    method: 'GET',
                    credentials: 'include',
                });
                const data = await response.json();
                this.csrfToken = data.csrf_token;
            } catch (error) {
                console.error('Failed to get CSRF token:', error);
            }
        }
        return this.csrfToken;
    }

    async request(url, options = {}) {
        const headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            ...options.headers,
        };

        if (this.authToken) {
            headers['Authorization'] = `Bearer ${this.authToken}`;
        }

        if (options.method && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(options.method.toUpperCase())) {
            const token = await this.getCsrfToken();
            if (token) {
                headers['X-CSRF-TOKEN'] = token;
            }
        }

        try {
            const response = await fetch(`${this.baseUrl}${url}`, {
                ...options,
                headers,
                credentials: 'include',
            });

            const data = await response.json();

            if (!response.ok) {
                const error = new Error(data.message || 'Request failed');
                error.errors = data.errors;
                error.status = response.status;
                throw error;
            }

            return data;
        } catch (error) {
            if (error instanceof Error && error.status) {
                throw error;
            }
            throw new Error('Network error. Please check your connection.');
        }
    }

    setAuthToken(token) {
        this.authToken = token;
        if (token) {
            localStorage.setItem('auth_token', token);
        } else {
            localStorage.removeItem('auth_token');
        }
    }

    async register(name, email, password, passwordConfirmation) {
        return this.request('/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, password, password_confirmation: passwordConfirmation }),
        });
    }

    async login(email, password) {
        return this.request('/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
    }

    async logout() {
        return this.request('/logout', {
            method: 'POST',
        });
    }

    async getUser() {
        return this.request('/user');
    }

    async getProjects(search = '', page = 1, perPage = 10) {
        const params = new URLSearchParams({ page, per_page: perPage });
        if (search) {
            params.append('q', search);
            return this.request(`/projects/search?${params.toString()}`);
        }
        return this.request(`/projects?${params.toString()}`);
    }

    async createProject(name, description) {
        return this.request('/projects', {
            method: 'POST',
            body: JSON.stringify({ name, description }),
        });
    }

    async updateProject(id, name, description) {
        return this.request(`/projects/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ name, description }),
        });
    }

    async deleteProject(id) {
        return this.request(`/projects/${id}`, {
            method: 'DELETE',
        });
    }

    async getTasks(search = '', projectId = null, page = 1, perPage = 10) {
        const params = new URLSearchParams({ page, per_page: perPage });
        if (search) {
            params.append('q', search);
        }
        if (projectId) {
            params.append('project_id', projectId);
        }
        
        const queryString = params.toString();
        const url = queryString ? `/tasks/search?${queryString}` : `/tasks?${queryString}`;
        return this.request(url);
    }

    async createTask(title, description, status, priority, projectId) {
        return this.request('/tasks', {
            method: 'POST',
            body: JSON.stringify({ title, description, status, priority, project_id: projectId }),
        });
    }

    async updateTask(id, title, description, status, priority, projectId) {
        return this.request(`/tasks/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ title, description, status, priority, project_id: projectId }),
        });
    }

    async deleteTask(id) {
        return this.request(`/tasks/${id}`, {
            method: 'DELETE',
        });
    }

    async getTask(id) {
        return this.request(`/tasks/${id}`);
    }

    async getUsers() {
        return this.request('/users');
    }

    async assignUserToTask(taskId, userId) {
        return this.request(`/tasks/${taskId}/assign`, {
            method: 'POST',
            body: JSON.stringify({ user_id: userId }),
        });
    }

    async unassignUserFromTask(taskId, userId) {
        return this.request(`/tasks/${taskId}/unassign/${userId}`, {
            method: 'DELETE',
        });
    }
}

class TaskManagerApp {
    constructor() {
        this.api = new ApiClient('http://localhost:8000/api');
        this.currentUser = null;
        this.currentEditingProjectId = null;
        this.currentEditingTaskId = null;
        this.currentTaskDetailsId = null;
        this.projectsPage = 1;
        this.tasksPage = 1;
        this.projectsPerPage = 10;
        this.tasksPerPage = 10;
        this.projectsSearch = '';
        this.tasksSearch = '';
        this.allProjects = [];
        this.allProjectsPage = 1;
        this.allProjectsLoading = false;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkAuth();
    }

    setupEventListeners() {
        // Auth forms
        document.getElementById('show-register').addEventListener('click', (e) => {
            e.preventDefault();
            this.showRegisterForm();
        });

        document.getElementById('show-login').addEventListener('click', (e) => {
            e.preventDefault();
            this.showLoginForm();
        });

        document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLogin();
        });

        document.getElementById('register-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleRegister();
        });

        document.getElementById('logout-btn').addEventListener('click', () => {
            this.handleLogout();
        });

        // Tabs
        document.querySelectorAll('.tab').forEach(tab => {
            tab.addEventListener('click', () => {
                this.showTab(tab.dataset.tab);
            });
        });

        // Modal
        document.querySelector('.close').addEventListener('click', () => {
            this.closeModal();
        });

        window.addEventListener('click', (e) => {
            if (e.target.id === 'modal') {
                this.closeModal();
            }
        });

        // Search
        document.getElementById('project-search').addEventListener('input', (e) => {
            this.handleProjectSearch(e.target.value);
        });

        document.getElementById('task-search').addEventListener('input', (e) => {
            this.handleTaskSearch(e.target.value);
        });

        // Create buttons
        document.getElementById('create-project-btn').addEventListener('click', () => {
            this.showCreateProjectModal();
        });

        document.getElementById('create-task-btn').addEventListener('click', () => {
            this.showCreateTaskModal();
        });

        document.getElementById('home-link').addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelector('[data-tab="projects"]').click();
        });
    }

    showError(element, message) {
        element.textContent = message;
        element.classList.add('show');
        setTimeout(() => {
            element.classList.remove('show');
        }, 5000);
    }

    showPage(pageId) {
        document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
        document.getElementById(pageId).classList.add('active');
    }

    async showTab(tabId) {
        document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
        
        document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
        document.getElementById(`${tabId}-tab`).classList.add('active');
        
        if (tabId === 'projects') {
            await this.loadProjects();
        } else if (tabId === 'tasks') {
            await this.loadTasks();
        }
    }

    showModal(templateId, data = {}) {
        const template = document.getElementById(templateId);
        if (!template) {
            console.error(`Template ${templateId} not found`);
            return;
        }

        const clone = template.content.cloneNode(true);
        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = '';
        modalBody.appendChild(clone);
        document.getElementById('modal').classList.add('active');

        // Setup event listeners for cancel buttons
        modalBody.querySelectorAll('.cancel-btn').forEach(btn => {
            btn.addEventListener('click', () => this.closeModal());
        });

        return modalBody;
    }

    closeModal() {
        document.getElementById('modal').classList.remove('active');
        this.currentEditingProjectId = null;
        this.currentEditingTaskId = null;
        this.currentTaskDetailsId = null;
    }

    showLoginForm() {
        document.getElementById('login-form').style.display = 'block';
        document.getElementById('register-form').style.display = 'none';
    }

    showRegisterForm() {
        document.getElementById('login-form').style.display = 'none';
        document.getElementById('register-form').style.display = 'block';
    }

    async handleLogin() {
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        const errorEl = document.getElementById('auth-error');

        try {
            const response = await this.api.login(email, password);
            this.api.setAuthToken(response.token);
            this.currentUser = response.user;
            this.showPage('main-page');
            await this.loadProjects();
            await this.loadTasks();
        } catch (error) {
            this.showError(errorEl, this.getErrorMessage(error));
        }
    }

    async handleRegister() {
        const name = document.getElementById('register-name').value;
        const email = document.getElementById('register-email').value;
        const password = document.getElementById('register-password').value;
        const passwordConfirm = document.getElementById('register-password-confirm').value;
        const errorEl = document.getElementById('auth-error');

        if (password !== passwordConfirm) {
            this.showError(errorEl, 'Passwords do not match');
            return;
        }

        try {
            const response = await this.api.register(name, email, password, passwordConfirm);
            this.api.setAuthToken(response.token);
            this.currentUser = response.user;
            document.getElementById('user-name').textContent = response.user.name;
            this.showPage('main-page');
            await this.loadProjects();
            await this.loadTasks();
        } catch (error) {
            this.showError(errorEl, this.getErrorMessage(error));
        }
    }

    async handleLogout() {
        try {
            await this.api.logout();
        } catch (error) {
            console.error('Logout error:', error);
        }
        this.api.setAuthToken(null);
        this.currentUser = null;
        this.showPage('login-page');
    }

    getErrorMessage(error) {
        if (error.errors) {
            const firstError = Object.values(error.errors)[0];
            return Array.isArray(firstError) ? firstError[0] : firstError;
        }
        return error.message || 'An error occurred. Please try again.';
    }

    async checkAuth() {
        if (this.api.authToken) {
            try {
                const user = await this.api.getUser();
                this.currentUser = user;
                document.getElementById('user-name').textContent = user.name;
                this.showPage('main-page');
                await this.loadProjects();
                await this.loadTasks();
            } catch (error) {
                this.api.setAuthToken(null);
                this.showPage('login-page');
            }
        } else {
            this.showPage('login-page');
        }
    }

    async loadProjects() {
        try {
            const response = await this.api.getProjects(this.projectsSearch, this.projectsPage, this.projectsPerPage);
            const projects = Array.isArray(response) ? response : (Array.isArray(response.data) ? response.data : []);
            this.renderProjects(projects);
            this.renderProjectsPagination(response);
        } catch (error) {
            console.error('Error loading projects:', error);
            this.showError(document.getElementById('auth-error'), this.getErrorMessage(error));
        }
    }

    renderProjects(projects) {
        const container = document.getElementById('projects-list');
        const template = document.getElementById('project-card-template');
        
        if (!Array.isArray(projects)) {
            console.error('Projects is not an array:', projects);
            projects = [];
        }
        
        const listContainer = container.querySelector('.list-items') || container;
        if (listContainer !== container) {
            listContainer.innerHTML = '';
        } else {
            container.innerHTML = '';
        }
        
        if (projects.length === 0) {
            const emptyMessage = document.createElement('div');
            emptyMessage.className = 'empty-message';
            emptyMessage.textContent = this.projectsSearch ? 'No projects found matching your search' : 'No projects found';
            listContainer.appendChild(emptyMessage);
            return;
        }
        
        projects.forEach(project => {
            const clone = template.content.cloneNode(true);
            const card = clone.querySelector('.card');
            
            clone.querySelector('.card-title').textContent = project.name;
            clone.querySelector('.card-description').textContent = project.description || 'No description';
            clone.querySelector('.tasks-count').textContent = `Tasks: ${project.tasks_count || 0}`;
            clone.querySelector('.created-date').textContent = `Created: ${new Date(project.created_at).toLocaleDateString()}`;
            
            clone.querySelector('.edit-project-btn').addEventListener('click', () => {
                this.showEditProjectModal(project);
            });
            
            clone.querySelector('.delete-project-btn').addEventListener('click', () => {
                this.deleteProject(project.id);
            });
            
            listContainer.appendChild(clone);
        });
    }

    renderProjectsPagination(pagination) {
        const container = document.getElementById('projects-list');
        let paginationContainer = container.querySelector('.pagination');
        
        if (!paginationContainer) {
            paginationContainer = document.createElement('div');
            paginationContainer.className = 'pagination';
            container.appendChild(paginationContainer);
        }
        
        if (!pagination || !pagination.last_page || pagination.last_page <= 1) {
            paginationContainer.innerHTML = '';
            this.setupProjectsInfiniteScroll(pagination);
            return;
        }
        
        paginationContainer.innerHTML = '';
        
        const prevBtn = document.createElement('button');
        prevBtn.className = 'btn btn-secondary';
        prevBtn.textContent = 'Previous';
        prevBtn.disabled = pagination.current_page === 1;
        prevBtn.addEventListener('click', () => {
            if (this.projectsPage > 1) {
                this.projectsPage--;
                this.loadProjects();
            }
        });
        paginationContainer.appendChild(prevBtn);
        
        const pageInfo = document.createElement('span');
        pageInfo.className = 'page-info';
        pageInfo.textContent = `Page ${pagination.current_page} of ${pagination.last_page}`;
        paginationContainer.appendChild(pageInfo);
        
        const nextBtn = document.createElement('button');
        nextBtn.className = 'btn btn-secondary';
        nextBtn.textContent = 'Next';
        nextBtn.disabled = pagination.current_page === pagination.last_page;
        nextBtn.addEventListener('click', () => {
            if (this.projectsPage < pagination.last_page) {
                this.projectsPage++;
                this.loadProjects();
            }
        });
        paginationContainer.appendChild(nextBtn);
        
        this.setupProjectsInfiniteScroll(pagination);
    }

    setupProjectsInfiniteScroll(pagination) {
        const container = document.getElementById('projects-list');
        if (!pagination || !pagination.last_page || pagination.last_page <= 1) {
            return;
        }
        
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting && this.projectsPage < pagination.last_page) {
                    this.projectsPage++;
                    this.loadMoreProjects();
                }
            });
        }, { threshold: 0.1 });
        
        const sentinel = document.createElement('div');
        sentinel.className = 'scroll-sentinel';
        sentinel.style.height = '20px';
        container.appendChild(sentinel);
        observer.observe(sentinel);
    }

    async loadMoreProjects() {
        try {
            const response = await this.api.getProjects(this.projectsSearch, this.projectsPage, this.projectsPerPage);
            const projects = Array.isArray(response) ? response : (Array.isArray(response.data) ? response.data : []);
            this.appendProjects(projects);
        } catch (error) {
            console.error('Error loading more projects:', error);
        }
    }

    appendProjects(projects) {
        if (!Array.isArray(projects)) {
            return;
        }
        
        const container = document.getElementById('projects-list');
        const template = document.getElementById('project-card-template');
        const listContainer = container.querySelector('.list-items') || container;
        
        projects.forEach(project => {
            const clone = template.content.cloneNode(true);
            const card = clone.querySelector('.card');
            
            clone.querySelector('.card-title').textContent = project.name;
            clone.querySelector('.card-description').textContent = project.description || 'No description';
            clone.querySelector('.tasks-count').textContent = `Tasks: ${project.tasks_count || 0}`;
            clone.querySelector('.created-date').textContent = `Created: ${new Date(project.created_at).toLocaleDateString()}`;
            
            clone.querySelector('.edit-project-btn').addEventListener('click', () => {
                this.showEditProjectModal(project);
            });
            
            clone.querySelector('.delete-project-btn').addEventListener('click', () => {
                this.deleteProject(project.id);
            });
            
            const sentinel = listContainer.querySelector('.scroll-sentinel');
            if (sentinel) {
                listContainer.insertBefore(clone, sentinel);
            } else {
                listContainer.appendChild(clone);
            }
        });
    }

    async handleProjectSearch(search) {
        this.projectsSearch = search;
        this.projectsPage = 1;
        await this.loadProjects();
    }

    showCreateProjectModal() {
        const modalBody = this.showModal('create-project-form-template');
        
        modalBody.querySelector('#create-project-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('project-name').value;
            const description = document.getElementById('project-description').value;
            try {
                await this.api.createProject(name, description);
                this.closeModal();
                this.projectsPage = 1;
                await this.loadProjects();
            } catch (error) {
                alert(this.getErrorMessage(error));
            }
        });
    }

    showEditProjectModal(project) {
        this.currentEditingProjectId = project.id;
        const modalBody = this.showModal('edit-project-form-template');
        
        document.getElementById('edit-project-name').value = project.name;
        document.getElementById('edit-project-description').value = project.description || '';
        
        modalBody.querySelector('#edit-project-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('edit-project-name').value;
            const description = document.getElementById('edit-project-description').value;
            try {
                await this.api.updateProject(project.id, name, description);
                this.closeModal();
                await this.loadProjects();
            } catch (error) {
                alert(this.getErrorMessage(error));
            }
        });
    }

    async deleteProject(id) {
        if (confirm('Are you sure you want to delete this project?')) {
            try {
                await this.api.deleteProject(id);
                await this.loadProjects();
            } catch (error) {
                alert(this.getErrorMessage(error));
            }
        }
    }

    async loadTasks() {
        try {
            const response = await this.api.getTasks(this.tasksSearch, null, this.tasksPage, this.tasksPerPage);
            const tasks = Array.isArray(response) ? response : (Array.isArray(response.data) ? response.data : []);
            this.renderTasks(tasks);
            this.renderTasksPagination(response);
        } catch (error) {
            console.error('Error loading tasks:', error);
        }
    }

    renderTasks(tasks) {
        const container = document.getElementById('tasks-list');
        const template = document.getElementById('task-card-template');
        
        if (!Array.isArray(tasks)) {
            console.error('Tasks is not an array:', tasks);
            tasks = [];
        }
        
        const listContainer = container.querySelector('.list-items') || container;
        if (listContainer !== container) {
            listContainer.innerHTML = '';
        } else {
            container.innerHTML = '';
        }
        
        if (tasks.length === 0) {
            const emptyMessage = document.createElement('div');
            emptyMessage.className = 'empty-message';
            emptyMessage.textContent = this.tasksSearch ? 'No tasks found matching your search' : 'No tasks found';
            listContainer.appendChild(emptyMessage);
            return;
        }
        
        tasks.forEach(task => {
            const clone = template.content.cloneNode(true);
            const card = clone.querySelector('.card');
            
            clone.querySelector('.card-title').textContent = task.title;
            clone.querySelector('.card-description').textContent = task.description || 'No description';
            
            const statusBadge = clone.querySelector('.status-badge');
            statusBadge.textContent = task.status?.name || task.status || 'N/A';
            statusBadge.className = `badge badge-${task.status?.slug || task.status || ''}`;
            
            const priorityBadge = clone.querySelector('.priority-badge');
            priorityBadge.textContent = task.priority?.name || task.priority || 'N/A';
            priorityBadge.className = `badge badge-${task.priority?.slug || task.priority || ''}`;
            
            clone.querySelector('.project-name').textContent = `Project: ${task.project?.name || 'N/A'}`;
            
            card.addEventListener('click', () => {
                this.showTaskDetails(task.id);
            });
            
            clone.querySelector('.edit-task-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                this.showEditTaskModal(task.id);
            });
            
            clone.querySelector('.delete-task-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteTask(task.id);
            });
            
            listContainer.appendChild(clone);
        });
    }

    renderTasksPagination(pagination) {
        const container = document.getElementById('tasks-list');
        let paginationContainer = container.querySelector('.pagination');
        
        if (!paginationContainer) {
            paginationContainer = document.createElement('div');
            paginationContainer.className = 'pagination';
            container.appendChild(paginationContainer);
        }
        
        if (!pagination || !pagination.last_page || pagination.last_page <= 1) {
            paginationContainer.innerHTML = '';
            this.setupTasksInfiniteScroll(pagination);
            return;
        }
        
        paginationContainer.innerHTML = '';
        
        const prevBtn = document.createElement('button');
        prevBtn.className = 'btn btn-secondary';
        prevBtn.textContent = 'Previous';
        prevBtn.disabled = pagination.current_page === 1;
        prevBtn.addEventListener('click', () => {
            if (this.tasksPage > 1) {
                this.tasksPage--;
                this.loadTasks();
            }
        });
        paginationContainer.appendChild(prevBtn);
        
        const pageInfo = document.createElement('span');
        pageInfo.className = 'page-info';
        pageInfo.textContent = `Page ${pagination.current_page} of ${pagination.last_page}`;
        paginationContainer.appendChild(pageInfo);
        
        const nextBtn = document.createElement('button');
        nextBtn.className = 'btn btn-secondary';
        nextBtn.textContent = 'Next';
        nextBtn.disabled = pagination.current_page === pagination.last_page;
        nextBtn.addEventListener('click', () => {
            if (this.tasksPage < pagination.last_page) {
                this.tasksPage++;
                this.loadTasks();
            }
        });
        paginationContainer.appendChild(nextBtn);
        
        this.setupTasksInfiniteScroll(pagination);
    }

    setupTasksInfiniteScroll(pagination) {
        const container = document.getElementById('tasks-list');
        if (!pagination || !pagination.last_page || pagination.last_page <= 1) {
            return;
        }
        
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting && this.tasksPage < pagination.last_page) {
                    this.tasksPage++;
                    this.loadMoreTasks();
                }
            });
        }, { threshold: 0.1 });
        
        const sentinel = document.createElement('div');
        sentinel.className = 'scroll-sentinel';
        sentinel.style.height = '20px';
        container.appendChild(sentinel);
        observer.observe(sentinel);
    }

    async loadMoreTasks() {
        try {
            const response = await this.api.getTasks(this.tasksSearch, null, this.tasksPage, this.tasksPerPage);
            const tasks = Array.isArray(response) ? response : (Array.isArray(response.data) ? response.data : []);
            this.appendTasks(tasks);
        } catch (error) {
            console.error('Error loading more tasks:', error);
        }
    }

    appendTasks(tasks) {
        if (!Array.isArray(tasks)) {
            return;
        }
        
        const container = document.getElementById('tasks-list');
        const template = document.getElementById('task-card-template');
        const listContainer = container.querySelector('.list-items') || container;
        
        tasks.forEach(task => {
            const clone = template.content.cloneNode(true);
            const card = clone.querySelector('.card');
            
            clone.querySelector('.card-title').textContent = task.title;
            clone.querySelector('.card-description').textContent = task.description || 'No description';
            
            const statusBadge = clone.querySelector('.status-badge');
            statusBadge.textContent = task.status?.name || task.status || 'N/A';
            statusBadge.className = `badge badge-${task.status?.slug || task.status || ''}`;
            
            const priorityBadge = clone.querySelector('.priority-badge');
            priorityBadge.textContent = task.priority?.name || task.priority || 'N/A';
            priorityBadge.className = `badge badge-${task.priority?.slug || task.priority || ''}`;
            
            clone.querySelector('.project-name').textContent = `Project: ${task.project?.name || 'N/A'}`;
            
            card.addEventListener('click', () => {
                this.showTaskDetails(task.id);
            });
            
            clone.querySelector('.edit-task-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                this.showEditTaskModal(task.id);
            });
            
            clone.querySelector('.delete-task-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteTask(task.id);
            });
            
            const sentinel = listContainer.querySelector('.scroll-sentinel');
            if (sentinel) {
                listContainer.insertBefore(clone, sentinel);
            } else {
                listContainer.appendChild(clone);
            }
        });
    }

    async handleTaskSearch(search) {
        this.tasksSearch = search;
        this.tasksPage = 1;
        await this.loadTasks();
    }

    async loadAllProjectsForSelect(projectSelect, selectedId = null) {
        this.allProjects = [];
        this.allProjectsPage = 1;
        this.allProjectsLoading = false;
        
        const loadMore = async () => {
            if (this.allProjectsLoading) return;
            this.allProjectsLoading = true;
            
            try {
                const response = await this.api.getProjects('', this.allProjectsPage, 10);
                const projects = Array.isArray(response) ? response : (Array.isArray(response.data) ? response.data : []);
                
                projects.forEach(project => {
                    if (!this.allProjects.find(p => p.id === project.id)) {
                        this.allProjects.push(project);
                        const option = document.createElement('option');
                        option.value = project.id;
                        option.textContent = project.name;
                        if (selectedId && project.id === selectedId) {
                            option.selected = true;
                        }
                        projectSelect.appendChild(option);
                    }
                });
                
                if (response.last_page && this.allProjectsPage < response.last_page) {
                    this.allProjectsPage++;
                    this.allProjectsLoading = false;
                    await loadMore();
                } else {
                    this.allProjectsLoading = false;
                }
            } catch (error) {
                console.error('Error loading projects for select:', error);
                this.allProjectsLoading = false;
            }
        };
        
        await loadMore();
        
        projectSelect.addEventListener('scroll', async () => {
            if (projectSelect.scrollTop + projectSelect.clientHeight >= projectSelect.scrollHeight - 10) {
                await loadMore();
            }
        });
    }

    async showCreateTaskModal() {
        try {
            const modalBody = this.showModal('create-task-form-template');
            const projectSelect = document.getElementById('task-project');
            projectSelect.innerHTML = '<option value="">Select project</option>';
            await this.loadAllProjectsForSelect(projectSelect);
            
            modalBody.querySelector('#create-task-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const title = document.getElementById('task-title').value;
                const description = document.getElementById('task-description').value;
                const projectId = document.getElementById('task-project').value;
                const status = document.getElementById('task-status').value;
                const priority = document.getElementById('task-priority').value;
                try {
                    await this.api.createTask(title, description, status, priority, projectId);
                    this.closeModal();
                    this.tasksPage = 1;
                    await this.loadTasks();
                } catch (error) {
                    alert(this.getErrorMessage(error));
                }
            });
        } catch (error) {
            alert(this.getErrorMessage(error));
        }
    }

    async showEditTaskModal(taskId) {
        try {
            const task = await this.api.getTask(taskId);
            const modalBody = this.showModal('edit-task-form-template');
            
            document.getElementById('edit-task-title').value = task.title;
            document.getElementById('edit-task-description').value = task.description || '';
            
            const projectSelect = document.getElementById('edit-task-project');
            projectSelect.innerHTML = '';
            await this.loadAllProjectsForSelect(projectSelect, task.project_id);
            
            document.getElementById('edit-task-status').value = task.status?.slug || task.status || 'pending';
            document.getElementById('edit-task-priority').value = task.priority?.slug || task.priority || 'medium';
            
            modalBody.querySelector('#edit-task-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const title = document.getElementById('edit-task-title').value;
                const description = document.getElementById('edit-task-description').value;
                const projectId = document.getElementById('edit-task-project').value;
                const status = document.getElementById('edit-task-status').value;
                const priority = document.getElementById('edit-task-priority').value;
                try {
                    await this.api.updateTask(taskId, title, description, status, priority, projectId);
                    this.closeModal();
                    await this.loadTasks();
                } catch (error) {
                    alert(this.getErrorMessage(error));
                }
            });
        } catch (error) {
            alert(this.getErrorMessage(error));
        }
    }

    async deleteTask(id) {
        if (confirm('Are you sure you want to delete this task?')) {
            try {
                await this.api.deleteTask(id);
                await this.loadTasks();
            } catch (error) {
                alert(this.getErrorMessage(error));
            }
        }
    }

    async showTaskDetails(id) {
        try {
            const task = await this.api.getTask(id);
            const users = await this.api.getUsers().catch(() => []);
            
            this.currentTaskDetailsId = id;
            const modalBody = this.showModal('task-details-template');
            
            modalBody.querySelector('.task-title').textContent = task.title;
            modalBody.querySelector('.task-description').textContent = task.description || 'No description';
            
            const statusBadge = modalBody.querySelector('.status-badge');
            statusBadge.textContent = task.status?.name || task.status || 'N/A';
            statusBadge.className = `badge badge-${task.status?.slug || task.status || ''}`;
            
            const priorityBadge = modalBody.querySelector('.priority-badge');
            priorityBadge.textContent = task.priority?.name || task.priority || 'N/A';
            priorityBadge.className = `badge badge-${task.priority?.slug || task.priority || ''}`;
            
            modalBody.querySelector('.task-project').textContent = task.project?.name || 'N/A';
            
            const assignedUsersList = modalBody.querySelector('.assigned-users-list');
            if (task.assigned_users && task.assigned_users.length > 0) {
                task.assigned_users.forEach(user => {
                    const tag = document.createElement('span');
                    tag.className = 'user-tag';
                    tag.innerHTML = `${user.name} <span class="remove" data-user-id="${user.id}">&times;</span>`;
                    tag.querySelector('.remove').addEventListener('click', () => {
                        this.unassignUser(task.id, user.id);
                    });
                    assignedUsersList.appendChild(tag);
                });
            } else {
                assignedUsersList.textContent = 'No users assigned';
            }
            
            if (users.length > 0) {
                const userSelect = modalBody.querySelector('#assign-user-select');
                users.forEach(user => {
                    const option = document.createElement('option');
                    option.value = user.id;
                    option.textContent = `${user.name} (${user.email})`;
                    userSelect.appendChild(option);
                });
                
                modalBody.querySelector('.user-select').style.display = 'block';
                modalBody.querySelector('.assign-user-btn').addEventListener('click', () => {
                    this.assignUser(task.id);
                });
            }
        } catch (error) {
            alert(this.getErrorMessage(error));
        }
    }

    async assignUser(taskId) {
        const userId = document.getElementById('assign-user-select').value;
        if (!userId) return;
        
        try {
            await this.api.assignUserToTask(taskId, userId);
            await this.showTaskDetails(taskId);
            await this.loadTasks();
        } catch (error) {
            alert(this.getErrorMessage(error));
        }
    }

    async unassignUser(taskId, userId) {
        try {
            await this.api.unassignUserFromTask(taskId, userId);
            await this.showTaskDetails(taskId);
            await this.loadTasks();
        } catch (error) {
            alert(this.getErrorMessage(error));
        }
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new TaskManagerApp();
});
