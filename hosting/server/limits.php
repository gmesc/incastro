<?php
declare(strict_types=1);

// Finestra mobile condivisa fra processi e sessioni. Sono conservati per
// cinque minuti soltanto l'istante e un identificatore opaco del chiamante.
final class LoginLimit {
    private const WINDOW = 300;
    private const PER_CLIENT = 6;
    private const TOTAL = 100;
    private string $id;
    private string $folder;

    public function __construct(string $folder, string $client, string $key) {
        $this->id = hash_hmac('sha256', $client, $key);
        $this->folder = $folder;
    }
    public function reserve(int $now): int {
        return $this->change($now, false);
    }
    public function reset(int $now): void {
        $this->change($now, true);
    }
    private function change(int $now, bool $reset): int {
        $lock = fopen($this->folder . '/access.lock', 'c');
        if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException();
        try {
            $path = $this->folder . '/attempts.json';
            $data = is_file($path) ? json_decode(file_get_contents($path), true, 8, JSON_THROW_ON_ERROR) : [];
            $rows = $own = [];
            foreach ($data as $row) {
                if ($row[0] <= $now - self::WINDOW) continue;
                if ($row[1] === $this->id) {
                    if ($reset) continue;
                    $own[] = $row[0];
                }
                $rows[] = $row;
            }
            if (!$reset) {
                if (count($own) >= self::PER_CLIENT) return max(1, $own[0] + self::WINDOW - $now);
                if (count($rows) >= self::TOTAL) return max(1, $rows[0][0] + self::WINDOW - $now);
                $rows[] = [$now, $this->id];
            }
            $bytes = json_encode($rows, JSON_THROW_ON_ERROR);
            if (file_put_contents($path . '.tmp', $bytes) !== strlen($bytes) || !rename($path . '.tmp', $path)) {
                throw new RuntimeException();
            }
            return 0;
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }
}

