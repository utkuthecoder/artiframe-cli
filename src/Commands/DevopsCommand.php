<?php
namespace ArtiFrame\Cli\Commands;

use ArtiFrame\Cli\Services\Translator;

class DevopsCommand
{
    private Translator $translator;

    public function __construct(Translator $translator)
    {
        $this->translator = $translator;
    }

    public function execute(array $args): void
    {
        $tab = isset($args[0]) ? $args[0] : 'launcher';
        $cwd = getcwd();
        
        echo "\n  🚀  ArtiFrame DevOps Studio başlatılıyor...\n";
        
        $devopsStudioPath = dirname(__DIR__, 2) . '/devops-studio';
        $os = PHP_OS_FAMILY;
        
        $electronDist = $devopsStudioPath . '/node_modules/electron/dist/electron';
        $electronBin  = $devopsStudioPath . '/node_modules/.bin/electron';
        
        if ($os === 'Windows') {
            $cmd = sprintf('npm run start --prefix %s -- --tab=%s --cwd=%s', escapeshellarg($devopsStudioPath), escapeshellarg($tab), escapeshellarg($cwd));
            pclose(popen("start \"ArtiFrame DevOps Studio\" cmd /c \"{$cmd}\"", "r"));
        } else {
            if (file_exists($electronDist)) {
                $cmd = sprintf('%s --no-sandbox %s --tab=%s --cwd=%s', escapeshellarg($electronDist), escapeshellarg($devopsStudioPath), escapeshellarg($tab), escapeshellarg($cwd));
            } elseif (file_exists($electronBin)) {
                $cmd = sprintf('%s --no-sandbox %s --tab=%s --cwd=%s', escapeshellarg($electronBin), escapeshellarg($devopsStudioPath), escapeshellarg($tab), escapeshellarg($cwd));
            } else {
                $cmd = sprintf('npm run start --prefix %s -- --tab=%s --cwd=%s', escapeshellarg($devopsStudioPath), escapeshellarg($tab), escapeshellarg($cwd));
            }
            $launcher = file_exists('/usr/bin/setsid') ? 'setsid' : 'nohup';
            exec("{$launcher} {$cmd} > /dev/null 2>&1 &");
        }
        
        echo "  ✅ DevOps Studio arka planda açıldı.\n\n";
    }
}
