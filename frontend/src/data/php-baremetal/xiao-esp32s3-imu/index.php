<?php
// Seeed Studio XIAO ESP32-S3, event-driven: a QMI8658 IMU on the board's I2C pins, sampled
// at 50 Hz on core 1; five times a second the listener prints the tilt and lights the
// user LED when the board leans more than 30 degrees.
//   QMI8658: SDA -> D4, SCL -> D5, VCC -> 3V3, GND -> GND (address 0x6B)
// While it runs, click the IMU and move the X or Y slider: that tilts the board.
//
// The pins go by the names printed on the board: Baremetal\Board\Pin has one constant
// per pin of the board file (php-baremetal/boards-seeed), so Pin::SDA is D4 = GPIO5 and
// Pin::LED_BUILTIN is GPIO21 here.

use Baremetal\Board\Pin;
use Baremetal\Events;
use Baremetal\I2c\Bus;
use Baremetal\I2c\Driver\Qmi8658;
use Baremetal\Sensor\Imu\SamplesReady;

const TILT_LED_DEG = 30.0;

// The XIAO's user LED sits between 3V3 and its pin: it lights while the pin is LOW.
gpio_mode(Pin::LED_BUILTIN, GPIO_OUTPUT);
gpio_write(Pin::LED_BUILTIN, 1);

$imu = new Qmi8658(new Bus(sda: Pin::SDA, scl: Pin::SCL));

Events::listen(SamplesReady::class, function (SamplesReady $e): void {
    $raw = null;
    foreach ($e->device->drain() as $raw) {}          // keep the newest sample
    if ($raw === null) {
        return;
    }
    ['accel' => [$ax, $ay, $az]] = $e->device->decode($raw);
    $g = sqrt($ax * $ax + $ay * $ay + $az * $az);
    $tilt = $g > 0 ? rad2deg(acos(max(-1.0, min(1.0, $az / $g)))) : 0.0;
    $leaning = $tilt > TILT_LED_DEG;
    gpio_write(Pin::LED_BUILTIN, $leaning ? 0 : 1);
    printf("accel %+.2f %+.2f %+.2f g   tilt %5.1f deg   LED %s\n",
        $ax, $ay, $az, $tilt, $leaning ? 'on' : 'off');
});

// 50 samples a second into a ring of 64; one event every 10 samples (5 a second).
$imu->poll(hz: 50, depth: 64, event: SamplesReady::class, every: 10);

printf("xiao-esp32s3-imu: QMI8658 on SDA GPIO%d / SCL GPIO%d, LED on GPIO%d\n",
    Pin::SDA, Pin::SCL, Pin::LED_BUILTIN);

// ── The same, with setup() and loop() ──────────────────────────────────────
// Reads the chip directly, five times a second. To try it: in composer.json set
// "runtime": "init-loop", then replace everything above with this (without the
// leading //) and press Run.
//
// use Baremetal\Board\Pin;
// use Baremetal\I2c\Bus;
// use Baremetal\I2c\Driver\Qmi8658;
//
// $imu = null;
//
// function setup(): void
// {
//     global $imu;
//     gpio_mode(Pin::LED_BUILTIN, GPIO_OUTPUT);
//     $imu = new Qmi8658(new Bus(sda: Pin::SDA, scl: Pin::SCL));
// }
//
// function loop(int $tick): void
// {
//     global $imu;
//     [$ax, $ay, $az] = $imu->accel();
//     $g = sqrt($ax * $ax + $ay * $ay + $az * $az);
//     $tilt = $g > 0 ? rad2deg(acos(max(-1.0, min(1.0, $az / $g)))) : 0.0;
//     gpio_write(Pin::LED_BUILTIN, $tilt > 30 ? 0 : 1);
//     printf("tilt %5.1f deg\n", $tilt);
//     delay(200);
// }
