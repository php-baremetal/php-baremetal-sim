/**
 * qmi8658.ts — the QST QMI8658 six-axis IMU (php-baremetal fork).
 *
 * The tab's model of the chip, the twin of QMI8658Slave in
 * backend/app/services/esp32_i2c_slaves.py (which answers a board running in
 * a QEMU worker, such as the ESP32-S3 of the php-baremetal examples). Both
 * replay test/fixtures/i2c-vectors/qmi8658.json and export the same rules
 * table, which the parity gates hold to that file.
 *
 * What a driver can tell apart from the chip (QMI8658A datasheet, rev A):
 *  - WHO_AM_I (0x00) is 0x05, at 0x6B with SA0 high and 0x6A with it low;
 *  - both sensors are off at power-on (CTRL7) and the outputs hold 0; a
 *    sensor turned off keeps what it last measured;
 *  - output words are big-endian until CTRL1.BE is cleared, and the pointer
 *    counts up through a burst only with CTRL1.ADDR_AI;
 *  - a burst is answered from one sample, taken when the read begins, in the
 *    full scale CTRL2 (aFS) and CTRL3 (gFS) select;
 *  - 0xB0 to RESET (0x60) is the power-on reset; 0x4D reads 0x80 (reset done).
 * The panel's values (g, deg/s, deg C) are the world around the chip and
 * survive the reset.
 */
import type { I2CDevice } from './I2CBusManager';

export const QMI8658_RULES = {
  power_on: { 0x00: 0x05, 0x01: 0x7c, 0x02: 0x20, 0x4d: 0x80 },
  writable: [[0x02, 0x14]] as const,
  reset: { 0x60: 0xb0 },
  auto_increment: { 0x02: 0x40 },
  big_endian: { 0x02: 0x20 },
  accel_enable: { 0x08: 0x01 },
  gyro_enable: { 0x08: 0x02 },
  data_ready: { 0x2e: 0x03 },
  accel_range: { 0x03: 0x70 },
  gyro_range: { 0x04: 0x70 },
  accel_lsb_per_g: [16384, 8192, 4096, 2048],
  gyro_lsb_per_dps: [2048, 1024, 512, 256, 128, 64, 32, 16],
  temp_lsb_per_c: 256,
  sample: [[0x33, 0x40]] as const,
};

/** The panel's values, under the names the sensor record carries. */
export const QMI8658_INPUT_KEYS = ['accelX', 'accelY', 'accelZ', 'gyroX', 'gyroY', 'gyroZ', 'temp'] as const;
export type Qmi8658Inputs = Record<(typeof QMI8658_INPUT_KEYS)[number], number>;

/** Where the panel starts: flat on the desk (sensorControlConfig, qmi8658). */
export const QMI8658_DEFAULT_INPUTS: Qmi8658Inputs = {
  accelX: 0,
  accelY: 0,
  accelZ: 1,
  gyroX: 0,
  gyroY: 0,
  gyroZ: 0,
  temp: 24,
};

const CTRL1 = 0x02;
const CTRL2 = 0x03;
const CTRL3 = 0x04;
const CTRL7 = 0x08;
const STATUS0 = 0x2e;
const RESET = 0x60;
const RESET_WORD = QMI8658_RULES.reset[RESET];
const AI = QMI8658_RULES.auto_increment[CTRL1];
const BE = QMI8658_RULES.big_endian[CTRL1];
const AEN = QMI8658_RULES.accel_enable[CTRL7];
const GEN = QMI8658_RULES.gyro_enable[CTRL7];
const FS = QMI8658_RULES.accel_range[CTRL2];
const [WRITABLE_FIRST, WRITABLE_LAST] = QMI8658_RULES.writable[0];

/** A reading in counts, saturated to the 16-bit word (Math.round: half up, as the twin). */
function counts(value: number, lsb: number): number {
  return Math.max(-32768, Math.min(32767, Math.floor(value * lsb + 0.5)));
}

export class VirtualQMI8658 implements I2CDevice {
  readonly address: number;
  private readonly regs = new Uint8Array(256);
  private ptr = 0;
  private firstByte = true;
  private latchDue = true;
  private inputs: Qmi8658Inputs = { ...QMI8658_DEFAULT_INPUTS };

  constructor(address = 0x6b) {
    this.address = address === 0x6a ? 0x6a : 0x6b;
    this.powerOn();
  }

  /** The panel moved: only the finite values it names change, and no register until a read. */
  setInputs(values: Record<string, unknown>): void {
    for (const key of QMI8658_INPUT_KEYS) {
      if (!(key in values)) continue;
      const raw = values[key];
      const n = typeof raw === 'string' ? parseFloat(raw) : raw;
      if (typeof n === 'number' && Number.isFinite(n)) this.inputs[key] = n;
    }
  }

  getInputs(): Qmi8658Inputs {
    return { ...this.inputs };
  }

  private powerOn(): void {
    this.regs.fill(0);
    for (const [reg, value] of Object.entries(QMI8658_RULES.power_on)) this.regs[Number(reg)] = value;
  }

  private sampleInto(regs: Uint8Array): void {
    const enabled = regs[CTRL7] & (AEN | GEN);
    regs[STATUS0] = enabled;
    if (!enabled) return;
    const accelLsb = QMI8658_RULES.accel_lsb_per_g[((regs[CTRL2] & FS) >> 4) & 0x03];
    const gyroLsb = QMI8658_RULES.gyro_lsb_per_dps[(regs[CTRL3] & FS) >> 4];
    const words: Array<[number, number]> = [[0x33, counts(this.inputs.temp, QMI8658_RULES.temp_lsb_per_c)]];
    if (enabled & AEN) {
      words.push([0x35, counts(this.inputs.accelX, accelLsb)]);
      words.push([0x37, counts(this.inputs.accelY, accelLsb)]);
      words.push([0x39, counts(this.inputs.accelZ, accelLsb)]);
    }
    if (enabled & GEN) {
      words.push([0x3b, counts(this.inputs.gyroX, gyroLsb)]);
      words.push([0x3d, counts(this.inputs.gyroY, gyroLsb)]);
      words.push([0x3f, counts(this.inputs.gyroZ, gyroLsb)]);
    }
    const big = (regs[CTRL1] & BE) !== 0;
    for (const [reg, word] of words) {
      const lo = word & 0xff;
      const hi = (word >> 8) & 0xff;
      regs[reg] = big ? hi : lo;
      regs[reg + 1] = big ? lo : hi;
    }
  }

  private latch(): void {
    this.sampleInto(this.regs);
    this.latchDue = false;
  }

  private advance(): void {
    if (this.regs[CTRL1] & AI) this.ptr = (this.ptr + 1) & 0xff;
  }

  start(read: boolean): void {
    this.firstByte = true;
    if (read) this.latch();
  }

  writeByte(value: number): boolean {
    this.latchDue = true;
    if (this.firstByte) {
      this.ptr = value & 0xff;
      this.firstByte = false;
      return true;
    }
    const reg = this.ptr;
    if (reg === RESET) {
      if ((value & 0xff) === RESET_WORD) this.powerOn();
    } else if (reg >= WRITABLE_FIRST && reg <= WRITABLE_LAST) {
      this.regs[reg] = value & 0xff;
    }
    this.advance();
    return true;
  }

  readByte(): number {
    if (this.latchDue) this.latch();
    const value = this.regs[this.ptr];
    this.advance();
    return value;
  }

  stop(): void {
    this.firstByte = true;
    this.latchDue = true;
  }

  /** The registers as a read beginning now would find them. */
  dumpRegisters(): Uint8Array {
    const out = new Uint8Array(this.regs);
    this.sampleInto(out);
    return out;
  }
}
