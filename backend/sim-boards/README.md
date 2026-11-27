# Simulator board twins (php-baremetal fork)

`phpbm_builder.py` builds a project for one of these boards when its
`extra.baremetal.board` names the real one:

| Project board | Built for | Real board file |
| --- | --- | --- |
| `arduino-nano-esp32` | `sim-arduino-nano-esp32` | `php-baremetal/boards-arduino` |
| `seeed-xiao-esp32s3` | `sim-seeed-xiao-esp32s3` | `php-baremetal/boards-seeed` |

Each twin copies `pins` and the blocks (`i2c`, `network`) of the real board
file, so `Baremetal\Board\Pin::D13`, `Pin::SDA` and the board's default I2C
bus are the real ones. Only what the QEMU machine (`esp32s3-picsimlab`) cannot
run changes: the console is UART0 (its USB Serial/JTAG is a stub that prints
nothing), the PSRAM quad (`-m 8M`) and the flash 4 MB, as for
`generic-esp32s3-quad`.

When a board package changes its pins, copy them here:
`test/backend/unit/test_phpbm_builder.py` checks the twins against the
simulator's own pin maps (`frontend/src/utils/boardPinMapping.ts`).
