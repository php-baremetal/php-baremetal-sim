<?php
// I2C: a QMI8658 six-axis IMU, event-driven, with the php-baremetal/imu-qmi8658 driver.
//   QMI8658: SDA -> GPIO11, SCL -> GPIO10, VCC -> 3V3, GND -> GND (address 0x6B)
// While it runs, click the IMU and move the sliders: tilt it, spin it.
// The driver sets the accelerometer to +-4 g and the gyroscope to +-512 deg/s.
//
// No loop(): the executor samples the chip on core 1 and raises SamplesReady;
// the reactor calls the listener, which drains and decodes the samples.

use Baremetal\Events;
use Baremetal\I2c\Bus;
use Baremetal\I2c\Driver\Qmi8658;
use Baremetal\Sensor\Imu\SamplesReady;

$imu = new Qmi8658(new Bus(sda: 11, scl: 10));

Events::listen(SamplesReady::class, function (SamplesReady $e): void {
    foreach ($e->device->drain() as $raw) {          // every sample since the last event
        ['accel' => [$ax, $ay, $az], 'gyro' => [$gx, $gy, $gz]] = $e->device->decode($raw);
        printf("accel %+.2f %+.2f %+.2f g   gyro %+6.1f %+6.1f %+6.1f dps\n",
            $ax, $ay, $az, $gx, $gy, $gz);
    }
});

// 50 samples a second into a ring of 64; one event every 10 samples (5 a second).
$imu->poll(hz: 50, depth: 64, event: SamplesReady::class, every: 10);

echo "QMI8658 ready at 0x6B, sampling at 50 Hz\n";

// ── The same IMU, with setup() and loop() ──────────────────────────────────
// Reads the chip directly, five times a second, with the temperature too.
// To try it: in composer.json set "runtime": "init-loop" (ext-events can stay),
// then replace everything above with this (without the leading //) and press Run.
//
// use Baremetal\I2c\Bus;
// use Baremetal\I2c\Driver\Qmi8658;
//
// $imu = null;
//
// function setup(): void
// {
//     global $imu;
//     $imu = new Qmi8658(new Bus(sda: 11, scl: 10));
//     echo "QMI8658 ready at 0x6B\n";
// }
//
// function loop(int $tick): void
// {
//     global $imu;
//     [$ax, $ay, $az] = $imu->accel();
//     [$gx, $gy, $gz] = $imu->gyro();
//     printf(
//         "accel %+.2f %+.2f %+.2f g   gyro %+6.1f %+6.1f %+6.1f dps   %.1f C\n",
//         $ax, $ay, $az, $gx, $gy, $gz, $imu->temp()
//     );
//     delay(200);
// }
