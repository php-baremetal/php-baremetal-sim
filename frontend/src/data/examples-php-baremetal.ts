import type { ExampleProject } from './examples';
import blinkSosPhp from './php-baremetal/blink-sos/index.php?raw';
import buttonLedPhp from './php-baremetal/button-led/index.php?raw';
import blinkSosComposer from './php-baremetal/blink-sos/composer.json?raw';
import buttonLedComposer from './php-baremetal/button-led/composer.json?raw';
import i2cClockPhp from './php-baremetal/i2c-clock/index.php?raw';
import i2cClockComposer from './php-baremetal/i2c-clock/composer.json?raw';
import buttonEventsPhp from './php-baremetal/button-events/index.php?raw';
import buttonEventsComposer from './php-baremetal/button-events/composer.json?raw';
import imuQmi8658Php from './php-baremetal/imu-qmi8658/index.php?raw';
import imuQmi8658Composer from './php-baremetal/imu-qmi8658/composer.json?raw';
import magMmc5603Php from './php-baremetal/mag-mmc5603/index.php?raw';
import magMmc5603Composer from './php-baremetal/mag-mmc5603/composer.json?raw';
import nanoEsp32RgbPhp from './php-baremetal/nano-esp32-rgb/index.php?raw';
import nanoEsp32RgbComposer from './php-baremetal/nano-esp32-rgb/composer.json?raw';
import xiaoEsp32s3ImuPhp from './php-baremetal/xiao-esp32s3-imu/index.php?raw';
import xiaoEsp32s3ImuComposer from './php-baremetal/xiao-esp32s3-imu/composer.json?raw';

/**
 * php-baremetal examples (php-baremetal fork).
 *
 * Each one runs a PREBUILT php-baremetal firmware: PHP 8.5 on an ESP32-S3
 * (board `generic-esp32s3-quad`, quad PSRAM, UART console), built with
 * `phpbm build --merged` from the example's composer.json/lock and
 * project-src/. The image is served from /firmware/php-baremetal/<id>.bin
 * (fetched at image build time, never committed) and loaded like
 * "Upload firmware", so Run boots it without compiling.
 *
 * The board's files are the project itself: index.php (the code) and
 * composer.json (the packages = the firmware's features). Editing either and
 * pressing Run rebuilds through /api/phpbm (services/phpbmBuild.ts): a code
 * change only repacks the storage partition; a package change builds a new
 * engine once per lock. "Add package" edits composer.json's require.
 *
 * The backend must attach PSRAM to the S3 (VELXIO_ESP32S3_PSRAM_MB=8): the
 * runtime's heap lives there and the firmware aborts at boot without it.
 */
const FW = '/firmware/php-baremetal';

export const phpBaremetalExamples: ExampleProject[] = [
  {
    id: 'php-baremetal-blink-sos',
    title: 'PHP on ESP32-S3: Blink SOS',
    description:
      'PHP 8.5 running on an ESP32-S3: setup() configures GPIO2 and loop() ' +
      'blinks "SOS" in Morse code on an external LED. Prebuilt php-baremetal ' +
      'firmware, press Run.',
    category: 'basics',
    difficulty: 'beginner',
    boardFilter: 'esp32-s3',
    tags: ['php', 'php-baremetal', 'esp32-s3', 'gpio', 'led', 'blink'],
    boards: [
      {
        boardKind: 'esp32-s3',
        x: 260,
        y: 60,
        files: [
          { name: 'index.php', content: blinkSosPhp },
          { name: 'composer.json', content: blinkSosComposer },
        ],
        prebuiltFirmwareUrl: `${FW}/blink-sos.bin`,
      },
    ],
    code: '',
    components: [
      // ~330R, as in the example's comment, keeps the LED in its rating at 3.3 V.
      { type: 'wokwi-resistor', id: 'r-led', x: 430, y: 130, properties: { value: '330' } },
      { type: 'wokwi-led', id: 'led1', x: 560, y: 90, properties: { color: 'red' } },
    ],
    wires: [
      {
        id: 'w-gpio2-r',
        start: { componentId: 'esp32-s3', pinName: '2' },
        end: { componentId: 'r-led', pinName: '1' },
        color: '#e74c3c',
      },
      {
        id: 'w-r-led',
        start: { componentId: 'r-led', pinName: '2' },
        end: { componentId: 'led1', pinName: 'A' },
        color: '#e74c3c',
      },
      {
        id: 'w-led-gnd',
        start: { componentId: 'led1', pinName: 'C' },
        end: { componentId: 'esp32-s3', pinName: 'GND.2' },
        color: '#2c3e50',
      },
    ],
  },
  {
    id: 'php-baremetal-button-led',
    title: 'PHP on ESP32-S3: Button → LED',
    description:
      'PHP 8.5 running on an ESP32-S3: loop() reads a push button on GPIO4 ' +
      '(internal pull-up, pressed = 0) and mirrors it to an LED on GPIO2. ' +
      'Prebuilt php-baremetal firmware, press Run and click the button.',
    category: 'basics',
    difficulty: 'beginner',
    boardFilter: 'esp32-s3',
    tags: ['php', 'php-baremetal', 'esp32-s3', 'gpio', 'button', 'input', 'led'],
    boards: [
      {
        boardKind: 'esp32-s3',
        x: 260,
        y: 60,
        files: [
          { name: 'index.php', content: buttonLedPhp },
          { name: 'composer.json', content: buttonLedComposer },
        ],
        prebuiltFirmwareUrl: `${FW}/button-led.bin`,
      },
    ],
    code: '',
    components: [
      { type: 'wokwi-pushbutton', id: 'btn1', x: 80, y: 120, properties: { color: 'green' } },
      { type: 'wokwi-resistor', id: 'r-led', x: 430, y: 130, properties: { value: '330' } },
      { type: 'wokwi-led', id: 'led1', x: 560, y: 90, properties: { color: 'red' } },
    ],
    wires: [
      {
        id: 'w-gpio4-btn',
        start: { componentId: 'esp32-s3', pinName: '4' },
        end: { componentId: 'btn1', pinName: '1.r' },
        color: '#22aaff',
      },
      {
        id: 'w-btn-gnd',
        start: { componentId: 'btn1', pinName: '2.r' },
        end: { componentId: 'esp32-s3', pinName: 'GND.1' },
        color: '#2c3e50',
      },
      {
        id: 'w-gpio2-r',
        start: { componentId: 'esp32-s3', pinName: '2' },
        end: { componentId: 'r-led', pinName: '1' },
        color: '#e74c3c',
      },
      {
        id: 'w-r-led',
        start: { componentId: 'r-led', pinName: '2' },
        end: { componentId: 'led1', pinName: 'A' },
        color: '#e74c3c',
      },
      {
        id: 'w-led-gnd',
        start: { componentId: 'led1', pinName: 'C' },
        end: { componentId: 'esp32-s3', pinName: 'GND.2' },
        color: '#2c3e50',
      },
    ],
  },
  {
    id: 'php-baremetal-i2c-clock',
    title: 'PHP on ESP32-S3: I²C clock (DS3231)',
    description:
      'PHP 8.5 on an ESP32-S3 talking I²C: setup() scans the bus and finds the DS3231 ' +
      'real-time clock at 0x68, loop() reads its time registers every second and prints ' +
      'the time on the serial monitor. Prebuilt php-baremetal firmware, press Run.',
    category: 'sensors',
    difficulty: 'intermediate',
    boardFilter: 'esp32-s3',
    tags: ['php', 'php-baremetal', 'esp32-s3', 'i2c', 'rtc', 'ds3231', 'clock'],
    boards: [
      {
        boardKind: 'esp32-s3',
        x: 260,
        y: 60,
        files: [
          { name: 'index.php', content: i2cClockPhp },
          { name: 'composer.json', content: i2cClockComposer },
        ],
        prebuiltFirmwareUrl: `${FW}/i2c-clock.bin`,
      },
    ],
    code: '',
    components: [{ type: 'velxio-ds3231', id: 'rtc1', x: 40, y: 130, properties: {} }],
    wires: [
      { id: 'rtc1-sda', start: { componentId: 'esp32-s3', pinName: '11' }, end: { componentId: 'rtc1', pinName: 'SDA' }, color: '#2196f3' },
      { id: 'rtc1-scl', start: { componentId: 'esp32-s3', pinName: '10' }, end: { componentId: 'rtc1', pinName: 'SCL' }, color: '#ff9800' },
      { id: 'rtc1-vcc', start: { componentId: 'esp32-s3', pinName: '3V3.1' }, end: { componentId: 'rtc1', pinName: 'VCC' }, color: '#ff0000' },
      { id: 'rtc1-gnd', start: { componentId: 'esp32-s3', pinName: 'GND.1' }, end: { componentId: 'rtc1', pinName: 'GND' }, color: '#000000' },
    ],
  },
  {
    id: 'php-baremetal-imu-qmi8658',
    title: 'PHP on ESP32-S3: QMI8658 IMU',
    description:
      'PHP 8.5 on an ESP32-S3 reading a QMI8658 six-axis IMU over I²C with the ' +
      'php-baremetal/imu-qmi8658 driver, event-driven: the chip is sampled at 50 Hz on core 1 ' +
      'and a SamplesReady event prints acceleration in g and rotation in °/s. A setup()/loop() ' +
      'version is in the comments. Press Run, then click the IMU and move its sliders.',
    category: 'sensors',
    difficulty: 'intermediate',
    boardFilter: 'esp32-s3',
    tags: ['php', 'php-baremetal', 'esp32-s3', 'i2c', 'imu', 'qmi8658', 'accelerometer', 'gyroscope', 'event-driven'],
    boards: [
      {
        boardKind: 'esp32-s3',
        x: 260,
        y: 60,
        files: [
          { name: 'index.php', content: imuQmi8658Php },
          { name: 'composer.json', content: imuQmi8658Composer },
        ],
        prebuiltFirmwareUrl: `${FW}/imu-qmi8658.bin`,
      },
    ],
    code: '',
    components: [{ type: 'velxio-qmi8658', id: 'imu1', x: 60, y: 140, properties: {} }],
    wires: [
      { id: 'imu1-sda', start: { componentId: 'esp32-s3', pinName: '11' }, end: { componentId: 'imu1', pinName: 'SDA' }, color: '#2196f3' },
      { id: 'imu1-scl', start: { componentId: 'esp32-s3', pinName: '10' }, end: { componentId: 'imu1', pinName: 'SCL' }, color: '#ff9800' },
      { id: 'imu1-vcc', start: { componentId: 'esp32-s3', pinName: '3V3.1' }, end: { componentId: 'imu1', pinName: 'VCC' }, color: '#ff0000' },
      { id: 'imu1-gnd', start: { componentId: 'esp32-s3', pinName: 'GND.1' }, end: { componentId: 'imu1', pinName: 'GND' }, color: '#000000' },
    ],
  },
  {
    id: 'php-baremetal-mag-mmc5603',
    title: 'PHP on ESP32-S3: MMC5603 compass',
    description:
      'PHP 8.5 on an ESP32-S3 reading an MMC5603NJ magnetometer over I²C with the ' +
      'php-baremetal/mag-mmc5603 driver, event-driven: the chip is sampled at 20 Hz on core 1 ' +
      'and a SamplesReady event prints the field in µT, the heading and the nearest cardinal point. ' +
      'A setup()/loop() version is in the comments. Press Run, then click the magnetometer and move its sliders.',
    category: 'sensors',
    difficulty: 'intermediate',
    boardFilter: 'esp32-s3',
    tags: ['php', 'php-baremetal', 'esp32-s3', 'i2c', 'magnetometer', 'compass', 'mmc5603', 'mmc5603nj', 'event-driven'],
    boards: [
      {
        boardKind: 'esp32-s3',
        x: 260,
        y: 60,
        files: [
          { name: 'index.php', content: magMmc5603Php },
          { name: 'composer.json', content: magMmc5603Composer },
        ],
        prebuiltFirmwareUrl: `${FW}/mag-mmc5603.bin`,
      },
    ],
    code: '',
    components: [{ type: 'velxio-mmc5603', id: 'mag1', x: 60, y: 140, properties: {} }],
    wires: [
      { id: 'mag1-sda', start: { componentId: 'esp32-s3', pinName: '11' }, end: { componentId: 'mag1', pinName: 'SDA' }, color: '#2196f3' },
      { id: 'mag1-scl', start: { componentId: 'esp32-s3', pinName: '10' }, end: { componentId: 'mag1', pinName: 'SCL' }, color: '#ff9800' },
      { id: 'mag1-vcc', start: { componentId: 'esp32-s3', pinName: '3V3.1' }, end: { componentId: 'mag1', pinName: 'VCC' }, color: '#ff0000' },
      { id: 'mag1-gnd', start: { componentId: 'esp32-s3', pinName: 'GND.1' }, end: { componentId: 'mag1', pinName: 'GND' }, color: '#000000' },
    ],
  },
  {
    id: 'php-baremetal-nano-esp32-rgb',
    title: 'PHP on Arduino Nano ESP32: RGB LED by pin name',
    description:
      'PHP 8.5 on an Arduino Nano ESP32, event-driven: each press of the button on D2 steps the ' +
      'on-board RGB LED to the next colour. The pins go by the names on the board ' +
      '(Pin::D2, Pin::LED_RED, Pin::LED_BUILTIN), from the board file of php-baremetal/boards-arduino. ' +
      'Press Run, then click the button.',
    category: 'basics',
    difficulty: 'beginner',
    boardFilter: 'arduino-nano-esp32',
    tags: ['php', 'php-baremetal', 'arduino-nano-esp32', 'event-driven', 'button', 'rgb', 'led', 'board-pins'],
    boards: [
      {
        boardKind: 'arduino-nano-esp32',
        x: 260,
        y: 120,
        files: [
          { name: 'index.php', content: nanoEsp32RgbPhp },
          { name: 'composer.json', content: nanoEsp32RgbComposer },
        ],
        prebuiltFirmwareUrl: `${FW}/nano-esp32-rgb.bin`,
      },
    ],
    code: '',
    components: [{ type: 'wokwi-pushbutton', id: 'btn1', x: 300, y: 0, properties: { color: 'green' } }],
    wires: [
      { id: 'btn1-d2', start: { componentId: 'arduino-nano-esp32', pinName: 'D2' }, end: { componentId: 'btn1', pinName: '1.r' }, color: '#22aaff' },
      { id: 'btn1-gnd', start: { componentId: 'btn1', pinName: '2.r' }, end: { componentId: 'arduino-nano-esp32', pinName: 'GND.1' }, color: '#2c3e50' },
    ],
  },
  {
    id: 'php-baremetal-xiao-esp32s3-imu',
    title: 'PHP on XIAO ESP32-S3: tilt alarm with a QMI8658',
    description:
      'PHP 8.5 on a Seeed Studio XIAO ESP32-S3, event-driven: a QMI8658 IMU on the board\'s I²C pins ' +
      '(Pin::SDA = D4, Pin::SCL = D5, from the board file of php-baremetal/boards-seeed) is sampled at ' +
      '50 Hz on core 1; the user LED lights when the board leans more than 30°. ' +
      'Press Run, then click the IMU and move its X or Y slider.',
    category: 'sensors',
    difficulty: 'intermediate',
    boardFilter: 'xiao-esp32-s3',
    tags: ['php', 'php-baremetal', 'xiao-esp32-s3', 'event-driven', 'i2c', 'imu', 'qmi8658', 'board-pins'],
    boards: [
      {
        boardKind: 'xiao-esp32-s3',
        x: 200,
        y: 100,
        files: [
          { name: 'index.php', content: xiaoEsp32s3ImuPhp },
          { name: 'composer.json', content: xiaoEsp32s3ImuComposer },
        ],
        prebuiltFirmwareUrl: `${FW}/xiao-esp32s3-imu.bin`,
      },
    ],
    code: '',
    components: [{ type: 'velxio-qmi8658', id: 'imu1', x: 400, y: 110, properties: {} }],
    wires: [
      { id: 'imu1-sda', start: { componentId: 'xiao-esp32-s3', pinName: 'D4' }, end: { componentId: 'imu1', pinName: 'SDA' }, color: '#2196f3' },
      { id: 'imu1-scl', start: { componentId: 'xiao-esp32-s3', pinName: 'D5' }, end: { componentId: 'imu1', pinName: 'SCL' }, color: '#ff9800' },
      { id: 'imu1-vcc', start: { componentId: 'xiao-esp32-s3', pinName: '3V3' }, end: { componentId: 'imu1', pinName: 'VCC' }, color: '#ff0000' },
      { id: 'imu1-gnd', start: { componentId: 'xiao-esp32-s3', pinName: 'GND' }, end: { componentId: 'imu1', pinName: 'GND' }, color: '#000000' },
    ],
  },
  {
    id: 'php-baremetal-button-events',
    title: 'PHP on ESP32-S3: Button events (event-driven)',
    description:
      'The event-driven runtime: no loop(). A press of the button on GPIO4 raises an ' +
      'interrupt that arrives as a typed event; the listener toggles the LED on GPIO2. ' +
      'Between presses the CPU sleeps. Prebuilt php-baremetal firmware, press Run and click the button.',
    category: 'basics',
    difficulty: 'intermediate',
    boardFilter: 'esp32-s3',
    tags: ['php', 'php-baremetal', 'esp32-s3', 'event-driven', 'events', 'interrupt', 'button', 'led'],
    boards: [
      {
        boardKind: 'esp32-s3',
        x: 260,
        y: 60,
        files: [
          { name: 'index.php', content: buttonEventsPhp },
          { name: 'composer.json', content: buttonEventsComposer },
        ],
        prebuiltFirmwareUrl: `${FW}/button-events.bin`,
      },
    ],
    code: '',
    components: [
      { type: 'wokwi-pushbutton', id: 'btn1', x: 80, y: 120, properties: { color: 'green' } },
      { type: 'wokwi-resistor', id: 'r-led', x: 430, y: 130, properties: { value: '330' } },
      { type: 'wokwi-led', id: 'led1', x: 560, y: 90, properties: { color: 'red' } },
    ],
    wires: [
      { id: 'w-gpio4-btn', start: { componentId: 'esp32-s3', pinName: '4' }, end: { componentId: 'btn1', pinName: '1.r' }, color: '#22aaff' },
      { id: 'w-btn-gnd', start: { componentId: 'btn1', pinName: '2.r' }, end: { componentId: 'esp32-s3', pinName: 'GND.1' }, color: '#2c3e50' },
      { id: 'w-gpio2-r', start: { componentId: 'esp32-s3', pinName: '2' }, end: { componentId: 'r-led', pinName: '1' }, color: '#e74c3c' },
      { id: 'w-r-led', start: { componentId: 'r-led', pinName: '2' }, end: { componentId: 'led1', pinName: 'A' }, color: '#e74c3c' },
      { id: 'w-led-gnd', start: { componentId: 'led1', pinName: 'C' }, end: { componentId: 'esp32-s3', pinName: 'GND.2' }, color: '#2c3e50' },
    ],
  },
];
