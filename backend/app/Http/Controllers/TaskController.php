<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreTaskRequest;
use App\Http\Requests\UpdateTaskRequest;
use App\Models\Priority;
use App\Models\Status;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\Request;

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

        return response()->json($query->get());
    }

    public function store(StoreTaskRequest $request)
    {
        $statusId = $request->status_id;
        if (!$statusId) {
            $status = Status::where('slug', 'pending')->first();
            $statusId = $status ? $status->id : null;
        }

        $priorityId = $request->priority_id;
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
        $task = Task::where('user_id', $request->user()->id)->findOrFail($id);

        $task->update($request->validated());

        return response()->json($task->load('project', 'user', 'assignedUsers', 'status', 'priority'));
    }

    public function destroy(Request $request, string $id)
    {
        $task = Task::where('user_id', $request->user()->id)->findOrFail($id);
        $task->delete();

        return response()->json(['message' => 'Task deleted successfully']);
    }

    public function assignUser(Request $request, string $id)
    {
        $request->validate([
            'user_id' => 'required|exists:users,id',
        ]);

        $task = Task::where('user_id', $request->user()->id)->findOrFail($id);
        $user = User::findOrFail($request->user_id);

        if (!$task->assignedUsers->contains($user->id)) {
            $task->assignedUsers()->attach($user->id);
        }

        return response()->json($task->load('project', 'user', 'assignedUsers', 'status', 'priority'));
    }

    public function unassignUser(Request $request, string $taskId, string $userId)
    {
        $task = Task::where('user_id', $request->user()->id)->findOrFail($taskId);
        $task->assignedUsers()->detach($userId);

        return response()->json($task->load('project', 'user', 'assignedUsers', 'status', 'priority'));
    }

    public function search(Request $request)
    {
        $search = $request->query('q', '');
        
        $tasks = Task::where('user_id', $request->user()->id)
            ->where(function ($query) use ($search) {
                $query->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            })
            ->with('project', 'user', 'assignedUsers', 'status', 'priority')
            ->get();

        return response()->json($tasks);
    }
}
