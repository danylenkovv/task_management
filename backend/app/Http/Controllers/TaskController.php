<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreTaskRequest;
use App\Http\Requests\UpdateTaskRequest;
use App\Models\Priority;
use App\Models\Status;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class TaskController extends Controller
{
    public function index(Request $request)
    {
        $query = Task::where('user_id', $request->user()->id)
            ->with('project', 'user', 'assignedUsers', 'status', 'priority');

        if ($request->has('project_id')) {
            $query->where('project_id', $request->project_id);
        }

        if ($request->has('status_id')) {
            $query->where('status_id', $request->status_id);
        }

        $perPage = $request->get('per_page', 10);
        $tasks = $query->orderBy('created_at', 'desc')->paginate($perPage);

        return response()->json($tasks);
    }

    private function resolveStatusId($statusInput)
    {
        if (is_numeric($statusInput)) {
            return $statusInput;
        }
        
        $status = Status::where('slug', $statusInput)->first();
        return $status ? $status->id : null;
    }

    private function resolvePriorityId($priorityInput)
    {
        if (is_numeric($priorityInput)) {
            return $priorityInput;
        }
        
        $priority = Priority::where('slug', $priorityInput)->first();
        return $priority ? $priority->id : null;
    }

    public function store(StoreTaskRequest $request)
    {
        try {
            $statusId = $request->status_id ? $this->resolveStatusId($request->status_id) : null;
            if (!$statusId) {
                $status = Status::where('slug', 'pending')->first();
                $statusId = $status ? $status->id : null;
            }

            $priorityId = $request->priority_id ? $this->resolvePriorityId($request->priority_id) : null;
            if (!$priorityId) {
                $priority = Priority::where('slug', 'medium')->first();
                $priorityId = $priority ? $priority->id : null;
            }

            $task = Task::create([
                'title' => $request->title,
                'description' => $request->description,
                'status_id' => $statusId,
                'priority_id' => $priorityId,
                'project_id' => $request->project_id,
                'user_id' => $request->user()->id,
            ]);

            return response()->json($task->load('project', 'user', 'assignedUsers', 'status', 'priority'), 201);
        } catch (\Exception $e) {
            Log::error('Task creation failed', [
                'user_id' => $request->user()->id,
                'request_data' => $request->all(),
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Failed to create task. Please try again later.',
            ], 500);
        }
    }

    public function show(Request $request, string $id)
    {
        $task = Task::where('user_id', $request->user()->id)
            ->with('project', 'user', 'assignedUsers', 'status', 'priority')
            ->findOrFail($id);

        return response()->json($task);
    }

    public function update(UpdateTaskRequest $request, string $id)
    {
        try {
            $task = Task::where('user_id', $request->user()->id)->findOrFail($id);

            $data = $request->validated();
            
            if (isset($data['status_id'])) {
                $data['status_id'] = $this->resolveStatusId($data['status_id']);
            }
            
            if (isset($data['priority_id'])) {
                $data['priority_id'] = $this->resolvePriorityId($data['priority_id']);
            }

            $task->update($data);

            return response()->json($task->load('project', 'user', 'assignedUsers', 'status', 'priority'));
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            throw $e;
        } catch (\Exception $e) {
            Log::error('Task update failed', [
                'user_id' => $request->user()->id,
                'task_id' => $id,
                'request_data' => $request->all(),
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Failed to update task. Please try again later.',
            ], 500);
        }
    }

    public function destroy(Request $request, string $id)
    {
        try {
            $task = Task::where('user_id', $request->user()->id)->findOrFail($id);
            $task->delete();

            return response()->json(['message' => 'Task deleted successfully']);
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            throw $e;
        } catch (\Exception $e) {
            Log::error('Task deletion failed', [
                'user_id' => $request->user()->id,
                'task_id' => $id,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Failed to delete task. Please try again later.',
            ], 500);
        }
    }

    public function assignUser(Request $request, string $id)
    {
        try {
            $request->validate([
                'user_id' => 'required|exists:users,id',
            ]);

            $task = Task::where('user_id', $request->user()->id)->findOrFail($id);
            $user = User::findOrFail($request->user_id);

            if (!$task->assignedUsers->contains($user->id)) {
                $task->assignedUsers()->attach($user->id);
            }

            return response()->json($task->load('project', 'user', 'assignedUsers', 'status', 'priority'));
        } catch (\Illuminate\Validation\ValidationException $e) {
            throw $e;
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            throw $e;
        } catch (\Exception $e) {
            Log::error('Task user assignment failed', [
                'user_id' => $request->user()->id,
                'task_id' => $id,
                'request_data' => $request->all(),
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Failed to assign user to task. Please try again later.',
            ], 500);
        }
    }

    public function unassignUser(Request $request, string $taskId, string $userId)
    {
        try {
            $task = Task::where('user_id', $request->user()->id)->findOrFail($taskId);
            $task->assignedUsers()->detach($userId);

            return response()->json($task->load('project', 'user', 'assignedUsers', 'status', 'priority'));
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            throw $e;
        } catch (\Exception $e) {
            Log::error('Task user unassignment failed', [
                'user_id' => $request->user()->id,
                'task_id' => $taskId,
                'unassign_user_id' => $userId,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Failed to unassign user from task. Please try again later.',
            ], 500);
        }
    }

    public function search(Request $request)
    {
        $search = $request->query('q', '');
        $perPage = $request->query('per_page', 10);
        
        $query = Task::where('user_id', $request->user()->id)
            ->where(function ($query) use ($search) {
                $query->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            })
            ->with('project', 'user', 'assignedUsers', 'status', 'priority');

        if ($request->has('project_id')) {
            $query->where('project_id', $request->project_id);
        }

        $tasks = $query->orderBy('created_at', 'desc')->paginate($perPage);

        return response()->json($tasks);
    }
}
