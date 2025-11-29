# Task Management Application

A modern task management application built with Laravel (backend) and vanilla HTML/CSS/JavaScript (frontend), featuring user authentication, project management, task tracking, and user assignment capabilities.

## Features

- **Authentication**: Secure authentication using Laravel Sanctum with CSRF protection
- **Projects Management**: Create, read, update, and delete projects with search functionality
- **Tasks Management**: Create, read, update, and delete tasks with status and priority tracking
- **User Assignment**: Assign multiple users to tasks
- **Search**: Real-time search for projects and tasks
- **Pagination**: Server-side pagination for projects and tasks lists
- **Infinite Scroll**: Automatic loading of more items when scrolling to the bottom
- **Task Details**: View detailed task information with assigned users
- **Status & Priority Management**: Predefined statuses (Pending, In Progress, Completed) and priorities (Low, Medium, High)

## Technologies

### Backend
- Laravel 12
- MySQL 8.0
- Laravel Sanctum (API authentication)
- Eloquent ORM
- PHP 8.3

### Frontend
- HTML5
- CSS3 (Modern gradient design)
- Vanilla JavaScript (ES6+)
- Nginx (Web server)

### Development Tools
- Docker & Docker Compose
- Laravel Pint (Code style fixer)

## Prerequisites

- Docker and Docker Compose installed
- Git

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd task-management
```

2. Configure environment variables:
```bash
cd backend
cp .env.example .env
```

Edit `.env` file with your database credentials:
```env
DB_CONNECTION=mysql
DB_HOST=db
DB_PORT=3306
DB_DATABASE=task_management
DB_USERNAME=opencart
DB_PASSWORD=12345678
```

3. Build and start Docker containers:
```bash
cd ..
docker compose up -d --build
```

4. Run database migrations:
```bash
docker compose exec backend php artisan migrate
```

5. Seed initial data (statuses and priorities):
```bash
docker compose exec backend php artisan db:seed
```

6. Clear application cache:
```bash
docker compose exec backend php artisan cache:clear
docker compose exec backend php artisan config:clear
docker compose exec backend php artisan route:clear
```

## Usage

### Access the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000/api

### API Endpoints

#### Authentication
- `GET /api/csrf` - Get CSRF token
- `POST /api/register` - Register a new user
  - Body: `{ name, email, password, password_confirmation }`
- `POST /api/login` - Login user
  - Body: `{ email, password }`
- `POST /api/logout` - Logout user (requires authentication)
- `GET /api/user` - Get current user (requires authentication)
- `GET /api/users` - Get all users (requires authentication)

#### Projects
- `GET /api/projects?page={page}&per_page={per_page}&search={search}` - Get all projects (paginated)
- `GET /api/projects/search?q={query}&page={page}&per_page={per_page}` - Search projects (paginated)
- `POST /api/projects` - Create a project (requires authentication)
  - Body: `{ name, description }`
- `GET /api/projects/{id}` - Get a project (requires authentication)
- `PUT /api/projects/{id}` - Update a project (requires authentication)
  - Body: `{ name, description }`
- `DELETE /api/projects/{id}` - Delete a project (requires authentication)
- `GET /api/projects/{id}/tasks` - Get tasks for a project (requires authentication)

#### Tasks
- `GET /api/tasks?page={page}&per_page={per_page}&project_id={project_id}` - Get all tasks (paginated)
- `GET /api/tasks/search?q={query}&project_id={project_id}&page={page}&per_page={per_page}` - Search tasks (paginated)
- `POST /api/tasks` - Create a task (requires authentication)
  - Body: `{ title, description, status, priority, project_id }`
- `GET /api/tasks/{id}` - Get a task (requires authentication)
- `PUT /api/tasks/{id}` - Update a task (requires authentication)
  - Body: `{ title, description, status, priority, project_id }`
- `DELETE /api/tasks/{id}` - Delete a task (requires authentication)
- `POST /api/tasks/{id}/assign` - Assign user to task (requires authentication)
  - Body: `{ user_id }`
- `DELETE /api/tasks/{id}/unassign/{userId}` - Unassign user from task (requires authentication)

### Authentication

All API endpoints (except `/api/csrf`, `/api/register`, and `/api/login`) require authentication. Include the token in the Authorization header:

```
Authorization: Bearer {token}
```

For stateful requests, CSRF token is required in the `X-CSRF-TOKEN` header for POST, PUT, PATCH, and DELETE requests.

### Pagination

All list endpoints support pagination:
- `page` - Page number (default: 1)
- `per_page` - Items per page (default: 10)

Response format:
```json
{
  "current_page": 1,
  "data": [...],
  "first_page_url": "...",
  "last_page": 5,
  "last_page_url": "...",
  "next_page_url": "...",
  "path": "...",
  "per_page": 10,
  "prev_page_url": null,
  "to": 10,
  "total": 50
}
```

## Code Quality

### Laravel Pint

Laravel Pint is an opinionated PHP code style fixer built on top of PHP-CS-Fixer. It automatically fixes code style issues according to PSR-12 standard.

Check code style (without fixing):
```bash
docker compose exec backend ./vendor/bin/pint --test
```

Fix code style automatically:
```bash
docker compose exec backend ./vendor/bin/pint
```

Pint will automatically fix code style issues in your `app`, `routes`, and `database` directories according to PSR-12 standards.

## Docker Commands

### Start containers
```bash
docker compose up -d
```

### Stop containers
```bash
docker compose down
```

### Stop and remove volumes (⚠️ deletes database data)
```bash
docker compose down -v
```

### View logs
```bash
docker compose logs -f
```

### View logs for specific service
```bash
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f db
```

### Execute commands in backend container
```bash
docker compose exec backend php artisan {command}
```

### Execute commands in database container
```bash
docker compose exec db mysql -u opencart -p12345678 task_management
```

### Restart a service
```bash
docker compose restart backend
docker compose restart frontend
```

### Rebuild containers
```bash
docker compose up -d --build
```

## Project Structure

```
task-management/
├── backend/                    # Laravel backend application
│   ├── app/
│   │   ├── Http/
│   │   │   ├── Controllers/    # API controllers
│   │   │   └── Requests/       # Form request validators
│   │   └── Models/             # Eloquent models
│   ├── config/                  # Configuration files
│   ├── database/
│   │   ├── migrations/         # Database migrations
│   │   └── seeders/            # Database seeders
│   ├── routes/
│   │   └── api.php             # API routes
│   ├── storage/                # Storage directory
│   ├── Dockerfile              # Backend Dockerfile
│   └── composer.json           # PHP dependencies
├── frontend/                    # Frontend application
│   ├── index.html              # Main HTML file
│   ├── app.js                  # JavaScript application
│   ├── styles.css              # CSS styles
│   └── Dockerfile              # Frontend Dockerfile
├── docker-compose.yml          # Docker Compose configuration
└── README.md                   # This file
```

## Database Schema

### Users
- `id` - Primary key
- `name` - User name
- `email` - User email (unique)
- `password` - Hashed password
- `email_verified_at` - Email verification timestamp
- `created_at`, `updated_at` - Timestamps

### Projects
- `id` - Primary key
- `name` - Project name
- `description` - Project description (nullable)
- `user_id` - Foreign key to users (nullable, cascade delete)
- `created_at`, `updated_at` - Timestamps

### Tasks
- `id` - Primary key
- `title` - Task title
- `description` - Task description (nullable)
- `status_id` - Foreign key to statuses
- `priority_id` - Foreign key to priorities
- `project_id` - Foreign key to projects (cascade delete)
- `user_id` - Foreign key to users (nullable, set null on delete)
- `created_at`, `updated_at` - Timestamps

### Statuses
- `id` - Primary key
- `name` - Status name (unique)
- `slug` - Status slug (unique, e.g., "pending", "in_progress", "completed")
- `created_at`, `updated_at` - Timestamps

### Priorities
- `id` - Primary key
- `name` - Priority name (unique)
- `slug` - Priority slug (unique, e.g., "low", "medium", "high")
- `created_at`, `updated_at` - Timestamps

### task_user (Pivot Table)
- `id` - Primary key
- `task_id` - Foreign key to tasks
- `user_id` - Foreign key to users
- `created_at`, `updated_at` - Timestamps

## Database Seeders

The application includes seeders for initial data:

- **StatusSeeder**: Creates default statuses (Pending, In Progress, Completed)
- **PrioritySeeder**: Creates default priorities (Low, Medium, High)

Run seeders:
```bash
docker compose exec backend php artisan db:seed
```

Or seed specific seeder:
```bash
docker compose exec backend php artisan db:seed --class=StatusSeeder
docker compose exec backend php artisan db:seed --class=PrioritySeeder
```

## Development

### Running Tests
```bash
docker compose exec backend php artisan test
```

### Code Standards
- PSR-12 coding standard
- PSR-4 autoloading
- Follow Laravel best practices
- Use Form Request classes for validation
- Proper error handling and logging

### Frontend Features

- **Infinite Scroll**: Automatically loads more items when scrolling to the bottom of projects or tasks lists
- **Pagination Controls**: Previous/Next buttons with page information
- **Search**: Real-time search with empty state messages
- **Modal Dialogs**: For creating and editing projects and tasks
- **Task Details View**: Modal showing full task information with user assignment
- **Responsive Design**: Modern gradient UI with smooth transitions

## Troubleshooting

### Database Connection Issues
- Ensure MySQL container is running: `docker compose ps`
- Check database credentials in `.env` file
- Verify network connectivity between containers
- Check if database volume exists: `docker volume ls`

### CORS Issues
- Ensure Sanctum stateful domains are configured correctly in `config/sanctum.php`
- Check `config/cors.php` for allowed origins
- Verify CSRF token is being sent with requests

### Frontend Not Loading
- Check if Nginx container is running: `docker compose ps`
- Verify frontend files are mounted correctly in `docker-compose.yml`
- Check browser console for errors
- Verify port 3000 is not in use by another application

### Changes Not Reflecting
- Clear Laravel cache:
  ```bash
  docker compose exec backend php artisan cache:clear
  docker compose exec backend php artisan config:clear
  docker compose exec backend php artisan route:clear
  ```
- Restart backend container:
  ```bash
  docker compose restart backend
  ```
- Hard refresh browser (Ctrl+F5 or Cmd+Shift+R)

### Container Name Conflicts
If you get "container name already in use" error:
```bash
docker compose down
docker compose up -d
```

Or remove specific container:
```bash
docker rm -f task_management_db
```

## API Response Examples

### Successful Response
```json
{
  "id": 1,
  "name": "Project Name",
  "description": "Project description",
  "user_id": 1,
  "created_at": "2025-11-29T12:00:00.000000Z",
  "updated_at": "2025-11-29T12:00:00.000000Z"
}
```

### Error Response
```json
{
  "message": "The given data was invalid.",
  "errors": {
    "name": ["The name field is required."]
  }
}
```

### Paginated Response
```json
{
  "current_page": 1,
  "data": [...],
  "first_page_url": "http://localhost:8000/api/projects?page=1",
  "last_page": 5,
  "last_page_url": "http://localhost:8000/api/projects?page=5",
  "next_page_url": "http://localhost:8000/api/projects?page=2",
  "path": "http://localhost:8000/api/projects",
  "per_page": 10,
  "prev_page_url": null,
  "to": 10,
  "total": 50
}
```

## License

MIT
