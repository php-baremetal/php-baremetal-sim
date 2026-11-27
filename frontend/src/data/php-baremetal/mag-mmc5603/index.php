<?php
// I2C: an MMC5603NJ magnetometer as a compass, event-driven, with the php-baremetal/mag-mmc5603 driver.
//   MMC5603: SDA -> GPIO11, SCL -> GPIO10, VCC -> 3V3, GND -> GND (address 0x30)
// While it runs, click the magnetometer and move the X and Y sliders: that is the
// board turning in the Earth's field. The heading is measured from the chip's x axis.
//
// No loop(): the executor samples the chip on core 1 and raises SamplesReady;
// the reactor calls the listener, which drains and decodes the samples.

use Baremetal\Events;
use Baremetal\I2c\Bus;
use Baremetal\I2c\Driver\Mmc5603;
use Baremetal\I2c\SamplesReady;

function cardinal(float $deg): string
{
    return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(int) round($deg / 45) % 8];
}

$mag = new Mmc5603(new Bus(sda: 11, scl: 10));
// temp() leaves continuous mode for a moment: read it before the sampler starts.
printf("MMC5603 ready at 0x30, chip at %.1f C, sampling at 20 Hz\n", $mag->temp());

Events::listen(SamplesReady::class, function (SamplesReady $e): void {
    foreach ($e->device->drain() as $raw) {          // every sample since the last event
        ['mag' => [$x, $y, $z], 'heading' => $h] = $e->device->decode($raw);
        printf("heading %5.1f deg  %-2s   field %+7.1f %+7.1f %+7.1f uT\n", $h, cardinal($h), $x, $y, $z);
    }
});

// 20 samples a second into a ring of 32; one event every 5 samples (4 a second).
$mag->poll(hz: 20, depth: 32, event: SamplesReady::class, every: 5);

// ── The same compass, with setup() and loop() ─────────────────────────────
// Reads the chip directly, about three times a second.
// To try it: in composer.json set "runtime": "init-loop" (ext-events can stay),
// then replace everything above with this (without the leading //) and press Run.
//
// use Baremetal\I2c\Bus;
// use Baremetal\I2c\Driver\Mmc5603;
//
// $mag = null;
//
// function cardinal(float $deg): string
// {
//     return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(int) round($deg / 45) % 8];
// }
//
// function setup(): void
// {
//     global $mag;
//     $mag = new Mmc5603(new Bus(sda: 11, scl: 10));
//     printf("MMC5603 ready at 0x30, chip at %.1f C\n", $mag->temp());
// }
//
// function loop(int $tick): void
// {
//     global $mag;
//     [$x, $y, $z] = $mag->mag();
//     $h = fmod(rad2deg(atan2($y, $x)) + 360, 360);   // the same as $mag->heading(), without a second read
//     printf("heading %5.1f deg  %-2s   field %+7.1f %+7.1f %+7.1f uT\n", $h, cardinal($h), $x, $y, $z);
//     delay(300);
// }
