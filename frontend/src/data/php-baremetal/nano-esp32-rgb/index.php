<?php
// Arduino Nano ESP32, event-driven: each press of the button on D2 steps the on-board
// RGB LED to the next colour; LED_BUILTIN (D13) is lit whenever the RGB is.
//   Push button between D2 and GND.
//
// The pins go by the names printed on the board: Baremetal\Board\Pin has one constant
// per pin of the board file (php-baremetal/boards-arduino), so Pin::D2 is GPIO5 and
// Pin::LED_RED is GPIO46 here, and the same script follows another board's pinout.

use Baremetal\Board\Pin;
use Baremetal\Event;
use Baremetal\Events;

final class Pressed extends Event {}

// The RGB LED is common-anode: a colour lights while its pin is LOW.
const COLOURS = [
    'off'     => [1, 1, 1],
    'red'     => [0, 1, 1],
    'green'   => [1, 0, 1],
    'blue'    => [1, 1, 0],
    'yellow'  => [0, 0, 1],
    'cyan'    => [1, 0, 0],
    'magenta' => [0, 1, 0],
    'white'   => [0, 0, 0],
];
const RGB = [Pin::LED_RED, Pin::LED_GREEN, Pin::LED_BLUE];

function show(string $name): void
{
    foreach (COLOURS[$name] as $i => $level) {
        gpio_write(RGB[$i], $level);
    }
    gpio_write(Pin::LED_BUILTIN, $name === 'off' ? 0 : 1);
    printf("RGB %-7s  (R GPIO%d, G GPIO%d, B GPIO%d, LED_BUILTIN GPIO%d)\n",
        $name, Pin::LED_RED, Pin::LED_GREEN, Pin::LED_BLUE, Pin::LED_BUILTIN);
}

foreach ([...RGB, Pin::LED_BUILTIN] as $pin) {
    gpio_mode($pin, GPIO_OUTPUT);
}
$names = array_keys(COLOURS);
$step = 0;
show($names[$step]);

Events::listen(Pressed::class, function (Pressed $e) use ($names, &$step): void {
    $step = ($step + 1) % count($names);
    show($names[$step]);
});

watch_gpio(Pin::D2, Pressed::class);   // falling edge, debounced by the source

printf("nano-esp32-rgb: press the button on D2 (GPIO%d)\n", Pin::D2);

// ── The same, with setup() and loop() ──────────────────────────────────────
// Polls the button instead of waiting for its event. To try it: in composer.json
// set "runtime": "init-loop" and require "php-baremetal/ext-sys": "^1.1.1", then
// replace everything above with this (without the leading //) and press Run.
//
// use Baremetal\Board\Pin;
//
// const RGB = [Pin::LED_RED, Pin::LED_GREEN, Pin::LED_BLUE];
//
// function setup(): void
// {
//     foreach ([...RGB, Pin::LED_BUILTIN] as $pin) {
//         gpio_mode($pin, GPIO_OUTPUT);
//         gpio_write($pin, $pin === Pin::LED_BUILTIN ? 0 : 1);
//     }
//     gpio_mode(Pin::D2, GPIO_INPUT);             // with the internal pull-up
// }
//
// function loop(int $tick): void
// {
//     static $last = 1, $step = 0;
//     $now = gpio_read(Pin::D2);
//     if ($last === 1 && $now === 0) {             // pressed
//         $step = ($step + 1) % 4;                   // off, red, green, blue
//         foreach (RGB as $i => $pin) {
//             gpio_write($pin, $step === $i + 1 ? 0 : 1);
//         }
//         gpio_write(Pin::LED_BUILTIN, $step === 0 ? 0 : 1);
//         echo "step $step\n";
//     }
//     $last = $now;
//     delay(20);
// }
