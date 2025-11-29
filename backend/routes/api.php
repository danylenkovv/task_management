<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\TaskController;
use Illuminate\Support\Facades\Route;

Route::get('/csrf', function () {
    return response()->json(['csrf_token' => csrf_token()]);
});

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);
    Route::get('/users', [AuthController::class, 'users']);
    
    Route::get('/projects/search', [ProjectController::class, 'search']);
    Route::get('/tasks/search', [TaskController::class, 'search']);
    
    Route::apiResource('projects', ProjectController::class);
    Route::apiResource('tasks', TaskController::class);
    
    Route::get('/projects/{project}/tasks', [ProjectController::class, 'tasks']);
    Route::post('/tasks/{task}/assign', [TaskController::class, 'assignUser']);
    Route::delete('/tasks/{task}/unassign/{user}', [TaskController::class, 'unassignUser']);
});
