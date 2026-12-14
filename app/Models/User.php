<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    public const ROLES = [
        'super_admin' => 'Super Admin',
        'admin_sarpras' => 'Admin Sarpras',
        'guru' => 'Guru / Staf',
        'teknisi' => 'Teknisi',
        'viewer' => 'Viewer',
    ];

    protected $fillable = [
        'name', 'email', 'password', 'role', 'phone', 'job_title', 'is_active', 'last_login_at',
    ];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
        ];
    }

    public function roomBookings(): HasMany
    {
        return $this->hasMany(RoomBooking::class);
    }

    public function loans(): HasMany
    {
        return $this->hasMany(Loan::class, 'borrower_id');
    }

    public function reportedTickets(): HasMany
    {
        return $this->hasMany(DamageTicket::class, 'reporter_id');
    }

    public function assignedTickets(): HasMany
    {
        return $this->hasMany(DamageTicket::class, 'technician_id');
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(AppNotification::class);
    }

    public function isSuperAdmin(): bool
    {
        return $this->role === 'super_admin';
    }

    public function isSarpras(): bool
    {
        return $this->role === 'admin_sarpras';
    }

    public function isAdmin(): bool
    {
        return in_array($this->role, ['super_admin', 'admin_sarpras'], true);
    }

    public function isTechnician(): bool
    {
        return $this->role === 'teknisi';
    }

    public function isGuru(): bool
    {
        return $this->role === 'guru';
    }

    public function isViewer(): bool
    {
        return $this->role === 'viewer';
    }

    public function canManageAssets(): bool
    {
        return $this->isSarpras();
    }

    public function canUpdateAssetCondition(): bool
    {
        return in_array($this->role, ['admin_sarpras', 'teknisi'], true);
    }

    public function canManageMutations(): bool
    {
        return $this->isSarpras();
    }

    public function canManageRooms(): bool
    {
        return $this->isSarpras();
    }

    public function canManageMasterData(): bool
    {
        return $this->isAdmin();
    }

    public function canManageSchoolSettings(): bool
    {
        return $this->isSuperAdmin();
    }

    public function canManageUsers(): bool
    {
        return $this->isSuperAdmin();
    }

    public function canApproveClassLoans(): bool
    {
        return $this->isSuperAdmin();
    }

    public function canApproveFacilityLoans(): bool
    {
        return $this->isSarpras();
    }

    public function canApproveLoanType(?string $type): bool
    {
        return $type === 'kelas' ? $this->canApproveClassLoans() : $this->canApproveFacilityLoans();
    }

    public function canHandleTickets(): bool
    {
        return $this->isTechnician();
    }

    public function canReportDamage(): bool
    {
        return in_array($this->role, ['super_admin', 'admin_sarpras', 'guru', 'teknisi'], true);
    }

    public function canRequestLoans(): bool
    {
        return in_array($this->role, ['super_admin', 'admin_sarpras', 'guru', 'teknisi'], true);
    }

    public function canViewReports(): bool
    {
        return in_array($this->role, ['super_admin', 'viewer'], true);
    }

    public function canViewAuditLogs(): bool
    {
        return $this->isSuperAdmin();
    }

    public function canManage(): bool
    {
        return $this->isAdmin();
    }

    public function canOperate(): bool
    {
        return in_array($this->role, ['super_admin', 'admin_sarpras', 'teknisi'], true);
    }

    public function permissions(): array
    {
        return [
            'manage_assets' => $this->canManageAssets(),
            'update_asset_condition' => $this->canUpdateAssetCondition(),
            'manage_mutations' => $this->canManageMutations(),
            'manage_rooms' => $this->canManageRooms(),
            'manage_master_data' => $this->canManageMasterData(),
            'manage_school_settings' => $this->canManageSchoolSettings(),
            'manage_users' => $this->canManageUsers(),
            'approve_class_loans' => $this->canApproveClassLoans(),
            'approve_facility_loans' => $this->canApproveFacilityLoans(),
            'handle_tickets' => $this->canHandleTickets(),
            'report_damage' => $this->canReportDamage(),
            'request_loans' => $this->canRequestLoans(),
            'view_reports' => $this->canViewReports(),
            'view_audit_logs' => $this->canViewAuditLogs(),
        ];
    }

    public function roleSummary(): string
    {
        return match ($this->role) {
            'super_admin' => 'Persetujuan peminjaman kelas, monitoring laporan & log aktivitas, serta kelola pengguna, gedung & kategori aset.',
            'admin_sarpras' => 'Pengelolaan data aset, mutasi, ruangan, gedung, dan persetujuan peminjaman ruangan/gedung.',
            'teknisi' => 'Penanganan tiket kerusakan, perbaikan sarana prasarana, dan pembaruan kondisi fisik aset.',
            'guru' => 'Pengajuan pemesanan ruangan, peminjaman fasilitas, dan pelaporan kerusakan.',
            'viewer' => 'Pemantauan inventaris, kondisi ruangan, dan laporan pengawasan (baca-saja).',
            default => '',
        };
    }

    public function roleLabel(): string
    {
        return self::ROLES[$this->role] ?? $this->role;
    }

    public function initials(): string
    {
        $parts = explode(' ', trim($this->name));
        $initials = strtoupper(substr($parts[0] ?? '', 0, 1));
        if (count($parts) > 1) {
            $initials .= strtoupper(substr(end($parts), 0, 1));
        }

        return $initials;
    }
}
