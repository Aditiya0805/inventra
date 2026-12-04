<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class GeminiClient
{
    private const FALLBACK_MODELS = [
        'gemini-3.5-flash-lite',
        'gemini-3.5-flash',
        'gemini-2.5-flash-lite',
    ];

    public function model(): string
    {
        return (string) (config('services.gemini.model') ?: 'gemini-3.5-flash-lite');
    }

    public function isConfigured(): bool
    {
        return filled(config('services.gemini.key'));
    }

    /**
     * Send a generateContent request to Google Gemini REST API (v1beta).
     * Automatically falls back to newer Flash models if the configured model returns HTTP 404.
     *
     * @param  array<string, mixed>  $payload
     * @return array{text: string, model: string, latency_ms: int}
     */
    public function generateContent(array $payload): array
    {
        $apiKey = (string) config('services.gemini.key');
        if ($apiKey === '') {
            throw new RuntimeException('GEMINI_API_KEY belum dikonfigurasi pada file .env atau config/services.php.');
        }

        $candidates = array_values(array_unique([$this->model(), ...self::FALLBACK_MODELS]));
        $startedAt = microtime(true);
        $lastError = null;

        foreach ($candidates as $model) {
            $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";

            try {
                $response = Http::timeout(25)
                    ->acceptJson()
                    ->withHeaders([
                        'x-goog-api-key' => $apiKey,
                    ])
                    ->post($endpoint, $payload);
            } catch (ConnectionException $exception) {
                throw new RuntimeException(
                    'Koneksi ke server Google Gemini habis waktu (timeout) atau gagal terhubung. Periksa koneksi internet server lalu coba lagi.',
                    0,
                    $exception,
                );
            }

            if ($response->status() === 404) {
                $lastError = (string) ($response->json('error.message') ?? $response->body());
                continue;
            }

            if ($response->failed()) {
                $status = $response->status();
                $apiMessage = (string) ($response->json('error.message') ?? $response->body());

                throw new RuntimeException(match (true) {
                    $status === 401 || $status === 403 => 'Autentikasi Google Gemini API gagal. Periksa kembali nilai GEMINI_API_KEY.',
                    $status === 429 => 'Batas kuota permintaan Gemini API tercapai. Silakan coba beberapa saat lagi.',
                    default => "Permintaan ke Gemini API gagal (HTTP {$status}): ".mb_substr($apiMessage, 0, 260),
                });
            }

            $parts = collect($response->json('candidates.0.content.parts', []));
            $text = $parts
                ->reject(fn ($part) => is_array($part) && ! empty($part['thought']))
                ->pluck('text')
                ->filter(fn ($value) => is_string($value) && $value !== '')
                ->implode("\n");

            if ($text === '') {
                $text = $parts
                    ->pluck('text')
                    ->filter(fn ($value) => is_string($value) && $value !== '')
                    ->implode("\n");
            }

            if ($text === '') {
                throw new RuntimeException('Gemini API tidak mengembalikan isi respons yang dapat diproses.');
            }

            return [
                'text' => $text,
                'model' => $model,
                'latency_ms' => (int) round((microtime(true) - $startedAt) * 1000),
            ];
        }

        throw new RuntimeException(
            'Model Google Gemini tidak tersedia (HTTP 404): '.mb_substr((string) $lastError, 0, 260),
        );
    }
}
