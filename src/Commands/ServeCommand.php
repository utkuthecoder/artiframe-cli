<?php
namespace ArtiFrame\Cli\Commands;

use ArtiFrame\Cli\Services\Translator;

class ServeCommand
{
    private Translator $translator;

    public function __construct(Translator $translator)
    {
        $this->translator = $translator;
    }

    public function execute(array $args): void
    {
        $safeguard = new \ArtiFrame\Cli\Services\Safeguard($this->translator);
        $projectRoot = $safeguard->getProjectRoot();
        $publicDir   = $projectRoot . '/public';

        if (!is_dir($publicDir) || !file_exists($publicDir . '/index.php')) {
            echo "\n  ❌  " . $this->translator->get('SERVE_NOT_PROJECT') . "\n\n";
            return;
        }

        $port = '9002';
        foreach ($args as $i => $arg) {
            if (is_numeric($arg)) {
                $port = $arg;
            } elseif (strpos($arg, '--port=') === 0) {
                $p = substr($arg, 7);
                if (is_numeric($p)) $port = $p;
            } elseif ($arg === '-p' && isset($args[$i + 1]) && is_numeric($args[$i + 1])) {
                $port = $args[$i + 1];
            }
        }

        echo "\n  🚀  ArtiFrame Server Studio başlatılıyor (Port: {$port})...\n";
        
        $serverStudioPath = dirname(__DIR__, 2) . '/server-studio';
        $os = PHP_OS_FAMILY;
        
        $electronDist = $serverStudioPath . '/node_modules/electron/dist/electron';
        $electronBin  = $serverStudioPath . '/node_modules/.bin/electron';
        
        if ($os === 'Windows') {
            $cmd = sprintf('npm run start --prefix %s -- --project=%s --port=%s', escapeshellarg($serverStudioPath), escapeshellarg($projectRoot), escapeshellarg($port));
            pclose(popen("start \"ArtiFrame Server Studio\" cmd /c \"{$cmd}\"", "r"));
        } else {
            if (file_exists($electronDist)) {
                $cmd = sprintf('%s --no-sandbox %s --project=%s --port=%s', escapeshellarg($electronDist), escapeshellarg($serverStudioPath), escapeshellarg($projectRoot), escapeshellarg($port));
            } elseif (file_exists($electronBin)) {
                $cmd = sprintf('%s --no-sandbox %s --project=%s --port=%s', escapeshellarg($electronBin), escapeshellarg($serverStudioPath), escapeshellarg($projectRoot), escapeshellarg($port));
            } else {
                $cmd = sprintf('npm run start --prefix %s -- --project=%s --port=%s', escapeshellarg($serverStudioPath), escapeshellarg($projectRoot), escapeshellarg($port));
            }
            $launcher = file_exists('/usr/bin/setsid') ? 'setsid' : 'nohup';
            exec("{$launcher} {$cmd} > /dev/null 2>&1 &");
        }
        
        echo "  ✅ Server Studio arka planda açıldı. Gelişmiş arayüzü kontrol edin.\n\n";
    }
}
