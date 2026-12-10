<?php

namespace App\Support;

class SpreadsheetSanitizer
{
    /**
     * Prevent CSV/Excel formula injection (DDE) on string cells exported to CSV or XLSX.
     *
     * @param  array<int, mixed>  $row
     * @return array<int, mixed>
     */
    public static function sanitizeRow(array $row): array
    {
        return array_map(static fn (mixed $value) => self::sanitizeCell($value), $row);
    }

    public static function sanitizeCell(mixed $value): mixed
    {
        if (! is_string($value) || $value === '') {
            return $value;
        }

        if (preg_match('/^[=+\-@\t\r]/', $value) === 1) {
            return "'".$value;
        }

        return $value;
    }
}
