<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class PrioritySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $priorities = [
            ['name' => 'Low', 'slug' => 'low'],
            ['name' => 'Medium', 'slug' => 'medium'],
            ['name' => 'High', 'slug' => 'high'],
        ];

        foreach ($priorities as $priority) {
            \App\Models\Priority::firstOrCreate(
                ['slug' => $priority['slug']],
                $priority
            );
        }
    }
}
