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

    async getProjects(search = '') {
        if (search) {
            const params = new URLSearchParams({ q: search });
            return this.request(`/projects/search?${params.toString()}`);
        }
        return this.request('/projects');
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

    async getTasks(search = '', projectId = null) {
        const params = new URLSearchParams();
        if (search) {
            params.append('q', search);
        }
        if (projectId) {
            params.append('project_id', projectId);
        }
        
        const queryString = params.toString();
        const url = queryString ? `/tasks/search?${queryString}` : '/tasks';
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

    showTab(tabId) {
        document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
        
        document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
        document.getElementById(`${tabId}-tab`).classList.add('active');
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
            const projects = await this.api.getProjects();
            this.renderProjects(projects);
        } catch (error) {
            console.error('Error loading projects:', error);
            this.showError(document.getElementById('auth-error'), this.getErrorMessage(error));
        }
    }

    renderProjects(projects) {
        const container = document.getElementById('projects-list');
        const template = document.getElementById('project-card-template');
        
        container.innerHTML = '';
        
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
            
            container.appendChild(clone);
        });
    }

    async handleProjectSearch(search) {
        try {
            const projects = await this.api.getProjects(search);
            this.renderProjects(projects);
        } catch (error) {
            console.error('Error searching projects:', error);
        }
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
            const tasks = await this.api.getTasks();
            this.renderTasks(tasks);
        } catch (error) {
            console.error('Error loading tasks:', error);
        }
    }

    renderTasks(tasks) {
        const container = document.getElementById('tasks-list');
        const template = document.getElementById('task-card-template');
        
        container.innerHTML = '';
        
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
            
            container.appendChild(clone);
        });
    }

    async handleTaskSearch(search) {
        try {
            const tasks = await this.api.getTasks(search);
            this.renderTasks(tasks);
        } catch (error) {
            console.error('Error searching tasks:', error);
        }
    }

    async showCreateTaskModal() {
        try {
            const projects = await this.api.getProjects();
            const modalBody = this.showModal('create-task-form-template');
            
            const projectSelect = document.getElementById('task-project');
            projects.forEach(project => {
                const option = document.createElement('option');
                option.value = project.id;
                option.textContent = project.name;
                projectSelect.appendChild(option);
            });
            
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
            const projects = await this.api.getProjects();
            const modalBody = this.showModal('edit-task-form-template');
            
            document.getElementById('edit-task-title').value = task.title;
            document.getElementById('edit-task-description').value = task.description || '';
            
            const projectSelect = document.getElementById('edit-task-project');
            projects.forEach(project => {
                const option = document.createElement('option');
                option.value = project.id;
                option.textContent = project.name;
                if (project.id === task.project_id) {
                    option.selected = true;
                }
                projectSelect.appendChild(option);
            });
            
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
