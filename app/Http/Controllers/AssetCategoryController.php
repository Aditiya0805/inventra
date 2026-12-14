<?php

namespace App\Http\Controllers;

use App\Models\Asset;
use App\Models\AssetCategory;
use App\Models\Loan;
use App\Support\AuditLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AssetCategoryController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);

        $category = AssetCategory::create($data);
        AuditLogger::log('created', 'kategori_aset', $category->id, "Menambahkan kategori {$category->name}");

        return back()->with('success', 'Kategori aset berhasil ditambahkan.');
    }

    public function update(Request $request, AssetCategory $category): RedirectResponse
    {
        $data = $this->validated($request, $category);
        $old = $category->only(['name', 'group', 'tracking_type', 'min_stock']);
        $category->update($data);
        AuditLogger::log('updated', 'kategori_aset', $category->id, "Memperbarui kategori {$category->name}", $old, $data);

        return back()->with('success', 'Kategori aset berhasil diperbarui.');
    }

    public function destroy(Request $request, AssetCategory $category): RedirectResponse
    {
        $data = $request->validate([
            'mode' => ['nullable', Rule::in(['reassign', 'delete_assets'])],
            'target_category_id' => ['required_if:mode,reassign', 'nullable', 'integer', 'exists:asset_categories,id'],
        ]);

        $mode = $data['mode'] ?? null;
        $activeCount = $category->assets()->count();
        $totalCount = Asset::withTrashed()->where('category_id', $category->id)->count();

        if ($activeCount > 0 && $mode === null) {
            return back()->with('error', "Kategori {$category->name} masih digunakan oleh {$activeCount} aset. Pilih kategori tujuan atau hapus beserta asetnya.");
        }

        if ($mode === 'reassign') {
            $targetId = (int) ($data['target_category_id'] ?? 0);
            if ($targetId === $category->id) {
                throw ValidationException::withMessages([
                    'target_category_id' => 'Pilih kategori tujuan yang berbeda dari kategori yang akan dihapus.',
                ]);
            }

            $targetCategory = AssetCategory::findOrFail($targetId);

            DB::transaction(function () use ($category, $targetCategory, $totalCount) {
                if ($totalCount > 0) {
                    Asset::withTrashed()
                        ->where('category_id', $category->id)
                        ->update(['category_id' => $targetCategory->id]);
                }

                $name = $category->name;
                $categoryId = $category->id;
                $category->delete();

                AuditLogger::log(
                    'deleted',
                    'kategori_aset',
                    $categoryId,
                    "Menghapus kategori {$name} dan memindahkan {$totalCount} aset ke kategori {$targetCategory->name}"
                );
            });

            return back()->with('success', "Kategori {$category->name} berhasil dihapus dan {$activeCount} aset dipindahkan ke {$targetCategory->name}.");
        }

        $assetIds = Asset::withTrashed()->where('category_id', $category->id)->pluck('id');

        if ($assetIds->isNotEmpty()) {
            $hasActiveLoan = Loan::whereIn('asset_id', $assetIds)
                ->whereIn('status', ['menunggu', 'disetujui', 'dipinjam'])
                ->exists();

            if ($hasActiveLoan) {
                return back()->with('error', 'Sebagian aset pada kategori ini sedang dipinjam atau menunggu persetujuan. Selesaikan peminjaman terlebih dahulu.');
            }
        }

        DB::transaction(function () use ($category, $assetIds) {
            $deletedAssets = 0;

            if ($assetIds->isNotEmpty()) {
                $assets = Asset::withTrashed()->whereIn('id', $assetIds)->get();
                foreach ($assets as $asset) {
                    if ($asset->photo) {
                        Storage::disk('public')->delete($asset->photo);
                    }
                    $asset->forceDelete();
                    $deletedAssets++;
                }
            }

            $name = $category->name;
            $categoryId = $category->id;
            $category->delete();

            AuditLogger::log(
                'deleted',
                'kategori_aset',
                $categoryId,
                $deletedAssets > 0
                    ? "Menghapus kategori {$name} beserta {$deletedAssets} aset di dalamnya"
                    : "Menghapus kategori {$name}"
            );
        });

        $message = $activeCount > 0
            ? "Kategori {$category->name} beserta {$activeCount} aset di dalamnya berhasil dihapus."
            : 'Kategori aset berhasil dihapus.';

        return back()->with('success', $message);
    }

    private function validated(Request $request, ?AssetCategory $category = null): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'group' => ['required', Rule::in(array_keys(AssetCategory::GROUPS))],
            'tracking_type' => ['required', Rule::in(array_keys(AssetCategory::TRACKING_TYPES))],
            'icon' => ['nullable', 'string', 'max:40'],
            'color' => ['nullable', 'string', 'max:20'],
            'min_stock' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        $slug = Str::slug($data['name']);
        $exists = AssetCategory::where('slug', $slug)->where('id', '!=', $category?->id)->exists();
        $data['slug'] = $exists ? $slug.'-'.Str::lower(Str::random(4)) : $slug;
        $data['icon'] = $data['icon'] ?? 'box';
        $data['color'] = $data['color'] ?? 'emerald';

        return $data;
    }
}
