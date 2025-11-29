<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreProjectRequest;
use App\Http\Requests\UpdateProjectRequest;
use App\Models\Project;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class ProjectController extends Controller
{
    public function index(Request $request)
    {
        $query = Project::where('user_id', $request->user()->id)
            ->with('user')
            ->withCount('tasks');

        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        $perPage = $request->get('per_page', 10);
        $projects = $query->orderBy('created_at', 'desc')->paginate($perPage);

        return response()->json($projects);
    }

    public function store(StoreProjectRequest $request)
    {
        try {
            $project = Project::create([
                'name' => $request->name,
                'description' => $request->description,
                'user_id' => $request->user()->id,
            ]);

            return response()->json($project->load('user'), 201);
        } catch (\Exception $e) {
            Log::error('Project creation failed', [
                'user_id' => $request->user()->id,
                'request_data' => $request->all(),
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Failed to create project. Please try again later.',
            ], 500);
        }
    }

    public function show(Request $request, string $id)
    {
        $project = Project::where('user_id', $request->user()->id)
            ->with('user', 'tasks.assignedUsers', 'tasks.status', 'tasks.priority')
            ->findOrFail($id);

        return response()->json($project);
    }

    public function update(UpdateProjectRequest $request, string $id)
    {
        try {
            $project = Project::where('user_id', $request->user()->id)->findOrFail($id);

            $project->update($request->validated());

            return response()->json($project->load('user'));
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            throw $e;
        } catch (\Exception $e) {
            Log::error('Project update failed', [
                'user_id' => $request->user()->id,
                'project_id' => $id,
                'request_data' => $request->all(),
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Failed to update project. Please try again later.',
            ], 500);
        }
    }

    public function destroy(Request $request, string $id)
    {
        try {
            $project = Project::where('user_id', $request->user()->id)->findOrFail($id);
            $project->delete();

            return response()->json(['message' => 'Project deleted successfully']);
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            throw $e;
        } catch (\Exception $e) {
            Log::error('Project deletion failed', [
                'user_id' => $request->user()->id,
                'project_id' => $id,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Failed to delete project. Please try again later.',
            ], 500);
        }
    }

    public function tasks(Request $request, string $id)
    {
        $project = Project::where('user_id', $request->user()->id)->findOrFail($id);
        
        return response()->json($project->tasks()->with('assignedUsers', 'status', 'priority')->get());
    }

    public function search(Request $request)
    {
        $search = $request->query('q', '');
        $perPage = $request->query('per_page', 10);
        
        $projects = Project::where('user_id', $request->user()->id)
            ->where(function ($query) use ($search) {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            })
            ->with('user')
            ->withCount('tasks')
            ->orderBy('created_at', 'desc')
            ->paginate($perPage);

        return response()->json($projects);
    }
}
