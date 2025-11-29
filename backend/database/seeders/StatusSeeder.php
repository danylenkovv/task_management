<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class StatusSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $statuses = [
            ['name' => 'Pending', 'slug' => 'pending'],
            ['name' => 'In Progress', 'slug' => 'in_progress'],
            ['name' => 'Completed', 'slug' => 'completed'],
        ];

        foreach ($statuses as $status) {
            \App\Models\Status::firstOrCreate(
                ['slug' => $status['slug']],
                $status
            );
        }
    }
}
