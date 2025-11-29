<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreProjectRequest;
use App\Http\Requests\UpdateProjectRequest;
use App\Models\Project;
use Illuminate\Http\Request;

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

        return response()->json($query->get());
    }

    public function store(StoreProjectRequest $request)
    {
        $project = Project::create([
            'name' => $request->name,
            'description' => $request->description,
            'user_id' => $request->user()->id,
        ]);

        return response()->json($project->load('user'), 201);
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
        $project = Project::where('user_id', $request->user()->id)->findOrFail($id);

        $project->update($request->validated());

        return response()->json($project->load('user'));
    }

    public function destroy(Request $request, string $id)
    {
        $project = Project::where('user_id', $request->user()->id)->findOrFail($id);
        $project->delete();

        return response()->json(['message' => 'Project deleted successfully']);
    }

    public function tasks(Request $request, string $id)
    {
        $project = Project::where('user_id', $request->user()->id)->findOrFail($id);
        
        return response()->json($project->tasks()->with('assignedUsers', 'status', 'priority')->get());
    }

    public function search(Request $request)
    {
        $search = $request->query('q', '');
        
        $projects = Project::where('user_id', $request->user()->id)
            ->where(function ($query) use ($search) {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            })
            ->with('user')
            ->withCount('tasks')
            ->get();

        return response()->json($projects);
    }
}
