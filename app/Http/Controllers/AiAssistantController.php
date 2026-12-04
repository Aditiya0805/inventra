<?php

namespace App\Http\Controllers;

use App\Services\GeminiAssistantService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class AiAssistantController extends Controller
{
    public function ask(Request $request, GeminiAssistantService $assistant): JsonResponse
    {
        $data = $request->validate([
            'question' => ['required', 'string', 'max:600'],
            'history' => ['nullable', 'array', 'max:12'],
            'history.*.role' => ['required_with:history', 'in:user,model'],
            'history.*.text' => ['required_with:history', 'string', 'max:2000'],
        ]);

        try {
            $result = $assistant->ask(
                $data['question'],
                $request->user(),
                $data['history'] ?? [],
            );

            return response()->json($result);
        } catch (Throwable $exception) {
            return response()->json([
                'message' => $exception->getMessage() ?: 'Gagal memproses pertanyaan ke Gemini Assistant.',
            ], 503);
        }
    }
}
